import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Clipboard,
  FlatList,
  Modal,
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
import { get, onValue, push, ref, remove, set, update } from "firebase/database";
import { auth, db, isFirebaseReady } from "./../../config/firebaseconfig";

const SellersScreen = () => {
  const router = useRouter();
  
  // Tab state
  const [activeTab, setActiveTab] = useState("create"); // "create" or "view"
  
  // Create seller states
  const [sellerName, setSellerName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [generatedPassword, setGeneratedPassword] = useState("");
  const [loading, setLoading] = useState(false);
  
  // View sellers states
  const [sellers, setSellers] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [selectedRestaurant, setSelectedRestaurant] = useState(null);
  const [loadingSellers, setLoadingSellers] = useState(true);
  
  // Common states
  const [currentUser, setCurrentUser] = useState(null);
  
  // Modal states
  const [assignModalVisible, setAssignModalVisible] = useState(false);
  const [selectedSeller, setSelectedSeller] = useState(null);
  const [viewPasswordModal, setViewPasswordModal] = useState(false);
  const [selectedSellerPassword, setSelectedSellerPassword] = useState("");
  const [restaurantPickerVisible, setRestaurantPickerVisible] = useState(false);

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
      // Fetch restaurants
      const restaurantsRef = ref(db, `MezaMix/${userId}/restaurants`);
      const restaurantsSnapshot = await get(restaurantsRef);
      
      if (restaurantsSnapshot.exists()) {
        const restaurantsData = restaurantsSnapshot.val();
        const restaurantsArray = Object.keys(restaurantsData).map(key => ({
          id: key,
          ...restaurantsData[key]
        }));
        setRestaurants(restaurantsArray);
        
        // Set first restaurant as default
        if (restaurantsArray.length > 0) {
          setSelectedRestaurant(restaurantsArray[0]);
          // Fetch sellers for this restaurant
          fetchSellersForRestaurant(userId, restaurantsArray[0].id);
        } else {
          setLoadingSellers(false);
        }
      } else {
        setRestaurants([]);
        setLoadingSellers(false);
      }
    } catch (error) {
      console.error("Error fetching data:", error);
      setLoadingSellers(false);
    }
  };

  const fetchSellersForRestaurant = (userId, restaurantId) => {
    try {
      const sellersRef = ref(db, `MezaMix/${userId}/restaurants/${restaurantId}/sellers`);
      onValue(sellersRef, (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.val();
          const sellersArray = Object.keys(data).map(key => ({
            id: key,
            restaurantId: restaurantId,
            ...data[key]
          }));
          setSellers(sellersArray);
        } else {
          setSellers([]);
        }
        setLoadingSellers(false);
      });
    } catch (error) {
      console.error("Error fetching sellers:", error);
      setLoadingSellers(false);
    }
  };

  const handleRestaurantChange = (restaurant) => {
    setSelectedRestaurant(restaurant);
    setRestaurantPickerVisible(false);
    setLoadingSellers(true);
    fetchSellersForRestaurant(currentUser.uid, restaurant.id);
  };

  // Generate unique password (6 digits - numbers only)
  const generatePassword = () => {
    let password = "";
    for (let i = 0; i < 6; i++) {
      password += Math.floor(Math.random() * 10).toString();
    }
    console.log("Generated password:", password, "Length:", password.length);
    return password;
  };

  const handleGeneratePassword = () => {
    const password = generatePassword();
    setGeneratedPassword(password);
  };

  const copyToClipboard = (text) => {
    Clipboard.setString(text);
    Alert.alert("Imehifadhiwa", "Imenakiliwa kikamilifu");
  };

  const showPassword = (seller) => {
    setSelectedSellerPassword(seller.password);
    setViewPasswordModal(true);
  };

  const validate = () => {
    if (!sellerName.trim()) {
      Alert.alert("Hitilafu", "Andika jina la mfanyakazi");
      return false;
    }
    if (!phoneNumber.trim() || phoneNumber.length < 10) {
      Alert.alert("Hitilafu", "Weka namba sahihi ya simu");
      return false;
    }
    
    if (!selectedRestaurant) {
      Alert.alert("Hitilafu", "Chagua restaurant kwanza");
      return false;
    }
    
    // Check if phone number already exists in this restaurant
    const phoneExists = sellers.some(seller => seller.phoneNumber === phoneNumber.trim());
    if (phoneExists) {
      Alert.alert("Namba Imeshatumika", "Namba hii ya simu tayari imetumika na mfanyakazi mwingine katika restaurant hii.");
      return false;
    }
    
    if (!generatedPassword) {
      Alert.alert("Hitilafu", "Bonyeza 'Tengeneza Password' kwanza");
      return false;
    }
    return true;
  };

  const handleCreateSeller = async () => {
    if (!validate() || !currentUser || !selectedRestaurant) return;

    setLoading(true);
    try {
      const now = Date.now();
      const sellerId = `seller_${now}_${Math.random().toString(36).substr(2, 9)}`;

      // Save seller inside the restaurant
      const sellerRef = push(ref(db, `MezaMix/${currentUser.uid}/restaurants/${selectedRestaurant.id}/sellers`));
      await set(sellerRef, {
        sellerId: sellerId,
        name: sellerName.trim(),
        phoneNumber: phoneNumber.trim(),
        password: generatedPassword,
        role: "seller",
        status: "active",
        createdAt: now,
        ownerId: currentUser.uid,
        restaurantId: selectedRestaurant.id,
        restaurantName: selectedRestaurant.name
      });

      Alert.alert(
        "Imefanikiwa!",
        `${sellerName} ameongezwa kikamilifu katika ${selectedRestaurant.name}!\n\nNamba ya Simu: ${phoneNumber}\nPassword: ${generatedPassword}`,
        [
          { 
            text: "Nakili Password", 
            onPress: () => copyToClipboard(generatedPassword) 
          },
          { text: "Sawa" }
        ]
      );

      // Clear form
      setSellerName("");
      setPhoneNumber("");
      setGeneratedPassword("");

    } catch (error) {
      console.error("Create seller error:", error);
      Alert.alert("Hitilafu", "Imeshindikana kuongeza mfanyakazi");
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStatus = (seller) => {
    const newStatus = seller.status === "active" ? "inactive" : "active";
    
    Alert.alert(
      "Thibitisha",
      `Unahitaji ${newStatus === "active" ? "amshaye" : "amemsimamisha"} ${seller.name}?`,
      [
        { text: "Hapana", style: "cancel" },
        {
          text: "Ndio",
          onPress: async () => {
            try {
              await update(ref(db, `MezaMix/${currentUser.uid}/restaurants/${seller.restaurantId}/sellers/${seller.id}`), {
                status: newStatus
              });
            } catch (error) {
              console.error("Error:", error);
              Alert.alert("Hitilafu", "Imeshindikana kubadilisha hali");
            }
          }
        }
      ]
    );
  };

  const handleDeleteSeller = (seller) => {
    Alert.alert(
      "Thibitisha Ufutaji",
      `Una uhakika unataka kumfuta ${seller.name}? Kitendo hakiwezi kutenduliwa.`,
      [
        { text: "Hapana", style: "cancel" },
        {
          text: "Futa",
          style: "destructive",
          onPress: async () => {
            try {
              await remove(ref(db, `MezaMix/${currentUser.uid}/restaurants/${seller.restaurantId}/sellers/${seller.id}`));
              Alert.alert("Imefanikiwa", `${seller.name} amefutwa`);
            } catch (error) {
              console.error("Error:", error);
              Alert.alert("Hitilafu", "Imeshindikana kumfuta mfanyakazi");
            }
          }
        }
      ]
    );
  };

  const handleMoveRestaurant = (seller) => {
    setSelectedSeller(seller);
    setAssignModalVisible(true);
  };

  const moveRestaurant = async (restaurantId) => {
    try {
      const restaurant = restaurants.find(r => r.id === restaurantId);
      if (!restaurant) return;

      // Copy seller data to new restaurant
      const newSellerRef = push(ref(db, `MezaMix/${currentUser.uid}/restaurants/${restaurantId}/sellers`));
      await set(newSellerRef, {
        ...selectedSeller,
        restaurantId: restaurantId,
        restaurantName: restaurant.name,
        id: newSellerRef.key // Update ID for new location
      });

      // Remove seller from old restaurant
      await remove(ref(db, `MezaMix/${currentUser.uid}/restaurants/${selectedSeller.restaurantId}/sellers/${selectedSeller.id}`));

      setAssignModalVisible(false);
      Alert.alert("Imefanikiwa", "Mfanyakazi amehamishwa restaurant!");
    } catch (error) {
      console.error("Error:", error);
      Alert.alert("Hitilafu", "Imeshindikana kuhama restaurant");
    }
  };

  const renderSellerCard = ({ item }) => (
    <View style={styles.sellerCard}>
      <View style={styles.sellerTop}>
        <View style={styles.sellerInfo}>
          <MaterialCommunityIcons name="account-circle" size={40} color="#FF6B35" />
          <View style={styles.sellerDetails}>
            <Text style={styles.sellerName}>{item.name}</Text>
            <View style={styles.infoRow}>
              <MaterialCommunityIcons name="phone" size={12} color="#7F8C8D" />
              <Text style={styles.infoText}>{item.phoneNumber}</Text>
            </View>
            <View style={styles.infoRow}>
              <MaterialCommunityIcons name="store" size={12} color="#7F8C8D" />
              <Text style={styles.infoText}>{item.restaurantName || "Hakuna Restaurant"}</Text>
            </View>
          </View>
        </View>
        <View style={[
          styles.statusBadge,
          { backgroundColor: item.status === "active" ? "#d1fae5" : "#fee2e2" }
        ]}>
          <Text style={[
            styles.statusText,
            { color: item.status === "active" ? "#10b981" : "#ef4444" }
          ]}>
            {item.status === "active" ? "Active" : "Inactive"}
          </Text>
        </View>
      </View>

      <View style={styles.actionButtons}>
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => showPassword(item)}
        >
          <MaterialCommunityIcons name="eye" size={16} color="#FF6B35" />
          <Text style={styles.actionBtnText}>Password</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => handleMoveRestaurant(item)}
        >
          <MaterialCommunityIcons name="store-marker" size={16} color="#3498DB" />
          <Text style={styles.actionBtnText}>Hamisha</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => handleToggleStatus(item)}
        >
          <MaterialCommunityIcons 
            name={item.status === "active" ? "pause" : "play"} 
            size={16} 
            color="#F39C12" 
          />
          <Text style={styles.actionBtnText}>
            {item.status === "active" ? "Stop" : "Start"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => handleDeleteSeller(item)}
        >
          <MaterialCommunityIcons name="delete" size={16} color="#E74C3C" />
          <Text style={styles.actionBtnText}>Futa</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Usimamizi wa Wafanyakazi</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Restaurant Picker */}
      {restaurants.length > 0 && (
        <View style={styles.restaurantPickerSection}>
          <Text style={styles.restaurantPickerLabel}>Chagua Restaurant:</Text>
          <TouchableOpacity 
            style={styles.restaurantPicker}
            onPress={() => setRestaurantPickerVisible(true)}
          >
            <MaterialCommunityIcons name="store" size={20} color="#FF6B35" />
            <Text style={styles.restaurantPickerText}>
              {selectedRestaurant ? selectedRestaurant.name : "Chagua Restaurant"}
            </Text>
            <MaterialCommunityIcons name="chevron-down" size={20} color="#7F8C8D" />
          </TouchableOpacity>
        </View>
      )}

      {/* Tabs */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === "create" && styles.activeTab]}
          onPress={() => setActiveTab("create")}
        >
          <MaterialCommunityIcons 
            name="account-plus" 
            size={20} 
            color={activeTab === "create" ? "#fff" : "#BDC3C7"} 
          />
          <Text style={[styles.tabText, activeTab === "create" && styles.activeTabText]}>
            Ongeza Mpya
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, activeTab === "view" && styles.activeTab]}
          onPress={() => setActiveTab("view")}
        >
          <MaterialCommunityIcons 
            name="account-group" 
            size={20} 
            color={activeTab === "view" ? "#fff" : "#BDC3C7"} 
          />
          <Text style={[styles.tabText, activeTab === "view" && styles.activeTabText]}>
            Orodha ({sellers.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      {activeTab === "create" ? (
        // CREATE TAB
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {!selectedRestaurant ? (
            <View style={styles.noRestaurantContainer}>
              <MaterialCommunityIcons name="store-remove" size={64} color="#BDC3C7" />
              <Text style={styles.noRestaurantText}>Hakuna Restaurant</Text>
              <Text style={styles.noRestaurantSubtext}>
                Unaweza restaurant kwanza kabla ya kuongeza wafanyakazi.
              </Text>
            </View>
          ) : (
            <>
              <View style={styles.card}>
                <View style={styles.infoBox}>
                  <MaterialCommunityIcons name="information" size={18} color="#3498DB" />
                  <Text style={styles.infoText}>
                    Mfanyakazi atasajiliwa kwa jina na namba ya simu pekee. Atahifadhiwa ndani ya restaurant ya {selectedRestaurant.name}.
                  </Text>
                </View>

                <Field
                  icon="account"
                  label="Jina Kamili la Mfanyakazi"
                  value={sellerName}
                  onChangeText={setSellerName}
                  placeholder="Andika jina la mfanyakazi"
                />

                <Field
                  icon="phone"
                  label="Namba ya Simu"
                  value={phoneNumber}
                  onChangeText={setPhoneNumber}
                  placeholder="07XXXXXXXX"
                  keyboardType="phone-pad"
                />

                {/* Password Section */}
                <View style={styles.passwordSection}>
                  <Text style={styles.label}>Password ya Mfanyakazi</Text>
                  <View style={styles.passwordContainer}>
                    <View style={styles.passwordDisplay}>
                      <MaterialCommunityIcons name="lock" size={18} color="#FF6B35" />
                      <Text style={styles.passwordText}>
                        {generatedPassword || "Bonyeza button hapa chini"}
                      </Text>
                    </View>
                    {generatedPassword && (
                      <TouchableOpacity
                        onPress={() => copyToClipboard(generatedPassword)}
                        style={styles.copyButton}
                      >
                        <MaterialCommunityIcons name="content-copy" size={16} color="#7F8C8D" />
                      </TouchableOpacity>
                    )}
                  </View>
                  
                  <TouchableOpacity
                    style={styles.generateButton}
                    onPress={handleGeneratePassword}
                  >
                    <MaterialCommunityIcons name="refresh" size={18} color="#FF6B35" />
                    <Text style={styles.generateButtonText}>
                      {generatedPassword ? "Tengeneza Upya" : "Tengeneza Password"}
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.restaurantInfo}>
                  <MaterialCommunityIcons name="store-check" size={16} color="#27AE60" />
                  <Text style={styles.restaurantText}>
                    Restaurant: {selectedRestaurant.name}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={[styles.createButton, loading && styles.createButtonDisabled]}
                onPress={handleCreateSeller}
                disabled={loading || !selectedRestaurant}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <MaterialCommunityIcons name="check" size={20} color="#fff" />
                    <Text style={styles.createButtonText}>Hifadhi Mfanyakazi</Text>
                  </>
                )}
              </TouchableOpacity>
            </>
          )}
        </ScrollView>
      ) : (
        // VIEW TAB
        !selectedRestaurant ? (
          <View style={styles.noRestaurantContainer}>
            <MaterialCommunityIcons name="store-remove" size={64} color="#BDC3C7" />
            <Text style={styles.noRestaurantText}>Hakuna Restaurant</Text>
            <Text style={styles.noRestaurantSubtext}>
              Chagua restaurant kwanza kuona wafanyakazi wake.
            </Text>
          </View>
        ) : loadingSellers ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#FF6B35" />
            <Text style={styles.loadingText}>Inapakua orodha...</Text>
          </View>
        ) : sellers.length === 0 ? (
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons name="account-off" size={64} color="#BDC3C7" />
            <Text style={styles.emptyText}>Hakuna wafanyakazi katika restaurant hii</Text>
            <TouchableOpacity
              style={styles.emptyButton}
              onPress={() => setActiveTab("create")}
            >
              <Text style={styles.emptyButtonText}>Ongeza Mfanyakazi Wa Kwanza</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            data={sellers}
            renderItem={renderSellerCard}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )
      )}

      {/* Restaurant Picker Modal */}
      <Modal
        visible={restaurantPickerVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setRestaurantPickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Chagua Restaurant</Text>
              <TouchableOpacity onPress={() => setRestaurantPickerVisible(false)}>
                <MaterialCommunityIcons name="close" size={24} color="#2C3E50" />
              </TouchableOpacity>
            </View>
            <ScrollView>
              {restaurants.map((restaurant) => (
                <TouchableOpacity
                  key={restaurant.id}
                  style={styles.restaurantOption}
                  onPress={() => handleRestaurantChange(restaurant)}
                >
                  <MaterialCommunityIcons name="store" size={20} color="#FF6B35" />
                  <Text style={styles.restaurantOptionText}>{restaurant.name}</Text>
                  {selectedRestaurant?.id === restaurant.id && (
                    <MaterialCommunityIcons name="check-circle" size={20} color="#27AE60" />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Move Restaurant Modal */}
      <Modal
        visible={assignModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setAssignModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Hamisha Mfanyakazi</Text>
              <TouchableOpacity onPress={() => setAssignModalVisible(false)}>
                <MaterialCommunityIcons name="close" size={24} color="#2C3E50" />
              </TouchableOpacity>
            </View>
            <Text style={styles.moveSellerText}>
              Hamisha {selectedSeller?.name} kwenda restaurant gani?
            </Text>
            <ScrollView>
              {restaurants.filter(r => r.id !== selectedSeller?.restaurantId).map((restaurant) => (
                <TouchableOpacity
                  key={restaurant.id}
                  style={styles.restaurantOption}
                  onPress={() => moveRestaurant(restaurant.id)}
                >
                  <MaterialCommunityIcons name="store" size={20} color="#FF6B35" />
                  <Text style={styles.restaurantOptionText}>{restaurant.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* View Password Modal */}
      <Modal
        visible={viewPasswordModal}
        transparent
        animationType="fade"
        onRequestClose={() => setViewPasswordModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.passwordModalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Password ya Mfanyakazi</Text>
              <TouchableOpacity onPress={() => setViewPasswordModal(false)}>
                <MaterialCommunityIcons name="close" size={24} color="#2C3E50" />
              </TouchableOpacity>
            </View>
            <View style={styles.passwordDisplayModal}>
              <MaterialCommunityIcons name="lock" size={24} color="#FF6B35" />
              <Text style={styles.passwordTextModal}>{selectedSellerPassword}</Text>
            </View>
            <TouchableOpacity
              style={styles.copyPasswordButton}
              onPress={() => copyToClipboard(selectedSellerPassword)}
            >
              <MaterialCommunityIcons name="content-copy" size={18} color="#fff" />
              <Text style={styles.copyPasswordButtonText}>Nakili Password</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

// Field Component
const Field = ({ icon, label, value, onChangeText, placeholder, keyboardType = "default" }) => (
  <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <View style={styles.inputRow}>
      <MaterialCommunityIcons name={icon} size={18} color="#FF6B35" />
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#95A5A6"
        keyboardType={keyboardType}
      />
    </View>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8F9FA" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: "#FF6B35",
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: { fontSize: 18, fontWeight: "700", color: "#fff" },
  restaurantPickerSection: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E9ECEF",
  },
  restaurantPickerLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#2C3E50",
    marginBottom: 8,
  },
  restaurantPicker: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8F9FA",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: "#E9ECEF",
    gap: 10,
  },
  restaurantPickerText: {
    flex: 1,
    fontSize: 15,
    color: "#2C3E50",
    fontWeight: "600",
  },
  tabContainer: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    margin: 16,
    borderRadius: 12,
    padding: 4,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  tab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: 10,
    gap: 6,
  },
  activeTab: { backgroundColor: "#FF6B35" },
  tabText: { fontSize: 13, fontWeight: "600", color: "#7F8C8D" },
  activeTabText: { color: "#fff" },
  content: { padding: 20, paddingBottom: 40 },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  infoBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#EBF5FB",
    padding: 12,
    borderRadius: 10,
    marginBottom: 16,
    gap: 8,
  },
  infoText: { flex: 1, color: "#2C3E50", fontSize: 12, lineHeight: 16 },
  field: { marginBottom: 16 },
  label: { color: "#2C3E50", fontSize: 14, marginBottom: 6, fontWeight: "600" },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8F9FA",
    borderWidth: 1,
    borderColor: "#E9ECEF",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === "ios" ? 12 : 8,
    gap: 8,
  },
  input: { flex: 1, color: "#2C3E50", fontSize: 14 },
  passwordSection: { marginBottom: 16 },
  passwordContainer: { flexDirection: "row", gap: 8, marginBottom: 8 },
  passwordDisplay: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8F9FA",
    borderWidth: 1,
    borderColor: "#E9ECEF",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === "ios" ? 12 : 8,
    gap: 8,
  },
  passwordText: { flex: 1, color: "#2C3E50", fontSize: 14, fontWeight: "600", letterSpacing: 1 },
  copyButton: {
    width: 40,
    height: 40,
    backgroundColor: "#F8F9FA",
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E9ECEF",
  },
  generateButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 107, 53, 0.1)",
    borderWidth: 1,
    borderColor: "#FF6B35",
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
  },
  generateButtonText: { color: "#FF6B35", fontWeight: "600", fontSize: 14 },
  restaurantInfo: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(39, 174, 96, 0.1)",
    padding: 10,
    borderRadius: 10,
    gap: 8,
    marginTop: 4,
  },
  restaurantText: { color: "#27AE60", fontSize: 12, fontWeight: "600" },
  createButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FF6B35",
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
    elevation: 2,
    shadowColor: "#FF6B35",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  createButtonDisabled: { backgroundColor: "#BDC3C7" },
  createButtonText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  noRestaurantContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 40,
  },
  noRestaurantText: {
    fontSize: 18,
    fontWeight: "600",
    color: "#2C3E50",
    marginTop: 16,
    textAlign: "center",
  },
  noRestaurantSubtext: {
    fontSize: 14,
    color: "#7F8C8D",
    marginTop: 8,
    textAlign: "center",
    lineHeight: 20,
  },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { color: "#7F8C8D", marginTop: 8 },
  emptyContainer: { flex: 1, justifyContent: "center", alignItems: "center", padding: 40 },
  emptyText: { color: "#7F8C8D", fontSize: 16, marginTop: 16, marginBottom: 20, textAlign: "center" },
  emptyButton: {
    backgroundColor: "#FF6B35",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
  },
  emptyButtonText: { color: "#fff", fontWeight: "600" },
  listContent: { padding: 16, paddingBottom: 40 },
  sellerCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  sellerTop: { flexDirection: "row", justifyContent: "space-between", marginBottom: 12 },
  sellerInfo: { flexDirection: "row", gap: 10, flex: 1 },
  sellerDetails: { flex: 1 },
  sellerName: { fontSize: 16, fontWeight: "700", color: "#2C3E50", marginBottom: 4 },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusText: { fontSize: 10, fontWeight: "700" },
  actionButtons: { flexDirection: "row", gap: 8 },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F8F9FA",
    paddingVertical: 8,
    borderRadius: 8,
    gap: 4,
    borderWidth: 1,
    borderColor: "#E9ECEF",
  },
  actionBtnText: { fontSize: 11, color: "#2C3E50", fontWeight: "600" },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContent: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    width: "100%",
    maxHeight: "70%",
  },
  passwordModalContent: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    width: "100%",
    alignItems: "center",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
    width: "100%",
  },
  modalTitle: { fontSize: 18, fontWeight: "700", color: "#2C3E50" },
  moveSellerText: {
    fontSize: 14,
    color: "#7F8C8D",
    marginBottom: 16,
    textAlign: "center",
  },
  restaurantOption: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8F9FA",
    padding: 16,
    borderRadius: 12,
    marginBottom: 10,
    gap: 12,
  },
  restaurantOptionText: { flex: 1, color: "#2C3E50", fontSize: 15, fontWeight: "600" },
  passwordDisplayModal: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8F9FA",
    padding: 20,
    borderRadius: 12,
    marginBottom: 16,
    gap: 12,
    width: "100%",
    justifyContent: "center",
  },
  passwordTextModal: { 
    color: "#2C3E50", 
    fontSize: 18, 
    fontWeight: "700", 
    letterSpacing: 2 
  },
  copyPasswordButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FF6B35",
    paddingVertical: 12,
    borderRadius: 10,
    gap: 8,
    width: "100%",
  },
  copyPasswordButtonText: { color: "#fff", fontWeight: "600", fontSize: 14 },
});

export default SellersScreen;