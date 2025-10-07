import { MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Firebase
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { push, ref, set } from "firebase/database";
import { auth, db } from "./../../../config/firebaseconfig";

const SignupScreen = () => {
  const router = useRouter();

  // Form state
  const [restaurantName, setRestaurantName] = useState("");
  const [restaurantLocation, setRestaurantLocation] = useState("");
  const [currency, setCurrency] = useState("TZS");
  const [ownerName, setOwnerName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);

  // Animation
  const fadeAnim = useState(new Animated.Value(0))[0];

  React.useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 800,
      useNativeDriver: true,
    }).start();
  }, []);

  // Validation
  const validate = () => {
    if (!restaurantName.trim()) {
      Alert.alert("Oops! 🍽️", "Tafadhali andika jina la mgahawa wako\nPlease enter your restaurant name");
      return false;
    }
    if (!restaurantLocation.trim()) {
      Alert.alert("Oops! 📍", "Tafadhali andika eneo la mgahawa\nPlease enter restaurant location");
      return false;
    }
    if (!ownerName.trim()) {
      Alert.alert("Oops! 👤", "Tafadhali andika jina lako kamili\nPlease enter your full name");
      return false;
    }
    if (!phoneNumber.trim() || phoneNumber.length < 10) {
      Alert.alert("Oops! 📱", "Weka namba sahihi ya simu\nPlease enter a valid phone number");
      return false;
    }
    if (!email.trim() || !email.includes("@")) {
      Alert.alert("Oops! ✉️", "Weka barua pepe sahihi\nPlease enter a valid email");
      return false;
    }
    if (!password || password.length < 6) {
      Alert.alert("Oops! 🔒", "Nenosiri liwe angalau herufi 6\nPassword must be at least 6 characters");
      return false;
    }
    return true;
  };

  // Handle Signup
  const handleSignup = async () => {
    if (!validate()) return;

    // Check Firebase initialization
    if (!auth || !db) {
      Alert.alert(
        "Hitilafu / Error 🔥",
        "Firebase haijaweza kuanzishwa. Jaribu tena.\nFirebase initialization failed. Please try again."
      );
      return;
    }

    setLoading(true);
    try {
      // 1. Create Firebase Auth account
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const { user } = cred;
      const uid = user.uid;

      // 2. Set displayName
      try {
        await updateProfile(user, { displayName: ownerName.trim() });
      } catch (e) {
        console.log("⚠️ Display name not set:", e);
      }

      const now = Date.now();

      // 3. Save userInfo
      await set(ref(db, `MezaMix/${uid}/userInfo`), {
        createdAt: now,
        displayName: ownerName.trim(),
        email: email.trim(),
        phoneNumber: phoneNumber.trim(),
        isOwner: true,
        location: restaurantLocation.trim(),
        status: "active",
      });

      // 4. Add new restaurant
      const restaurantRef = push(ref(db, `MezaMix/${uid}/restaurants`));
      await set(restaurantRef, {
        createdAt: now,
        name: restaurantName.trim(),
        location: restaurantLocation.trim(),
        currency: currency.trim() || "TZS",
        status: "active",
      });

      // 5. Save session locally
      await AsyncStorage.setItem("uid", uid);
      await AsyncStorage.setItem("activeRestaurantId", restaurantRef.key);

      // 6. Success - Simple alert and auto-redirect
      Alert.alert(
        "Hongera! ✅",
        "Akaunti yako imeundwa kikamilifu!\nYour account has been created successfully.",
        [{ text: "OK", onPress: () => router.replace("/screens/home") }]
      );
    } catch (error) {
      console.error("Signup error:", error);
      let msg = "Imeshindikana kujisajili. Jaribu tena.\nFailed to sign up. Please try again.";
      
      if (error?.code === "auth/email-already-in-use") {
        msg = "Barua pepe imeshatumika 📧\nThis email is already registered";
      } else if (error?.code === "auth/invalid-email") {
        msg = "Barua pepe si sahihi ❌\nInvalid email address";
      } else if (error?.code === "auth/weak-password") {
        msg = "Nenosiri dhaifu. Tumia herufi 6+ 🔐\nWeak password. Use 6+ characters";
      } else if (error?.code === "auth/network-request-failed") {
        msg = "Hakuna mtandao. Angalia connection yako 📡\nNo internet. Check your connection";
      }
      
      Alert.alert("Hitilafu / Error ⚠️", msg);
    } finally {
      setLoading(false);
    }
  };

  const nextStep = () => {
    if (currentStep === 1) {
      if (!restaurantName.trim() || !restaurantLocation.trim()) {
        Alert.alert("Subiri! ⏸️", "Jaza taarifa za mgahawa kwanza\nComplete restaurant info first");
        return;
      }
    }
    setCurrentStep(2);
  };

  const prevStep = () => setCurrentStep(1);

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        {/* Header */}
        <LinearGradient
          colors={["#1e1b4b", "#312e81", "#4c1d95"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.header}
        >
          <View style={styles.headerContent}>
            <View>
              <Text style={styles.appTitle}>MezaMix 🍽️</Text>
              <Text style={styles.subtitle}>Sajili mgahawa wako • Create your restaurant</Text>
            </View>
            <View style={styles.stepIndicator}>
              <View style={[styles.stepDot, currentStep >= 1 && styles.stepDotActive]} />
              <View style={[styles.stepDot, currentStep >= 2 && styles.stepDotActive]} />
            </View>
          </View>
        </LinearGradient>

        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View style={{ opacity: fadeAnim }}>
            {/* Step 1: Restaurant Info */}
            {currentStep === 1 && (
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <MaterialCommunityIcons name="store" size={24} color="#8b5cf6" />
                  <Text style={styles.cardTitle}>Taarifa za Mgahawa / Restaurant</Text>
                </View>

                <Field
                  icon="storefront"
                  label="Jina la Mgahawa / Restaurant Name"
                  value={restaurantName}
                  onChangeText={setRestaurantName}
                  placeholder="e.g., Mama Ntilie Restaurant"
                />
                <Field
                  icon="map-marker"
                  label="Eneo / Location"
                  value={restaurantLocation}
                  onChangeText={setRestaurantLocation}
                  placeholder="e.g., Sinza, Dar es Salaam"
                />
                <Field
                  icon="currency-usd"
                  label="Sarafu / Currency"
                  value={currency}
                  onChangeText={setCurrency}
                  placeholder="TZS, USD, KES"
                  autoCapitalize="characters"
                  maxLength={3}
                />

                <TouchableOpacity
                  style={styles.primaryButton}
                  onPress={nextStep}
                  activeOpacity={0.8}
                >
                  <LinearGradient
                    colors={["#8b5cf6", "#7c3aed"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.primaryGradient}
                  >
                    <Text style={styles.primaryText}>Endelea / Next</Text>
                    <MaterialCommunityIcons name="arrow-right" size={20} color="#fff" />
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            )}

            {/* Step 2: Owner Info */}
            {currentStep === 2 && (
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <MaterialCommunityIcons name="account-circle" size={24} color="#8b5cf6" />
                  <Text style={styles.cardTitle}>Taarifa Zako / Your Info</Text>
                </View>

                <Field
                  icon="account"
                  label="Jina Kamili / Full Name"
                  value={ownerName}
                  onChangeText={setOwnerName}
                  placeholder="e.g., Juma Hassan"
                />
                <Field
                  icon="phone"
                  label="Namba ya Simu / Phone"
                  value={phoneNumber}
                  onChangeText={setPhoneNumber}
                  placeholder="+255 712 345 678"
                  keyboardType="phone-pad"
                />
                <Field
                  icon="email"
                  label="Barua Pepe / Email"
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  autoCapitalize="none"
                  keyboardType="email-address"
                />
                <Field
                  icon={showPassword ? "eye-off" : "eye"}
                  label="Nenosiri / Password"
                  value={password}
                  onChangeText={setPassword}
                  placeholder="••••••••"
                  secureTextEntry={!showPassword}
                  onIconPress={() => setShowPassword(!showPassword)}
                  showIconPress
                />

                <View style={styles.buttonRow}>
                  <TouchableOpacity
                    style={styles.backButton}
                    onPress={prevStep}
                    activeOpacity={0.8}
                  >
                    <MaterialCommunityIcons name="arrow-left" size={20} color="#a78bfa" />
                    <Text style={styles.backText}>Rudi / Back</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.primaryButton, { flex: 1 }]}
                    onPress={handleSignup}
                    disabled={loading}
                    activeOpacity={0.8}
                  >
                    <LinearGradient
                      colors={loading ? ["#6b7280", "#4b5563"] : ["#10b981", "#059669"]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.primaryGradient}
                    >
                      {loading ? (
                        <ActivityIndicator color="#fff" size="small" />
                      ) : (
                        <>
                          <MaterialCommunityIcons name="check-circle" size={20} color="#fff" />
                          <Text style={styles.primaryText}>Jisajili / Sign Up</Text>
                        </>
                      )}
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* Footer */}
            <View style={styles.footer}>
              <Text style={styles.footerText}>Tayari una akaunti? • Already registered?</Text>
              <TouchableOpacity onPress={() => router.replace("/auth/sign-in")}>
                <Text style={styles.footerLink}>Ingia Hapa / Sign In →</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

// Field Component
const Field = ({
  icon,
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = "default",
  secureTextEntry = false,
  autoCapitalize = "sentences",
  maxLength,
  onIconPress,
  showIconPress = false,
}) => (
  <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <View style={styles.inputRow}>
      <MaterialCommunityIcons name={icon} size={20} color="#8b5cf6" style={styles.inputIcon} />
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#6b7280"
        keyboardType={keyboardType}
        secureTextEntry={secureTextEntry}
        autoCapitalize={autoCapitalize}
        maxLength={maxLength}
      />
      {showIconPress && (
        <TouchableOpacity onPress={onIconPress} style={styles.iconButton}>
          <MaterialCommunityIcons 
            name={secureTextEntry ? "eye" : "eye-off"} 
            size={20} 
            color="#6b7280" 
          />
        </TouchableOpacity>
      )}
    </View>
  </View>
);

// Styles
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0f0f23",
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 24,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    shadowColor: "#8b5cf6",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  headerContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  appTitle: {
    color: "#fff",
    fontWeight: "900",
    fontSize: 28,
    letterSpacing: 1,
  },
  subtitle: {
    color: "#c4b5fd",
    marginTop: 4,
    fontSize: 13,
    fontWeight: "500",
  },
  stepIndicator: {
    flexDirection: "row",
    gap: 8,
  },
  stepDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "rgba(255,255,255,0.2)",
  },
  stepDotActive: {
    backgroundColor: "#10b981",
    width: 24,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: "#1a1a2e",
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(139, 92, 246, 0.2)",
    shadowColor: "#8b5cf6",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 5,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(139, 92, 246, 0.1)",
  },
  cardTitle: {
    color: "#f3f4f6",
    fontWeight: "700",
    fontSize: 18,
  },
  field: {
    marginBottom: 16,
  },
  label: {
    color: "#9ca3af",
    fontSize: 13,
    marginBottom: 8,
    fontWeight: "600",
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#111827",
    borderWidth: 1.5,
    borderColor: "rgba(139, 92, 246, 0.3)",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === "ios" ? 14 : 4,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    color: "#f3f4f6",
    fontSize: 15,
    fontWeight: "500",
  },
  iconButton: {
    padding: 4,
  },
  primaryButton: {
    marginTop: 8,
    borderRadius: 14,
    overflow: "hidden",
    shadowColor: "#8b5cf6",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  primaryGradient: {
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 10,
  },
  primaryText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 16,
    letterSpacing: 0.5,
  },
  buttonRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "rgba(167, 139, 250, 0.4)",
    backgroundColor: "rgba(167, 139, 250, 0.05)",
  },
  backText: {
    color: "#a78bfa",
    fontWeight: "700",
    fontSize: 15,
  },
  footer: {
    alignItems: "center",
    marginTop: 24,
    gap: 8,
  },
  footerText: {
    color: "#6b7280",
    fontSize: 13,
  },
  footerLink: {
    color: "#8b5cf6",
    fontWeight: "700",
    fontSize: 15,
  },
});

export default SignupScreen;