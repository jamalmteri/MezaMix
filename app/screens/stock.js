import { useRouter } from 'expo-router';
import { get, onValue, push, ref, set, update } from 'firebase/database';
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
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { auth, db } from './../../config/firebaseconfig';

const SimpleStockScreen = () => {
  const router = useRouter();
  const [stockItems, setStockItems] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [restaurantData, setRestaurantData] = useState(null);
  const [activeTab, setActiveTab] = useState('stock'); // 'stock' or 'historia'
  const [selectedProductId, setSelectedProductId] = useState(null); // For filtering
  
  // Modals
  const [addItemModalVisible, setAddItemModalVisible] = useState(false);
  const [transactionModalVisible, setTransactionModalVisible] = useState(false);
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [transactionType, setTransactionType] = useState('in'); // 'in', 'out', 'adjust'
  
  // Form states
  const [itemName, setItemName] = useState('');
  const [itemUnit, setItemUnit] = useState('kg');
  const [currentStock, setCurrentStock] = useState('');
  const [minStockLevel, setMinStockLevel] = useState('');
  const [unitCost, setUnitCost] = useState(''); // Bei ya kununua per unit
  
  // Transaction form
  const [quantity, setQuantity] = useState('');
  const [cost, setCost] = useState('');
  const [notes, setNotes] = useState('');

  const unitOptions = ['kg', 'ltr', 'pcs', 'mfuko', 'chupa', 'bakuli', 'karatasi'];

  useEffect(() => {
    fetchRestaurantAndStock();
  }, []);

  useEffect(() => {
    if (restaurantData) {
      if (activeTab === 'historia') {
        fetchTransactions(restaurantData.id, selectedProductId);
      }
    }
  }, [activeTab, selectedProductId, restaurantData]);

  // Calculate total stock value
  const getTotalStockValue = () => {
    return stockItems.reduce((total, item) => {
      const value = (item.currentStock || 0) * (item.unitCost || 0);
      return total + value;
    }, 0);
  };

  const fetchRestaurantAndStock = async () => {
    try {
      const user = auth.currentUser;
      if (!user) {
        Alert.alert('Hitilafu', 'Tafadhali ingia tena');
        return;
      }

      const restaurantsRef = ref(db, `MezaMix/${user.uid}/restaurants`);
      const snapshot = await get(restaurantsRef);
      
      if (snapshot.exists()) {
        const restaurants = snapshot.val();
        const firstKey = Object.keys(restaurants)[0];
        const restaurant = { id: firstKey, ...restaurants[firstKey] };
        setRestaurantData(restaurant);
        
        await fetchStockItems(restaurant.id);
        await fetchTransactions(restaurant.id);
      } else {
        setLoading(false);
      }
    } catch (error) {
      console.error('Error fetching restaurant:', error);
      setLoading(false);
    }
  };

  const fetchStockItems = async (restaurantId) => {
    try {
      const user = auth.currentUser;
      const stockRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantId}/stock`);
      
      onValue(stockRef, (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.val();
          const itemsArray = Object.keys(data).map(key => ({
            id: key,
            ...data[key]
          }));
          setStockItems(itemsArray);
        } else {
          setStockItems([]);
        }
        setLoading(false);
      });
    } catch (error) {
      console.error('Error fetching stock:', error);
      setLoading(false);
    }
  };

  /**
   * 📜 FETCH TRANSACTIONS - Optimized version
   */
  const fetchTransactions = async (restaurantId, filterItemId = null) => {
    try {
      const user = auth.currentUser;
      const transRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantId}/stockTransactions`);
      
      const snapshot = await get(transRef);
      if (snapshot.exists()) {
        const data = snapshot.val();
        const transArray = [];

        Object.keys(data).forEach(itemId => {
          if (filterItemId && itemId !== filterItemId) return;

          const itemTransactions = data[itemId];
          
          Object.keys(itemTransactions).forEach(tarehe => {
            const dayData = itemTransactions[tarehe];
            
            if (dayData.maelezo && Array.isArray(dayData.maelezo)) {
              dayData.maelezo.forEach((detail, index) => {
                transArray.push({
                  id: `${itemId}-${tarehe}-${index}`,
                  itemId: itemId,
                  itemName: dayData.jinaLaBidhaa || 'Bidhaa',
                  type: detail.aina,
                  quantity: detail.kiasi,
                  cost: detail.gharama || 0,
                  notes: detail.ujumbe || '',
                  date: detail.wakati,
                  tarehe: tarehe
                });
              });
            }
          });
        });

        transArray.sort((a, b) => new Date(b.date) - new Date(a.date));
        setTransactions(transArray.slice(0, 100));
      } else {
        setTransactions([]);
      }
    } catch (error) {
      console.error('Error fetching transactions:', error);
      setTransactions([]);
    }
  };

  /**
   * ➕ ADD NEW STOCK ITEM
   */
  const addStockItem = async () => {
    if (!itemName.trim()) {
      Alert.alert('Hitilafu', 'Weka jina la bidhaa');
      return;
    }
    if (!currentStock || isNaN(currentStock) || Number(currentStock) < 0) {
      Alert.alert('Hitilafu', 'Weka hisa ya sasa sahihi');
      return;
    }
    if (!unitCost || isNaN(unitCost) || Number(unitCost) < 0) {
      Alert.alert('Hitilafu', 'Weka bei ya kununua sahihi');
      return;
    }

    try {
      const user = auth.currentUser;
      if (!user || !restaurantData) return;

      const stockData = {
        name: itemName.trim(),
        unit: itemUnit,
        currentStock: Number(currentStock),
        minStockLevel: minStockLevel ? Number(minStockLevel) : 0,
        unitCost: Number(unitCost), // Bei ya kununua per unit
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const stockRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantData.id}/stock`);
      const newItemRef = push(stockRef);
      await set(newItemRef, stockData);

      // Record initial transaction
      const totalCost = Number(currentStock) * Number(unitCost);
      await recordTransaction(
        newItemRef.key, 
        itemName.trim(), 
        'in', 
        Number(currentStock), 
        totalCost, 
        'Hisa ya awali'
      );

      setAddItemModalVisible(false);
      resetAddForm();
      Alert.alert('Imefanikiwa', 'Bidhaa imeongezwa kwenye stock');
    } catch (error) {
      console.error('Error adding stock item:', error);
      Alert.alert('Hitilafu', 'Imeshindikana kuongeza bidhaa');
    }
  };

  /**
   * 📝 RECORD TRANSACTION - Optimized to aggregate by date
   */
  const recordTransaction = async (itemId, itemName, type, qty, cost, note) => {
    try {
      const user = auth.currentUser;
      if (!user || !restaurantData) return;

      const tarehe = new Date().toISOString().split('T')[0];
      const njiaYaMuamala = `MezaMix/${user.uid}/restaurants/${restaurantData.id}/stockTransactions/${itemId}/${tarehe}`;
      const muamalaRef = ref(db, njiaYaMuamala);

      const snapshot = await get(muamalaRef);
      
      if (snapshot.exists()) {
        const dataIliyopo = snapshot.val();
        
        const idadiYaKuingia = type === 'in' 
          ? (dataIliyopo.idadiYaKuingia || 0) + qty 
          : (dataIliyopo.idadiYaKuingia || 0);
        
        const idadiYaKutoka = type === 'out' 
          ? (dataIliyopo.idadiYaKutoka || 0) + qty 
          : (dataIliyopo.idadiYaKutoka || 0);
        
        const marekebisho = type === 'adjust' ? qty : (dataIliyopo.marekebisho || 0);
        
        const jumlaGharama = type === 'in' 
          ? (dataIliyopo.gharama || 0) + cost 
          : (dataIliyopo.gharama || 0);

        const maelewaMpya = dataIliyopo.maelezo || [];
        maelewaMpya.push({
          wakati: new Date().toISOString(),
          aina: type,
          kiasi: qty,
          ujumbe: note,
          gharama: cost
        });

        await update(muamalaRef, {
          idadiYaKuingia,
          idadiYaKutoka,
          marekebisho,
          gharama: jumlaGharama,
          maelezo: maelewaMpya,
          imesasishwa: new Date().toISOString(),
        });

      } else {
        const dataYaMuamala = {
          jinaLaBidhaa: itemName,
          itemId: itemId,
          idadiYaKuingia: type === 'in' ? qty : 0,
          idadiYaKutoka: type === 'out' ? qty : 0,
          marekebisho: type === 'adjust' ? qty : 0,
          gharama: type === 'in' ? cost : 0,
          maelezo: [{
            wakati: new Date().toISOString(),
            aina: type,
            kiasi: qty,
            ujumbe: note,
            gharama: cost
          }],
          tarehe: tarehe,
          imeundwa: new Date().toISOString(),
          imesasishwa: new Date().toISOString(),
        };

        await set(muamalaRef, dataYaMuamala);
      }

      await fetchTransactions(restaurantData.id, selectedProductId);
    } catch (error) {
      console.error('Error recording transaction:', error);
    }
  };

  /**
   * 📦 OPEN TRANSACTION MODAL
   */
  const openTransactionModal = (item, type) => {
    setSelectedItem(item);
    setTransactionType(type);
    setQuantity('');
    setCost('');
    setNotes('');
    setTransactionModalVisible(true);
  };

  /**
   * ✅ SUBMIT TRANSACTION
   */
  const submitTransaction = async () => {
    if (!quantity || isNaN(quantity) || Number(quantity) <= 0) {
      Alert.alert('Hitilafu', 'Weka kiasi sahihi');
      return;
    }

    try {
      const user = auth.currentUser;
      if (!user || !restaurantData) return;

      const qty = Number(quantity);
      const currentQty = Number(selectedItem.currentStock) || 0;
      let newStock = currentQty;
      let actionLabel = '';
      let transactionCost = 0;

      if (transactionType === 'in') {
        newStock = currentQty + qty;
        actionLabel = 'Imeingizwa';
        // Calculate cost: if user enters total cost, use it; otherwise calculate from unit cost
        transactionCost = cost ? Number(cost) : qty * (selectedItem.unitCost || 0);
      } else if (transactionType === 'out') {
        newStock = Math.max(0, currentQty - qty);
        actionLabel = 'Imetolewa';
        transactionCost = 0;
      } else if (transactionType === 'adjust') {
        newStock = qty;
        actionLabel = 'Imesasishwa';
        transactionCost = 0;
      }

      // Update stock item
      const itemRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantData.id}/stock/${selectedItem.id}`);
      await update(itemRef, {
        currentStock: newStock,
        updatedAt: new Date().toISOString(),
      });

      // Record transaction
      await recordTransaction(
        selectedItem.id,
        selectedItem.name,
        transactionType,
        qty,
        transactionCost,
        notes || (transactionType === 'in' ? 'Ununuzi' : transactionType === 'out' ? 'Matumizi' : 'Marekebisho')
      );

      setTransactionModalVisible(false);
      Alert.alert(
        '✅ Imefanikiwa',
        `${selectedItem.name} ${actionLabel}\n\n` +
        `Zamani: ${currentQty} ${selectedItem.unit}\n` +
        `Sasa: ${newStock} ${selectedItem.unit}`
      );
    } catch (error) {
      console.error('Error submitting transaction:', error);
      Alert.alert('Hitilafu', 'Imeshindikana kusajili muamala');
    }
  };

  /**
   * 🗑️ DELETE STOCK ITEM
   */
  const deleteStockItem = (item) => {
    Alert.alert(
      'Thibitisha Ufutaji',
      `Una uhakika unataka kufuta "${item.name}"?`,
      [
        { text: 'Ghairi', style: 'cancel' },
        {
          text: 'Futa',
          style: 'destructive',
          onPress: async () => {
            try {
              const user = auth.currentUser;
              const itemRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantData.id}/stock/${item.id}`);
              await set(itemRef, null);
              Alert.alert('Imefutwa', 'Bidhaa imefutwa');
            } catch (error) {
              Alert.alert('Hitilafu', 'Imeshindikana kufuta');
            }
          }
        }
      ]
    );
  };

  /**
   * 👁️ VIEW PRODUCT MOVEMENTS
   */
  const viewProductMovements = (item) => {
    setSelectedProductId(item.id);
    setActiveTab('historia');
    fetchTransactions(restaurantData.id, item.id);
  };

  const resetAddForm = () => {
    setItemName('');
    setItemUnit('kg');
    setCurrentStock('');
    setMinStockLevel('');
    setUnitCost('');
  };

  const getStockStatus = (item) => {
    if (item.currentStock === 0) {
      return { color: '#E74C3C', text: 'Imeisha', icon: 'cancel' };
    } else if (item.minStockLevel && item.currentStock <= item.minStockLevel) {
      return { color: '#F39C12', text: 'Kidogo', icon: 'warning' };
    } else {
      return { color: '#27AE60', text: 'Inatosha', icon: 'check-circle' };
    }
  };

  const getTransactionIcon = (type) => {
    if (type === 'in') return { icon: 'arrow-downward', color: '#27AE60' };
    if (type === 'out') return { icon: 'arrow-upward', color: '#E74C3C' };
    return { icon: 'edit', color: '#3498DB' };
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('sw-TZ', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  };

  const formatCurrency = (amount) => {
    return `TSh ${amount?.toLocaleString() || '0'}`;
  };

  const renderStockItem = ({ item }) => {
    const status = getStockStatus(item);
    const itemValue = (item.currentStock || 0) * (item.unitCost || 0);
    
    return (
      <View style={styles.stockCard}>
        <View style={styles.stockHeader}>
          <View style={styles.stockInfo}>
            <Text style={styles.stockName}>{item.name}</Text>
            <View style={styles.stockDetails}>
              <View style={[styles.stockBadge, { backgroundColor: status.color }]}>
                <Icon name={status.icon} size={12} color="#FFFFFF" />
                <Text style={styles.stockBadgeText}>{status.text}</Text>
              </View>
              <Text style={styles.stockQuantity}>
                {item.currentStock} {item.unit}
              </Text>
            </View>
            
            {/* Value Display */}
            <View style={styles.valueContainer}>
              <View style={styles.valueItem}>
                <Text style={styles.valueLabel}>Bei/Unit:</Text>
                <Text style={styles.valueAmount}>{formatCurrency(item.unitCost || 0)}</Text>
              </View>
              <View style={styles.valueDivider} />
              <View style={styles.valueItem}>
                <Text style={styles.valueLabel}>Thamani:</Text>
                <Text style={[styles.valueAmount, { color: '#27AE60', fontWeight: 'bold' }]}>
                  {formatCurrency(itemValue)}
                </Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.stockActions}>
          <TouchableOpacity 
            style={[styles.actionBtn, { backgroundColor: '#27AE60' }]}
            onPress={() => openTransactionModal(item, 'in')}
          >
            <Icon name="add" size={18} color="#FFFFFF" />
            <Text style={styles.actionBtnText}>Ingiza</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.actionBtn, { backgroundColor: '#E74C3C' }]}
            onPress={() => openTransactionModal(item, 'out')}
          >
            <Icon name="remove" size={18} color="#FFFFFF" />
            <Text style={styles.actionBtnText}>Toa</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.actionBtn, { backgroundColor: '#3498DB' }]}
            onPress={() => openTransactionModal(item, 'adjust')}
          >
            <Icon name="edit" size={18} color="#FFFFFF" />
            <Text style={styles.actionBtnText}>Rekebisha</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.actionBtn, { backgroundColor: '#95A5A6' }]}
            onPress={() => deleteStockItem(item)}
          >
            <Icon name="delete" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        <TouchableOpacity 
          style={styles.viewHistoryBtn}
          onPress={() => viewProductMovements(item)}
        >
          <Icon name="timeline" size={16} color="#3498DB" />
          <Text style={styles.viewHistoryText}>Angalia Mwendo wa {item.name}</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renderTransaction = ({ item }) => {
    const txIcon = getTransactionIcon(item.type);
    
    return (
      <View style={styles.transactionCard}>
        <View style={[styles.transactionIcon, { backgroundColor: txIcon.color + '20' }]}>
          <Icon name={txIcon.icon} size={20} color={txIcon.color} />
        </View>
        <View style={styles.transactionInfo}>
          <Text style={styles.transactionName}>{item.itemName}</Text>
          <Text style={styles.transactionNotes}>{item.notes}</Text>
          <Text style={styles.transactionDate}>{formatDate(item.date)}</Text>
        </View>
        <View style={styles.transactionAmount}>
          <Text style={[styles.transactionQty, { color: txIcon.color }]}>
            {item.type === 'out' ? '-' : '+'}{item.quantity}
          </Text>
          {item.cost > 0 && (
            <Text style={styles.transactionCost}>{formatCurrency(item.cost)}</Text>
          )}
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#FF6B35" />
          <Text style={styles.loadingText}>Inapakia stock...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Icon name="arrow-back" size={24} color="#FFFFFF" />
          <Text style={styles.backButtonText}>Rudi</Text>
        </TouchableOpacity>
        
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>📦 Usimamizi wa Stock</Text>
          <Text style={styles.headerSubtitle}>{restaurantData?.name}</Text>
        </View>
        
        <TouchableOpacity 
          style={styles.addButton} 
          onPress={() => setAddItemModalVisible(true)}
        >
          <Icon name="add" size={24} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        <TouchableOpacity 
          style={activeTab === 'stock' ? styles.tabActive : styles.tab}
          onPress={() => {
            setActiveTab('stock');
            setSelectedProductId(null);
          }}
        >
          <Icon name="inventory" size={20} color={activeTab === 'stock' ? '#FF6B35' : '#7F8C8D'} />
          <Text style={activeTab === 'stock' ? styles.tabTextActive : styles.tabText}>Stock</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={activeTab === 'historia' ? styles.tabActive : styles.tab}
          onPress={() => {
            setActiveTab('historia');
            if (!selectedProductId) {
              fetchTransactions(restaurantData.id);
            }
          }}
        >
          <Icon name="history" size={20} color={activeTab === 'historia' ? '#FF6B35' : '#7F8C8D'} />
          <Text style={activeTab === 'historia' ? styles.tabTextActive : styles.tabText}>
            Historia ({transactions.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Stock Value Summary Card */}
      {activeTab === 'stock' && stockItems.length > 0 && (
        <View style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <View style={styles.summaryItem}>
              <Icon name="inventory-2" size={24} color="#3498DB" />
              <View style={styles.summaryTextContainer}>
                <Text style={styles.summaryLabel}>Jumla ya Bidhaa</Text>
                <Text style={styles.summaryValue}>{stockItems.length}</Text>
              </View>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Icon name="account-balance-wallet" size={24} color="#27AE60" />
              <View style={styles.summaryTextContainer}>
                <Text style={styles.summaryLabel}>Thamani ya Jumla</Text>
                <Text style={[styles.summaryValue, { color: '#27AE60' }]}>
                  {formatCurrency(getTotalStockValue())}
                </Text>
              </View>
            </View>
          </View>
        </View>
      )}

      {/* Filter Bar */}
      {activeTab === 'historia' && (
        <View style={styles.filterBar}>
          <Text style={styles.filterLabel}>
            {selectedProductId 
              ? `Bidhaa: ${stockItems.find(i => i.id === selectedProductId)?.name}` 
              : 'Bidhaa Zote'}
          </Text>
          <TouchableOpacity 
            style={styles.filterButton}
            onPress={() => setFilterModalVisible(true)}
          >
            <Icon name="filter-list" size={18} color="#FF6B35" />
            <Text style={styles.filterButtonText}>Chagua Bidhaa</Text>
          </TouchableOpacity>
          {selectedProductId && (
            <TouchableOpacity 
              style={styles.clearFilterButton}
              onPress={() => {
                setSelectedProductId(null);
                fetchTransactions(restaurantData.id);
              }}
            >
              <Icon name="close" size={18} color="#E74C3C" />
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Stock Items */}
      {activeTab === 'stock' && (
        stockItems.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Icon name="inventory" size={64} color="#BDC3C7" />
            <Text style={styles.emptyTitle}>Hakuna Bidhaa kwenye Stock</Text>
            <Text style={styles.emptySubtitle}>
              Bonyeza "+" ili kuongeza bidhaa za kwanza
            </Text>
            <TouchableOpacity 
              style={styles.emptyButton} 
              onPress={() => setAddItemModalVisible(true)}
            >
              <Text style={styles.emptyButtonText}>Ongeza Bidhaa</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            data={stockItems}
            renderItem={renderStockItem}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )
      )}

      {/* Historia Tab */}
      {activeTab === 'historia' && (
        transactions.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Icon name="history" size={64} color="#BDC3C7" />
            <Text style={styles.emptyTitle}>Hakuna Historia</Text>
            <Text style={styles.emptySubtitle}>
              {selectedProductId 
                ? 'Hakuna miamala kwa bidhaa hii' 
                : 'Miamala yako itaonekana hapa'}
            </Text>
          </View>
        ) : (
          <FlatList
            data={transactions}
            renderItem={renderTransaction}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )
      )}

      {/* Filter Modal */}
      <Modal
        visible={filterModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setFilterModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Chagua Bidhaa</Text>
              <TouchableOpacity onPress={() => setFilterModalVisible(false)}>
                <Icon name="close" size={24} color="#2C3E50" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <TouchableOpacity
                style={[styles.filterItem, !selectedProductId && styles.filterItemActive]}
                onPress={() => {
                  setSelectedProductId(null);
                  fetchTransactions(restaurantData.id);
                  setFilterModalVisible(false);
                }}
              >
                <Icon name="select-all" size={24} color={!selectedProductId ? '#FF6B35' : '#7F8C8D'} />
                <Text style={styles.filterItemText}>Bidhaa Zote</Text>
                {!selectedProductId && <Icon name="check" size={20} color="#FF6B35" />}
              </TouchableOpacity>

              {stockItems.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.filterItem, selectedProductId === item.id && styles.filterItemActive]}
                  onPress={() => {
                    setSelectedProductId(item.id);
                    fetchTransactions(restaurantData.id, item.id);
                    setFilterModalVisible(false);
                  }}
                >
                  <Icon 
                    name="inventory" 
                    size={24} 
                    color={selectedProductId === item.id ? '#FF6B35' : '#7F8C8D'} 
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.filterItemText}>{item.name}</Text>
                    <Text style={styles.filterItemSubtext}>{item.currentStock} {item.unit}</Text>
                  </View>
                  {selectedProductId === item.id && <Icon name="check" size={20} color="#FF6B35" />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Add Item Modal */}
      <Modal
        visible={addItemModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setAddItemModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>➕ Ongeza Bidhaa Mpya</Text>
              <TouchableOpacity onPress={() => setAddItemModalVisible(false)}>
                <Icon name="close" size={24} color="#2C3E50" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <View style={styles.formGroup}>
                <Text style={styles.label}>Jina la Bidhaa *</Text>
                <TextInput
                  style={styles.input}
                  value={itemName}
                  onChangeText={setItemName}
                  placeholder="Mf. Mchele, Nyama, Mafuta..."
                  placeholderTextColor="#95A5A6"
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Kitengo cha Kipimo *</Text>
                <View style={styles.unitButtons}>
                  {unitOptions.map((unit) => (
                    <TouchableOpacity
                      key={unit}
                      style={[
                        styles.unitButton,
                        itemUnit === unit && styles.unitButtonActive
                      ]}
                      onPress={() => setItemUnit(unit)}
                    >
                      <Text style={[
                        styles.unitButtonText,
                        itemUnit === unit && styles.unitButtonTextActive
                      ]}>
                        {unit}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Bei ya Kununua (Per {itemUnit}) *</Text>
                <TextInput
                  style={styles.input}
                  value={unitCost}
                  onChangeText={setUnitCost}
                  placeholder="Mf. 2000"
                  placeholderTextColor="#95A5A6"
                  keyboardType="numeric"
                />
                <Text style={styles.helperText}>
                  Bei ya kununua kwa kila {itemUnit} moja
                </Text>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Hisa ya Sasa *</Text>
                <TextInput
                  style={styles.input}
                  value={currentStock}
                  onChangeText={setCurrentStock}
                  placeholder="Mf. 50"
                  placeholderTextColor="#95A5A6"
                  keyboardType="numeric"
                />
              </View>

              {currentStock && unitCost && (
                <View style={styles.calculationBox}>
                  <Text style={styles.calculationLabel}>Thamani ya Jumla:</Text>
                  <Text style={styles.calculationValue}>
                    {formatCurrency(Number(currentStock || 0) * Number(unitCost || 0))}
                  </Text>
                </View>
              )}

              <View style={styles.formGroup}>
                <Text style={styles.label}>Kiwango cha Chini (si lazima)</Text>
                <TextInput
                  style={styles.input}
                  value={minStockLevel}
                  onChangeText={setMinStockLevel}
                  placeholder="Mf. 10"
                  placeholderTextColor="#95A5A6"
                  keyboardType="numeric"
                />
                <Text style={styles.helperText}>
                  Utapokea onyo hisa inapokuwa chini ya kiwango hiki
                </Text>
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity 
                style={styles.cancelButton}
                onPress={() => setAddItemModalVisible(false)}
              >
                <Text style={styles.cancelButtonText}>Ghairi</Text>
              </TouchableOpacity>
              
              <TouchableOpacity style={styles.saveButton} onPress={addStockItem}>
                <Icon name="save" size={20} color="#FFFFFF" />
                <Text style={styles.saveButtonText}>Hifadhi</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Transaction Modal */}
      <Modal
        visible={transactionModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setTransactionModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {transactionType === 'in' ? '📥 Ingiza Stock' : 
                 transactionType === 'out' ? '📤 Toa Stock' : 
                 '✏️ Rekebisha Stock'}
              </Text>
              <TouchableOpacity onPress={() => setTransactionModalVisible(false)}>
                <Icon name="close" size={24} color="#2C3E50" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <View style={styles.currentStockInfo}>
                <Text style={styles.currentStockLabel}>
                  {selectedItem?.name}
                </Text>
                <Text style={styles.currentStockValue}>
                  Sasa: {selectedItem?.currentStock} {selectedItem?.unit}
                </Text>
                <Text style={styles.currentStockCost}>
                  Bei/Unit: {formatCurrency(selectedItem?.unitCost || 0)}
                </Text>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>
                  {transactionType === 'adjust' ? 'Hisa Mpya' : 'Kiasi'} *
                </Text>
                <TextInput
                  style={styles.input}
                  value={quantity}
                  onChangeText={setQuantity}
                  placeholder={transactionType === 'adjust' ? 'Weka hisa sahihi' : 'Weka kiasi'}
                  placeholderTextColor="#95A5A6"
                  keyboardType="numeric"
                />
              </View>

              {transactionType === 'in' && (
                <View style={styles.formGroup}>
                  <Text style={styles.label}>Bei ya Jumla (si lazima)</Text>
                  <TextInput
                    style={styles.input}
                    value={cost}
                    onChangeText={setCost}
                    placeholder={`Mf. ${(Number(quantity || 0) * (selectedItem?.unitCost || 0)).toLocaleString()}`}
                    placeholderTextColor="#95A5A6"
                    keyboardType="numeric"
                  />
                  <Text style={styles.helperText}>
                    Kama haufanyi kitu, itahesabu: {quantity || 0} × {formatCurrency(selectedItem?.unitCost || 0)} = {formatCurrency((Number(quantity || 0) * (selectedItem?.unitCost || 0)))}
                  </Text>
                </View>
              )}

              <View style={styles.formGroup}>
                <Text style={styles.label}>Maelezo (si lazima)</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="Mf. Ununuzi kutoka XYZ supplier"
                  placeholderTextColor="#95A5A6"
                  multiline
                  numberOfLines={3}
                />
              </View>

              {quantity && (
                <View style={styles.previewBox}>
                  <Text style={styles.previewTitle}>📊 Muhtasari:</Text>
                  <Text style={styles.previewText}>
                    Zamani: {selectedItem?.currentStock} {selectedItem?.unit}
                  </Text>
                  <Text style={styles.previewText}>
                    {transactionType === 'in' ? 'Ongeza' : 
                     transactionType === 'out' ? 'Toa' : 
                     'Badilisha kwenda'}: {quantity} {selectedItem?.unit}
                  </Text>
                  <Text style={[styles.previewText, { color: '#27AE60', fontWeight: 'bold' }]}>
                    Mpya: {transactionType === 'adjust' ? quantity : 
                           transactionType === 'in' ? 
                           (Number(selectedItem?.currentStock || 0) + Number(quantity)) :
                           Math.max(0, Number(selectedItem?.currentStock || 0) - Number(quantity))} {selectedItem?.unit}
                  </Text>
                  {transactionType === 'in' && (
                    <Text style={styles.previewText}>
                      Gharama: {formatCurrency(cost ? Number(cost) : (Number(quantity || 0) * (selectedItem?.unitCost || 0)))}
                    </Text>
                  )}
                </View>
              )}
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity 
                style={styles.cancelButton}
                onPress={() => setTransactionModalVisible(false)}
              >
                <Text style={styles.cancelButtonText}>Ghairi</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={[styles.saveButton, { 
                  backgroundColor: transactionType === 'in' ? '#27AE60' : 
                                  transactionType === 'out' ? '#E74C3C' : '#3498DB' 
                }]}
                onPress={submitTransaction}
              >
                <Icon name="check" size={20} color="#FFFFFF" />
                <Text style={styles.saveButtonText}>Thibitisha</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8F9FA' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, color: '#7F8C8D', fontSize: 14 },
  header: {
    backgroundColor: '#FF6B35',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    elevation: 4,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  backButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '500', marginLeft: 4 },
  headerCenter: { flex: 1, alignItems: 'center' },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: '#FFFFFF' },
  headerSubtitle: { fontSize: 12, color: 'rgba(255,255,255,0.9)', marginTop: 2 },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E9ECEF',
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    marginRight: 8,
    gap: 6,
  },
  tabActive: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    marginRight: 8,
    backgroundColor: '#FFF3E0',
    gap: 6,
  },
  tabText: { fontSize: 13, color: '#7F8C8D', fontWeight: '500' },
  tabTextActive: { fontSize: 13, color: '#FF6B35', fontWeight: '600' },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    padding: 16,
    borderRadius: 12,
    elevation: 2,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  summaryItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  summaryTextContainer: {
    flex: 1,
  },
  summaryLabel: {
    fontSize: 12,
    color: '#7F8C8D',
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2C3E50',
  },
  summaryDivider: {
    width: 1,
    height: 40,
    backgroundColor: '#E9ECEF',
    marginHorizontal: 12,
  },
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E9ECEF',
    gap: 8,
  },
  filterLabel: { flex: 1, fontSize: 13, color: '#2C3E50', fontWeight: '500' },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#FFF3E0',
    gap: 4,
  },
  filterButtonText: { fontSize: 12, color: '#FF6B35', fontWeight: '600' },
  clearFilterButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFEBEE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: { padding: 16, paddingBottom: 20 },
  stockCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    elevation: 2,
  },
  stockHeader: { marginBottom: 12 },
  stockInfo: { flex: 1 },
  stockName: { fontSize: 16, fontWeight: 'bold', color: '#2C3E50', marginBottom: 8 },
  stockDetails: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  stockBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 4,
  },
  stockBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: 'bold' },
  stockQuantity: { fontSize: 18, fontWeight: 'bold', color: '#2C3E50' },
  valueContainer: {
    flexDirection: 'row',
    backgroundColor: '#F8F9FA',
    padding: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  valueItem: {
    flex: 1,
    alignItems: 'center',
  },
  valueLabel: {
    fontSize: 11,
    color: '#7F8C8D',
    marginBottom: 4,
  },
  valueAmount: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2C3E50',
  },
  valueDivider: {
    width: 1,
    height: 30,
    backgroundColor: '#E9ECEF',
    marginHorizontal: 8,
  },
  stockActions: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    gap: 4,
  },
  actionBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  viewHistoryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    backgroundColor: '#E8F4FF',
    gap: 6,
    marginTop: 4,
  },
  viewHistoryText: { fontSize: 12, color: '#3498DB', fontWeight: '500' },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: '#2C3E50', marginTop: 16, textAlign: 'center' },
  emptySubtitle: { fontSize: 14, color: '#7F8C8D', marginTop: 8, textAlign: 'center', lineHeight: 20 },
  emptyButton: {
    backgroundColor: '#FF6B35',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 16,
  },
  emptyButtonText: { color: '#FFFFFF', fontWeight: '600' },
  transactionCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    alignItems: 'center',
    elevation: 1,
  },
  transactionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  transactionInfo: { flex: 1 },
  transactionName: { fontSize: 14, fontWeight: '600', color: '#2C3E50', marginBottom: 2 },
  transactionNotes: { fontSize: 12, color: '#7F8C8D', marginBottom: 2 },
  transactionDate: { fontSize: 11, color: '#95A5A6' },
  transactionAmount: { alignItems: 'flex-end' },
  transactionQty: { fontSize: 16, fontWeight: 'bold', marginBottom: 2 },
  transactionCost: { fontSize: 11, color: '#7F8C8D' },
  filterItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E9ECEF',
    gap: 12,
  },
  filterItemActive: { backgroundColor: '#FFF3E0' },
  filterItemText: { fontSize: 15, color: '#2C3E50', fontWeight: '500', flex: 1 },
  filterItemSubtext: { fontSize: 12, color: '#7F8C8D', marginTop: 2 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 20 },
  modalContent: { backgroundColor: '#FFFFFF', borderRadius: 16, maxHeight: '85%' },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E9ECEF',
  },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#2C3E50', flex: 1 },
  modalBody: { padding: 20 },
  modalActions: {
    flexDirection: 'row',
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#E9ECEF',
    gap: 12,
  },
  currentStockInfo: {
    backgroundColor: '#F8F9FA',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  currentStockLabel: { fontSize: 14, color: '#7F8C8D', marginBottom: 4 },
  currentStockValue: { fontSize: 18, fontWeight: 'bold', color: '#2C3E50', marginBottom: 2 },
  currentStockCost: { fontSize: 13, color: '#7F8C8D' },
  formGroup: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '600', color: '#2C3E50', marginBottom: 6 },
  input: {
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#E9ECEF',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#2C3E50',
  },
  textArea: { minHeight: 80, textAlignVertical: 'top' },
  helperText: { fontSize: 11, color: '#7F8C8D', marginTop: 4, fontStyle: 'italic' },
  unitButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  unitButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#E9ECEF',
  },
  unitButtonActive: { backgroundColor: '#FF6B35', borderColor: '#FF6B35' },
  unitButtonText: { fontSize: 12, fontWeight: '500', color: '#2C3E50' },
  unitButtonTextActive: { color: '#FFFFFF' },
  calculationBox: {
    backgroundColor: '#E8F4FF',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#3498DB',
  },
  calculationLabel: { fontSize: 14, fontWeight: '600', color: '#3498DB' },
  calculationValue: { fontSize: 16, fontWeight: 'bold', color: '#3498DB' },
  previewBox: {
    backgroundColor: '#E8F8F5',
    padding: 12,
    borderRadius: 8,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#27AE60',
  },
  previewTitle: { fontSize: 13, fontWeight: '600', color: '#27AE60', marginBottom: 6 },
  previewText: { fontSize: 13, color: '#2C3E50', marginBottom: 3 },
  cancelButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: '#F8F9FA',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E9ECEF',
  },
  cancelButtonText: { color: '#7F8C8D', fontWeight: '600' },
  saveButton: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: '#FF6B35',
    gap: 8,
  },
  saveButtonText: { color: '#FFFFFF', fontWeight: '600' },
});

export default SimpleStockScreen;