// app/screens/menu.js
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
  const [cartCostTotal, setCartCostTotal] = useState(0); // For internal calculation only
  const [cartProfit, setCartProfit] = useState(0); // For internal calculation only
  const [menuItems, setMenuItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pendingOrdersCount, setPendingOrdersCount] = useState(0);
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
      fetchMenuItems(restaurantId);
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

  const fetchMenuItems = async (resId) => {
    try {
      const user = auth.currentUser;
      if (!user) return;

      const menuRef = ref(db, `MezaMix/${user.uid}/restaurants/${resId}/menu`);
      const snapshot = await get(menuRef);
      
      if (snapshot.exists()) {
        const menuData = snapshot.val();
        const menuArray = Object.keys(menuData).map(key => ({
          id: key,
          ...menuData[key]
        }));
        setMenuItems(menuArray);
      } else {
        createSampleMenuItems(resId);
      }
    } catch (error) {
      console.error('Error fetching menu:', error);
      createSampleMenuItems(resId);
    } finally {
      setLoading(false);
    }
  };

  const createSampleMenuItems = (resId) => {
    const sampleItems = [
      {
        id: '1',
        name: 'Chips Mayai',
        description: 'Chips zilizokandwa na mayai',
        price: 5000,
        costPrice: 3000,
        profit: 2000,
        profitMargin: 40,
        category: 'main',
        available: true,
        popular: true,
        prepTime: 15,
        image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=300&h=200&fit=crop'
      },
      {
        id: '2',
        name: 'Nyama Choma',
        description: 'Nyama iliyochomwa',
        price: 12000,
        costPrice: 7000,
        profit: 5000,
        profitMargin: 41.67,
        category: 'main',
        available: true,
        popular: true,
        prepTime: 25,
        image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=300&h=200&fit=crop'
      },
      {
        id: '3',
        name: 'Ugali Samaki',
        description: 'Ugali na samaki',
        price: 8000,
        costPrice: 4500,
        profit: 3500,
        profitMargin: 43.75,
        category: 'main',
        available: true,
        prepTime: 20,
        image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=300&h=200&fit=crop'
      },
      {
        id: '4',
        name: 'Soda Baridi',
        description: 'Soda baridi',
        price: 1500,
        costPrice: 800,
        profit: 700,
        profitMargin: 46.67,
        category: 'drinks',
        available: true,
        popular: true,
        prepTime: 2,
        image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=300&h=200&fit=crop'
      }
    ];
    setMenuItems(sampleItems);
  };

  const categories = [
    { id: 'all', name: 'Yote', icon: 'apps', color: '#FF6B35' },
    { id: 'main', name: 'Chakula Kikuu', icon: 'restaurant', color: '#E74C3C' },
    { id: 'drinks', name: 'Vinywaji', icon: 'local-drink', color: '#3498DB' },
    { id: 'snacks', name: 'Vitafunio', icon: 'fastfood', color: '#F39C12' },
    { id: 'desserts', name: 'Vitamu', icon: 'cake', color: '#9B59B6' },
  ];

  const filteredItems = menuItems.filter(item => {
    const matchesCategory = selectedCategory === 'all' || item.category === selectedCategory;
    const matchesSearch = item.name?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const formatCurrency = (amount) => {
    return `TSh ${amount?.toLocaleString() || '0'}`;
  };

  // Updated addToCart to calculate cost and profit (internal only)
  const addToCart = (item) => {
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
    
    // Update totals (internal calculation only - seller doesn't see these)
    setCartTotal(cartTotal + item.price);
    setCartCostTotal(cartCostTotal + (item.costPrice || 0));
    setCartProfit(cartProfit + (item.profit || 0));
  };

  // Updated removeFromCart to calculate cost and profit (internal only)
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
    
    // Update totals (internal calculation only - seller doesn't see these)
    setCartTotal(cartTotal - item.price);
    setCartCostTotal(cartCostTotal - (item.costPrice || 0));
    setCartProfit(cartProfit - (item.profit || 0));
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
            setCartCostTotal(0);
            setCartProfit(0);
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
        'Imeshindikana ku-print ticket. Jaribu:\n\n1. Hakikisha printer imeunganishwa\n2. Printer ina power\n3. Printer ina karatasi',
        [{ text: 'Sawa' }]
      );
    }
  };

  // Function to update restaurant profit statistics (internal only)
  const updateRestaurantProfit = async (orderProfit, orderTotal, sellerName) => {
    try {
      const user = auth.currentUser;
      if (!user || !restaurantId) return;

      const restaurantRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantId}`);
      const restaurantSnapshot = await get(restaurantRef);
      
      if (restaurantSnapshot.exists()) {
        const restaurantData = restaurantSnapshot.val();
        const currentDate = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
        
        // Update daily sales and profit
        const dailySalesRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantId}/dailySales/${currentDate}`);
        const dailySalesSnapshot = await get(dailySalesRef);
        
        let dailyData = dailySalesSnapshot.exists() ? dailySalesSnapshot.val() : {
          date: currentDate,
          totalSales: 0,
          totalProfit: 0,
          orderCount: 0,
          sellers: {}
        };

        // Update daily totals
        dailyData.totalSales += orderTotal;
        dailyData.totalProfit += orderProfit;
        dailyData.orderCount += 1;
        
        // Update seller-specific data
        if (!dailyData.sellers[sellerName]) {
          dailyData.sellers[sellerName] = {
            sales: 0,
            profit: 0,
            orderCount: 0
          };
        }
        
        dailyData.sellers[sellerName].sales += orderTotal;
        dailyData.sellers[sellerName].profit += orderProfit;
        dailyData.sellers[sellerName].orderCount += 1;

        await set(dailySalesRef, dailyData);

        // Update restaurant overall statistics
        const updatedRestaurantData = {
          ...restaurantData,
          totalSales: (restaurantData.totalSales || 0) + orderTotal,
          totalProfit: (restaurantData.totalProfit || 0) + orderProfit,
          totalOrders: (restaurantData.totalOrders || 0) + 1,
          updatedAt: new Date().toISOString()
        };

        await update(restaurantRef, updatedRestaurantData);

        console.log('✅ Restaurant profit updated successfully');
      }
    } catch (error) {
      console.error('❌ Error updating restaurant profit:', error);
    }
  };

  // UPDATED: placeOrder function to include profit tracking (internal only)
  const placeOrder = async () => {
    if (cartItems.length === 0) {
      Alert.alert('Cart Tupu', 'Chagua bidhaa kwanza');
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
      
      // Calculate item-level profit (internal only - not shown to seller)
      const itemsWithProfit = cartItems.map(item => ({
        ...item,
        itemProfit: (item.profit || 0) * item.quantity,
        itemCost: (item.costPrice || 0) * item.quantity
      }));

      const orderData = {
        items: itemsWithProfit,
        total: cartTotal,
        costTotal: cartCostTotal, // For boss only
        profit: cartProfit, // For boss only
        profitMargin: cartTotal > 0 ? ((cartProfit / cartTotal) * 100).toFixed(2) : 0, // For boss only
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

      console.log('✅ Order saved successfully:', orderId);
      console.log('📍 Restaurant ID:', restaurantId);
      console.log('📦 Items:', cartItems.length);
      console.log('💰 Total Sales:', cartTotal);
      console.log('💵 Total Cost:', cartCostTotal);
      console.log('🤑 Total Profit:', cartProfit);
      console.log('📊 Profit Margin:', orderData.profitMargin + '%');

      // Update restaurant profit statistics (internal only)
      await updateRestaurantProfit(cartProfit, cartTotal, sellerName);

      // Clear cart IMMEDIATELY after successful save
      setCartItems([]);
      setCartTotal(0);
      setCartCostTotal(0);
      setCartProfit(0);

      // UPDATED: Alert without showing profit to seller
      Alert.alert(
        'Order Imefanikiwa!',
        `Order ${orderNumber} imesajiliwa kikamilifu!\n\nJumla: ${formatCurrency(cartTotal)}\n\nPrint Kitchen Ticket?`,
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
            style={styles.searchInput}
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
              <Text style={styles.emptyMenuText}>Hakuna Bidhaa</Text>
            </View>
          ) : (
            <View style={styles.menuGrid}>
              {filteredItems.map((item) => (
                <View key={item.id} style={styles.menuItemWrapper}>
                  <TouchableOpacity
                    style={[styles.menuItem, !item.available && styles.menuItemUnavailable]}
                    onPress={() => item.available && addToCart(item)}
                    disabled={!item.available}
                  >
                    <Image 
                      source={{ uri: item.image }} 
                      style={styles.itemImage} 
                    />
                    
                    {item.popular && (
                      <View style={styles.popularBadge}>
                        <Icon name="star" size={12} color="#FFFFFF" />
                        <Text style={styles.popularText}>Popular</Text>
                      </View>
                    )}
                    
                    <View style={styles.itemDetails}>
                      <Text style={styles.itemName} numberOfLines={2}>
                        {item.name}
                      </Text>
                      <Text style={styles.itemDescription} numberOfLines={2}>
                        {item.description}
                      </Text>
                      
                      <View style={styles.itemFooter}>
                        <Text style={styles.itemPrice}>
                          {formatCurrency(item.price)}
                        </Text>
                        <View style={styles.prepTimeContainer}>
                          <Icon name="schedule" size={12} color="#7F8C8D" />
                          <Text style={styles.prepTime}>
                            {item.prepTime || 5} min
                          </Text>
                        </View>
                      </View>
                    </View>
                  </TouchableOpacity>

                  <View style={styles.quantityControls}>
                    <TouchableOpacity 
                      style={styles.quantityButton}
                      onPress={() => removeFromCart(item.id)}
                      disabled={getCartItemCount(item.id) === 0}
                    >
                      <Icon name="remove" size={16} color="#FFFFFF" />
                    </TouchableOpacity>
                    
                    <Text style={styles.quantityText}>
                      {getCartItemCount(item.id)}
                    </Text>
                    
                    <TouchableOpacity 
                      style={styles.quantityButton}
                      onPress={() => addToCart(item)}
                    >
                      <Icon name="add" size={16} color="#FFFFFF" />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      </Animated.View>

      {cartItems.length > 0 && (
        <Animated.View style={[styles.cartFooter, { opacity: fadeAnim }]}>
          <View style={styles.cartHeader}>
            <Text style={styles.cartTitle}>Cart ({cartItems.length} items)</Text>
            <TouchableOpacity onPress={clearCart}>
              <Icon name="clear-all" size={20} color="#E74C3C" />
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
              <Text style={styles.totalLabel}>Jumla</Text>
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
  header: { backgroundColor: '#FF6B35', flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 16, elevation: 4 },
  headerLeft: { flex: 1 },
  welcomeText: { fontSize: 18, fontWeight: 'bold', color: '#FFFFFF', marginBottom: 2 },
  headerSubtitle: { fontSize: 14, color: 'rgba(255,255,255,0.9)' },
  headerRight: { flexDirection: 'row', gap: 10 },
  ordersButton: { backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, position: 'relative' },
  ordersBadge: { position: 'absolute', top: -5, right: -5, backgroundColor: '#E74C3C', width: 18, height: 18, borderRadius: 9, justifyContent: 'center', alignItems: 'center' },
  ordersCount: { color: '#FFFFFF', fontSize: 10, fontWeight: 'bold' },
  logoutButton: { backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20 },
  searchSection: { backgroundColor: '#FFFFFF', paddingHorizontal: 20, paddingVertical: 16 },
  searchContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F8F9FA', borderRadius: 25, paddingHorizontal: 16, height: 45 },
  searchIcon: { marginRight: 10 },
  searchInput: { flex: 1, fontSize: 15, color: '#2C3E50' },
  categoriesSection: { backgroundColor: '#FFFFFF', paddingVertical: 12 },
  categoriesContainer: { paddingHorizontal: 20 },
  categoryButton: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, marginRight: 10, backgroundColor: '#F8F9FA', borderWidth: 2, borderColor: 'transparent' },
  categoryButtonActive: { backgroundColor: '#FF6B35' },
  categoryText: { fontSize: 13, color: '#2C3E50', marginLeft: 6, fontWeight: '600' },
  categoryTextActive: { color: '#FFFFFF' },
  menuSection: { flex: 1, paddingHorizontal: 20, paddingTop: 16 },
  menuGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingBottom: 180 },
  menuItemWrapper: { width: '48%', marginBottom: 16 },
  menuItem: { backgroundColor: '#FFFFFF', borderRadius: 16, elevation: 3, overflow: 'hidden' },
  menuItemUnavailable: { opacity: 0.6 },
  itemImage: { width: '100%', height: 120, backgroundColor: '#F8F9FA' },
  popularBadge: { position: 'absolute', top: 8, left: 8, flexDirection: 'row', alignItems: 'center', backgroundColor: '#27AE60', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, gap: 4 },
  popularText: { color: '#FFFFFF', fontSize: 10, fontWeight: 'bold' },
  itemDetails: { padding: 12 },
  itemName: { fontSize: 14, fontWeight: '700', color: '#2C3E50', marginBottom: 4 },
  itemDescription: { fontSize: 11, color: '#7F8C8D', marginBottom: 8 },
  itemFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  itemPrice: { fontSize: 14, fontWeight: 'bold', color: '#27AE60' },
  prepTimeContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F8F9FA', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  prepTime: { fontSize: 10, color: '#7F8C8D', marginLeft: 2 },
  quantityControls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FF6B35', borderRadius: 20, paddingHorizontal: 8, paddingVertical: 6, marginTop: 8, gap: 8 },
  quantityButton: { width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' },
  quantityText: { color: '#FFFFFF', fontSize: 14, fontWeight: 'bold', minWidth: 20, textAlign: 'center' },
  emptyMenuContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40, marginTop: 60 },
  emptyMenuText: { fontSize: 18, fontWeight: '600', color: '#2C3E50', marginTop: 16 },
  cartFooter: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, elevation: 8 },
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
  cartTotalAmount: { fontSize: 18, fontWeight: 'bold', color: '#2C3E50' },
  placeOrderButton: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#FF6B35', 
    paddingHorizontal: 20, 
    paddingVertical: 12, 
    borderRadius: 12, 
    gap: 8 
  },
  placeOrderButtonText: { 
    color: '#FFFFFF', 
    fontSize: 14, 
    fontWeight: '700' 
  },
});

export default MenuScreen;