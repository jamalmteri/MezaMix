// app/screens/menu.js - SELLER MENU (HAKUNA PROFIT DISPLAY KWA SELLER)
import { useRouter } from 'expo-router';
import { get, onValue, push, ref, set, update } from 'firebase/database';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Image,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { auth, db } from './../../config/firebaseconfig';
import { useSellerContext } from './../../context/SellerContext';
import { printKitchenTicket } from './../../services/PrintService';

const MenuScreen = () => {
  const router = useRouter();
  const { sellerSession, logoutSeller } = useSellerContext();
  
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [cartItems, setCartItems] = useState([]);
  const [cartTotal, setCartTotal] = useState(0);
  const [menuItems, setMenuItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pendingOrdersCount, setPendingOrdersCount] = useState(0);
  const [menuPushed, setMenuPushed] = useState(false);
  const fadeAnim = useState(new Animated.Value(0))[0];

  const sellerName = sellerSession?.sellerName || '';
  const sellerId = sellerSession?.sellerId || '';
  const restaurantId = sellerSession?.restaurantId || '';
  const restaurantName = sellerSession?.restaurantName || '';

  useEffect(() => {
    if (!sellerSession) {
      Alert.alert("Session Imeisha", "Tafadhali ingia tena",
        [{ text: "Sawa", onPress: () => router.replace("/screens/seller-selection") }]
      );
      return;
    }

    if (restaurantId) {
      checkMenuStatus(restaurantId);
      listenToPendingOrders();
    }

    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 1000,
      useNativeDriver: true,
    }).start();
  }, [sellerSession]);

  const listenToPendingOrders = () => {
    const user = auth.currentUser;
    if (!user || !restaurantId) return;

    const ordersRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantId}/orders`);
    onValue(ordersRef, (snapshot) => {
      if (snapshot.exists()) {
        const ordersData = snapshot.val();
        const pendingCount = Object.values(ordersData).filter(
          order => order.status === 'pending'
        ).length;
        setPendingOrdersCount(pendingCount);
      } else {
        setPendingOrdersCount(0);
      }
    });
  };

  const checkMenuStatus = async (resId) => {
    try {
      const user = auth.currentUser;
      if (!user) return;

      const today = new Date().toISOString().split('T')[0];
      const menuStatusRef = ref(db, `MezaMix/${user.uid}/restaurants/${resId}/menuStatus/${today}`);
      
      const statusSnapshot = await get(menuStatusRef);
      
      if (statusSnapshot.exists() && statusSnapshot.val().pushed) {
        setMenuPushed(true);
        fetchDailyMenu(resId);
      } else {
        setMenuPushed(false);
        setMenuItems([]);
        setLoading(false);
      }
    } catch (error) {
      console.error('Error checking menu status:', error);
      setMenuPushed(false);
      setLoading(false);
    }
  };

  const fetchDailyMenu = async (resId) => {
    try {
      const user = auth.currentUser;
      if (!user) return;

      const today = new Date().toISOString().split('T')[0];
      const sellersMenuRef = ref(db, `MezaMix/${user.uid}/restaurants/${resId}/sellersMenu/${today}`);
      
      onValue(sellersMenuRef, (snapshot) => {
        if (snapshot.exists()) {
          const menuData = snapshot.val();
          const menuArray = Object.keys(menuData).map(key => ({
            id: key,
            ...menuData[key]
          }));
          
          const availableItems = menuArray.filter(item => item.available);
          
          setMenuItems(availableItems);
          setLoading(false);
        } else {
          setMenuItems([]);
          setLoading(false);
        }
      });

    } catch (error) {
      console.error('Error fetching daily menu:', error);
      setMenuItems([]);
      setLoading(false);
    }
  };

  const categories = [
    { id: 'all', name: 'Yote', icon: 'apps', color: '#FF6B35' },
    { id: 'main', name: 'Chakula Kikuu', icon: 'restaurant', color: '#E74C3C' },
    { id: 'drinks', name: 'Vinywaji', icon: 'local-drink', color: '#3498DB' },
    { id: 'snacks', name: 'Vitafunio', icon: 'fastfood', color: '#F39C12' },
    { id: 'desserts', name: 'Vitamu', icon: 'cake', color: '#9B59B6' },
    { id: 'alcoholic', name: 'Vileo', icon: 'local-bar', color: '#8E44AD' },
    { id: 'soft_drinks', name: 'Baridi', icon: 'local-drink', color: '#16A085' },
    { id: 'coffee', name: 'Kahawa', icon: 'coffee', color: '#795548' },
    { id: 'tea', name: 'Chai', icon: 'local-cafe', color: '#5D4037' },
  ];

  const filteredItems = menuItems.filter(item => {
    const matchesCategory = selectedCategory === 'all' || item.category === selectedCategory;
    const matchesSearch = item.name?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const formatCurrency = (amount) => {
    return `TSh ${amount?.toLocaleString() || '0'}`;
  };

  const addToCart = (item) => {
    if (!item.available) {
      Alert.alert('Haipo', `${item.name} haipatikani sasa hivi.`);
      return;
    }

    const currentStock = Number(item.currentStock) || 0;
    const dailyQuantity = Number(item.dailyQuantity) || 0;

    if (currentStock === 0) {
      Alert.alert(
        '❌ Stock Imeisha!',
        `${item.name} imeisha kabisa.\n\nIliyokusudiwa leo: ${dailyQuantity}\nIliyobaki: 0\n\nWasiliana na msimamizi.`
      );
      return;
    }

    const currentCartQty = getCartItemCount(item.id);
    const totalAfterAdd = currentCartQty + 1;

    if (totalAfterAdd > currentStock) {
      Alert.alert(
        '⚠️ Stock Haitosha!',
        `${item.name}:\n\n` +
        `📦 Iliyowekwa leo: ${dailyQuantity}\n` +
        `📊 Iliyobaki stock: ${currentStock}\n` +
        `🛒 Kwenye cart: ${currentCartQty}\n\n` +
        `❌ Hauwezi kuongeza zaidi ya ${currentStock}!`
      );
      return;
    }

    const stockPercentage = (currentStock / dailyQuantity) * 100;
    if (stockPercentage <= 30 && stockPercentage > 0) {
      Alert.alert(
        '⚠️ Stock Inakaribia Kuisha',
        `${item.name} zimebaki ${currentStock} tu kati ya ${dailyQuantity}!\n\nEndelea kuongeza?`,
        [
          { text: 'Hapana', style: 'cancel' },
          {
            text: 'Ndio, Ongeza',
            onPress: () => {
              proceedAddToCart(item);
            }
          }
        ]
      );
      return;
    }

    proceedAddToCart(item);
  };

  const proceedAddToCart = (item) => {
    const existingItem = cartItems.find(cartItem => cartItem.id === item.id);
    
    if (existingItem) {
      const updatedCart = cartItems.map(cartItem => 
        cartItem.id === item.id 
          ? { ...cartItem, quantity: cartItem.quantity + 1 }
          : cartItem
      );
      setCartItems(updatedCart);
    } else {
      setCartItems([...cartItems, { ...item, quantity: 1 }]);
    }
    
    setCartTotal(cartTotal + item.price);
  };

  const removeFromCart = (itemId) => {
    const item = cartItems.find(cartItem => cartItem.id === itemId);
    if (!item) return;

    if (item.quantity > 1) {
      const updatedCart = cartItems.map(cartItem => 
        cartItem.id === itemId 
          ? { ...cartItem, quantity: cartItem.quantity - 1 }
          : cartItem
      );
      setCartItems(updatedCart);
    } else {
      setCartItems(cartItems.filter(cartItem => cartItem.id !== itemId));
    }
    
    setCartTotal(cartTotal - item.price);
  };

  const clearCart = () => {
    Alert.alert(
      'Futa Cart',
      'Una uhakika unataka kufuta cart?',
      [
        { text: 'Sitisha', style: 'cancel' },
        { 
          text: 'Futa', 
          style: 'destructive',
          onPress: () => {
            setCartItems([]);
            setCartTotal(0);
          }
        }
      ]
    );
  };

  const handleCompleteServiceAndLogout = async () => {
    Alert.alert(
      'Maliza Huduma',
      `${sellerName}, umekamilisha kuhudumia?`,
      [
        { text: 'Hapana', style: 'cancel' },
        {
          text: 'Ndio, Maliza',
          onPress: async () => {
            await logoutSeller();
            router.replace('/screens/seller-selection');
          }
        }
      ]
    );
  };

  const handlePrintKitchen = async (order) => {
    try {
      const result = await printKitchenTicket(order, restaurantId);
      
      if (result.success) {
        if (result.printed) {
          Alert.alert('Imeprintiwa!', 'Kitchen ticket imeprintiwa kikamilifu');
        } else {
          Alert.alert(
            'Printer Haipatikani',
            'Kitchen ticket imesaveiwa kama PDF. Ungependa kushare?',
            [
              { text: 'Sawa', style: 'cancel' },
              {
                text: 'Share/Preview',
                onPress: async () => {
                  const { shareTicket } = await import('./../../services/PrintService');
                  await shareTicket(result.uri);
                }
              }
            ]
          );
        }
      } else {
        Alert.alert('Hitilafu', result.error || 'Imeshindikana kutengeneza ticket');
      }
    } catch (error) {
      console.error('Print error:', error);
      Alert.alert(
        'Tatizo la Printing',
        'Imeshindikana ku-print ticket.',
        [{ text: 'Sawa' }]
      );
    }
  };

  /**
   * 💰 UPDATE RESTAURANT PROFIT - Backend calculation (seller hawezi kuona)
   */
  const updateRestaurantProfit = async (orderProfit, orderTotal, sellerName, orderItems) => {
    try {
      const user = auth.currentUser;
      if (!user || !restaurantId) return;

      const currentDate = new Date().toISOString().split('T')[0];
      const timestamp = new Date().toISOString();

      const dailyRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantId}/reports/daily/${currentDate}`);
      
      const dailySnapshot = await get(dailyRef);
      
      let dailyData = dailySnapshot.exists() ? dailySnapshot.val() : {
        totalSales: 0,
        totalProfit: 0,
        totalMaterialCost: 0,
        totalProductionCost: 0,
        totalItems: 0,
        orderCount: 0,
        sellers: {},
        items: {},
        date: currentDate,
        createdAt: timestamp,
      };

      // UPDATE SALES DATA
      dailyData.totalSales = (dailyData.totalSales || 0) + orderTotal;
      dailyData.totalProfit = (dailyData.totalProfit || 0) + orderProfit;
      dailyData.orderCount = (dailyData.orderCount || 0) + 1;

      // Calculate cost breakdown from actual order items
      let materialCost = 0;
      let productionCost = 0;
      
      orderItems.forEach(item => {
        const qty = item.quantity;
        
        const itemMaterialCost = (item.unitCost || item.costPrice || 0) * qty;
        const itemProductionCost = (item.productionCost || item.productionCostPerServing || 0) * qty;
        
        materialCost += itemMaterialCost;
        productionCost += itemProductionCost;
      });

      dailyData.totalMaterialCost = (dailyData.totalMaterialCost || 0) + materialCost;
      dailyData.totalProductionCost = (dailyData.totalProductionCost || 0) + productionCost;

      // Update seller performance
      if (!dailyData.sellers[sellerName]) {
        dailyData.sellers[sellerName] = {
          sales: 0,
          profit: 0,
          orderCount: 0,
          materialCost: 0,
          productionCost: 0
        };
      }
      
      dailyData.sellers[sellerName].sales += orderTotal;
      dailyData.sellers[sellerName].profit += orderProfit;
      dailyData.sellers[sellerName].orderCount += 1;
      dailyData.sellers[sellerName].materialCost += materialCost;
      dailyData.sellers[sellerName].productionCost += productionCost;

      // Update item-level sales data
      orderItems.forEach(item => {
        const itemId = item.id;
        const qty = item.quantity;
        
        if (!dailyData.items[itemId]) {
          dailyData.items[itemId] = {
            name: item.name,
            quantity: 0,
            totalSales: 0,
            totalProfit: 0,
            materialCost: 0,
            productionCost: 0
          };
        }
        
        const itemUnitCost = item.unitCost || item.costPrice || 0;
        const itemProdCost = item.productionCost || item.productionCostPerServing || 0;
        const itemProfit = (item.price - itemUnitCost - itemProdCost) * qty;
        
        dailyData.items[itemId].quantity += qty;
        dailyData.items[itemId].totalSales += item.price * qty;
        dailyData.items[itemId].totalProfit += itemProfit;
        dailyData.items[itemId].materialCost += itemUnitCost * qty;
        dailyData.items[itemId].productionCost += itemProdCost * qty;
      });

      dailyData.updatedAt = timestamp;

      await set(dailyRef, dailyData);

      console.log('✅ Sales data saved to reports/daily');

      await updateAggregatedReports(orderTotal, orderProfit, materialCost, productionCost, currentDate);

    } catch (error) {
      console.error('❌ Error updating sales data:', error);
    }
  };

  /**
   * 📊 UPDATE AGGREGATED REPORTS (WEEKLY & MONTHLY)
   */
  const updateAggregatedReports = async (sales, profit, materialCost, productionCost, currentDate) => {
    try {
      const user = auth.currentUser;
      if (!user || !restaurantId) return;

      const timestamp = new Date().toISOString();
      const now = new Date();
      
      const weekNumber = Math.ceil((now.getDate() - now.getDay() + 1) / 7);
      const month = now.getMonth() + 1;
      const year = now.getFullYear();

      const weekKey = `week_${weekNumber}_${year}`;
      const monthKey = `${month}_${year}`;

      const weekRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantId}/reports/weekly/${weekKey}`);
      const monthRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantId}/reports/monthly/${monthKey}`);

      const updateAggregate = async (refNode, periodSales, periodProfit, periodMaterialCost, periodProductionCost) => {
        const snap = await get(refNode);
        if (snap.exists()) {
          const data = snap.val();
          await update(refNode, {
            totalSales: (data.totalSales || 0) + periodSales,
            totalProfit: (data.totalProfit || 0) + periodProfit,
            totalMaterialCost: (data.totalMaterialCost || 0) + periodMaterialCost,
            totalProductionCost: (data.totalProductionCost || 0) + periodProductionCost,
            ordersRecorded: (data.ordersRecorded || 0) + 1,
            updatedAt: timestamp,
          });
        } else {
          await set(refNode, {
            totalSales: periodSales,
            totalProfit: periodProfit,
            totalMaterialCost: periodMaterialCost,
            totalProductionCost: periodProductionCost,
            ordersRecorded: 1,
            createdAt: timestamp,
            weekNumber: weekKey.includes('week_') ? weekNumber : null,
            month: monthKey.includes('_') ? month : null,
            year: year,
          });
        }
      };

      await updateAggregate(weekRef, sales, profit, materialCost, productionCost);
      await updateAggregate(monthRef, sales, profit, materialCost, productionCost);

      console.log('✅ Aggregated reports updated');

    } catch (error) {
      console.error('❌ Error updating aggregated reports:', error);
    }
  };

  /**
   * 📦 DEDUCT STOCK AFTER ORDER
   */
  const deductStockAfterOrder = async (orderItems) => {
    try {
      const user = auth.currentUser;
      if (!user || !restaurantId) return { success: false };

      const today = new Date().toISOString().split('T')[0];
      const timestamp = new Date().toISOString();

      const sellersMenuRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantId}/sellersMenu/${today}`);
      const sellerMenuUpdates = {};

      const adminMenuRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantId}/menu`);
      const adminMenuUpdates = {};

      const dailyMenuRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantId}/dailyMenus/${today}/items`);
      const dailyMenuUpdates = {};

      orderItems.forEach(item => {
        const soldQuantity = item.quantity;
        const newStock = Math.max(0, (item.currentStock || 0) - soldQuantity);

        sellerMenuUpdates[`${item.id}/currentStock`] = newStock;
        sellerMenuUpdates[`${item.id}/updatedAt`] = timestamp;
        
        adminMenuUpdates[`${item.id}/currentStock`] = newStock;
        adminMenuUpdates[`${item.id}/updatedAt`] = timestamp;

        dailyMenuUpdates[`${item.id}/currentStock`] = newStock;
        dailyMenuUpdates[`${item.id}/updatedAt`] = timestamp;
        
        if (newStock === 0) {
          sellerMenuUpdates[`${item.id}/available`] = false;
          adminMenuUpdates[`${item.id}/available`] = false;
          dailyMenuUpdates[`${item.id}/available`] = false;
        }
      });

      if (Object.keys(sellerMenuUpdates).length > 0) {
        await update(sellersMenuRef, sellerMenuUpdates);
      }
      
      if (Object.keys(adminMenuUpdates).length > 0) {
        await update(adminMenuRef, adminMenuUpdates);
      }

      if (Object.keys(dailyMenuUpdates).length > 0) {
        await update(dailyMenuRef, dailyMenuUpdates);
      }

      console.log('✅ Stock deducted successfully');
      return { success: true };

    } catch (error) {
      console.error('❌ Error deducting stock:', error);
      return { success: false, error: error.message };
    }
  };

  /**
   * 🛒 PLACE ORDER
   */
  const placeOrder = async () => {
    if (cartItems.length === 0) {
      Alert.alert('Cart Tupu', 'Chagua bidhaa kwanza');
      return;
    }

    let stockIssues = [];
    
    for (const cartItem of cartItems) {
      const currentStock = Number(cartItem.currentStock) || 0;
      
      if (cartItem.quantity > currentStock) {
        stockIssues.push(
          `• ${cartItem.name}: Unataka ${cartItem.quantity}, zimebaki ${currentStock}`
        );
      }
    }

    if (stockIssues.length > 0) {
      Alert.alert(
        '❌ Stock Haitosha!',
        `Bidhaa zifuatazo hazitoshi:\n\n${stockIssues.join('\n')}\n\nPunguza kwenye cart au futa bidhaa hizo.`
      );
      return;
    }

    try {
      const user = auth.currentUser;
      if (!user) {
        Alert.alert('Hitilafu', 'Tafadhali ingia tena');
        return;
      }

      if (!restaurantId) {
        Alert.alert('Hitilafu', 'Restaurant ID haipatikani');
        return;
      }

      const orderNumber = `ORD-${Date.now()}`;
      
      // Calculate profit for backend only (seller hawezi kuona)
      let totalProfit = 0;
      let totalCost = 0;
      
      const itemsWithProfit = cartItems.map(item => {
        const unitCost = item.unitCost || item.costPrice || 0;
        const productionCost = item.productionCost || item.productionCostPerServing || 0;
        const itemTotalCost = (unitCost + productionCost) * item.quantity;
        const itemProfit = (item.price - unitCost - productionCost) * item.quantity;
        
        totalCost += itemTotalCost;
        totalProfit += itemProfit;
        
        return {
          ...item,
          itemProfit: itemProfit,
          itemCost: itemTotalCost
        };
      });

      const orderData = {
        items: itemsWithProfit,
        total: cartTotal,
        costTotal: totalCost,
        profit: totalProfit,
        profitMargin: cartTotal > 0 ? ((totalProfit / cartTotal) * 100).toFixed(2) : 0,
        sellerName: sellerName,
        sellerId: sellerId,
        restaurantId: restaurantId,
        restaurantName: restaurantName,
        status: 'pending',
        createdAt: new Date().toISOString(),
        orderNumber: orderNumber,
        completed: false
      };

      const ordersRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantId}/orders`);
      const newOrderRef = push(ordersRef);
      const orderId = newOrderRef.key;

      await set(newOrderRef, {
        ...orderData,
        orderId: orderId
      });

      console.log('✅ Order saved:', orderId);

      const stockResult = await deductStockAfterOrder(cartItems);
      
      if (stockResult.success) {
        console.log('✅ Stock deducted');
      } else {
        console.warn('⚠️ Stock deduction failed:', stockResult.error);
      }

      // Save profit to backend (seller hawezi kuona)
      await updateRestaurantProfit(totalProfit, cartTotal, sellerName, cartItems);

      setCartItems([]);
      setCartTotal(0);

      Alert.alert(
        '✅ Order Imefanikiwa!',
        `Order ${orderNumber} imesajiliwa!\n\nJumla: ${formatCurrency(cartTotal)}\n\nPrint Kitchen Ticket?`,
        [
          {
            text: 'Later',
            style: 'cancel'
          },
          {
            text: 'Print Ticket',
            onPress: async () => {
              await handlePrintKitchen(orderData);
            }
          }
        ]
      );

    } catch (error) {
      console.error('❌ Error placing order:', error);
      Alert.alert('Hitilafu', `Imeshindikana kusajili order: ${error.message}`);
    }
  };

  const getCartItemCount = (itemId) => {
    const item = cartItems.find(cartItem => cartItem.id === itemId);
    return item ? item.quantity : 0;
  };

  const getStockStatus = (currentStock, dailyQuantity) => {
    if (currentStock === undefined || currentStock === null) {
      return { color: '#27AE60', status: 'normal', icon: 'check-circle' };
    }
    
    if (currentStock === 0) {
      return { color: '#E74C3C', status: 'out', icon: 'cancel' };
    }
    
    const percentage = (currentStock / dailyQuantity) * 100;
    
    if (percentage <= 30) {
      return { color: '#F39C12', status: 'low', icon: 'warning' };
    }
    
    return { color: '#27AE60', status: 'good', icon: 'check-circle' };
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#FF6B35" />
          <Text style={styles.loadingText}>Inapakia menu ya leo...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!menuPushed) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.welcomeText}>Karibu, {sellerName}!</Text>
            <Text style={styles.headerSubtitle}>{restaurantName}</Text>
          </View>
          
          <TouchableOpacity 
            style={styles.logoutButton}
            onPress={handleCompleteServiceAndLogout}
          >
            <Icon name="logout" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        <View style={styles.waitingContainer}>
          <Icon name="schedule" size={80} color="#FF6B35" />
          <Text style={styles.waitingTitle}>Subiri Menu ya Leo</Text>
          <Text style={styles.waitingText}>
            Msimamizi hajaweka menu ya leo bado.{'\n\n'}
            Subiri kidogo au wasiliana naye.
          </Text>
          <TouchableOpacity 
            style={styles.refreshButton}
            onPress={() => checkMenuStatus(restaurantId)}
          >
            <Icon name="refresh" size={20} color="#FFFFFF" />
            <Text style={styles.refreshButtonText}>Refresh</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.welcomeText}>Karibu, {sellerName}!</Text>
          <Text style={styles.headerSubtitle}>{restaurantName}</Text>
        </View>
        
        <View style={styles.headerRight}>
          <TouchableOpacity 
            style={styles.ordersButton}
            onPress={() => router.push('/screens/active-orders')}
          >
            <Icon name="receipt-long" size={20} color="#FFFFFF" />
            {pendingOrdersCount > 0 && (
              <View style={styles.ordersBadge}>
                <Text style={styles.ordersCount}>{pendingOrdersCount}</Text>
              </View>
            )}
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.logoutButton}
            onPress={handleCompleteServiceAndLogout}
          >
            <Icon name="logout" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      <Animated.View style={[styles.searchSection, { opacity: fadeAnim }]}>
        <View style={styles.searchContainer}>
          <Icon name="search" size={20} color="#7F8C8D" style={styles.searchIcon} />
          <TextInput
            style={styles.input}
            placeholder="Tafuta chakula au kinywaji..."
            placeholderTextColor="#95A5A6"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Icon name="clear" size={20} color="#7F8C8D" />
            </TouchableOpacity>
          )}
        </View>
      </Animated.View>

      <Animated.View style={[styles.categoriesSection, { opacity: fadeAnim }]}>
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false} 
          contentContainerStyle={styles.categoriesContainer}
        >
          {categories.map((category) => (
            <TouchableOpacity
              key={category.id}
              style={[
                styles.categoryButton,
                selectedCategory === category.id && [styles.categoryButtonActive, { borderColor: category.color }]
              ]}
              onPress={() => setSelectedCategory(category.id)}
            >
              <Icon 
                name={category.icon} 
                size={20} 
                color={selectedCategory === category.id ? '#FFFFFF' : category.color} 
              />
              <Text style={[
                styles.categoryText,
                selectedCategory === category.id && styles.categoryTextActive
              ]}>
                {category.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </Animated.View>

      <Animated.View style={[styles.menuSection, { opacity: fadeAnim }]}>
        <ScrollView showsVerticalScrollIndicator={false}>
          {filteredItems.length === 0 ? (
            <View style={styles.emptyMenuContainer}>
              <Icon name="restaurant-menu" size={64} color="#BDC3C7" />
              <Text style={styles.emptyMenuText}>
                Hakuna Bidhaa katika Kategoria Hii
              </Text>
            </View>
          ) : (
            <View style={styles.menuGrid}>
              {filteredItems.map((item) => {
                const stockInfo = getStockStatus(item.currentStock, item.dailyQuantity);
                const isOutOfStock = item.currentStock === 0;
                const cartQty = getCartItemCount(item.id);
                
                return (
                  <View key={item.id} style={styles.menuItemWrapper}>
                    <TouchableOpacity
                      style={[
                        styles.menuItem,
                        isOutOfStock && styles.menuItemUnavailable
                      ]}
                      onPress={() => addToCart(item)}
                      disabled={isOutOfStock}
                    >
                      <Image 
                        source={{ uri: item.image || 'https://via.placeholder.com/300x200?text=Menu' }} 
                        style={styles.itemImage} 
                      />
                      
                      <View style={[styles.stockBadge, { backgroundColor: stockInfo.color }]}>
                        <Icon name={stockInfo.icon} size={10} color="#FFFFFF" />
                        <Text style={styles.stockBadgeText}>
                          {isOutOfStock 
                            ? 'Imeisha' 
                            : `${item.currentStock}/${item.dailyQuantity || '?'}`
                          }
                        </Text>
                      </View>
                      
                      {item.popular && (
                        <View style={styles.popularBadge}>
                          <Icon name="star" size={12} color="#FFFFFF" />
                        </View>
                      )}
                      
                      {isOutOfStock && (
                        <View style={styles.outOfStockOverlay}>
                          <Text style={styles.outOfStockText}>IMEISHA</Text>
                        </View>
                      )}
                      
                      <View style={styles.itemDetails}>
                        <Text style={styles.itemName} numberOfLines={2}>
                          {item.name}
                        </Text>
                        <Text style={styles.itemDescription} numberOfLines={1}>
                          {item.description || 'Chakula kitamu'}
                        </Text>
                        
                        <View style={styles.itemFooter}>
                          <Text style={styles.itemPrice}>
                            {formatCurrency(item.price)}
                          </Text>
                          <View style={styles.prepTimeContainer}>
                            <Icon name="schedule" size={10} color="#7F8C8D" />
                            <Text style={styles.prepTime}>
                              {item.prepTime || 5}min
                            </Text>
                          </View>
                        </View>

                        {stockInfo.status === 'low' && (
                          <View style={styles.lowStockWarning}>
                            <Icon name="warning" size={10} color="#F39C12" />
                            <Text style={styles.lowStockText}>
                              Zimebaki {item.currentStock} tu!
                            </Text>
                          </View>
                        )}
                      </View>
                    </TouchableOpacity>

                    <View style={styles.quantityControls}>
                      <TouchableOpacity 
                        style={[
                          styles.quantityButton,
                          cartQty === 0 && styles.quantityButtonDisabled
                        ]}
                        onPress={() => removeFromCart(item.id)}
                        disabled={cartQty === 0}
                      >
                        <Icon name="remove" size={16} color="#FFFFFF" />
                      </TouchableOpacity>
                      
                      <Text style={styles.quantityText}>{cartQty}</Text>
                      
                      <TouchableOpacity 
                        style={[
                          styles.quantityButton,
                          isOutOfStock && styles.quantityButtonDisabled
                        ]}
                        onPress={() => addToCart(item)}
                        disabled={isOutOfStock}
                      >
                        <Icon name="add" size={16} color="#FFFFFF" />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>
      </Animated.View>

      {cartItems.length > 0 && (
        <Animated.View style={[styles.cartFooter, { opacity: fadeAnim }]}>
          <View style={styles.cartHeader}>
            <Text style={styles.cartTitle}>Cart ({cartItems.length})</Text>
            <TouchableOpacity onPress={clearCart}>
              <Icon name="delete-outline" size={22} color="#E74C3C" />
            </TouchableOpacity>
          </View>
          
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.cartItemsScroll}>
            {cartItems.map((item) => (
              <View key={item.id} style={styles.cartItem}>
                <Text style={styles.cartItemName}>{item.name}</Text>
                <Text style={styles.cartItemQuantity}>x{item.quantity}</Text>
              </View>
            ))}
          </ScrollView>
          
          <View style={styles.cartSummary}>
            <View>
              <Text style={styles.totalLabel}>Jumla ya Mauzo</Text>
              <Text style={styles.cartTotalAmount}>{formatCurrency(cartTotal)}</Text>
            </View>
            
            <TouchableOpacity 
              style={styles.placeOrderButton}
              onPress={placeOrder}
            >
              <Icon name="add-shopping-cart" size={20} color="#FFFFFF" />
              <Text style={styles.placeOrderButtonText}>WEKA ORDER</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8F9FA' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, color: '#7F8C8D', fontSize: 14 },
  waitingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  waitingTitle: { fontSize: 22, fontWeight: 'bold', color: '#2C3E50', marginTop: 20, marginBottom: 12 },
  waitingText: { fontSize: 15, color: '#7F8C8D', textAlign: 'center', lineHeight: 22 },
  refreshButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FF6B35',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 25,
    marginTop: 24,
    gap: 8,
  },
  refreshButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  header: { 
    backgroundColor: '#FF6B35', 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    paddingHorizontal: 20, 
    paddingVertical: 16, 
    elevation: 4 
  },
  headerLeft: { flex: 1 },
  welcomeText: { fontSize: 18, fontWeight: 'bold', color: '#FFFFFF', marginBottom: 2 },
  headerSubtitle: { fontSize: 14, color: 'rgba(255,255,255,0.9)' },
  headerRight: { flexDirection: 'row', gap: 10 },
  ordersButton: { 
    backgroundColor: 'rgba(255,255,255,0.2)', 
    paddingHorizontal: 12, 
    paddingVertical: 8, 
    borderRadius: 20, 
    position: 'relative' 
  },
  ordersBadge: { 
    position: 'absolute', 
    top: -5, 
    right: -5, 
    backgroundColor: '#E74C3C', 
    width: 18, 
    height: 18, 
    borderRadius: 9, 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  ordersCount: { color: '#FFFFFF', fontSize: 10, fontWeight: 'bold' },
  logoutButton: { backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20 },
  searchSection: { backgroundColor: '#FFFFFF', paddingHorizontal: 20, paddingVertical: 16 },
  searchContainer: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#F8F9FA', 
    borderRadius: 25, 
    paddingHorizontal: 16, 
    height: 45 
  },
  searchIcon: { marginRight: 10 },
  input: { flex: 1, fontSize: 15, color: '#2C3E50' },
  categoriesSection: { backgroundColor: '#FFFFFF', paddingVertical: 12 },
  categoriesContainer: { paddingHorizontal: 20 },
  categoryButton: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    paddingHorizontal: 14, 
    paddingVertical: 8, 
    borderRadius: 20, 
    marginRight: 8, 
    backgroundColor: '#F8F9FA', 
    borderWidth: 2, 
    borderColor: 'transparent' 
  },
  categoryButtonActive: { backgroundColor: '#FF6B35' },
  categoryText: { fontSize: 12, color: '#2C3E50', marginLeft: 6, fontWeight: '600' },
  categoryTextActive: { color: '#FFFFFF' },
  menuSection: { flex: 1, paddingHorizontal: 20, paddingTop: 16 },
  menuGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingBottom: 180 },
  menuItemWrapper: { width: '48%', marginBottom: 16 },
  menuItem: { backgroundColor: '#FFFFFF', borderRadius: 16, elevation: 3, overflow: 'hidden' },
  menuItemUnavailable: { opacity: 0.6 },
  itemImage: { width: '100%', height: 110, backgroundColor: '#F8F9FA' },
  stockBadge: { 
    position: 'absolute', 
    top: 6, 
    right: 6, 
    flexDirection: 'row', 
    alignItems: 'center', 
    paddingHorizontal: 6, 
    paddingVertical: 3, 
    borderRadius: 6, 
    gap: 3 
  },
  stockBadgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: 'bold' },
  popularBadge: { 
    position: 'absolute', 
    top: 6, 
    left: 6, 
    backgroundColor: '#F39C12', 
    width: 22, 
    height: 22, 
    borderRadius: 11, 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  outOfStockOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  outOfStockText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
    transform: [{ rotate: '-15deg' }],
  },
  itemDetails: { padding: 12 },
  itemName: { fontSize: 14, fontWeight: '700', color: '#2C3E50', marginBottom: 3 },
  itemDescription: { fontSize: 11, color: '#7F8C8D', marginBottom: 8 },
  itemFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  itemPrice: { fontSize: 14, fontWeight: 'bold', color: '#27AE60' },
  prepTimeContainer: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  prepTime: { fontSize: 10, color: '#7F8C8D' },
  lowStockWarning: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    marginTop: 6, 
    backgroundColor: '#FFF3E0', 
    paddingHorizontal: 6, 
    paddingVertical: 3, 
    borderRadius: 4, 
    gap: 3 
  },
  lowStockText: { fontSize: 9, color: '#F39C12', fontWeight: '600' },
  quantityControls: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'center', 
    backgroundColor: '#FF6B35', 
    borderRadius: 20, 
    paddingHorizontal: 8, 
    paddingVertical: 6, 
    marginTop: 8, 
    gap: 8 
  },
  quantityButton: { 
    width: 24, 
    height: 24, 
    borderRadius: 12, 
    backgroundColor: 'rgba(255,255,255,0.2)', 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  quantityButtonDisabled: { opacity: 0.3 },
  quantityText: { color: '#FFFFFF', fontSize: 14, fontWeight: 'bold', minWidth: 20, textAlign: 'center' },
  emptyMenuContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40, marginTop: 60 },
  emptyMenuText: { fontSize: 16, fontWeight: '600', color: '#7F8C8D', marginTop: 16, textAlign: 'center' },
  cartFooter: { 
    position: 'absolute', 
    bottom: 0, 
    left: 0, 
    right: 0, 
    backgroundColor: '#FFFFFF', 
    borderTopLeftRadius: 20, 
    borderTopRightRadius: 20, 
    padding: 20, 
    elevation: 8 
  },
  cartHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  cartTitle: { fontSize: 16, fontWeight: 'bold', color: '#2C3E50' },
  cartItemsScroll: { marginBottom: 12 },
  cartItem: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#F8F9FA', 
    paddingHorizontal: 12, 
    paddingVertical: 6, 
    borderRadius: 12, 
    marginRight: 8 
  },
  cartItemName: { fontSize: 12, color: '#2C3E50', marginRight: 4 },
  cartItemQuantity: { fontSize: 12, fontWeight: 'bold', color: '#FF6B35' },
  cartSummary: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totalLabel: { fontSize: 12, color: '#7F8C8D', marginBottom: 2 },
  cartTotalAmount: { fontSize: 20, fontWeight: 'bold', color: '#2C3E50' },
  placeOrderButton: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#FF6B35', 
    paddingHorizontal: 20, 
    paddingVertical: 12, 
    borderRadius: 12, 
    gap: 8 
  },
  placeOrderButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});

export default MenuScreen;