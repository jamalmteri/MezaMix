import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';

// Firebase imports
import { onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth';
import { get, ref } from 'firebase/database';
import { auth, db, isFirebaseReady } from '../../../config/firebaseconfig';

const LoginScreen = () => {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [errors, setErrors] = useState({});

  // Check if user is already logged in - DIRECT TO SELLER-SELECTION
  useEffect(() => {
    console.log('🔥 Checking Firebase status...');
    
    if (!isFirebaseReady()) {
      console.error('❌ Firebase is not ready');
      Alert.alert(
        'Hitilafu ya Firebase',
        'Firebase haijaunganishwa vizuri. Tafadhali rudia app.',
        [{ text: 'Sawa', onPress: () => setCheckingAuth(false) }]
      );
      return;
    }

    console.log('✅ Firebase is ready, checking auth state...');

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        console.log('✅ User tayari ameingia:', user.uid);
        
        try {
          // Verify user data exists in database
          const userRef = ref(db, `MezaMix/${user.uid}/userInfo`);
          const snapshot = await get(userRef);
          
          if (snapshot.exists()) {
            const userData = snapshot.val();
            console.log('✅ User data imepatikana:', userData.displayName);
            
            // NAVIGATE DIRECTLY TO SELLER-SELECTION - FIXED
            console.log('🚀 Kupeleka kwenye seller-selection...');
            router.replace('/screens/seller-selection');
          } else {
            console.log('⚠️ User data haipo kwenye database');
            setCheckingAuth(false);
          }
        } catch (error) {
          console.error('❌ Error checking user data:', error);
          setCheckingAuth(false);
        }
      } else {
        console.log('ℹ️ Hakuna user aliyeingia');
        setCheckingAuth(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const updateEmail = (text) => {
    setEmail(text);
    if (errors.email) {
      setErrors(prev => ({ ...prev, email: null }));
    }
    if (errors.general) {
      setErrors(prev => ({ ...prev, general: null }));
    }
  };

  const updatePassword = (text) => {
    setPassword(text);
    if (errors.password) {
      setErrors(prev => ({ ...prev, password: null }));
    }
    if (errors.general) {
      setErrors(prev => ({ ...prev, general: null }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!email.trim()) {
      newErrors.email = 'Email ni lazima';
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      newErrors.email = 'Email si sahihi';
    }

    if (!password.trim()) {
      newErrors.password = 'Password ni lazima';
    } else if (password.length < 6) {
      newErrors.password = 'Password lazima iwe angalau herufi 6';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const getFriendlyErrorMessage = (errorCode) => {
    switch (errorCode) {
      case 'auth/invalid-email':
      case 'auth/user-not-found':
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
        return 'Email au Password uliyoweka si sahihi.';
      case 'auth/user-disabled':
        return 'Account yako imezuiwa. Wasiliana na msimamizi.';
      case 'auth/network-request-failed':
        return 'Hakuna muunganisho wa internet. Tafadhali jaribu tena.';
      case 'auth/too-many-requests':
        return 'Umejaribu kuingia mara nyingi sana. Tafadhali jaribu tena baada ya muda.';
      default:
        return 'Kumetokea hitilafu isiyotarajiwa. Tafadhali jaribu tena.';
    }
  };

  const handleLogin = async () => {
    if (!isFirebaseReady()) {
      Alert.alert("Hitilafu", "Firebase haijaunganishwa. Tafadhali jaribu tena.");
      return;
    }

    if (!validateForm()) {
      return;
    }

    setLoading(true);
    setErrors({});

    try {
      console.log('🚀 Kujaribu kuingia na email:', email);
      
      // Sign in user
      const userCredential = await signInWithEmailAndPassword(auth, email.trim(), password);
      const user = userCredential.user;
      
      console.log('✅ User ameingia kikamilifu. User ID:', user.uid);
      
      // Fetch user data from database
      const userRef = ref(db, `MezaMix/${user.uid}/userInfo`);
      const snapshot = await get(userRef);
      
      if (snapshot.exists()) {
        const userData = snapshot.val();
        console.log('✅ User data imepatikana:', {
          name: userData.displayName,
          email: userData.email,
          location: userData.location
        });
        
        // Check if user has a restaurant (for information only)
        const restaurantRef = ref(db, `MezaMix/${user.uid}/restaurants`);
        const restaurantSnapshot = await get(restaurantRef);
        
        if (restaurantSnapshot.exists()) {
          const restaurants = restaurantSnapshot.val();
          const restaurantKeys = Object.keys(restaurants);
          console.log('✅ User ana restaurants:', restaurantKeys.length);
        } else {
          console.log('⚠️ User hana restaurants bado');
        }
        
        // NAVIGATE DIRECTLY TO SELLER-SELECTION - FIXED
        console.log('🚀 Kupeleka kwenye seller-selection baada ya login...');
        setLoading(false);
        router.replace('/screens/seller-selection');
        
      } else {
        setLoading(false);
        console.error('❌ User data haipo kwenye database');
        setErrors(prev => ({ 
          ...prev, 
          general: 'Taarifa za akaunti hazipatikani. Wasiliana na msimamizi.' 
        }));
      }
      
    } catch (error) {
      setLoading(false);
      console.error('❌ Login error:', error);
      
      const friendlyMessage = getFriendlyErrorMessage(error.code);
      setErrors(prev => ({ ...prev, general: friendlyMessage }));
    }
  };

  const handleForgotPassword = async () => {
    if (!isFirebaseReady()) {
      Alert.alert("Hitilafu", "Firebase Auth haijaunganishwa.");
      return;
    }
    
    if (!email.trim() || !/\S+@\S+\.\S+/.test(email)) {
      Alert.alert('Shida ya Email', 'Tafadhali weka email sahihi kwanza ili kuwezesha kurejesha password.');
      return;
    }

    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, email);
      Alert.alert(
        'Email Imetumwa ✅', 
        `Email ya kurejesha password imetumwa kwa ${email}. Tafadhali angalia inbox yako.`,
        [{ text: 'Sawa' }]
      );
    } catch (error) {
      console.error('❌ Forgot password error:', error);
      Alert.alert('Hitilafu', getFriendlyErrorMessage(error.code));
    } finally {
      setLoading(false);
    }
  };

  const handleCreateAccount = () => {
    router.push('/auth/sign-up');
  };

  // Show loading screen while checking auth state
  if (checkingAuth) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.checkingAuthContainer}>
          <View style={styles.logoContainer}>
            <Icon name="restaurant" size={50} color="#FF6B35" />
          </View>
          <Text style={styles.checkingAuthTitle}>MEZA MIX</Text>
          <ActivityIndicator size="large" color="#FF6B35" style={styles.checkingAuthLoader} />
          <Text style={styles.checkingAuthText}>Inaangalia akaunti...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView 
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.content}>
          {/* Header Section */}
          <View style={styles.header}>
            <View style={styles.logoContainer}>
              <Icon name="restaurant" size={50} color="#FF6B35" />
            </View>
            <Text style={styles.title}>MEZA MIX</Text>
            <Text style={styles.subtitle}>Mfumo wa Restaurant & Bar</Text>
          </View>

          {/* Form Section */}
          <View style={styles.form}>
            {errors.general && (
              <View style={styles.generalErrorContainer}>
                <Icon name="error-outline" size={18} color="#E74C3C" />
                <Text style={styles.generalErrorText}>{errors.general}</Text>
              </View>
            )}

            {/* Email Input */}
            <View style={styles.inputContainer}>
              <View style={styles.inputWrapper}>
                <Icon name="email" size={18} color="#666" style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, errors.email && styles.inputError, errors.general && styles.inputError]}
                  placeholder="Email yako"
                  placeholderTextColor="#999"
                  value={email}
                  onChangeText={updateEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!loading}
                />
              </View>
              {errors.email && (
                <Text style={styles.errorText}>{errors.email}</Text>
              )}
            </View>

            {/* Password Input */}
            <View style={styles.inputContainer}>
              <View style={styles.inputWrapper}>
                <Icon name="lock" size={18} color="#666" style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, styles.passwordInput, errors.password && styles.inputError, errors.general && styles.inputError]}
                  placeholder="Password yako"
                  placeholderTextColor="#999"
                  value={password}
                  onChangeText={updatePassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!loading}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  style={styles.eyeIcon}
                  disabled={loading}
                >
                  <Icon 
                    name={showPassword ? "visibility" : "visibility-off"} 
                    size={18} 
                    color="#666" 
                  />
                </TouchableOpacity>
              </View>
              {errors.password && (
                <Text style={styles.errorText}>{errors.password}</Text>
              )}
            </View>

            {/* Forgot Password */}
            <TouchableOpacity 
              onPress={handleForgotPassword}
              style={styles.forgotPasswordContainer}
              disabled={loading}
            >
              <Text style={[styles.forgotPasswordText, loading && { opacity: 0.5 }]}>
                Umesahau password?
              </Text>
            </TouchableOpacity>

            {/* Login Button */}
            <TouchableOpacity 
              style={[styles.loginButton, loading && styles.loginButtonDisabled]}
              onPress={handleLogin}
              disabled={loading}
            >
              {loading ? (
                <>
                  <ActivityIndicator size="small" color="#FFFFFF" />
                  <Text style={[styles.loginButtonText, { marginLeft: 8 }]}>
                    Inaingia...
                  </Text>
                </>
              ) : (
                <>
                  <Icon name="login" size={18} color="#FFFFFF" style={styles.buttonIcon} />
                  <Text style={styles.loginButtonText}>Ingia</Text>
                </>
              )}
            </TouchableOpacity>

            {/* Create Account Section */}
            <View style={styles.createAccountSection}>
              <View style={styles.divider}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>au</Text>
                <View style={styles.dividerLine} />
              </View>
              
              <TouchableOpacity 
                style={styles.createAccountButton}
                onPress={handleCreateAccount}
                disabled={loading}
              >
                <Icon name="person-add" size={18} color="#FF6B35" style={styles.buttonIcon} />
                <Text style={[styles.createAccountButtonText, loading && { opacity: 0.5 }]}>
                  Tengeneza Account
                </Text>
              </TouchableOpacity>
              
              <Text style={styles.createAccountSubtext}>
                Huna account? Jisajili kupata ufikiaji wa mfumo
              </Text>
            </View>
          </View>

          {/* Footer */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>
              © {new Date().getFullYear()} MezaMix System v1.0
            </Text>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

// Styles remain the same as in your original code
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  keyboardContainer: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'center',
  },
  checkingAuthContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  checkingAuthTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#2C3E50',
    marginTop: 16,
    marginBottom: 8,
  },
  checkingAuthLoader: {
    marginTop: 24,
  },
  checkingAuthText: {
    fontSize: 14,
    color: '#7F8C8D',
    marginTop: 12,
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  logoContainer: {
    width: 80,
    height: 80,
    backgroundColor: '#FFFFFF',
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#2C3E50',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#7F8C8D',
    fontWeight: '500',
  },
  form: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 20,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  generalErrorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FDECEF',
    padding: 10,
    borderRadius: 8,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E74C3C',
  },
  generalErrorText: {
    color: '#E74C3C',
    fontSize: 12,
    marginLeft: 6,
    flex: 1,
  },
  inputContainer: {
    marginBottom: 16,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E9ECEF',
  },
  inputIcon: {
    marginLeft: 12,
    marginRight: 8,
  },
  input: {
    flex: 1,
    height: 42,
    fontSize: 14,
    color: '#2C3E50',
  },
  passwordInput: {
    paddingRight: 40,
  },
  inputError: {
    borderColor: '#E74C3C',
  },
  eyeIcon: {
    position: 'absolute',
    right: 12,
    height: 42,
    justifyContent: 'center',
  },
  errorText: {
    color: '#E74C3C',
    fontSize: 11,
    marginTop: 4,
    marginLeft: 4,
  },
  forgotPasswordContainer: {
    alignSelf: 'flex-end',
    marginBottom: 20,
  },
  forgotPasswordText: {
    color: '#FF6B35',
    fontSize: 12,
    fontWeight: '500',
  },
  loginButton: {
    backgroundColor: '#FF6B35',
    height: 44,
    borderRadius: 8,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#FF6B35',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  loginButtonDisabled: {
    backgroundColor: '#BDC3C7',
    elevation: 0,
    shadowOpacity: 0,
  },
  buttonIcon: {
    marginRight: 6,
  },
  loginButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  createAccountSection: {
    marginTop: 20,
    paddingTop: 16,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E9ECEF',
  },
  dividerText: {
    color: '#7F8C8D',
    fontSize: 12,
    paddingHorizontal: 12,
  },
  createAccountButton: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#FF6B35',
    height: 44,
    borderRadius: 8,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    elevation: 1,
    shadowColor: '#FF6B35',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  createAccountButtonText: {
    color: '#FF6B35',
    fontSize: 14,
    fontWeight: '600',
  },
  createAccountSubtext: {
    textAlign: 'center',
    color: '#7F8C8D',
    fontSize: 11,
    lineHeight: 16,
  },
  footer: {
    alignItems: 'center',
    marginTop: 24,
    paddingBottom: 16,
  },
  footerText: {
    color: '#95A5A6',
    fontSize: 10,
  },
});

export default LoginScreen;