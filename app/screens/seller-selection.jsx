import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { get, ref } from "firebase/database";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { auth, db, isFirebaseReady } from "./../../config/firebaseconfig";
import { useSellerContext } from "./../../context/SellerContext";

const SellerSelectionScreen = () => {
  const router = useRouter();
  const { loginSeller } = useSellerContext();
  
  const [sellers, setSellers] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  
  const [passwordModalVisible, setPasswordModalVisible] = useState(false);
  const [selectedSeller, setSelectedSeller] = useState(null);
  const [enteredPassword, setEnteredPassword] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [isAdminLogin, setIsAdminLogin] = useState(false);

  useEffect(() => {
    if (!isFirebaseReady()) {
      Alert.alert("Hitilafu", "Firebase haijaunganishwa");
      return;
    }

    const user = auth.currentUser;
    if (!user) {
      router.replace("/auth/sign-in");
      return;
    }

    setCurrentUser(user);
    fetchData(user.uid);
  }, []);

  const fetchData = async (userId) => {
    try {
      const restaurantsRef = ref(db, `MezaMix/${userId}/restaurants`);
      const restaurantsSnapshot = await get(restaurantsRef);
      
      if (restaurantsSnapshot.exists()) {
        const restaurantsData = restaurantsSnapshot.val();
        const restaurantsArray = Object.keys(restaurantsData).map(key => ({
          id: key,
          ...restaurantsData[key]
        }));
        setRestaurants(restaurantsArray);

        const allSellers = [];
        
        for (const restaurant of restaurantsArray) {
          const sellersRef = ref(db, `MezaMix/${userId}/restaurants/${restaurant.id}/sellers`);
          const sellersSnapshot = await get(sellersRef);
          
          if (sellersSnapshot.exists()) {
            const sellersData = sellersSnapshot.val();
            const sellersArray = Object.keys(sellersData)
              .map(key => ({
                id: key,
                restaurantId: restaurant.id,
                restaurantName: restaurant.name,
                ...sellersData[key]
              }))
              .filter(seller => seller.status === "active");
            
            allSellers.push(...sellersArray);
          }
        }

        setSellers(allSellers);
      } else {
        setSellers([]);
      }
      setLoading(false);
    } catch (error) {
      console.error("Error fetching data:", error);
      setLoading(false);
    }
  };

  const handleSellerPress = (seller) => {
    setSelectedSeller(seller);
    setEnteredPassword("");
    setIsAdminLogin(false);
    setPasswordModalVisible(true);
  };

  const handleAdminPress = () => {
    setSelectedSeller(null);
    setEnteredPassword("");
    setIsAdminLogin(true);
    setPasswordModalVisible(true);
  };

  const handlePasswordSubmit = async () => {
    if (!enteredPassword.trim()) {
      Alert.alert("Hitilafu", "Tafadhali ingiza password yako");
      return;
    }

    setVerifying(true);

    try {
      if (isAdminLogin) {
        const userInfoRef = ref(db, `MezaMix/${currentUser.uid}/userInfo`);
        const snapshot = await get(userInfoRef);
        
        if (snapshot.exists()) {
          const userData = snapshot.val();
          const adminPin = userData.adminPin || "0000";
          
          if (enteredPassword.trim() === adminPin) {
            console.log("✅ Admin login successful");
            setPasswordModalVisible(false);
            router.replace("/screens/home");
          } else {
            Alert.alert("PIN Si Sahihi", "Tafadhali jaribu tena");
            setEnteredPassword("");
          }
        } else {
          if (enteredPassword.trim() === "0000") {
            console.log("✅ Admin login with default PIN");
            setPasswordModalVisible(false);
            router.replace("/screens/home");
          } else {
            Alert.alert("PIN Si Sahihi", "Tafadhali jaribu tena");
            setEnteredPassword("");
          }
        }
      } else {
        if (!selectedSeller?.restaurantId) {
          Alert.alert("Hitilafu", "Restaurant haijapangiwa");
          return;
        }

        const sellerRef = ref(db, `MezaMix/${currentUser.uid}/restaurants/${selectedSeller.restaurantId}/sellers/${selectedSeller.id}`);
        const snapshot = await get(sellerRef);
        
        if (snapshot.exists()) {
          const sellerData = snapshot.val();
          
          if (sellerData.password === enteredPassword.trim()) {
            console.log("✅ Seller login:", selectedSeller.name);
            
            // Save seller session
            const sessionSaved = await loginSeller({
              id: selectedSeller.id,
              name: selectedSeller.name,
              restaurantId: selectedSeller.restaurantId,
              restaurantName: selectedSeller.restaurantName,
              phoneNumber: selectedSeller.phoneNumber,
            });

            if (sessionSaved) {
              setPasswordModalVisible(false);
              
              router.replace({
                pathname: "/screens/menu",
                params: {
                  sellerId: selectedSeller.id,
                  sellerName: selectedSeller.name,
                  restaurantId: selectedSeller.restaurantId,
                  restaurantName: selectedSeller.restaurantName,
                }
              });
            } else {
              Alert.alert("Hitilafu", "Imeshindikana kuhifadhi session");
            }
          } else {
            Alert.alert("Password Si Sahihi", "Tafadhali jaribu tena");
            setEnteredPassword("");
          }
        } else {
          Alert.alert("Hitilafu", "Taarifa za mfanyakazi hazipatikani");
        }
      }
    } catch (error) {
      console.error("Error verifying password:", error);
      Alert.alert("Hitilafu", "Imeshindikana kuthibitisha.");
    } finally {
      setVerifying(false);
    }
  };

  const renderSellerCard = ({ item }) => (
    <TouchableOpacity
      style={styles.sellerCard}
      onPress={() => handleSellerPress(item)}
      activeOpacity={0.8}
    >
      <View style={styles.iconContainer}>
        <MaterialCommunityIcons name="account-circle" size={64} color="#FF6B35" />
      </View>
      <Text style={styles.sellerName}>{item.name}</Text>
      <View style={styles.restaurantBadge}>
        <MaterialCommunityIcons name="store" size={12} color="#7F8C8D" />
        <Text style={styles.restaurantText} numberOfLines={1}>
          {item.restaurantName || "Hakuna Restaurant"}
        </Text>
      </View>
      <View style={styles.phoneBadge}>
        <MaterialCommunityIcons name="phone" size={10} color="#7F8C8D" />
        <Text style={styles.phoneText}>{item.phoneNumber}</Text>
      </View>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#FF6B35" />
          <Text style={styles.loadingText}>Inapakia taarifa...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerInfo}>
          <Text style={styles.headerTitle}>Chagua Profile Yako</Text>
          <Text style={styles.headerSubtitle}>
            {restaurants.length > 0 
              ? `Restaurants: ${restaurants.length} | Wafanyakazi: ${sellers.length}`
              : "MezaMix Restaurant"
            }
          </Text>
        </View>
        <TouchableOpacity
          style={styles.logoutButton}
          onPress={() => {
            Alert.alert(
              "Thibitisha",
              "Unahitaji kutoka kwenye mfumo?",
              [
                { text: "Hapana", style: "cancel" },
                { 
                  text: "Ndio", 
                  onPress: () => {
                    auth.signOut();
                    router.replace("/auth/sign-in");
                  }
                }
              ]
            );
          }}
        >
          <MaterialCommunityIcons name="logout" size={20} color="#E74C3C" />
        </TouchableOpacity>
      </View>

      <View style={{ flex: 1 }}>
        {sellers.length === 0 ? (
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons name="account-off" size={64} color="#BDC3C7" />
            <Text style={styles.emptyText}>Hakuna Wafanyakazi</Text>
            <Text style={styles.emptySubtext}>
              Hakuna mfanyakazi aliyeongezwa. Ingia kama Admin.
            </Text>
          </View>
        ) : (
          <FlatList
            data={sellers}
            renderItem={renderSellerCard}
            keyExtractor={(item) => item.id}
            numColumns={2}
            contentContainerStyle={styles.gridContent}
            columnWrapperStyle={styles.gridRow}
            showsVerticalScrollIndicator={false}
          />
        )}

        <View style={styles.adminButtonContainer}>
          <TouchableOpacity
            style={styles.adminButton}
            onPress={handleAdminPress}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons name="shield-account" size={24} color="#fff" />
            <Text style={styles.adminButtonText}>Ingia kama Msimamizi</Text>
          </TouchableOpacity>
        </View>
      </View>

      <Modal
        visible={passwordModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPasswordModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              {isAdminLogin ? (
                <>
                  <MaterialCommunityIcons name="shield-account" size={48} color="#FF6B35" />
                  <Text style={styles.modalTitle}>Msimamizi</Text>
                  <Text style={styles.modalSubtitle}>Weka PIN ya Msimamizi</Text>
                </>
              ) : (
                <>
                  <MaterialCommunityIcons name="account-circle" size={48} color="#FF6B35" />
                  <Text style={styles.modalTitle}>{selectedSeller?.name}</Text>
                  <Text style={styles.modalSubtitle}>
                    {selectedSeller?.restaurantName || "Restaurant"}
                  </Text>
                  <Text style={styles.modalPhone}>{selectedSeller?.phoneNumber}</Text>
                </>
              )}
            </View>

            <View style={styles.passwordInput}>
              <MaterialCommunityIcons name="lock" size={20} color="#7F8C8D" />
              <TextInput
                style={styles.input}
                value={enteredPassword}
                onChangeText={setEnteredPassword}
                placeholder={isAdminLogin ? "Weka PIN hapa" : "Weka password hapa"}
                placeholderTextColor="#95A5A6"
                secureTextEntry
                keyboardType="number-pad"
                maxLength={isAdminLogin ? 4 : 6}
                autoFocus
                onSubmitEditing={handlePasswordSubmit}
              />
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => {
                  setPasswordModalVisible(false);
                  setEnteredPassword("");
                }}
                disabled={verifying}
              >
                <Text style={styles.cancelButtonText}>Funga</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.submitButton, verifying && styles.submitButtonDisabled]}
                onPress={handlePasswordSubmit}
                disabled={verifying}
              >
                {verifying ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <MaterialCommunityIcons name="check" size={20} color="#fff" />
                    <Text style={styles.submitButtonText}>Thibitisha</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8F9FA" },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { color: "#7F8C8D", marginTop: 12, fontSize: 14 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingVertical: 20, backgroundColor: "#FF6B35" },
  headerInfo: { flex: 1 },
  headerTitle: { fontSize: 22, fontWeight: "800", color: "#fff", marginBottom: 4 },
  headerSubtitle: { fontSize: 14, color: "rgba(255,255,255,0.9)" },
  logoutButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.2)", justifyContent: "center", alignItems: "center" },
  gridContent: { padding: 16, paddingBottom: 40 },
  gridRow: { justifyContent: "space-between", marginBottom: 16 },
  sellerCard: { width: "48%", backgroundColor: "#FFFFFF", borderRadius: 16, padding: 16, alignItems: "center", elevation: 3, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4 },
  iconContainer: { marginBottom: 12 },
  sellerName: { fontSize: 16, fontWeight: "700", color: "#2C3E50", textAlign: "center", marginBottom: 8 },
  restaurantBadge: { flexDirection: "row", alignItems: "center", backgroundColor: "#F8F9FA", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, gap: 4, marginBottom: 4 },
  restaurantText: { fontSize: 10, color: "#7F8C8D", maxWidth: 100 },
  phoneBadge: { flexDirection: "row", alignItems: "center", backgroundColor: "#F8F9FA", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, gap: 3 },
  phoneText: { fontSize: 9, color: "#7F8C8D" },
  emptyContainer: { flex: 1, justifyContent: "center", alignItems: "center", padding: 40 },
  emptyText: { color: "#2C3E50", fontSize: 18, fontWeight: "600", marginTop: 16, textAlign: "center" },
  emptySubtext: { color: "#7F8C8D", fontSize: 14, marginTop: 12, textAlign: "center", lineHeight: 20 },
  adminButtonContainer: { padding: 16, paddingBottom: 24 },
  adminButton: { flexDirection: "row", alignItems: "center", justifyContent: "center", backgroundColor: "#FF6B35", paddingVertical: 16, borderRadius: 14, gap: 10, elevation: 4, shadowColor: "#FF6B35", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8 },
  adminButtonText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", alignItems: "center", padding: 20 },
  modalContent: { backgroundColor: "#FFFFFF", borderRadius: 20, padding: 24, width: "100%", maxWidth: 400, elevation: 5, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8 },
  modalHeader: { alignItems: "center", marginBottom: 24 },
  modalTitle: { fontSize: 20, fontWeight: "700", color: "#2C3E50", marginTop: 12 },
  modalSubtitle: { fontSize: 14, color: "#7F8C8D", marginTop: 4 },
  modalPhone: { fontSize: 12, color: "#95A5A6", marginTop: 2 },
  passwordInput: { flexDirection: "row", alignItems: "center", backgroundColor: "#F8F9FA", borderWidth: 1.5, borderColor: "#E9ECEF", borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14, marginBottom: 24, gap: 10 },
  input: { flex: 1, color: "#2C3E50", fontSize: 16, fontWeight: "600", letterSpacing: 2 },
  modalActions: { flexDirection: "row", gap: 12 },
  cancelButton: { flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: "#F8F9FA", alignItems: "center", borderWidth: 1, borderColor: "#E9ECEF" },
  cancelButtonText: { color: "#7F8C8D", fontWeight: "600", fontSize: 15 },
  submitButton: { flex: 1, flexDirection: "row", paddingVertical: 14, borderRadius: 12, backgroundColor: "#FF6B35", alignItems: "center", justifyContent: "center", gap: 8 },
  submitButtonDisabled: { backgroundColor: "#BDC3C7" },
  submitButtonText: { color: "#fff", fontWeight: "700", fontSize: 15 },
});

export default SellerSelectionScreen;