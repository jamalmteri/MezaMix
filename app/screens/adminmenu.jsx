// app/screens/admin-menu.js - ADMIN MENU (UNLIMITED PUSH PER DAY)
// IMPROVED: Allow multiple pushes per day to update menu when items run out

import { useRouter } from "expo-router";
import { get, onValue, push, ref, remove, set, update } from "firebase/database";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Icon from "react-native-vector-icons/MaterialIcons";
import { auth, db } from "./../../config/firebaseconfig";

const SimplifiedMenuScreen = () => {
  const router = useRouter();
  const [menuItems, setMenuItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [restaurantData, setRestaurantData] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [businessTypeModalVisible, setBusinessTypeModalVisible] = useState(false);
  const [todayMenuStatus, setTodayMenuStatus] = useState(null);

  // Form states
  const [itemName, setItemName] = useState("");
  const [itemPrice, setItemPrice] = useState("");
  const [itemCategory, setItemCategory] = useState("main");
  const [itemDescription, setItemDescription] = useState("");
  const [prepTime, setPrepTime] = useState("15");
  const [isAvailable, setIsAvailable] = useState(true);
  const [isPopular, setIsPopular] = useState(false);
  const [dailyQuantity, setDailyQuantity] = useState("");
  const [currentStock, setCurrentStock] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [productionCost, setProductionCost] = useState("");

  const allCategories = {
    restaurant: [
      { id: "main", name: "Chakula Kikuu" },
      { id: "drinks", name: "Vinywaji" },
      { id: "snacks", name: "Vitafunio" },
      { id: "desserts", name: "Vitamu" },
    ],
    bar: [
      { id: "alcoholic", name: "Vinywaji vya Kileo" },
      { id: "soft_drinks", name: "Vinywaji Baridi" },
      { id: "cocktails", name: "Cocktails" },
      { id: "snacks", name: "Vitafunio" },
    ],
    cafe: [
      { id: "coffee", name: "Kahawa" },
      { id: "tea", name: "Chai" },
      { id: "pastries", name: "Mkate na Keki" },
      { id: "snacks", name: "Vitafunio" },
    ],
    mixed: [
      { id: "main", name: "Chakula Kikuu" },
      { id: "alcoholic", name: "Vinywaji vya Kileo" },
      { id: "soft_drinks", name: "Vinywaji Baridi" },
      { id: "snacks", name: "Vitafunio" },
      { id: "desserts", name: "Vitamu" },
    ],
  };

  const businessTypes = [
    { id: "restaurant", name: "Restaurant", icon: "restaurant", description: "Chakula na Vinywaji" },
    { id: "bar", name: "Bar", icon: "local-bar", description: "Vinywaji vya Kileo na Baridi" },
    { id: "cafe", name: "Cafe", icon: "local-cafe", description: "Kahawa, Chai na Vitafunio" },
    { id: "mixed", name: "Restaurant & Bar", icon: "restaurant-menu", description: "Chakula na Vinywaji vyote" },
  ];

  const [categories, setCategories] = useState(allCategories.restaurant);

  useEffect(() => {
    fetchRestaurantAndMenu();
  }, []);

  const fetchRestaurantAndMenu = async () => {
    try {
      const user = auth.currentUser;
      if (!user) {
        Alert.alert("Hitilafu", "Tafadhali ingia tena");
        return;
      }

      const restaurantsRef = ref(db, `MezaMix/${user.uid}/restaurants`);
      const snapshot = await get(restaurantsRef);

      if (snapshot.exists()) {
        const restaurants = snapshot.val();
        const firstKey = Object.keys(restaurants)[0];
        const restaurant = { id: firstKey, ...restaurants[firstKey] };
        setRestaurantData(restaurant);

        if (restaurant.businessType) {
          setCategories(allCategories[restaurant.businessType] || allCategories.restaurant);
        }

        await fetchMenuItems(restaurant.id);
        await checkTodayMenuStatus(restaurant.id);
      } else {
        Alert.alert("Hitilafu", "Hakuna restaurant iliyosajiliwa");
        setLoading(false);
      }
    } catch (error) {
      console.error("Error fetching restaurant:", error);
      setLoading(false);
    }
  };

  const fetchMenuItems = async (restaurantId) => {
    try {
      const user = auth.currentUser;
      const menuRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantId}/menu`);

      onValue(menuRef, (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.val();
          const itemsArray = Object.keys(data).map((key) => ({
            id: key,
            ...data[key],
          }));
          setMenuItems(itemsArray);
        } else {
          setMenuItems([]);
        }
        setLoading(false);
      });
    } catch (error) {
      console.error("Error fetching menu items:", error);
      setLoading(false);
    }
  };

  const checkTodayMenuStatus = async (restaurantId) => {
    try {
      const user = auth.currentUser;
      const today = new Date().toISOString().split("T")[0];
      const statusRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantId}/menuStatus/${today}`);

      const snapshot = await get(statusRef);
      if (snapshot.exists()) {
        setTodayMenuStatus(snapshot.val());
      } else {
        setTodayMenuStatus(null);
      }
    } catch (error) {
      console.error("Error checking today menu status:", error);
      setTodayMenuStatus(null);
    }
  };

  const updateBusinessType = async (businessType) => {
    try {
      const user = auth.currentUser;
      if (!user || !restaurantData) {
        Alert.alert("Hitilafu", "Hakuna restaurant iliyopatikana");
        return;
      }

      const restaurantRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantData.id}`);
      await update(restaurantRef, {
        businessType: businessType,
        updatedAt: new Date().toISOString(),
      });

      setRestaurantData({ ...restaurantData, businessType });
      setCategories(allCategories[businessType]);
      setBusinessTypeModalVisible(false);
      Alert.alert("Imefanikiwa", "Aina ya biashara imebadilishwa kikamilifu");
    } catch (error) {
      console.error("Error updating business type:", error);
      Alert.alert("Hitilafu", "Imeshindikana kubadilisha aina ya biashara");
    }
  };

  const resetForm = () => {
    setItemName("");
    setItemPrice("");
    setItemCategory(categories[0]?.id || "main");
    setItemDescription("");
    setPrepTime("15");
    setIsAvailable(true);
    setIsPopular(false);
    setDailyQuantity("");
    setCurrentStock("");
    setUnitCost("");
    setProductionCost("");
    setEditingItem(null);
  };

  const openAddModal = () => {
    if (!restaurantData?.businessType) {
      Alert.alert(
        "Weka Aina ya Biashara",
        "Tafadhali weka aina ya biashara yako kwanza kabla ya kuongeza bidhaa",
        [{ text: "Weka Sasa", onPress: () => setBusinessTypeModalVisible(true) }]
      );
      return;
    }
    resetForm();
    setModalVisible(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setItemName(item.name || "");
    setItemPrice(item.price?.toString() || "");
    setItemCategory(item.category || categories[0]?.id || "main");
    setItemDescription(item.description || "");
    setPrepTime(item.prepTime?.toString() || "15");
    setIsAvailable(item.available !== false);
    setIsPopular(item.popular || false);
    setDailyQuantity(item.dailyQuantity?.toString() || "");
    setCurrentStock(item.currentStock?.toString() || "");
    setUnitCost(item.unitCost?.toString() || "");
    setProductionCost(item.productionCost?.toString() || "");
    setModalVisible(true);
  };

  const calculateProfit = (itemData) => {
    const sellingPrice = Number(itemData.price) || 0;
    const costPrice = Number(itemData.unitCost) || 0;
    const prodCost = Number(itemData.productionCost) || 0;
    const quantity = Number(itemData.dailyQuantity) || 1;

    const totalCostPerUnit = costPrice + prodCost;
    const profitPerUnit = sellingPrice - totalCostPerUnit;
    const totalProfit = profitPerUnit * quantity;

    return {
      profitPerUnit: Math.max(0, profitPerUnit),
      totalProfit: Math.max(0, totalProfit),
      totalCostPerUnit: totalCostPerUnit,
    };
  };

  const validateForm = () => {
    if (!itemName.trim()) {
      Alert.alert("Hitilafu", "Weka jina la bidhaa");
      return false;
    }
    if (!itemPrice || isNaN(itemPrice) || Number(itemPrice) <= 0) {
      Alert.alert("Hitilafu", "Weka bei ya kuuzia sahihi");
      return false;
    }
    if (!unitCost || isNaN(unitCost) || Number(unitCost) < 0) {
      Alert.alert("Hitilafu", "Weka gharama ya kununua sahihi");
      return false;
    }
    if (!itemCategory) {
      Alert.alert("Hitilafu", "Chagua kategoria");
      return false;
    }
    if (dailyQuantity && (isNaN(dailyQuantity) || Number(dailyQuantity) < 0)) {
      Alert.alert("Hitilafu", "Weka idadi ya bidhaa kwa siku sahihi");
      return false;
    }
    if (productionCost && (isNaN(productionCost) || Number(productionCost) < 0)) {
      Alert.alert("Hitilafu", "Weka gharama ya uzalishaji sahihi");
      return false;
    }

    return true;
  };

  const saveMenuItem = async () => {
    if (!validateForm()) return;

    try {
      const user = auth.currentUser;
      if (!user || !restaurantData) {
        Alert.alert("Hitilafu", "Hakuna restaurant iliyopatikana");
        return;
      }

      const menuData = {
        name: itemName.trim(),
        price: Number(itemPrice),
        category: itemCategory,
        description: itemDescription.trim(),
        prepTime: Number(prepTime) || 15,
        available: isAvailable,
        popular: isPopular,
        dailyQuantity: dailyQuantity ? Number(dailyQuantity) : null,
        currentStock: currentStock ? Number(currentStock) : 0,
        unitCost: Number(unitCost),
        productionCost: Number(productionCost) || 0,
        updatedAt: new Date().toISOString(),
      };

      const profitData = calculateProfit(menuData);
      menuData.profitPerUnit = profitData.profitPerUnit;
      menuData.totalProfit = profitData.totalProfit;
      menuData.totalCostPerUnit = profitData.totalCostPerUnit;

      if (editingItem) {
        const itemRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantData.id}/menu/${editingItem.id}`);
        await update(itemRef, menuData);
        Alert.alert("Imefanikiwa", "Bidhaa imesasishwa");
      } else {
        const menuRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantData.id}/menu`);
        const newItemRef = push(menuRef);
        await set(newItemRef, {
          ...menuData,
          createdAt: new Date().toISOString(),
        });
        Alert.alert("Imefanikiwa", "Bidhaa mpya imeongezwa");
      }

      setModalVisible(false);
      resetForm();
    } catch (error) {
      console.error("Error saving menu item:", error);
      Alert.alert("Hitilafu", "Imeshindikana kuhifadhi bidhaa");
    }
  };

  /**
   * 🔄 PUSH DAILY MENU - IMPROVED VERSION (NO LIMITATIONS)
   * Allows multiple pushes per day to update menu when stock changes
   */
  const pushDailyMenu = async () => {
    try {
      const user = auth.currentUser;
      if (!user || !restaurantData) {
        Alert.alert("Hitilafu", "Hakuna restaurant iliyopatikana");
        return;
      }

      const today = new Date().toISOString().split("T")[0];
      const todayFormatted = new Date().toLocaleDateString("sw-TZ", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });

      const menuStatusRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantData.id}/menuStatus/${today}`);
      const statusSnapshot = await get(menuStatusRef);

      const itemsToPublish = menuItems.filter(
        (item) => item.available === true && item.dailyQuantity && Number(item.dailyQuantity) > 0
      );

      if (itemsToPublish.length === 0) {
        Alert.alert(
          "Taarifa",
          "Hakuna bidhaa zilizo tayari.\n\nHakikisha bidhaa zina:\n- dailyQuantity\n- available = true"
        );
        return;
      }

      let totalProfit = 0;
      let totalSales = 0;
      let totalCost = 0;

      for (const item of itemsToPublish) {
        totalProfit += Number(item.totalProfit) || 0;
        totalSales += Number(item.price) * Number(item.dailyQuantity);
        totalCost += Number(item.totalCostPerUnit || 0) * Number(item.dailyQuantity);
      }

      const costBreakdown = `\n\n💰 Projected Profit:
• Mauzo: TSh ${totalSales.toLocaleString()}
• Gharama: TSh ${totalCost.toLocaleString()}
• Faida: TSh ${totalProfit.toLocaleString()}
• Margin: ${((totalProfit / totalSales) * 100).toFixed(1)}%`;

      // CHECK IF ALREADY PUSHED - BUT ALLOW RE-PUSH WITH CONFIRMATION
      if (statusSnapshot.exists()) {
        const lastPushTime = statusSnapshot.val().pushedAt;
        const lastPushFormatted = new Date(lastPushTime).toLocaleTimeString("sw-TZ", {
          hour: "2-digit",
          minute: "2-digit",
        });

        Alert.alert(
          "🔄 Menu Tayari Imepushwa Leo",
          `📅 Tarehe: ${todayFormatted}\n` +
            `⏰ Mara ya Mwisho: ${lastPushFormatted}\n` +
            `🍽️ Bidhaa zilizopushwa: ${statusSnapshot.val().totalItems}\n\n` +
            `Una uhakika unataka ku-update na ku-push tena?\n\n` +
            `✅ Faida:\n` +
            `• Sellers watapata menu mpya\n` +
            `• Stock itasasishwa\n` +
            `• Bidhaa mpya zitaonekana\n\n` +
            `⚠️ Kumbuka: Hii itarudisha sellers menu`,
          [
            { text: "Sitisha", style: "cancel" },
            {
              text: "🔄 Update Menu",
              onPress: () => {
                Alert.alert(
                  "📤 Thibitisha Update",
                  `Bidhaa mpya: ${itemsToPublish.length}` + costBreakdown,
                  [
                    { text: "Ghairi", style: "cancel" },
                    {
                      text: "✅ Push Tena",
                      onPress: async () => {
                        await executePushMenu(today, itemsToPublish, totalProfit, totalSales, totalCost, todayFormatted, true);
                      },
                    },
                  ]
                );
              },
            },
          ]
        );
        return;
      }

      // FIRST TIME PUSH TODAY
      Alert.alert(
        "📤 Thibitisha Push Menu",
        `Una uhakika unataka ku-push menu ya leo?\n\n` +
          `📅 Tarehe: ${todayFormatted}\n` +
          `🍽️ Bidhaa: ${itemsToPublish.length}` +
          costBreakdown,
        [
          { text: "Ghairi", style: "cancel" },
          {
            text: "✅ Push Menu",
            onPress: async () => {
              await executePushMenu(today, itemsToPublish, totalProfit, totalSales, totalCost, todayFormatted, false);
            },
          },
        ]
      );
    } catch (error) {
      console.error("Error pushing daily menu:", error);
      Alert.alert("Hitilafu", "Imeshindikana ku-push menu ya siku");
    }
  };

  /**
   * 🔥 EXECUTE PUSH MENU - IMPROVED VERSION
   * Supports both first push and re-push (update)
   */
  const executePushMenu = async (today, itemsToPublish, totalProfit, totalSales, totalCost, todayFormatted, isUpdate) => {
    try {
      const user = auth.currentUser;
      const timestamp = new Date().toISOString();

      // Deduct stock from menu items
      const menuUpdates = {};
      itemsToPublish.forEach((item) => {
        const currentStock = Number(item.currentStock) || 0;
        const quantity = Number(item.dailyQuantity) || 0;
        const newStock = Math.max(0, currentStock - quantity);

        menuUpdates[`${item.id}/currentStock`] = newStock;
        menuUpdates[`${item.id}/updatedAt`] = timestamp;
      });

      if (Object.keys(menuUpdates).length > 0) {
        const menuRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantData.id}/menu`);
        await update(menuRef, menuUpdates);
      }

      // Create sellersMenu with ALL cost data
      const dailyMenuItems = {};
      itemsToPublish.forEach((item) => {
        dailyMenuItems[item.id] = {
          id: item.id,
          name: item.name,
          category: item.category,
          price: item.price,
          dailyQuantity: item.dailyQuantity,
          
          // Include cost data for backend profit calculation
          unitCost: item.unitCost || 0,
          productionCost: item.productionCost || 0,
          totalCostPerUnit: item.totalCostPerUnit || 0,
          profitPerUnit: item.profitPerUnit || 0,
          
          description: item.description || "",
          prepTime: item.prepTime || 15,
          available: true,
          currentStock: item.dailyQuantity,
          pushedAt: timestamp,
        };
      });

      // Save to dailyMenus
      const dailyMenuRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantData.id}/dailyMenus/${today}`);
      await set(dailyMenuRef, {
        items: dailyMenuItems,
        summary: {
          totalItems: itemsToPublish.length,
          projectedProfit: totalProfit,
          projectedSales: totalSales,
          projectedCost: totalCost,
          date: today,
          pushedAt: timestamp,
          isUpdate: isUpdate,
          pushCount: isUpdate ? (todayMenuStatus?.pushCount || 1) + 1 : 1,
        },
      });

      // Save to sellersMenu
      const sellersMenuRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantData.id}/sellersMenu/${today}`);
      await set(sellersMenuRef, dailyMenuItems);

      // Update menu status with push count
      const menuStatusRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantData.id}/menuStatus/${today}`);
      await set(menuStatusRef, {
        pushed: true,
        pushedAt: timestamp,
        totalItems: itemsToPublish.length,
        pushCount: isUpdate ? (todayMenuStatus?.pushCount || 1) + 1 : 1,
        lastUpdate: isUpdate ? timestamp : null,
      });

      await checkTodayMenuStatus(restaurantData.id);

      const costAnalysis = `\n\n💰 Projected Profit:
• Gharama: TSh ${totalCost.toLocaleString()}
• Faida: TSh ${totalProfit.toLocaleString()}
• Margin: ${((totalProfit / totalSales) * 100).toFixed(1)}%`;

      const updateMessage = isUpdate 
        ? `\n\n🔄 Menu imesasishwa (Push #${(todayMenuStatus?.pushCount || 1) + 1} leo)\n✅ Sellers watapata menu mpya!`
        : `\n\n✔️ Menu iko kwenye seller interface!`;

      Alert.alert(
        isUpdate ? "✅ Menu Imesasishwa!" : "✅ Menu Imepushwa!",
        `📅 Tarehe: ${todayFormatted}\n` +
          `🍽️ Bidhaa: ${itemsToPublish.length}\n` +
          `💰 Projected Sales: TSh ${totalSales.toLocaleString()}` +
          costAnalysis +
          updateMessage +
          `\n\nℹ️ Actual profit itaonekana baada ya mauzo.`,
        [{ text: "Sawa" }]
      );
    } catch (error) {
      console.error("Error executing push menu:", error);
      Alert.alert("Hitilafu", "Imeshindikana ku-push menu.");
    }
  };

  const deleteMenuItem = (item) => {
    Alert.alert("Thibitisha Ufutaji", `Una uhakika unataka kufuta "${item.name}"?`, [
      { text: "Ghairi", style: "cancel" },
      {
        text: "Futa",
        style: "destructive",
        onPress: async () => {
          try {
            const user = auth.currentUser;
            const itemRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantData.id}/menu/${item.id}`);
            await remove(itemRef);
            Alert.alert("Imefutwa", "Bidhaa imefutwa kikamilifu");
          } catch (error) {
            console.error("Error deleting item:", error);
            Alert.alert("Hitilafu", "Imeshindikana kufuta bidhaa");
          }
        },
      },
    ]);
  };

  const toggleItemAvailability = async (item) => {
    try {
      const user = auth.currentUser;
      const itemRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantData.id}/menu/${item.id}`);
      await update(itemRef, {
        available: !item.available,
        updatedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error("Error updating availability:", error);
      Alert.alert("Hitilafu", "Imeshindikana kubadilisha hali");
    }
  };

  const updateStock = async (item, newStock) => {
    try {
      const user = auth.currentUser;
      const itemRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantData.id}/menu/${item.id}`);
      await update(itemRef, {
        currentStock: Number(newStock),
        updatedAt: new Date().toISOString(),
      });
      Alert.alert("Imefanikiwa", "Hisa imesasishwa");
    } catch (error) {
      console.error("Error updating stock:", error);
      Alert.alert("Hitilafu", "Imeshindikana kusasisha hisa");
    }
  };

  const getCategoryName = (categoryId) => {
    const category = categories.find((cat) => cat.id === categoryId);
    return category ? category.name : "Mengine";
  };

  const formatCurrency = (amount) => {
    return `TSh ${amount?.toLocaleString() || "0"}`;
  };

  const handleGoBack = () => {
    try {
      router.replace("/screens/home");
    } catch (error) {
      console.error("Error navigating back:", error);
      Alert.alert("Hitilafu", "Imeshindikana kurudi nyuma");
    }
  };

  const renderStockInfo = (item) => {
    if (!item.dailyQuantity && !item.currentStock) return null;

    return (
      <View style={styles.stockInfo}>
        {item.dailyQuantity && (
          <View style={styles.stockItem}>
            <Icon name="event" size={12} color="#3498DB" />
            <Text style={styles.stockText}>Kiasi cha siku: {item.dailyQuantity}</Text>
          </View>
        )}
        {item.currentStock !== null && (
          <View style={styles.stockItem}>
            <Icon name="inventory" size={12} color={item.currentStock > 0 ? "#27AE60" : "#E74C3C"} />
            <Text style={[styles.stockText, { color: item.currentStock > 0 ? "#27AE60" : "#E74C3C" }]}>
              Hisa: {item.currentStock}
            </Text>
          </View>
        )}
      </View>
    );
  };

  const renderProfitInfo = (item) => {
    if (!item.profitPerUnit && !item.totalProfit) return null;

    return (
      <View style={styles.profitInfo}>
        {item.totalCostPerUnit !== null && (
          <View style={styles.costBadge}>
            <Icon name="shopping-cart" size={12} color="#E74C3C" />
            <Text style={styles.costText}>Gharama: {formatCurrency(item.totalCostPerUnit)}/pc</Text>
          </View>
        )}
        {item.profitPerUnit !== null && (
          <View style={styles.profitBadge}>
            <Icon name="trending-up" size={12} color="#27AE60" />
            <Text style={styles.profitText}>Faida: {formatCurrency(item.profitPerUnit)}/pc</Text>
          </View>
        )}
        {item.totalProfit !== null && item.dailyQuantity && (
          <View style={styles.profitBadge}>
            <Icon name="account-balance-wallet" size={12} color="#F39C12" />
            <Text style={styles.profitText}>Jumla: {formatCurrency(item.totalProfit)}</Text>
          </View>
        )}
      </View>
    );
  };

  const renderMenuItem = ({ item }) => (
    <View style={styles.menuItemCard}>
      <View style={styles.itemHeader}>
        <View style={styles.itemInfo}>
          <Text style={styles.itemName}>{item.name}</Text>
          <Text style={styles.itemDescription} numberOfLines={2}>
            {item.description || "Hakuna maelezo"}
          </Text>
          <View style={styles.itemMeta}>
            <Text style={styles.itemPrice}>{formatCurrency(item.price)}</Text>
            <Text style={styles.itemCategory}>{getCategoryName(item.category)}</Text>
            <Text style={styles.prepTime}>{item.prepTime || 15} min</Text>
          </View>
          {renderStockInfo(item)}
          {renderProfitInfo(item)}
        </View>

        <View style={styles.itemStatus}>
          {item.popular && (
            <View style={styles.popularBadge}>
              <Icon name="star" size={12} color="#FFFFFF" />
            </View>
          )}
          <View style={[styles.availabilityBadge, { backgroundColor: item.available ? "#27AE60" : "#E74C3C" }]}>
            <Text style={styles.availabilityText}>{item.available ? "Inapatikana" : "Haipatikani"}</Text>
          </View>
        </View>
      </View>

      <View style={styles.itemActions}>
        {item.currentStock !== null && (
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => {
              Alert.prompt(
                "Sasisha Hisa",
                `Weka hisa mpya ya "${item.name}":`,
                [
                  { text: "Ghairi", style: "cancel" },
                  {
                    text: "Sasisha",
                    onPress: (newStock) => {
                      if (newStock && !isNaN(newStock) && Number(newStock) >= 0) {
                        updateStock(item, newStock);
                      } else {
                        Alert.alert("Hitilafu", "Tafadhali weka namba sahihi");
                      }
                    },
                  },
                ],
                "plain-text",
                item.currentStock?.toString() || "0"
              );
            }}
          >
            <Icon name="inventory" size={18} color="#9B59B6" />
            <Text style={styles.actionText}>Hisa</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity style={styles.actionButton} onPress={() => toggleItemAvailability(item)}>
          <Icon name={item.available ? "pause" : "play-arrow"} size={18} color={item.available ? "#F39C12" : "#27AE60"} />
          <Text style={styles.actionText}>{item.available ? "Stop" : "Start"}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionButton} onPress={() => openEditModal(item)}>
          <Icon name="edit" size={18} color="#3498DB" />
          <Text style={styles.actionText}>Badilisha</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionButton} onPress={() => deleteMenuItem(item)}>
          <Icon name="delete" size={18} color="#E74C3C" />
          <Text style={styles.actionText}>Futa</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#FF6B35" />
          <Text style={styles.loadingText}>Inapakia menu...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const totalPotentialProfit = menuItems.reduce((sum, item) => {
    if (item.available && item.dailyQuantity && Number(item.dailyQuantity) > 0) {
      return sum + (Number(item.totalProfit) || 0);
    }
    return sum;
  }, 0);

  // Format push status message
  const getPushStatusMessage = () => {
    if (!todayMenuStatus) return "Push Menu ya Siku";
    
    const pushCount = todayMenuStatus.pushCount || 1;
    const lastPushTime = new Date(todayMenuStatus.pushedAt).toLocaleTimeString("sw-TZ", {
      hour: "2-digit",
      minute: "2-digit",
    });
    
    return pushCount > 1 
      ? `✓ Updated ${pushCount}x (${lastPushTime})`
      : `✓ Pushed (${lastPushTime})`;
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={handleGoBack}>
          <Icon name="arrow-back" size={24} color="#FFFFFF" />
          <Text style={styles.backButtonText}>Rudi</Text>
        </TouchableOpacity>

        <View style={styles.headerLeft}>
          <Text style={styles.headerTitle}>Usimamizi wa Menu</Text>
          <Text style={styles.headerSubtitle}>{restaurantData?.name || "Restaurant"}</Text>
          {restaurantData?.businessType && (
            <Text style={styles.businessTypeTag}>
              {businessTypes.find((bt) => bt.id === restaurantData.businessType)?.name}
            </Text>
          )}
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.settingsButton} onPress={() => setBusinessTypeModalVisible(true)}>
            <Icon name="settings" size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.addButton} onPress={openAddModal}>
            <Icon name="add" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.statsContainer}>
        <View style={styles.statItem}>
          <Text style={styles.statNumber}>{menuItems.length}</Text>
          <Text style={styles.statLabel}>Jumla ya Bidhaa</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statNumber}>{menuItems.filter((item) => item.available).length}</Text>
          <Text style={styles.statLabel}>Inapatikana</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statNumber}>{menuItems.filter((item) => item.dailyQuantity).length}</Text>
          <Text style={styles.statLabel}>Zina Kiasi</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={[styles.statNumber, { fontSize: 12 }]}>{formatCurrency(totalPotentialProfit)}</Text>
          <Text style={styles.statLabel}>Projected Profit</Text>
        </View>
      </View>

      <View style={styles.quickActions}>
        <TouchableOpacity style={styles.quickActionButton} onPress={openAddModal}>
          <Icon name="add-circle" size={18} color="#FF6B35" />
          <Text style={styles.quickActionText}>Ongeza Bidhaa</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.quickActionButton, styles.pushButton, todayMenuStatus && styles.pushButtonPushed]}
          onPress={pushDailyMenu}
        >
          <Icon name={todayMenuStatus ? "refresh" : "send"} size={18} color="#FFFFFF" />
          <Text style={[styles.quickActionText, styles.pushButtonText]} numberOfLines={1} adjustsFontSizeToFit>
            {getPushStatusMessage()}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.quickActionButton} onPress={() => router.push("/screens/stock")}>
          <Icon name="inventory" size={18} color="#9B59B6" />
          <Text style={styles.quickActionText}>Stock</Text>
        </TouchableOpacity>
      </View>

      {menuItems.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Icon name="restaurant-menu" size={64} color="#BDC3C7" />
          <Text style={styles.emptyTitle}>Hakuna Bidhaa kwenye Menu</Text>
          <Text style={styles.emptySubtitle}>Bonyeza button ya "+" ili kuongeza bidhaa za kwanza kwenye menu yako</Text>
          <TouchableOpacity style={styles.emptyButton} onPress={openAddModal}>
            <Text style={styles.emptyButtonText}>Ongeza Bidhaa ya Kwanza</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={menuItems}
          renderItem={renderMenuItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Business Type Modal - SAME AS ORIGINAL */}
      <Modal
        visible={businessTypeModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setBusinessTypeModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.businessTypeModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Chagua Aina ya Biashara</Text>
              <TouchableOpacity onPress={() => setBusinessTypeModalVisible(false)}>
                <Icon name="close" size={24} color="#2C3E50" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.businessTypeList}>
              <Text style={styles.businessTypeSubtitle}>
                Chagua aina ya biashara yako ili kupata kategoria sahihi za menu
              </Text>
              {businessTypes.map((type) => (
                <TouchableOpacity
                  key={type.id}
                  style={[
                    styles.businessTypeCard,
                    restaurantData?.businessType === type.id && styles.businessTypeCardActive,
                  ]}
                  onPress={() => updateBusinessType(type.id)}
                >
                  <View style={styles.businessTypeIcon}>
                    <Icon
                      name={type.icon}
                      size={32}
                      color={restaurantData?.businessType === type.id ? "#FF6B35" : "#7F8C8D"}
                    />
                  </View>
                  <View style={styles.businessTypeInfo}>
                    <Text style={styles.businessTypeName}>{type.name}</Text>
                    <Text style={styles.businessTypeDescription}>{type.description}</Text>
                  </View>
                  {restaurantData?.businessType === type.id && <Icon name="check-circle" size={24} color="#FF6B35" />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Add/Edit Modal - KEEPING THE SAME AS ORIGINAL (TOO LONG) */}
      <Modal visible={modalVisible} animationType="slide" transparent={true} onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingItem ? "Badilisha Bidhaa" : "Ongeza Bidhaa Mpya"}</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Icon name="close" size={24} color="#2C3E50" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <View style={styles.formGroup}>
                <Text style={styles.label}>Kategoria *</Text>
                <View style={styles.categoryButtons}>
                  {categories.map((category) => (
                    <TouchableOpacity
                      key={category.id}
                      style={[styles.categoryButton, itemCategory === category.id && styles.categoryButtonActive]}
                      onPress={() => setItemCategory(category.id)}
                    >
                      <Text
                        style={[
                          styles.categoryButtonText,
                          itemCategory === category.id && styles.categoryButtonTextActive,
                        ]}
                      >
                        {category.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Jina la Bidhaa *</Text>
                <TextInput
                  style={styles.input}
                  value={itemName}
                  onChangeText={setItemName}
                  placeholder="Weka jina la bidhaa..."
                  placeholderTextColor="#95A5A6"
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Bei ya Kuuzia *</Text>
                <TextInput
                  style={styles.input}
                  value={itemPrice}
                  onChangeText={setItemPrice}
                  placeholder="Mf. 8000"
                  placeholderTextColor="#95A5A6"
                  keyboardType="numeric"
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Gharama ya Kununua *</Text>
                <TextInput
                  style={styles.input}
                  value={unitCost}
                  onChangeText={setUnitCost}
                  placeholder="Mf. 3000"
                  placeholderTextColor="#95A5A6"
                  keyboardType="numeric"
                />
                <Text style={styles.helperText}>Bei unayonunua bidhaa hii</Text>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Gharama ya Uzalishaji (kwa sahani)</Text>
                <TextInput
                  style={styles.input}
                  value={productionCost}
                  onChangeText={setProductionCost}
                  placeholder="Mf. 500"
                  placeholderTextColor="#95A5A6"
                  keyboardType="numeric"
                />
                <Text style={styles.helperText}>Gharama za ziada: umeme, mafuta, maji (kwa sahani moja)</Text>
              </View>

              {itemPrice && unitCost && (
                <View style={styles.profitPreview}>
                  <Text style={styles.profitPreviewTitle}>💰 Uchambuzi wa Faida:</Text>
                  <View style={styles.profitPreviewRow}>
                    <Text style={styles.profitPreviewLabel}>Bei ya Kuuzia:</Text>
                    <Text style={styles.profitPreviewValue}>{formatCurrency(itemPrice)}</Text>
                  </View>
                  <View style={styles.profitPreviewRow}>
                    <Text style={styles.profitPreviewLabel}>Gharama ya Kununua:</Text>
                    <Text style={[styles.profitPreviewValue, { color: "#E74C3C" }]}>-{formatCurrency(unitCost)}</Text>
                  </View>
                  {productionCost && Number(productionCost) > 0 && (
                    <View style={styles.profitPreviewRow}>
                      <Text style={styles.profitPreviewLabel}>Gharama ya Uzalishaji:</Text>
                      <Text style={[styles.profitPreviewValue, { color: "#E74C3C" }]}>-{formatCurrency(productionCost)}</Text>
                    </View>
                  )}
                  <View style={[styles.profitPreviewRow, styles.profitPreviewTotal]}>
                    <Text style={styles.profitPreviewLabel}>Faida kwa Sahani:</Text>
                    <Text style={[styles.profitPreviewValue, { color: "#27AE60", fontWeight: "bold" }]}>
                      {formatCurrency(Number(itemPrice) - Number(unitCost) - (Number(productionCost) || 0))}
                    </Text>
                  </View>
                </View>
              )}

              <View style={styles.stockSection}>
                <Text style={styles.sectionTitle}>Mipangilio ya Siku</Text>

                <View style={styles.stockRow}>
                  <View style={[styles.formGroup, { flex: 1, marginRight: 8 }]}>
                    <Text style={styles.label}>Kiasi cha Siku *</Text>
                    <TextInput
                      style={styles.input}
                      value={dailyQuantity}
                      onChangeText={setDailyQuantity}
                      placeholder="Mf. 50"
                      placeholderTextColor="#95A5A6"
                      keyboardType="numeric"
                    />
                    <Text style={styles.helperText}>Idadi ya sahani</Text>
                  </View>

                  <View style={[styles.formGroup, { flex: 1, marginLeft: 8 }]}>
                    <Text style={styles.label}>Hisa ya Sasa</Text>
                    <TextInput
                      style={styles.input}
                      value={currentStock}
                      onChangeText={setCurrentStock}
                      placeholder="Mf. 25"
                      placeholderTextColor="#95A5A6"
                      keyboardType="numeric"
                    />
                    <Text style={styles.helperText}>Sahani zilizobaki</Text>
                  </View>
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Maelezo</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  value={itemDescription}
                  onChangeText={setItemDescription}
                  placeholder="Maelezo ya bidhaa..."
                  placeholderTextColor="#95A5A6"
                  multiline
                  numberOfLines={3}
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Muda wa Kutayarisha (dakika)</Text>
                <TextInput
                  style={styles.input}
                  value={prepTime}
                  onChangeText={setPrepTime}
                  placeholder="15"
                  placeholderTextColor="#95A5A6"
                  keyboardType="numeric"
                />
              </View>

              <View style={styles.toggleGroup}>
                <TouchableOpacity style={styles.toggleItem} onPress={() => setIsAvailable(!isAvailable)}>
                  <View style={styles.toggleInfo}>
                    <Icon name={isAvailable ? "check-circle" : "cancel"} size={20} color={isAvailable ? "#27AE60" : "#E74C3C"} />
                    <Text style={styles.toggleLabel}>Inapatikana</Text>
                  </View>
                  <View style={[styles.toggleSwitch, isAvailable && styles.toggleSwitchActive]}>
                    <View style={[styles.toggleKnob, isAvailable && styles.toggleKnobActive]} />
                  </View>
                </TouchableOpacity>

                <TouchableOpacity style={styles.toggleItem} onPress={() => setIsPopular(!isPopular)}>
                  <View style={styles.toggleInfo}>
                    <Icon name={isPopular ? "star" : "star-border"} size={20} color={isPopular ? "#F39C12" : "#BDC3C7"} />
                    <Text style={styles.toggleLabel}>Bidhaa Maarufu</Text>
                  </View>
                  <View style={[styles.toggleSwitch, isPopular && styles.toggleSwitchActive]}>
                    <View style={[styles.toggleKnob, isPopular && styles.toggleKnobActive]} />
                  </View>
                </TouchableOpacity>
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelButton} onPress={() => setModalVisible(false)}>
                <Text style={styles.cancelButtonText}>Ghairi</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.saveButton} onPress={saveMenuItem}>
                <Icon name="save" size={20} color="#FFFFFF" />
                <Text style={styles.saveButtonText}>{editingItem ? "Hifadhi Mabadiliko" : "Hifadhi Bidhaa"}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

// STYLES - Same as original
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8F9FA" },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { marginTop: 12, color: "#7F8C8D", fontSize: 14 },
  header: {
    backgroundColor: "#FF6B35",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 16,
    elevation: 4,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.2)",
    marginRight: 12,
  },
  backButtonText: { color: "#FFFFFF", fontSize: 14, fontWeight: "500", marginLeft: 4 },
  headerLeft: { flex: 1 },
  headerTitle: { fontSize: 18, fontWeight: "bold", color: "#FFFFFF", marginBottom: 2 },
  headerSubtitle: { fontSize: 12, color: "rgba(255,255,255,0.9)" },
  businessTypeTag: { fontSize: 10, color: "rgba(255,255,255,0.8)", marginTop: 4, fontStyle: "italic" },
  headerActions: { flexDirection: "row", gap: 8 },
  settingsButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  statsContainer: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    padding: 16,
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
    elevation: 2,
  },
  statItem: { flex: 1, alignItems: "center" },
  statNumber: { fontSize: 14, fontWeight: "bold", color: "#2C3E50", marginBottom: 4 },
  statLabel: { fontSize: 11, color: "#7F8C8D", textAlign: "center" },
  quickActions: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#FFFFFF",
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 12,
    elevation: 1,
  },
  quickActionButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: "#F8F9FA",
    marginHorizontal: 4,
  },
  pushButton: { backgroundColor: "#27AE60" },
  pushButtonPushed: { backgroundColor: "#3498DB" },
  quickActionText: { fontSize: 11, fontWeight: "500", color: "#2C3E50", marginLeft: 6 },
  pushButtonText: { color: "#FFFFFF" },
  listContent: { padding: 16, paddingBottom: 20 },
  menuItemCard: { backgroundColor: "#FFFFFF", borderRadius: 12, padding: 16, marginBottom: 12, elevation: 2 },
  itemHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: 12 },
  itemInfo: { flex: 1 },
  itemName: { fontSize: 16, fontWeight: "bold", color: "#2C3E50", marginBottom: 4 },
  itemDescription: { fontSize: 12, color: "#7F8C8D", marginBottom: 8, lineHeight: 16 },
  itemMeta: { flexDirection: "row", gap: 12, marginBottom: 6 },
  itemPrice: { fontSize: 14, fontWeight: "bold", color: "#27AE60" },
  itemCategory: {
    fontSize: 12,
    color: "#FF6B35",
    backgroundColor: "rgba(255, 107, 53, 0.1)",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  prepTime: { fontSize: 12, color: "#7F8C8D" },
  stockInfo: { flexDirection: "row", gap: 12, marginTop: 6, alignItems: "center" },
  stockItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  stockText: { fontSize: 11, color: "#3498DB" },
  profitInfo: { flexDirection: "row", gap: 8, marginTop: 6, alignItems: "center", flexWrap: "wrap" },
  profitBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#E8F8F5",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  profitText: { fontSize: 10, color: "#27AE60", fontWeight: "600" },
  costBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#FFEBEE",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  costText: { fontSize: 10, color: "#E74C3C", fontWeight: "600" },
  itemStatus: { alignItems: "flex-end", gap: 8 },
  popularBadge: {
    backgroundColor: "#F39C12",
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  availabilityBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  availabilityText: { color: "#FFFFFF", fontSize: 10, fontWeight: "bold" },
  itemActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#E9ECEF",
    paddingTop: 12,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: "#F8F9FA",
    gap: 4,
  },
  actionText: { fontSize: 12, fontWeight: "500" },
  emptyContainer: { flex: 1, justifyContent: "center", alignItems: "center", padding: 40 },
  emptyTitle: { fontSize: 18, fontWeight: "600", color: "#2C3E50", marginTop: 16, textAlign: "center" },
  emptySubtitle: { fontSize: 14, color: "#7F8C8D", marginTop: 8, textAlign: "center", lineHeight: 20 },
  emptyButton: { backgroundColor: "#FF6B35", paddingHorizontal: 24, paddingVertical: 12, borderRadius: 8, marginTop: 12, width: "100%", alignItems: "center" },
  emptyButtonText: { color: "#FFFFFF", fontWeight: "600" },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", padding: 20 },
  modalContent: { backgroundColor: "#FFFFFF", borderRadius: 16, maxHeight: "85%" },
  businessTypeModal: { backgroundColor: "#FFFFFF", borderRadius: 16, maxHeight: "70%" },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E9ECEF",
  },
  modalTitle: { fontSize: 18, fontWeight: "bold", color: "#2C3E50" },
  modalBody: { padding: 20 },
  modalActions: { flexDirection: "row", padding: 20, borderTopWidth: 1, borderTopColor: "#E9ECEF", gap: 12 },
  businessTypeList: { padding: 20 },
  businessTypeSubtitle: { fontSize: 14, color: "#7F8C8D", marginBottom: 20, textAlign: "center", lineHeight: 20 },
  businessTypeCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 12,
    backgroundColor: "#F8F9FA",
    marginBottom: 12,
    borderWidth: 2,
    borderColor: "transparent",
  },
  businessTypeCardActive: { backgroundColor: "rgba(255, 107, 53, 0.05)", borderColor: "#FF6B35" },
  businessTypeIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
  },
  businessTypeInfo: { flex: 1 },
  businessTypeName: { fontSize: 16, fontWeight: "bold", color: "#2C3E50", marginBottom: 4 },
  businessTypeDescription: { fontSize: 12, color: "#7F8C8D" },
  formGroup: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: "600", color: "#2C3E50", marginBottom: 6 },
  input: {
    backgroundColor: "#F8F9FA",
    borderWidth: 1,
    borderColor: "#E9ECEF",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: "#2C3E50",
  },
  textArea: { minHeight: 80, textAlignVertical: "top" },
  stockSection: { marginBottom: 16, padding: 12, backgroundColor: "#F8F9FA", borderRadius: 8 },
  sectionTitle: { fontSize: 15, fontWeight: "600", color: "#2C3E50", marginBottom: 8 },
  helperText: { fontSize: 12, color: "#7F8C8D", marginTop: 4 },
  stockRow: { flexDirection: "row" },
  categoryButtons: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  categoryButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: "#F8F9FA",
    borderWidth: 1,
    borderColor: "#E9ECEF",
  },
  categoryButtonActive: { backgroundColor: "#FF6B35", borderColor: "#FF6B35" },
  categoryButtonText: { fontSize: 12, fontWeight: "500", color: "#2C3E50" },
  categoryButtonTextActive: { color: "#FFFFFF" },
  profitPreview: {
    backgroundColor: "#E8F8F5",
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#27AE60",
  },
  profitPreviewTitle: { fontSize: 14, fontWeight: "600", color: "#27AE60", marginBottom: 8 },
  profitPreviewRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  profitPreviewLabel: { fontSize: 13, color: "#2C3E50" },
  profitPreviewValue: { fontSize: 13, fontWeight: "600", color: "#2C3E50" },
  profitPreviewTotal: { marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: "#27AE60" },
  toggleGroup: { gap: 12 },
  toggleItem: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 8 },
  toggleInfo: { flexDirection: "row", alignItems: "center", gap: 8 },
  toggleLabel: { fontSize: 14, color: "#2C3E50", fontWeight: "500" },
  toggleSwitch: { width: 44, height: 24, borderRadius: 12, backgroundColor: "#BDC3C7", padding: 2, justifyContent: "center" },
  toggleSwitchActive: { backgroundColor: "#FF6B35" },
  toggleKnob: { width: 20, height: 20, borderRadius: 10, backgroundColor: "#FFFFFF" },
  toggleKnobActive: { alignSelf: "flex-end" },
  cancelButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: "#F8F9FA",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E9ECEF",
  },
  cancelButtonText: { color: "#7F8C8D", fontWeight: "600" },
  saveButton: {
    flex: 2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: "#FF6B35",
    gap: 8,
  },
  saveButtonText: { color: "#FFFFFF", fontWeight: "600" },
});

export default SimplifiedMenuScreen;