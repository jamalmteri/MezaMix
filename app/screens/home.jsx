import { Feather, Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { get, onValue, ref, update } from "firebase/database";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { auth, db, isFirebaseReady } from "./../../config/firebaseconfig";

const translations = {
  sw: {
    orders: "Oda",
    sales: "Mauzo",
    tables: "Meza",
    menu: "Orodha ya Chakula",
    reports: "Ripoti",
    kitchen: "Jiko",
    drinks: "Vinywaji",
    store: "Ghala",
    createSeller: "Ongeza Mfanyakazi",
    logout: "Ondoka",
    newOrders: "Oda Mpya",
    pending: "Zinasubiri",
    completed: "Zimekamilika",
    inUse: "Zinatumika",
    free: "Wazi",
    ordersInPreparation: "Oda Zinazoandaliwa",
    viewMenu: "Ona Vyakula na Bei",
    manageDrinks: "Simamia Vinywaji",
    manageStore: "Simamia Ghala",
    poweredBy: "Inaendeshwa na",
    welcome: "Karibu",
    loading: "Inapakia...",
    noRestaurant: "Hakuna Restaurant",
  },
  en: {
    orders: "Orders",
    sales: "Sales",
    tables: "Tables",
    menu: "Menu",
    reports: "Reports",
    kitchen: "Kitchen",
    drinks: "Drinks",
    store: "Store",
    createSeller: "Create Seller",
    logout: "Logout",
    newOrders: "New Orders",
    pending: "Pending",
    completed: "Completed",
    inUse: "In Use",
    free: "Free",
    ordersInPreparation: "Orders in Preparation",
    viewMenu: "View Menu & Prices",
    manageDrinks: "Manage Drinks",
    manageStore: "Manage Store",
    poweredBy: "Powered by",
    welcome: "Welcome",
    loading: "Loading...",
    noRestaurant: "No Restaurant Found",
  },
};

const DashboardScreen = () => {
  const router = useRouter();

  const [language, setLanguage] = useState("sw");
  const [restaurantData, setRestaurantData] = useState(null);
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState(null);

  // Real data states
  const [ordersData, setOrdersData] = useState([]);
  const [pendingOrdersCount, setPendingOrdersCount] = useState(0);
  const [completedOrdersCount, setCompletedOrdersCount] = useState(0);
  const [todaySales, setTodaySales] = useState(0);
  const [totalSales, setTotalSales] = useState(0);
  const [menuItemsCount, setMenuItemsCount] = useState(0);
  const [availableMenuItems, setAvailableMenuItems] = useState(0);

  const [settingsModalVisible, setSettingsModalVisible] = useState(false);
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [updatingPin, setUpdatingPin] = useState(false);

  const t = translations[language];

  useEffect(() => {
    if (!isFirebaseReady()) {
      Alert.alert("Hitilafu", "Firebase haijaunganishwa");
      return;
    }

    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      if (!user) {
        router.replace("/auth/sign-in");
        return;
      }
      setCurrentUserId(user.uid);
      fetchUserData(user.uid);
    });

    return () => unsubscribeAuth();
  }, []);

  const fetchUserData = async (userId) => {
    try {
      const userRef = ref(db, `MezaMix/${userId}/userInfo`);
      const userSnapshot = await get(userRef);

      if (userSnapshot.exists()) {
        const userInfo = userSnapshot.val();
        setUserData(userInfo);
        await fetchRestaurantData(userId);
      } else {
        setLoading(false);
      }
    } catch (error) {
      console.error("Error fetching user data:", error);
      setLoading(false);
    }
  };

  const fetchRestaurantData = async (userId) => {
    try {
      const restaurantsRef = ref(db, `MezaMix/${userId}/restaurants`);
      const snapshot = await get(restaurantsRef);

      if (snapshot.exists()) {
        const restaurants = snapshot.val();
        const restaurantKeys = Object.keys(restaurants);

        if (restaurantKeys.length > 0) {
          const firstRestaurantKey = restaurantKeys[0];
          const restaurantInfo = restaurants[firstRestaurantKey];

          setRestaurantData({
            id: firstRestaurantKey,
            ...restaurantInfo,
          });

          const restaurantRef = ref(
            db,
            `MezaMix/${userId}/restaurants/${firstRestaurantKey}`
          );
          
          // Listen for real-time updates
          onValue(restaurantRef, (restaurantSnapshot) => {
            if (restaurantSnapshot.exists()) {
              const updatedData = {
                id: firstRestaurantKey,
                ...restaurantSnapshot.val(),
              };
              setRestaurantData(updatedData);
              
              // Update sales data from restaurant
              if (updatedData.totalSales) {
                setTotalSales(updatedData.totalSales);
              }
            }
          });

          // Fetch real data for orders and menu
          fetchOrdersData(userId, firstRestaurantKey);
          fetchMenuData(userId, firstRestaurantKey);
          fetchTodaySales(userId, firstRestaurantKey);
        }
      }
    } catch (error) {
      console.error("Error fetching restaurant:", error);
      setLoading(false);
    }
  };

  const fetchOrdersData = async (userId, restaurantId) => {
    try {
      const ordersRef = ref(db, `MezaMix/${userId}/restaurants/${restaurantId}/orders`);
      
      onValue(ordersRef, (snapshot) => {
        if (snapshot.exists()) {
          const orders = snapshot.val();
          const ordersArray = Object.keys(orders).map(key => ({
            id: key,
            ...orders[key]
          }));
          
          setOrdersData(ordersArray);
          
          // Calculate pending and completed orders
          const pendingOrders = ordersArray.filter(order => 
            !order.completed && order.status !== 'completed'
          );
          const completedOrders = ordersArray.filter(order => 
            order.completed || order.status === 'completed'
          );
          
          setPendingOrdersCount(pendingOrders.length);
          setCompletedOrdersCount(completedOrders.length);
        } else {
          setOrdersData([]);
          setPendingOrdersCount(0);
          setCompletedOrdersCount(0);
        }
      });
    } catch (error) {
      console.error("Error fetching orders:", error);
    }
  };

  const fetchMenuData = async (userId, restaurantId) => {
    try {
      const menuRef = ref(db, `MezaMix/${userId}/restaurants/${restaurantId}/menu`);
      
      onValue(menuRef, (snapshot) => {
        if (snapshot.exists()) {
          const menuData = snapshot.val();
          const menuArray = Object.keys(menuData).map(key => ({
            id: key,
            ...menuData[key]
          }));
          
          setMenuItemsCount(menuArray.length);
          
          // Count available items
          const availableItems = menuArray.filter(item => item.available !== false);
          setAvailableMenuItems(availableItems.length);
        } else {
          setMenuItemsCount(0);
          setAvailableMenuItems(0);
        }
      });
    } catch (error) {
      console.error("Error fetching menu:", error);
    }
  };

  const fetchTodaySales = async (userId, restaurantId) => {
    try {
      const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
      const dailySalesRef = ref(db, `MezaMix/${userId}/restaurants/${restaurantId}/dailySales/${today}`);
      
      onValue(dailySalesRef, (snapshot) => {
        if (snapshot.exists()) {
          const todayData = snapshot.val();
          setTodaySales(todayData.totalSales || 0);
        } else {
          setTodaySales(0);
        }
        setLoading(false);
      });
    } catch (error) {
      console.error("Error fetching today sales:", error);
      setTodaySales(0);
      setLoading(false);
    }
  };

  const formatCurrency = (amount) => {
    return `TSh ${amount?.toLocaleString() || '0'}`;
  };

  const handleLogout = () => {
    Alert.alert(
      t.logout,
      language === "sw"
        ? "Je, una uhakika unataka kuondoka?"
        : "Are you sure you want to logout?",
      [
        { text: language === "sw" ? "Hapana" : "Cancel", style: "cancel" },
        {
          text: language === "sw" ? "Ndio" : "Yes",
          onPress: async () => {
            try {
              await signOut(auth);
              router.replace("/auth/sign-in");
            } catch (error) {
              console.error("Logout error:", error);
            }
          },
          style: "destructive",
        },
      ]
    );
  };

  const toggleLanguage = () => {
    setLanguage((prev) => (prev === "sw" ? "en" : "sw"));
  };

  const handleChangePin = async () => {
    if (!currentPin.trim()) {
      Alert.alert("Oops!", "Ingiza PIN ya sasa");
      return;
    }
    if (!newPin.trim() || newPin.length !== 4) {
      Alert.alert("Oops!", "PIN mpya lazima iwe namba 4");
      return;
    }
    if (newPin !== confirmPin) {
      Alert.alert("Oops!", "PIN mpya hazilingani");
      return;
    }

    setUpdatingPin(true);

    try {
      const userRef = ref(db, `MezaMix/${currentUserId}/userInfo`);
      const snapshot = await get(userRef);

      if (snapshot.exists()) {
        const data = snapshot.val();
        const existingPin = data.adminPin || "0000";

        if (currentPin !== existingPin) {
          Alert.alert("PIN Si Sahihi", "PIN ya sasa si sahihi");
          setUpdatingPin(false);
          return;
        }

        await update(userRef, { adminPin: newPin });

        Alert.alert("Success!", "Admin PIN imebadilishwa", [
          {
            text: "Sawa",
            onPress: () => {
              setCurrentPin("");
              setNewPin("");
              setConfirmPin("");
              setSettingsModalVisible(false);
              setUserData({ ...userData, adminPin: newPin });
            },
          },
        ]);
      }
    } catch (error) {
      console.error("Error updating PIN:", error);
      Alert.alert("Hitilafu", "Imeshindikana kubadilisha PIN");
    } finally {
      setUpdatingPin(false);
    }
  };

  const menuItems = [
    {
      id: "orders",
      title: t.orders,
      subtitle: `${t.newOrders}: ${pendingOrdersCount} | ${t.completed}: ${completedOrdersCount}`,
      icon: "shopping-bag",
      iconFamily: "Feather",
      color: "#3b82f6",
      route: "/screens/adminorders",
      badge: pendingOrdersCount > 0 ? pendingOrdersCount.toString() : null,
    },
    {
      id: "sales",
      title: t.sales,
      subtitle: `${formatCurrency(todaySales)}`,
      icon: "trending-up",
      iconFamily: "Feather",
      color: "#10b981",
      route: "/screens/sales",
    },
    {
      id: "tables",
      title: t.tables,
      subtitle: `${t.inUse}: 8 | ${t.free}: 4`,
      icon: "table-chair",
      iconFamily: "MaterialCommunityIcons",
      color: "#f59e0b",
      route: "/tables",
    },
    {
      id: "menu",
      title: t.menu,
      subtitle: `${menuItemsCount} bidhaa | ${availableMenuItems} zinapatikana`,
      icon: "restaurant",
      iconFamily: "Ionicons",
      color: "#8b5cf6",
      route: "/screens/adminmenu",
    },
    {
      id: "drinks",
      title: t.drinks,
      subtitle: t.manageDrinks,
      icon: "glass-cocktail",
      iconFamily: "MaterialCommunityIcons",
      color: "#06b6d4",
      route: "/drinks",
    },
    {
      id: "store",
      title: t.store,
      subtitle: t.manageStore,
      icon: "store",
      iconFamily: "MaterialCommunityIcons",
      color: "#f43f5e",
      route: "/screens/stock",
    },
    {
      id: "reports",
      title: t.reports,
      subtitle: language === "sw" ? "Angalia takwimu" : "View analytics",
      icon: "bar-chart",
      iconFamily: "Feather",
      color: "#ec4899",
      route: "/screens/reports",
    },
    {
      id: "kitchen",
      title: t.kitchen,
      subtitle: `${pendingOrdersCount} ${t.ordersInPreparation}`,
      icon: "chef-hat",
      iconFamily: "MaterialCommunityIcons",
      color: "#ef4444",
      route: "/kitchen",
      badge: pendingOrdersCount > 0 ? pendingOrdersCount.toString() : null,
    },
  ];

  const renderIcon = (iconFamily, icon, color) => {
    const iconProps = { name: icon, size: 28, color };

    switch (iconFamily) {
      case "Feather":
        return <Feather {...iconProps} />;
      case "MaterialCommunityIcons":
        return <MaterialCommunityIcons {...iconProps} />;
      case "Ionicons":
        return <Ionicons {...iconProps} />;
      default:
        return <Feather {...iconProps} />;
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3b82f6" />
          <Text style={styles.loadingText}>{t.loading}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <TouchableOpacity
              onPress={() => router.push("/screens/seller-selection")}
              style={styles.backToSellersButton}
            >
              <MaterialCommunityIcons
                name="arrow-left"
                size={16}
                color="#6b7280"
              />
              <Text style={styles.backToSellersText}>Back to Sellers</Text>
            </TouchableOpacity>
            <Text style={styles.welcomeText}>
              {t.welcome}, {userData?.displayName || "User"}!
            </Text>
            <Text style={styles.restaurantName}>
              {restaurantData?.name || t.noRestaurant}
            </Text>
            {(restaurantData?.location || userData?.location) && (
              <View style={styles.locationBadge}>
                <Ionicons name="location" size={12} color="#6b7280" />
                <Text style={styles.locationText}>
                  {restaurantData?.location || userData?.location}
                </Text>
              </View>
            )}
          </View>
          <View style={styles.headerRight}>
            <TouchableOpacity
              onPress={toggleLanguage}
              style={styles.languageButton}
            >
              <Ionicons name="language" size={20} color="#6b7280" />
              <Text style={styles.languageButtonText}>
                {language === "sw" ? "EN" : "SW"}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleLogout}
              style={styles.logoutButton}
            >
              <Feather name="log-out" size={18} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>

        {restaurantData?.status && (
          <View style={styles.statusContainer}>
            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor:
                    restaurantData?.status === "active" ? "#d1fae5" : "#fee2e2",
                },
              ]}
            >
              <View
                style={[
                  styles.statusDot,
                  {
                    backgroundColor:
                      restaurantData?.status === "active"
                        ? "#10b981"
                        : "#ef4444",
                  },
                ]}
              />
              <Text
                style={[
                  styles.statusText,
                  {
                    color:
                      restaurantData?.status === "active"
                        ? "#065f46"
                        : "#991b1b",
                  },
                ]}
              >
                {restaurantData?.status === "active"
                  ? language === "sw"
                    ? "Inafanya Kazi"
                    : "Active"
                  : language === "sw"
                  ? "Imesimamishwa"
                  : "Inactive"}
              </Text>
            </View>
          </View>
        )}

        <View style={styles.gridContainer}>
          {menuItems.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={styles.card}
              onPress={() => router.push(item.route)}
              activeOpacity={0.7}
            >
              <View
                style={[
                  styles.iconContainer,
                  { backgroundColor: `${item.color}20` },
                ]}
              >
                {renderIcon(item.iconFamily, item.icon, item.color)}
                {item.badge && (
                  <View style={styles.cardBadge}>
                    <Text style={styles.cardBadgeText}>{item.badge}</Text>
                  </View>
                )}
              </View>
              <Text style={styles.cardTitle}>{item.title}</Text>
              <Text style={styles.cardSubtitle}>{item.subtitle}</Text>
              <View style={styles.cardArrow}>
                <Feather name="arrow-right" size={16} color={item.color} />
              </View>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.specialActionsContainer}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons
              name="account-group"
              size={24}
              color="#111827"
            />
            <Text style={styles.sectionTitle}>
              {language === "sw"
                ? "Usimamizi wa Wafanyakazi"
                : "Staff Management"}
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.specialButton, styles.createButton]}
            onPress={() => router.push("/screens/sellers")}
            activeOpacity={0.8}
          >
            <View style={styles.specialButtonContent}>
              <View style={styles.specialButtonIcon}>
                <Feather name="user-plus" size={22} color="#fff" />
              </View>
              <Text style={styles.specialButtonText}>{t.createSeller}</Text>
            </View>
            <Feather name="chevron-right" size={20} color="#fff" />
          </TouchableOpacity>
        </View>

        <View style={styles.settingsContainer}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="cog" size={24} color="#111827" />
            <Text style={styles.sectionTitle}>
              {language === "sw" ? "Mipangilio" : "Settings"}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.settingsButton}
            onPress={() => setSettingsModalVisible(true)}
            activeOpacity={0.8}
          >
            <View style={styles.settingsButtonContent}>
              <View style={styles.settingsButtonIcon}>
                <MaterialCommunityIcons
                  name="lock-reset"
                  size={22}
                  color="#f59e0b"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingsButtonText}>
                  {language === "sw"
                    ? "Badilisha Admin PIN"
                    : "Change Admin PIN"}
                </Text>
                <Text style={styles.settingsButtonSubtext}>
                  Current: {userData?.adminPin ? "••••" : "0000 (default)"}
                </Text>
              </View>
            </View>
            <MaterialCommunityIcons
              name="chevron-right"
              size={20}
              color="#6b7280"
            />
          </TouchableOpacity>
        </View>

        <View style={styles.footer}>
          <View style={styles.footerDivider} />
          <View style={styles.footerContent}>
            <Text style={styles.footerText}>{t.poweredBy}</Text>
            <Text style={styles.footerBrand}>MezaMix</Text>
          </View>
          <Text style={styles.footerVersion}>v1.0.0</Text>
        </View>
      </ScrollView>

      <Modal
        visible={settingsModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setSettingsModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>
                  {language === "sw"
                    ? "Badilisha Admin PIN"
                    : "Change Admin PIN"}
                </Text>
                <Text style={styles.modalSubtitle}>
                  {language === "sw"
                    ? "Ingiza PIN ya 4 namba"
                    : "Enter 4-digit PIN"}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setSettingsModalVisible(false)}>
                <MaterialCommunityIcons
                  name="close"
                  size={24}
                  color="#9ca3af"
                />
              </TouchableOpacity>
            </View>

            <View style={styles.pinInfoBox}>
              <MaterialCommunityIcons
                name="information"
                size={18}
                color="#3b82f6"
              />
              <Text style={styles.pinInfoText}>
                Current PIN: {userData?.adminPin || "0000 (default)"}
              </Text>
            </View>

            <View style={styles.modalField}>
              <Text style={styles.modalLabel}>
                {language === "sw" ? "PIN ya Sasa" : "Current PIN"}
              </Text>
              <View style={styles.modalInputRow}>
                <MaterialCommunityIcons
                  name="lock-check"
                  size={18}
                  color="#6b7280"
                />
                <TextInput
                  style={styles.modalInput}
                  value={currentPin}
                  onChangeText={setCurrentPin}
                  placeholder="0000"
                  placeholderTextColor="#6b7280"
                  secureTextEntry={true}
                  keyboardType="number-pad"
                  maxLength={4}
                />
              </View>
            </View>

            <View style={styles.modalField}>
              <Text style={styles.modalLabel}>
                {language === "sw" ? "PIN Mpya" : "New PIN"}
              </Text>
              <View style={styles.modalInputRow}>
                <MaterialCommunityIcons
                  name="lock-plus"
                  size={18}
                  color="#6b7280"
                />
                <TextInput
                  style={styles.modalInput}
                  value={newPin}
                  onChangeText={setNewPin}
                  placeholder="1234"
                  placeholderTextColor="#6b7280"
                  secureTextEntry={true}
                  keyboardType="number-pad"
                  maxLength={4}
                />
              </View>
            </View>

            <View style={styles.modalField}>
              <Text style={styles.modalLabel}>
                {language === "sw" ? "Thibitisha PIN" : "Confirm PIN"}
              </Text>
              <View style={styles.modalInputRow}>
                <MaterialCommunityIcons
                  name="lock-check"
                  size={18}
                  color="#6b7280"
                />
                <TextInput
                  style={styles.modalInput}
                  value={confirmPin}
                  onChangeText={setConfirmPin}
                  placeholder="1234"
                  placeholderTextColor="#6b7280"
                  secureTextEntry={true}
                  keyboardType="number-pad"
                  maxLength={4}
                />
              </View>
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => {
                  setSettingsModalVisible(false);
                  setCurrentPin("");
                  setNewPin("");
                  setConfirmPin("");
                }}
                disabled={updatingPin}
              >
                <Text style={styles.cancelButtonText}>
                  {language === "sw" ? "Ghairi" : "Cancel"}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.saveButton,
                  updatingPin && styles.saveButtonDisabled,
                ]}
                onPress={handleChangePin}
                disabled={updatingPin}
              >
                {updatingPin ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <MaterialCommunityIcons
                      name="check"
                      size={18}
                      color="#fff"
                    />
                    <Text style={styles.saveButtonText}>
                      {language === "sw" ? "Badilisha" : "Update"}
                    </Text>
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
  container: { flex: 1, backgroundColor: "#f9fafb" },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { marginTop: 12, fontSize: 14, color: "#6b7280" },
  scrollContent: { padding: 16, paddingBottom: 40 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 16,
  },
  headerLeft: { flex: 1 },
  backToSellersButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 8,
    alignSelf: "flex-start",
  },
  backToSellersText: { fontSize: 12, color: "#6b7280", fontWeight: "500" },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  welcomeText: { fontSize: 14, color: "#6b7280", marginBottom: 4 },
  restaurantName: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#111827",
    marginBottom: 6,
  },
  locationBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 2,
  },
  locationText: { fontSize: 12, color: "#6b7280" },
  languageButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#fff",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  languageButtonText: { fontSize: 12, color: "#374151", fontWeight: "600" },
  logoutButton: {
    backgroundColor: "#ef4444",
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#ef4444",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  statusContainer: { marginBottom: 20 },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontSize: 12, fontWeight: "600" },
  gridContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 24,
  },
  card: {
    width: "48%",
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
    minHeight: 140,
    position: "relative",
  },
  iconContainer: {
    width: 52,
    height: 52,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
    position: "relative",
  },
  cardBadge: {
    position: "absolute",
    top: -5,
    right: -5,
    backgroundColor: "#ef4444",
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  cardBadgeText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "bold",
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 4,
  },
  cardSubtitle: { fontSize: 11, color: "#6b7280", lineHeight: 16 },
  cardArrow: { position: "absolute", bottom: 12, right: 12 },
  specialActionsContainer: {
    marginTop: 8,
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 16,
  },
  sectionTitle: { fontSize: 18, fontWeight: "700", color: "#111827" },
  specialButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 10,
  },
  specialButtonContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  specialButtonIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  createButton: {
    backgroundColor: "#3b82f6",
    shadowColor: "#3b82f6",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  specialButtonText: { fontSize: 15, fontWeight: "600", color: "#fff" },
  settingsContainer: {
    marginTop: 8,
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  settingsButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: "#f9fafb",
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  settingsButtonContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  settingsButtonIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#fef3c7",
    justifyContent: "center",
    alignItems: "center",
  },
  settingsButtonText: { fontSize: 15, fontWeight: "600", color: "#111827" },
  settingsButtonSubtext: { fontSize: 11, color: "#6b7280", marginTop: 2 },
  footer: { marginTop: 32, alignItems: "center" },
  footerDivider: {
    width: "100%",
    height: 1,
    backgroundColor: "#e5e7eb",
    marginBottom: 16,
  },
  footerContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 4,
  },
  footerText: { fontSize: 12, color: "#9ca3af" },
  footerBrand: { fontSize: 14, fontWeight: "700", color: "#3b82f6" },
  footerVersion: { fontSize: 10, color: "#d1d5db", marginTop: 2 },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContent: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 24,
    width: "100%",
    maxWidth: 400,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 20,
  },
  modalTitle: { fontSize: 20, fontWeight: "700", color: "#111827" },
  modalSubtitle: { fontSize: 12, color: "#6b7280", marginTop: 4 },
  pinInfoBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#eff6ff",
    padding: 12,
    borderRadius: 10,
    marginBottom: 20,
    gap: 8,
  },
  pinInfoText: { flex: 1, fontSize: 12, color: "#3b82f6", fontWeight: "600" },
  modalField: { marginBottom: 16 },
  modalLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6b7280",
    marginBottom: 8,
  },
  modalInputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f9fafb",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === "ios" ? 12 : 8,
    gap: 8,
  },
  modalInput: {
    flex: 1,
    color: "#111827",
    fontSize: 16,
    fontWeight: "600",
    letterSpacing: 2,
  },
  modalActions: { flexDirection: "row", gap: 12, marginTop: 8 },
  cancelButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: "#f3f4f6",
    alignItems: "center",
  },
  cancelButtonText: { color: "#6b7280", fontWeight: "600", fontSize: 14 },
  saveButton: {
    flex: 1,
    flexDirection: "row",
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: "#10b981",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  saveButtonDisabled: { backgroundColor: "#9ca3af" },
  saveButtonText: { color: "#fff", fontWeight: "700", fontSize: 14 },
});

export default DashboardScreen;