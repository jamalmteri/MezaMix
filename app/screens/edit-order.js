// app/screens/edit-order.js
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from 'expo-router';
import { get, ref, update } from 'firebase/database';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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

const EditOrderScreen = () => {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { sellerSession } = useSellerContext();
  
  const [order, setOrder] = useState(null);
  const [menuItems, setMenuItems] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  const restaurantId = sellerSession?.restaurantId || '';
  const restaurantName = sellerSession?.restaurantName || '';

  useEffect(() => {
    if (params.orderId) {
      fetchOrderAndMenu();
    }
  }, [params.orderId]);

  const fetchOrderAndMenu = async () => {
    try {
      const user = auth.currentUser;
      if (!user) return;

      if (!restaurantId) {
        console.log('No restaurant ID');
        setLoading(false);
        return;
      }

      // Fetch order from restaurant-specific node
      const orderRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantId}/orders/${params.orderId}`);
      const orderSnapshot = await get(orderRef);
      
      if (orderSnapshot.exists()) {
        setOrder(orderSnapshot.val());
      }

      // Fetch menu
      const menuRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantId}/menu`);
      const menuSnapshot = await get(menuRef);
      
      if (menuSnapshot.exists()) {
        const menuData = menuSnapshot.val();
        const menuArray = Object.keys(menuData).map(key => ({
          id: key,
          ...menuData[key]
        }));
        setMenuItems(menuArray);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const categories = [
    { id: 'all', name: 'Yote', icon: 'apps', color: '#FF6B35' },
    { id: 'main', name: 'Chakula', icon: 'restaurant', color: '#E74C3C' },
    { id: 'drinks', name: 'Vinywaji', icon: 'local-drink', color: '#3498DB' },
    { id: 'snacks', name: 'Vitafunio', icon: 'fastfood', color: '#F39C12' },
  ];

  const filteredItems = menuItems.filter(item => {
    const matchesCategory = selectedCategory === 'all' || item.category === selectedCategory;
    const matchesSearch = item.name?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const formatCurrency = (amount) => {
    return `TSh ${amount?.toLocaleString() || '0'}`;
  };

  const addItemToOrder = (menuItem) => {
    const existingItemIndex = order.items.findIndex(item => item.id === menuItem.id);
    
    let updatedItems;
    if (existingItemIndex >= 0) {
      updatedItems = [...order.items];
      updatedItems[existingItemIndex].quantity += 1;
    } else {
      updatedItems = [...order.items, { ...menuItem, quantity: 1 }];
    }

    const newTotal = updatedItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);

    setOrder({
      ...order,
      items: updatedItems,
      total: newTotal
    });
  };

  const removeItemFromOrder = (itemId) => {
    const itemIndex = order.items.findIndex(item => item.id === itemId);
    if (itemIndex < 0) return;

    let updatedItems;
    if (order.items[itemIndex].quantity > 1) {
      updatedItems = [...order.items];
      updatedItems[itemIndex].quantity -= 1;
    } else {
      updatedItems = order.items.filter(item => item.id !== itemId);
    }

    const newTotal = updatedItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);

    setOrder({
      ...order,
      items: updatedItems,
      total: newTotal
    });
  };

  const getItemQuantity = (itemId) => {
    const item = order?.items.find(i => i.id === itemId);
    return item ? item.quantity : 0;
  };

  const saveChanges = async () => {
    if (!order || order.items.length === 0) {
      Alert.alert('Hitilafu', 'Order lazima iwe na item moja au zaidi');
      return;
    }

    setUpdating(true);

    try {
      const user = auth.currentUser;
      if (!user) return;

      if (!restaurantId) {
        Alert.alert('Hitilafu', 'Restaurant ID haipatikani');
        setUpdating(false);
        return;
      }

      // FIXED: Using correct path with restaurantId
      const orderRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantId}/orders/${params.orderId}`);
      
      // Update order with new items and total
      await update(orderRef, {
        items: order.items,
        total: order.total,
        updatedAt: new Date().toISOString()
      });

      console.log('✅ Order updated successfully:', params.orderId);
      console.log('📍 Restaurant ID:', restaurantId);
      console.log('📦 New items:', order.items);
      console.log('💰 New total:', order.total);

      Alert.alert(
        'Imebadilishwa!',
        `Order ${order.orderNumber} imebadilishwa kikamilifu\n\nItems: ${order.items.length}\nJumla: ${formatCurrency(order.total)}`,
        [
          {
            text: 'Sawa',
            onPress: () => {
              // Go back to Active Orders and trigger refresh
              router.back();
            }
          }
        ]
      );
    } catch (error) {
      console.error('❌ Error updating order:', error);
      Alert.alert('Hitilafu', `Imeshindikana kubadilisha order: ${error.message}`);
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#FF6B35" />
          <Text style={styles.loadingText}>Inapakia...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!order) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <MaterialCommunityIcons name="alert-circle" size={64} color="#E74C3C" />
          <Text style={styles.errorText}>Order haipatikani</Text>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backButtonText}>Rudi Nyuma</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerBackButton}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#fff" />
        </TouchableOpacity>
        
        <View style={styles.headerInfo}>
          <Text style={styles.headerTitle}>Edit Order</Text>
          <Text style={styles.headerSubtitle}>{order.orderNumber}</Text>
        </View>

        <TouchableOpacity
          style={[styles.saveButton, updating && styles.saveButtonDisabled]}
          onPress={saveChanges}
          disabled={updating}
        >
          {updating ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <MaterialCommunityIcons name="content-save" size={24} color="#fff" />
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.currentOrderSection}>
        <Text style={styles.sectionTitle}>Current Order Items</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.currentItems}>
          {order.items.map((item, index) => (
            <View key={index} style={styles.currentItemCard}>
              <Text style={styles.currentItemName}>{item.name}</Text>
              <Text style={styles.currentItemQuantity}>x{item.quantity}</Text>
              <Text style={styles.currentItemPrice}>{formatCurrency(item.price * item.quantity)}</Text>
            </View>
          ))}
        </ScrollView>
        <View style={styles.totalSection}>
          <Text style={styles.totalLabel}>Total:</Text>
          <Text style={styles.totalAmount}>{formatCurrency(order.total)}</Text>
        </View>
      </View>

      <View style={styles.searchSection}>
        <View style={styles.searchContainer}>
          <Icon name="search" size={20} color="#7F8C8D" />
          <TextInput
            style={styles.searchInput}
            placeholder="Tafuta bidhaa..."
            placeholderTextColor="#95A5A6"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
      </View>

      <View style={styles.categoriesSection}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {categories.map((category) => (
            <TouchableOpacity
              key={category.id}
              style={[
                styles.categoryButton,
                selectedCategory === category.id && styles.categoryButtonActive
              ]}
              onPress={() => setSelectedCategory(category.id)}
            >
              <Icon name={category.icon} size={18} color={selectedCategory === category.id ? '#FFFFFF' : category.color} />
              <Text style={[
                styles.categoryText,
                selectedCategory === category.id && styles.categoryTextActive
              ]}>
                {category.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView style={styles.menuSection}>
        <View style={styles.menuGrid}>
          {filteredItems.map((item) => (
            <View key={item.id} style={styles.menuItem}>
              <Image source={{ uri: item.image }} style={styles.itemImage} />
              <View style={styles.itemDetails}>
                <Text style={styles.itemName}>{item.name}</Text>
                <Text style={styles.itemPrice}>{formatCurrency(item.price)}</Text>
              </View>
              
              <View style={styles.quantityControls}>
                <TouchableOpacity
                  style={styles.quantityButton}
                  onPress={() => removeItemFromOrder(item.id)}
                  disabled={getItemQuantity(item.id) === 0}
                >
                  <Icon name="remove" size={16} color="#FFFFFF" />
                </TouchableOpacity>
                
                <Text style={styles.quantityText}>{getItemQuantity(item.id)}</Text>
                
                <TouchableOpacity
                  style={styles.quantityButton}
                  onPress={() => addItemToOrder(item)}
                >
                  <Icon name="add" size={16} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8F9FA' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, color: '#7F8C8D', fontSize: 14 },
  errorContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  errorText: { fontSize: 18, fontWeight: '600', color: '#E74C3C', marginTop: 16 },
  backButton: { marginTop: 20, backgroundColor: '#FF6B35', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 8 },
  backButtonText: { color: '#FFFFFF', fontWeight: '600' },
  header: { backgroundColor: '#FF6B35', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 16, elevation: 4 },
  headerBackButton: { marginRight: 16 },
  headerInfo: { flex: 1 },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: '#FFFFFF' },
  headerSubtitle: { fontSize: 14, color: 'rgba(255,255,255,0.9)' },
  saveButton: { backgroundColor: 'rgba(255,255,255,0.2)', padding: 10, borderRadius: 8 },
  saveButtonDisabled: { opacity: 0.5 },
  currentOrderSection: { backgroundColor: '#FFFFFF', padding: 16, borderBottomWidth: 1, borderBottomColor: '#E9ECEF' },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#2C3E50', marginBottom: 12 },
  currentItems: { marginBottom: 12 },
  currentItemCard: { backgroundColor: '#F8F9FA', padding: 12, borderRadius: 12, marginRight: 12, minWidth: 120 },
  currentItemName: { fontSize: 13, fontWeight: '600', color: '#2C3E50', marginBottom: 4 },
  currentItemQuantity: { fontSize: 12, color: '#7F8C8D', marginBottom: 4 },
  currentItemPrice: { fontSize: 14, fontWeight: 'bold', color: '#27AE60' },
  totalSection: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 12, borderTopWidth: 1, borderTopColor: '#E9ECEF' },
  totalLabel: { fontSize: 14, color: '#7F8C8D', fontWeight: '600' },
  totalAmount: { fontSize: 18, fontWeight: 'bold', color: '#2C3E50' },
  searchSection: { backgroundColor: '#FFFFFF', paddingHorizontal: 20, paddingVertical: 12 },
  searchContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F8F9FA', borderRadius: 12, paddingHorizontal: 16, height: 45, gap: 10 },
  searchInput: { flex: 1, fontSize: 15, color: '#2C3E50' },
  categoriesSection: { backgroundColor: '#FFFFFF', paddingVertical: 12, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: '#E9ECEF' },
  categoryButton: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, marginRight: 10, backgroundColor: '#F8F9FA', gap: 6 },
  categoryButtonActive: { backgroundColor: '#FF6B35' },
  categoryText: { fontSize: 13, color: '#2C3E50', fontWeight: '600' },
  categoryTextActive: { color: '#FFFFFF' },
  menuSection: { flex: 1 },
  menuGrid: { padding: 16 },
  menuItem: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderRadius: 12, marginBottom: 12, padding: 12, elevation: 2, alignItems: 'center' },
  itemImage: { width: 60, height: 60, borderRadius: 8, backgroundColor: '#F8F9FA' },
  itemDetails: { flex: 1, marginLeft: 12 },
  itemName: { fontSize: 14, fontWeight: '600', color: '#2C3E50', marginBottom: 4 },
  itemPrice: { fontSize: 13, color: '#27AE60', fontWeight: '600' },
  quantityControls: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FF6B35', borderRadius: 20, paddingHorizontal: 8, paddingVertical: 4, gap: 8 },
  quantityButton: { width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' },
  quantityText: { color: '#FFFFFF', fontSize: 14, fontWeight: 'bold', minWidth: 20, textAlign: 'center' },
});

export default EditOrderScreen