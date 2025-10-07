// app/screens/active-orders.js - FINAL COMPLETE VERSION
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useRouter } from "expo-router";
import { get, ref, update } from "firebase/database";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from "react-native";
import { auth, db } from "./../../config/firebaseconfig";
import { useSellerContext } from "./../../context/SellerContext";
import {
  getPrinterInfo,
  printCustomerReceipt,
  printKitchenTicket
} from "./../../services/PrintService";

const ActiveOrdersScreen = () => {
  const router = useRouter();
  const { sellerSession } = useSellerContext();
  
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('pending');
  const [printerAvailable, setPrinterAvailable] = useState(false);

  const sellerName = sellerSession?.sellerName || '';
  const restaurantId = sellerSession?.restaurantId || '';

  // Check printer availability on mount
  React.useEffect(() => {
    const checkPrinter = async () => {
      const info = getPrinterInfo();
      setPrinterAvailable(info.hasPrinter);
      
      if (!info.hasPrinter) {
        console.warn('⚠️ No printer detected!');
      } else {
        console.log('✅ Printer available:', {
          sunmi: info.sunmiPrinter,
          bluetooth: info.bluetoothPrinter,
          escpos: info.escposPrinter
        });
      }
    };
    checkPrinter();
  }, []);

  // Auto-refresh when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      console.log('Active Orders screen focused - refreshing...');
      fetchOrders();
    }, [])
  );

  const fetchOrders = async () => {
    try {
      const user = auth.currentUser;
      if (!user) {
        console.log('No user logged in');
        setLoading(false);
        return;
      }

      if (!restaurantId) {
        console.log('No restaurant ID available');
        setOrders([]);
        setLoading(false);
        return;
      }

      const ordersRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantId}/orders`);
      const snapshot = await get(ordersRef);
      
      if (snapshot.exists()) {
        const ordersData = snapshot.val();
        const ordersArray = Object.keys(ordersData)
          .map(key => ({
            id: key,
            ...ordersData[key]
          }))
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        
        setOrders(ordersArray);
        console.log(`✅ Loaded ${ordersArray.length} orders`);
      } else {
        setOrders([]);
        console.log('No orders found');
      }
    } catch (error) {
      console.error('❌ Error fetching orders:', error);
      Alert.alert('Hitilafu', 'Imeshindikana kupakia orders');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchOrders();
  };

  const formatCurrency = (amount) => {
    return `TSh ${amount?.toLocaleString() || '0'}`;
  };

  const formatTime = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('sw-TZ', { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('sw-TZ', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  const getStatusColor = (status) => {
    switch(status) {
      case 'pending': return '#F39C12';
      case 'completed': return '#27AE60';
      case 'cancelled': return '#E74C3C';
      default: return '#7F8C8D';
    }
  };

  const getStatusText = (status) => {
    switch(status) {
      case 'pending': return 'Inasubiri';
      case 'completed': return 'Imekamilika';
      case 'cancelled': return 'Imefutwa';
      default: return status;
    }
  };

  // ==========================================
  // PRINT KITCHEN TICKET - DIRECT ONLY
  // ==========================================
  const handlePrintKitchen = async (order) => {
    try {
      console.log('🖨️ Printing kitchen ticket:', order.orderNumber);
      
      const result = await printKitchenTicket(order, restaurantId);
      
      if (result.success) {
        // SUCCESS - Ticket printed!
        Alert.alert(
          '✅ Imeprintiwa!',
          `Kitchen ticket imeprintiwa kikamilifu!\n\nMethod: ${result.method === 'sunmi' ? 'Sunmi Inner Printer' : result.method === 'bluetooth' ? 'Bluetooth Printer' : 'ESC/POS Printer'}`,
          [{ text: 'Sawa' }]
        );
      } else {
        // FAILED - Show error with solutions
        if (result.needsConnection) {
          Alert.alert(
            '📡 Unganisha Printer',
            'Bluetooth printer haijaunganishwa.\n\nNenda Settings na uunganishe printer yako.',
            [
              { text: 'Hapana' },
              {
                text: '⚙️ Settings',
                onPress: () => router.push('/screens/printer-settings')
              }
            ]
          );
        } else if (result.noprinter) {
          Alert.alert(
            '⚠️ Hakuna Printer',
            'Hakuna printer iliyopatikana.\n\nUnganisha printer (Inner au Bluetooth) kwenye Settings.',
            [
              { text: 'Sawa' },
              {
                text: '⚙️ Settings',
                onPress: () => router.push('/screens/printer-settings')
              }
            ]
          );
        } else {
          Alert.alert(
            '❌ Hitilafu',
            result.error || 'Imeshindikana ku-print kitchen ticket.\n\nJaribu tena au angalia printer settings.',
            [
              { text: 'Sawa' },
              {
                text: '⚙️ Settings',
                onPress: () => router.push('/screens/printer-settings')
              }
            ]
          );
        }
      }
    } catch (error) {
      console.error('❌ Print kitchen error:', error);
      Alert.alert(
        '⚠️ Tatizo',
        'Imeshindikana ku-print.\n\n' + error.message,
        [{ text: 'Sawa' }]
      );
    }
  };

  // ==========================================
  // PRINT CUSTOMER RECEIPT - DIRECT ONLY
  // ==========================================
  const handlePrintReceipt = async (order) => {
    try {
      console.log('🖨️ Printing receipt:', order.orderNumber);
      
      const result = await printCustomerReceipt(order, restaurantId);
      
      if (result.success) {
        // SUCCESS - Receipt printed!
        Alert.alert(
          '✅ Receipt Imeprintiwa!',
          `Risiti ya mteja imeprintiwa kikamilifu!\n\nMethod: ${result.method === 'sunmi' ? 'Sunmi Inner Printer' : result.method === 'bluetooth' ? 'Bluetooth Printer' : 'ESC/POS Printer'}`,
          [{ text: 'Sawa' }]
        );
      } else {
        // FAILED - Show error with solutions
        if (result.needsConnection) {
          Alert.alert(
            '📡 Unganisha Printer',
            'Bluetooth printer haijaunganishwa.\n\nNenda Settings na uunganishe printer yako.',
            [
              { text: 'Hapana' },
              {
                text: '⚙️ Settings',
                onPress: () => router.push('/screens/printer-settings')
              }
            ]
          );
        } else if (result.noprinter) {
          Alert.alert(
            '⚠️ Hakuna Printer',
            'Hakuna printer iliyopatikana.\n\nUnganisha printer (Inner au Bluetooth) kwenye Settings.',
            [
              { text: 'Sawa' },
              {
                text: '⚙️ Settings',
                onPress: () => router.push('/screens/printer-settings')
              }
            ]
          );
        } else {
          Alert.alert(
            '❌ Hitilafu',
            result.error || 'Imeshindikana ku-print receipt.\n\nJaribu tena au angalia printer settings.',
            [
              { text: 'Sawa' },
              {
                text: '⚙️ Settings',
                onPress: () => router.push('/screens/printer-settings')
              }
            ]
          );
        }
      }
    } catch (error) {
      console.error('❌ Print receipt error:', error);
      Alert.alert(
        '⚠️ Tatizo',
        'Imeshindikana ku-print receipt.\n\n' + error.message,
        [{ text: 'Sawa' }]
      );
    }
  };

  // ==========================================
  // COMPLETE ORDER
  // ==========================================
  const completeOrder = async (order) => {
    Alert.alert(
      '💰 Kamilisha Order',
      `Mteja amelipa ${formatCurrency(order.total)}?\n\nOrder: ${order.orderNumber}`,
      [
        { text: 'Hapana', style: 'cancel' },
        {
          text: '✅ Ndio, Amelipa',
          onPress: async () => {
            try {
              const user = auth.currentUser;
              if (!user || !restaurantId) return;

              const orderRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantId}/orders/${order.id}`);
              
              const completedData = {
                status: 'completed',
                completed: true,
                completedAt: new Date().toISOString(),
                completedBy: sellerName
              };

              await update(orderRef, completedData);
              console.log('✅ Order completed:', order.id);

              // Update local state immediately
              setOrders(prevOrders => 
                prevOrders.map(o => 
                  o.id === order.id 
                    ? { ...o, ...completedData }
                    : o
                )
              );

              // Ask if user wants to print receipt NOW
              Alert.alert(
                '✅ Imekamilika!',
                `Order ${order.orderNumber} imekamilika!\n\nUngependa ku-print receipt kwa mteja sasa?`,
                [
                  { 
                    text: 'Badae',
                    onPress: () => fetchOrders()
                  },
                  {
                    text: '🖨️ Print Receipt',
                    onPress: async () => {
                      await handlePrintReceipt({ 
                        ...order, 
                        ...completedData
                      });
                      fetchOrders();
                    }
                  }
                ]
              );
            } catch (error) {
              console.error('❌ Error completing order:', error);
              Alert.alert('❌ Hitilafu', 'Imeshindikana kukamilisha order.\n\n' + error.message);
            }
          }
        }
      ]
    );
  };

  // ==========================================
  // EDIT ORDER
  // ==========================================
  const editOrder = (order) => {
    router.push({
      pathname: '/screens/edit-order',
      params: {
        orderId: order.id,
        orderNumber: order.orderNumber
      }
    });
  };

  // Filter orders
  const filteredOrders = orders.filter(order => {
    if (filter === 'all') return true;
    if (filter === 'pending') return order.status === 'pending';
    if (filter === 'completed') return order.status === 'completed';
    return true;
  });

  // Get stats
  const stats = {
    pending: orders.filter(o => o.status === 'pending').length,
    completed: orders.filter(o => o.status === 'completed').length,
    total: orders.length
  };

  // ==========================================
  // ORDER CARD RENDER
  // ==========================================
  const renderOrderCard = ({ item }) => (
    <View style={styles.orderCard}>
      {/* Header */}
      <View style={styles.orderHeader}>
        <View style={styles.orderTitleSection}>
          <View style={styles.orderNumberRow}>
            <MaterialCommunityIcons name="receipt-text" size={22} color="#FF6B35" />
            <Text style={styles.orderNumber}>{item.orderNumber}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) }]}>
            <MaterialCommunityIcons 
              name={item.status === 'completed' ? 'check-circle' : 'clock-outline'} 
              size={12} 
              color="#FFFFFF" 
            />
            <Text style={styles.statusText}>{getStatusText(item.status)}</Text>
          </View>
        </View>
        <View style={styles.timeSection}>
          <Text style={styles.orderTime}>{formatTime(item.createdAt)}</Text>
          <Text style={styles.orderDate}>{formatDate(item.createdAt)}</Text>
        </View>
      </View>

      {/* Details */}
      <View style={styles.orderDetails}>
        <View style={styles.detailRow}>
          <MaterialCommunityIcons name="account" size={16} color="#7F8C8D" />
          <Text style={styles.detailText}>{item.sellerName}</Text>
        </View>
        {item.table && (
          <View style={styles.detailRow}>
            <MaterialCommunityIcons name="table-chair" size={16} color="#7F8C8D" />
            <Text style={styles.detailText}>Meza {item.table}</Text>
          </View>
        )}
      </View>

      {/* Items */}
      <View style={styles.orderItems}>
        <View style={styles.itemsHeader}>
          <Text style={styles.itemsLabel}>Bidhaa ({item.items.length})</Text>
          <Text style={styles.itemsCount}>
            Jumla: {item.items.reduce((sum, i) => sum + i.quantity, 0)} vitu
          </Text>
        </View>
        {item.items.map((orderItem, index) => (
          <View key={index} style={styles.itemRow}>
            <View style={styles.itemLeft}>
              <Text style={styles.itemName}>{orderItem.name}</Text>
              <Text style={styles.itemQty}>x{orderItem.quantity}</Text>
            </View>
            <View style={styles.itemRight}>
              <Text style={styles.itemUnitPrice}>
                @ {formatCurrency(orderItem.price)}
              </Text>
              <Text style={styles.itemPrice}>
                {formatCurrency(orderItem.price * orderItem.quantity)}
              </Text>
            </View>
          </View>
        ))}
      </View>

      {/* Footer */}
      <View style={styles.orderFooter}>
        <View style={styles.totalSection}>
          <Text style={styles.totalLabel}>JUMLA</Text>
          <Text style={styles.totalAmount}>{formatCurrency(item.total)}</Text>
        </View>

        <View style={styles.orderActions}>
          {/* Kitchen Ticket Button - ALWAYS AVAILABLE */}
          <TouchableOpacity
            style={[styles.actionButton, styles.kitchenButton]}
            onPress={() => handlePrintKitchen(item)}
          >
            <MaterialCommunityIcons name="chef-hat" size={20} color="#3498DB" />
            <Text style={[styles.actionText, { color: '#3498DB' }]}>Jiko</Text>
          </TouchableOpacity>

          {/* Pending Order Actions */}
          {item.status === 'pending' && (
            <>
              <TouchableOpacity
                style={[styles.actionButton, styles.editButton]}
                onPress={() => editOrder(item)}
              >
                <MaterialCommunityIcons name="pencil" size={20} color="#F39C12" />
                <Text style={[styles.actionText, { color: '#F39C12' }]}>Edit</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionButton, styles.completeButton]}
                onPress={() => completeOrder(item)}
              >
                <MaterialCommunityIcons name="cash-check" size={20} color="#FFFFFF" />
                <Text style={[styles.actionText, { color: '#FFFFFF' }]}>Lipa</Text>
              </TouchableOpacity>
            </>
          )}

          {/* Completed Order Actions */}
          {item.status === 'completed' && (
            <TouchableOpacity
              style={[styles.actionButton, styles.receiptButton]}
              onPress={() => handlePrintReceipt(item)}
            >
              <MaterialCommunityIcons name="receipt" size={20} color="#27AE60" />
              <Text style={[styles.actionText, { color: '#27AE60' }]}>Risiti</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#FF6B35" />
          <Text style={styles.loadingText}>Inapakia orders...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <MaterialCommunityIcons name="arrow-left" size={24} color="#fff" />
        </TouchableOpacity>
        
        <View style={styles.headerInfo}>
          <Text style={styles.headerTitle}>Orders</Text>
          <Text style={styles.headerSubtitle}>{sellerName}</Text>
        </View>

        <View style={styles.headerButtons}>
          {/* Printer Status Indicator */}
          <TouchableOpacity
            style={[
              styles.printerStatusBadge, 
              { backgroundColor: printerAvailable ? 'rgba(39, 174, 96, 0.3)' : 'rgba(231, 76, 60, 0.3)' }
            ]}
            onPress={() => {
              const info = getPrinterInfo();
              Alert.alert(
                'Printer Status',
                `Sunmi: ${info.sunmiPrinter ? '✅' : '❌'}\nBluetooth: ${info.bluetoothPrinter ? '✅' : '❌'}\nESC/POS: ${info.escposPrinter ? '✅' : '❌'}`,
                [
                  { text: 'Sawa' },
                  { text: 'Settings', onPress: () => router.push('/screens/printer-settings') }
                ]
              );
            }}
          >
            <MaterialCommunityIcons 
              name={printerAvailable ? "printer-check" : "printer-alert"} 
              size={18} 
              color="#fff" 
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.printerSettingsButton}
            onPress={() => router.push('/screens/printer-settings')}
          >
            <MaterialCommunityIcons name="printer-settings" size={22} color="#fff" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.refreshButton}
            onPress={onRefresh}
            disabled={refreshing}
          >
            <MaterialCommunityIcons 
              name="refresh" 
              size={24} 
              color="#fff"
              style={{ transform: [{ rotate: refreshing ? '360deg' : '0deg' }] }}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Filter Section */}
      <View style={styles.filterSection}>
        <TouchableOpacity
          style={[styles.filterButton, filter === 'pending' && styles.filterButtonActive]}
          onPress={() => setFilter('pending')}
        >
          <MaterialCommunityIcons 
            name="clock-outline" 
            size={18} 
            color={filter === 'pending' ? '#FFFFFF' : '#2C3E50'} 
          />
          <Text style={[styles.filterText, filter === 'pending' && styles.filterTextActive]}>
            Zinasubiri ({stats.pending})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterButton, filter === 'completed' && styles.filterButtonActive]}
          onPress={() => setFilter('completed')}
        >
          <MaterialCommunityIcons 
            name="check-circle" 
            size={18} 
            color={filter === 'completed' ? '#FFFFFF' : '#2C3E50'} 
          />
          <Text style={[styles.filterText, filter === 'completed' && styles.filterTextActive]}>
            Zimekamilika ({stats.completed})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterButton, filter === 'all' && styles.filterButtonActive]}
          onPress={() => setFilter('all')}
        >
          <MaterialCommunityIcons 
            name="format-list-bulleted" 
            size={18} 
            color={filter === 'all' ? '#FFFFFF' : '#2C3E50'} 
          />
          <Text style={[styles.filterText, filter === 'all' && styles.filterTextActive]}>
            Zote ({stats.total})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Orders List */}
      {filteredOrders.length === 0 ? (
        <View style={styles.emptyContainer}>
          <MaterialCommunityIcons name="clipboard-text-off-outline" size={80} color="#BDC3C7" />
          <Text style={styles.emptyText}>Hakuna Orders</Text>
          <Text style={styles.emptySubtext}>
            {filter === 'all' 
              ? 'Bado hakuna order iliyotengenezwa leo'
              : filter === 'pending'
              ? 'Hakuna orders zinazosubiri\nMalipo zilizokamilika!'
              : 'Hakuna orders zilizokamilika\nEndelea kufanya kazi!'
            }
          </Text>
          {filter !== 'all' && (
            <TouchableOpacity
              style={styles.showAllButton}
              onPress={() => setFilter('all')}
            >
              <Text style={styles.showAllText}>Angalia Orders Zote</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        <FlatList
          data={filteredOrders}
          renderItem={renderOrderCard}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={['#FF6B35']}
              tintColor="#FF6B35"
            />
          }
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
};

// ==========================================
// STYLES
// ==========================================
const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#F8F9FA' 
  },
  loadingContainer: { 
    flex: 1, 
    justifyContent: 'center', 
    alignItems: 'center',
    backgroundColor: '#F8F9FA'
  },
  loadingText: { 
    marginTop: 16, 
    color: '#7F8C8D', 
    fontSize: 16,
    fontWeight: '500'
  },
  
  // Header
  header: { 
    backgroundColor: '#FF6B35', 
    flexDirection: 'row', 
    alignItems: 'center', 
    paddingHorizontal: 20, 
    paddingVertical: 18, 
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
  },
  backButton: { 
    marginRight: 16,
    padding: 4
  },
  headerInfo: { 
    flex: 1 
  },
  headerTitle: { 
    fontSize: 22, 
    fontWeight: 'bold', 
    color: '#FFFFFF' 
  },
  headerSubtitle: { 
    fontSize: 14, 
    color: 'rgba(255,255,255,0.9)', 
    marginTop: 2 
  },
  headerButtons: { 
    flexDirection: 'row', 
    gap: 10, 
    alignItems: 'center' 
  },
  printerStatusBadge: {
    padding: 10,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  printerSettingsButton: { 
    backgroundColor: 'rgba(255,255,255,0.2)', 
    padding: 10, 
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  refreshButton: { 
    backgroundColor: 'rgba(255,255,255,0.2)', 
    padding: 10, 
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  // Filter
  filterSection: { 
    flexDirection: 'row', 
    padding: 16, 
    gap: 10, 
    backgroundColor: '#FFFFFF', 
    borderBottomWidth: 1, 
    borderBottomColor: '#E9ECEF',
    elevation: 2
  },
  filterButton: { 
    flex: 1, 
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12, 
    borderRadius: 10, 
    backgroundColor: '#F8F9FA', 
    borderWidth: 2, 
    borderColor: 'transparent' 
  },
  filterButtonActive: { 
    backgroundColor: '#FF6B35', 
    borderColor: '#FF6B35',
    elevation: 2
  },
  filterText: { 
    fontSize: 13, 
    fontWeight: '700', 
    color: '#2C3E50' 
  },
  filterTextActive: { 
    color: '#FFFFFF' 
  },
  
  // List
  listContent: { 
    padding: 16,
    paddingBottom: 30
  },
  
  // Order Card
  orderCard: { 
    backgroundColor: '#FFFFFF', 
    borderRadius: 16, 
    padding: 18, 
    marginBottom: 16, 
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    borderWidth: 1,
    borderColor: '#F0F0F0'
  },
  
  // Header Section
  orderHeader: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'flex-start', 
    marginBottom: 14,
    paddingBottom: 14,
    borderBottomWidth: 2,
    borderBottomColor: '#F5F5F5',
  },
  orderTitleSection: { 
    flex: 1,
    gap: 8
  },
  orderNumberRow: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    gap: 10
  },
  orderNumber: { 
    fontSize: 19, 
    fontWeight: 'bold', 
    color: '#2C3E50' 
  },
  statusBadge: { 
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12, 
    paddingVertical: 6, 
    borderRadius: 12,
    elevation: 1
  },
  statusText: { 
    fontSize: 11, 
    fontWeight: 'bold', 
    color: '#FFFFFF' 
  },
  timeSection: { 
    alignItems: 'flex-end' 
  },
  orderTime: { 
    fontSize: 17, 
    color: '#2C3E50', 
    fontWeight: '800' 
  },
  orderDate: { 
    fontSize: 12, 
    color: '#7F8C8D', 
    marginTop: 3,
    fontWeight: '500'
  },
  
  // Details Section
  orderDetails: { 
    flexDirection: 'row', 
    gap: 16, 
    marginBottom: 14,
    flexWrap: 'wrap'
  },
  detailRow: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    gap: 6,
    backgroundColor: '#F8F9FA',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8
  },
  detailText: { 
    fontSize: 13, 
    color: '#2C3E50', 
    fontWeight: '600' 
  },
  
  // Items Section
  orderItems: { 
    marginBottom: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: '#FAFBFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#F0F0F0'
  },
  itemsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E9ECEF'
  },
  itemsLabel: { 
    fontSize: 14, 
    fontWeight: '800', 
    color: '#2C3E50'
  },
  itemsCount: {
    fontSize: 12,
    color: '#7F8C8D',
    fontWeight: '600'
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#F0F0F0'
  },
  itemLeft: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    gap: 10, 
    flex: 1 
  },
  itemName: { 
    fontSize: 14, 
    color: '#2C3E50', 
    fontWeight: '700',
    flex: 1,
  },
  itemQty: { 
    fontSize: 13, 
    color: '#FFFFFF', 
    fontWeight: '800',
    backgroundColor: '#FF6B35',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    minWidth: 40,
    textAlign: 'center'
  },
  itemRight: {
    alignItems: 'flex-end'
  },
  itemUnitPrice: {
    fontSize: 11,
    color: '#7F8C8D',
    fontWeight: '500',
    marginBottom: 2
  },
  itemPrice: { 
    fontSize: 14, 
    color: '#FF6B35', 
    fontWeight: '800' 
  },
  
  // Footer Section
  orderFooter: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    paddingTop: 14,
    borderTopWidth: 2,
    borderTopColor: '#F5F5F5'
  },
  totalSection: {
    backgroundColor: '#F8F9FA',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10
  },
  totalLabel: { 
    fontSize: 12, 
    color: '#7F8C8D', 
    marginBottom: 4,
    fontWeight: '600'
  },
  totalAmount: { 
    fontSize: 22, 
    fontWeight: 'bold', 
    color: '#2C3E50' 
  },
  
  // Actions
  orderActions: { 
    flexDirection: 'row', 
    gap: 8,
    flexWrap: 'wrap'
  },
  actionButton: { 
    flexDirection: 'column', 
    alignItems: 'center', 
    justifyContent: 'center', 
    backgroundColor: '#F8F9FA', 
    paddingHorizontal: 14, 
    paddingVertical: 10, 
    borderRadius: 12, 
    minWidth: 65,
    borderWidth: 2,
    borderColor: 'transparent',
    elevation: 1
  },
  kitchenButton: { 
    borderColor: '#3498DB30',
    backgroundColor: '#3498DB15',
  },
  editButton: { 
    borderColor: '#F39C1230',
    backgroundColor: '#F39C1215',
  },
  completeButton: { 
    backgroundColor: '#27AE60',
    borderColor: '#27AE60',
    elevation: 2
  },
  receiptButton: { 
    borderColor: '#27AE6030',
    backgroundColor: '#27AE6015',
  },
  actionText: { 
    fontSize: 11, 
    marginTop: 4, 
    fontWeight: '800' 
  },
  
  // Empty State
  emptyContainer: { 
    flex: 1, 
    justifyContent: 'center', 
    alignItems: 'center', 
    padding: 40 
  },
  emptyText: { 
    fontSize: 20, 
    fontWeight: '700', 
    color: '#2C3E50', 
    marginTop: 20, 
    textAlign: 'center' 
  },
  emptySubtext: { 
    fontSize: 15, 
    color: '#7F8C8D', 
    marginTop: 10, 
    textAlign: 'center', 
    lineHeight: 22,
    fontWeight: '500'
  },
  showAllButton: {
    marginTop: 20,
    backgroundColor: '#FF6B35',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    elevation: 2
  },
  showAllText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700'
  }
});

export default ActiveOrdersScreen;