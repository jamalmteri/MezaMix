import { useRouter } from 'expo-router';
import { get, onValue, ref, update } from 'firebase/database';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Modal,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { auth, db } from './../../config/firebaseconfig';

const AdminOrdersScreen = () => {
  const router = useRouter();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [restaurantData, setRestaurantData] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [orderModalVisible, setOrderModalVisible] = useState(false);
  const [activeTab, setActiveTab] = useState('pending'); // 'pending', 'completed'

  useEffect(() => {
    fetchRestaurantAndOrders();
  }, []);

  const fetchRestaurantAndOrders = async () => {
    try {
      const user = auth.currentUser;
      if (!user) {
        Alert.alert('Hitilafu', 'Tafadhali ingia tena');
        return;
      }

      // Fetch restaurant data
      const restaurantsRef = ref(db, `MezaMix/${user.uid}/restaurants`);
      const snapshot = await get(restaurantsRef);
      
      if (snapshot.exists()) {
        const restaurants = snapshot.val();
        const firstKey = Object.keys(restaurants)[0];
        const restaurant = {
          id: firstKey,
          ...restaurants[firstKey]
        };
        setRestaurantData(restaurant);
        
        // Fetch orders for this restaurant
        await fetchOrders(restaurant.id);
      } else {
        Alert.alert('Hitilafu', 'Hakuna restaurant iliyosajiliwa');
        setLoading(false);
      }
    } catch (error) {
      console.error('Error fetching restaurant:', error);
      setLoading(false);
    }
  };

  const fetchOrders = async (restaurantId) => {
    try {
      const user = auth.currentUser;
      const ordersRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantId}/orders`);
      
      onValue(ordersRef, (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.val();
          const ordersArray = Object.keys(data).map(key => ({
            id: key,
            ...data[key]
          }));
          // Sort orders by creation date, newest first
          const sortedOrders = ordersArray.sort((a, b) => 
            new Date(b.createdAt) - new Date(a.createdAt)
          );
          setOrders(sortedOrders);
        } else {
          setOrders([]);
        }
        setLoading(false);
      });
    } catch (error) {
      console.error('Error fetching orders:', error);
      setLoading(false);
    }
  };

  const getPendingOrders = () => {
    return orders.filter(order => !order.completed && order.status !== 'completed');
  };

  const getCompletedOrders = () => {
    return orders.filter(order => order.completed || order.status === 'completed');
  };

  const formatCurrency = (amount) => {
    return `TSh ${amount?.toLocaleString() || '0'}`;
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('sw-TZ', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const markOrderAsCompleted = async (order) => {
    try {
      const user = auth.currentUser;
      if (!user || !restaurantData) {
        Alert.alert('Hitilafu', 'Hakuna restaurant iliyopatikana');
        return;
      }

      const orderRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantData.id}/orders/${order.id}`);
      await update(orderRef, {
        completed: true,
        status: 'completed',
        completedAt: new Date().toISOString(),
        completedBy: user.displayName || 'Admin',
      });

      Alert.alert('Imefanikiwa', 'Oda imesajiliwa kama iliyokamilika');
    } catch (error) {
      console.error('Error updating order:', error);
      Alert.alert('Hitilafu', 'Imeshindikana kusasisha oda');
    }
  };

  const handleGoBack = () => {
    try {
      router.replace('/screens/home');
    } catch (error) {
      console.error('Error navigating back:', error);
      Alert.alert('Hitilafu', 'Imeshindikana kurudi nyuma');
    }
  };

  const openOrderDetails = (order) => {
    setSelectedOrder(order);
    setOrderModalVisible(true);
  };

  const renderOrderItem = ({ item }) => (
    <TouchableOpacity 
      style={styles.orderCard}
      onPress={() => openOrderDetails(item)}
    >
      <View style={styles.orderHeader}>
        <View style={styles.orderInfo}>
          <Text style={styles.orderNumber}>{item.orderNumber}</Text>
          <Text style={styles.orderDate}>{formatDate(item.createdAt)}</Text>
        </View>
        <View style={[
          styles.statusBadge,
          { backgroundColor: (item.completed || item.status === 'completed') ? '#27AE60' : '#F39C12' }
        ]}>
          <Text style={styles.statusText}>
            {(item.completed || item.status === 'completed') ? 'Imekamilika' : 'Inasubiri'}
          </Text>
        </View>
      </View>

      <View style={styles.orderBody}>
        <View style={styles.orderDetail}>
          <Icon name="person" size={16} color="#7F8C8D" />
          <Text style={styles.detailText}>Mhudumu: {item.sellerName || 'MtoaHuduma'}</Text>
        </View>
        
        <View style={styles.orderDetail}>
          <Icon name="attach-money" size={16} color="#27AE60" />
          <Text style={styles.detailText}>Jumla: {formatCurrency(item.total)}</Text>
        </View>

        {item.completedBy && (
          <View style={styles.orderDetail}>
            <Icon name="check-circle" size={16} color="#27AE60" />
            <Text style={styles.detailText}>Imekamilishwa na: {item.completedBy}</Text>
          </View>
        )}

        {item.completedAt && (
          <View style={styles.orderDetail}>
            <Icon name="schedule" size={16} color="#7F8C8D" />
            <Text style={styles.detailText}>Tarehe ya kukamilika: {formatDate(item.completedAt)}</Text>
          </View>
        )}
      </View>

      {!(item.completed || item.status === 'completed') && (
        <View style={styles.orderActions}>
          <TouchableOpacity 
            style={styles.completeButton}
            onPress={() => markOrderAsCompleted(item)}
          >
            <Icon name="check" size={18} color="#FFFFFF" />
            <Text style={styles.completeButtonText}>Thibitisha Malipo</Text>
          </TouchableOpacity>
        </View>
      )}
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#FF6B35" />
          <Text style={styles.loadingText}>Inapakia oda...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const pendingOrders = getPendingOrders();
  const completedOrders = getCompletedOrders();

  const displayedOrders = activeTab === 'pending' ? pendingOrders : completedOrders;

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton} 
          onPress={handleGoBack}
        >
          <Icon name="arrow-back" size={24} color="#FFFFFF" />
          <Text style={styles.backButtonText}>Rudi</Text>
        </TouchableOpacity>

        <View style={styles.headerLeft}>
          <Text style={styles.headerTitle}>Usimamizi wa Oda</Text>
          <Text style={styles.headerSubtitle}>
            {restaurantData?.name || 'Restaurant'}
          </Text>
        </View>
        
        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.refreshButton} onPress={fetchRestaurantAndOrders}>
            <Icon name="refresh" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Orders Stats */}
      <View style={styles.statsContainer}>
        <View style={styles.statItem}>
          <Text style={styles.statNumber}>{orders.length}</Text>
          <Text style={styles.statLabel}>Jumla ya Oda</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={[styles.statNumber, { color: '#F39C12' }]}>
            {pendingOrders.length}
          </Text>
          <Text style={styles.statLabel}>Zinasubiri</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={[styles.statNumber, { color: '#27AE60' }]}>
            {completedOrders.length}
          </Text>
          <Text style={styles.statLabel}>Zilikamilika</Text>
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabsContainer}>
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'pending' && styles.tabActive]}
          onPress={() => setActiveTab('pending')}
        >
          <Text style={[styles.tabText, activeTab === 'pending' && styles.tabTextActive]}>
            Zinasubiri ({pendingOrders.length})
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'completed' && styles.tabActive]}
          onPress={() => setActiveTab('completed')}
        >
          <Text style={[styles.tabText, activeTab === 'completed' && styles.tabTextActive]}>
            Zilikamilika ({completedOrders.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Orders List */}
      {displayedOrders.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Icon 
            name={activeTab === 'pending' ? "schedule" : "check-circle"} 
            size={64} 
            color="#BDC3C7" 
          />
          <Text style={styles.emptyTitle}>
            {activeTab === 'pending' ? 'Hakuna Oda Zinasubiri' : 'Hakuna Oda Zilizokamilika'}
          </Text>
          <Text style={styles.emptySubtitle}>
            {activeTab === 'pending' 
              ? 'Hakuna oda mpya zinazosubiri malipo kwa sasa'
              : 'Hakuna oda zilizokamilika bado'
            }
          </Text>
        </View>
      ) : (
        <FlatList
          data={displayedOrders}
          renderItem={renderOrderItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Order Details Modal */}
      <Modal
        visible={orderModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setOrderModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Maelezo ya Oda</Text>
              <TouchableOpacity onPress={() => setOrderModalVisible(false)}>
                <Icon name="close" size={24} color="#2C3E50" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              {selectedOrder && (
                <>
                  <View style={styles.detailSection}>
                    <Text style={styles.sectionTitle}>Maelezo ya Msingi</Text>
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Namba ya Oda:</Text>
                      <Text style={styles.detailValue}>{selectedOrder.orderNumber}</Text>
                    </View>
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Tarehe:</Text>
                      <Text style={styles.detailValue}>{formatDate(selectedOrder.createdAt)}</Text>
                    </View>
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Hali:</Text>
                      <Text style={[
                        styles.detailValue, 
                        { color: (selectedOrder.completed || selectedOrder.status === 'completed') ? '#27AE60' : '#F39C12' }
                      ]}>
                        {(selectedOrder.completed || selectedOrder.status === 'completed') ? 'Imekamilika' : 'Inasubiri'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.detailSection}>
                    <Text style={styles.sectionTitle}>Maelezo ya Mtoa huduma</Text>
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Jina:</Text>
                      <Text style={styles.detailValue}>{selectedOrder.sellerName || 'MtoaHuduma'}</Text>
                    </View>
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>ID ya Mteja:</Text>
                      <Text style={styles.detailValue}>{selectedOrder.sellerId || 'Hakuna'}</Text>
                    </View>
                  </View>

                  <View style={styles.detailSection}>
                    <Text style={styles.sectionTitle}>Maelezo ya Malipo</Text>
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Jumla:</Text>
                      <Text style={[styles.detailValue, { color: '#27AE60', fontWeight: 'bold' }]}>
                        {formatCurrency(selectedOrder.total)}
                      </Text>
                    </View>
                    {selectedOrder.completedBy && (
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Imekamilishwa na:</Text>
                        <Text style={styles.detailValue}>{selectedOrder.completedBy}</Text>
                      </View>
                    )}
                    {selectedOrder.completedAt && (
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Tarehe ya Kukamilika:</Text>
                        <Text style={styles.detailValue}>{formatDate(selectedOrder.completedAt)}</Text>
                      </View>
                    )}
                  </View>

                  {!(selectedOrder.completed || selectedOrder.status === 'completed') && (
                    <TouchableOpacity 
                      style={styles.completeButtonLarge}
                      onPress={() => {
                        markOrderAsCompleted(selectedOrder);
                        setOrderModalVisible(false);
                      }}
                    >
                      <Icon name="check" size={20} color="#FFFFFF" />
                      <Text style={styles.completeButtonText}>Thibitisha Kuwa Oda Imelipwa</Text>
                    </TouchableOpacity>
                  )}
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    color: '#7F8C8D',
    fontSize: 14,
  },
  header: {
    backgroundColor: '#FF6B35',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.2)',
    marginRight: 12,
  },
  backButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 4,
  },
  headerLeft: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  headerSubtitle: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.9)',
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  refreshButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  statsContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    padding: 16,
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2C3E50',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#7F8C8D',
  },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 12,
    padding: 4,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 8,
  },
  tabActive: {
    backgroundColor: '#FF6B35',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#7F8C8D',
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  listContent: {
    padding: 16,
    paddingBottom: 20,
  },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  orderInfo: {
    flex: 1,
  },
  orderNumber: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2C3E50',
    marginBottom: 4,
  },
  orderDate: {
    fontSize: 12,
    color: '#7F8C8D',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginLeft: 8,
  },
  statusText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: 'bold',
  },
  orderBody: {
    marginBottom: 12,
  },
  orderDetail: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  detailText: {
    fontSize: 14,
    color: '#2C3E50',
    marginLeft: 8,
  },
  orderActions: {
    borderTopWidth: 1,
    borderTopColor: '#E9ECEF',
    paddingTop: 12,
  },
  completeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#27AE60',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    gap: 8,
  },
  completeButtonLarge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#27AE60',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 8,
    gap: 8,
    marginTop: 16,
  },
  completeButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#2C3E50',
    marginTop: 16,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#7F8C8D',
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 20,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E9ECEF',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2C3E50',
  },
  modalBody: {
    padding: 20,
  },
  detailSection: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2C3E50',
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F8F9FA',
  },
  detailLabel: {
    fontSize: 14,
    color: '#7F8C8D',
    flex: 1,
  },
  detailValue: {
    fontSize: 14,
    color: '#2C3E50',
    fontWeight: '500',
    flex: 1,
    textAlign: 'right',
  },
});

export default AdminOrdersScreen;