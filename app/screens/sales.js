// app/screens/sales.js
import { useRouter } from 'expo-router';
import { get, ref } from 'firebase/database';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    FlatList,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { auth, db } from './../../config/firebaseconfig';

const SalesScreen = () => {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [restaurantData, setRestaurantData] = useState(null);
  const [dailySales, setDailySales] = useState([]);
  const [monthlySales, setMonthlySales] = useState([]);
  const [sellerPerformance, setSellerPerformance] = useState([]);
  const [activeTab, setActiveTab] = useState('today'); // 'today', 'month', 'sellers'
  const [selectedDate, setSelectedDate] = useState(new Date());

  useEffect(() => {
    fetchRestaurantAndSales();
  }, []);

  useEffect(() => {
    if (restaurantData) {
      fetchSalesData();
    }
  }, [restaurantData, selectedDate]);

  const fetchRestaurantAndSales = async () => {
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
        const restaurant = {
          id: firstKey,
          ...restaurants[firstKey]
        };
        setRestaurantData(restaurant);
      } else {
        Alert.alert('Hitilafu', 'Hakuna restaurant iliyosajiliwa');
        setLoading(false);
      }
    } catch (error) {
      console.error('Error fetching restaurant:', error);
      setLoading(false);
    }
  };

  const fetchSalesData = async () => {
    try {
      const user = auth.currentUser;
      if (!user || !restaurantData) return;

      // Fetch daily sales data
      const dailySalesRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantData.id}/dailySales`);
      const dailySnapshot = await get(dailySalesRef);
      
      if (dailySnapshot.exists()) {
        const dailyData = dailySnapshot.val();
        const dailyArray = Object.keys(dailyData).map(date => ({
          date,
          ...dailyData[date]
        })).sort((a, b) => new Date(b.date) - new Date(a.date));
        
        setDailySales(dailyArray);
        calculateMonthlySales(dailyArray);
        calculateSellerPerformance(dailyArray);
      } else {
        setDailySales([]);
        setMonthlySales([]);
        setSellerPerformance([]);
      }
      
      setLoading(false);
    } catch (error) {
      console.error('Error fetching sales data:', error);
      setLoading(false);
    }
  };

  const calculateMonthlySales = (dailySalesData) => {
    const monthlyMap = {};
    
    dailySalesData.forEach(day => {
      const date = new Date(day.date);
      const monthKey = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}`;
      
      if (!monthlyMap[monthKey]) {
        monthlyMap[monthKey] = {
          month: monthKey,
          totalSales: 0,
          totalProfit: 0,
          orderCount: 0,
          days: 0
        };
      }
      
      monthlyMap[monthKey].totalSales += day.totalSales || 0;
      monthlyMap[monthKey].totalProfit += day.totalProfit || 0;
      monthlyMap[monthKey].orderCount += day.orderCount || 0;
      monthlyMap[monthKey].days += 1;
    });
    
    const monthlyArray = Object.values(monthlyMap)
      .sort((a, b) => b.month.localeCompare(a.month));
    
    setMonthlySales(monthlyArray);
  };

  const calculateSellerPerformance = (dailySalesData) => {
    const sellerMap = {};
    
    dailySalesData.forEach(day => {
      if (day.sellers) {
        Object.keys(day.sellers).forEach(sellerName => {
          const sellerData = day.sellers[sellerName];
          
          if (!sellerMap[sellerName]) {
            sellerMap[sellerName] = {
              name: sellerName,
              totalSales: 0,
              totalProfit: 0,
              orderCount: 0,
              daysWorked: 0
            };
          }
          
          sellerMap[sellerName].totalSales += sellerData.sales || 0;
          sellerMap[sellerName].totalProfit += sellerData.profit || 0;
          sellerMap[sellerName].orderCount += sellerData.orderCount || 0;
          sellerMap[sellerName].daysWorked += 1;
        });
      }
    });
    
    const sellerArray = Object.values(sellerMap)
      .sort((a, b) => b.totalSales - a.totalSales);
    
    setSellerPerformance(sellerArray);
  };

  const getTodaySales = () => {
    const today = new Date().toISOString().split('T')[0];
    return dailySales.find(day => day.date === today) || {
      date: today,
      totalSales: 0,
      totalProfit: 0,
      orderCount: 0,
      sellers: {}
    };
  };

  const getCurrentMonthSales = () => {
    const currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM
    return monthlySales.find(month => month.month === currentMonth) || {
      month: currentMonth,
      totalSales: 0,
      totalProfit: 0,
      orderCount: 0,
      days: 0
    };
  };

  const formatCurrency = (amount) => {
    return `TSh ${amount?.toLocaleString() || '0'}`;
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('sw-TZ', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const formatMonth = (monthString) => {
    const [year, month] = monthString.split('-');
    const date = new Date(year, month - 1);
    return date.toLocaleDateString('sw-TZ', {
      year: 'numeric',
      month: 'long'
    });
  };

  const calculateProfitMargin = (sales, profit) => {
    if (!sales || sales === 0) return 0;
    return ((profit / sales) * 100).toFixed(1);
  };

  const handleGoBack = () => {
    try {
      router.replace('/screens/home');
    } catch (error) {
      console.error('Error navigating back:', error);
      Alert.alert('Hitilafu', 'Imeshindikana kurudi nyuma');
    }
  };

  const renderTodayStats = () => {
    const today = getTodaySales();
    
    return (
      <View style={styles.tabContent}>
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Icon name="attach-money" size={24} color="#27AE60" />
            <Text style={styles.statNumber}>{formatCurrency(today.totalSales)}</Text>
            <Text style={styles.statLabel}>Mauzo ya Leo</Text>
          </View>
          
          <View style={styles.statCard}>
            <Icon name="trending-up" size={24} color="#F39C12" />
            <Text style={styles.statNumber}>{formatCurrency(today.totalProfit)}</Text>
            <Text style={styles.statLabel}>Faida ya Leo</Text>
          </View>
          
          <View style={styles.statCard}>
            <Icon name="receipt" size={24} color="#3498DB" />
            <Text style={styles.statNumber}>{today.orderCount}</Text>
            <Text style={styles.statLabel}>Idadi ya Oda</Text>
          </View>
          
          <View style={styles.statCard}>
            <Icon name="percent" size={24} color="#9B59B6" />
            <Text style={styles.statNumber}>
              {calculateProfitMargin(today.totalSales, today.totalProfit)}%
            </Text>
            <Text style={styles.statLabel}>Margin ya Faida</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Wauzaji wa Leo</Text>
        {today.sellers && Object.keys(today.sellers).length > 0 ? (
          <FlatList
            data={Object.keys(today.sellers).map(sellerName => ({
              name: sellerName,
              ...today.sellers[sellerName]
            }))}
            renderItem={({ item }) => (
              <View style={styles.sellerCard}>
                <View style={styles.sellerInfo}>
                  <Icon name="person" size={20} color="#2C3E50" />
                  <Text style={styles.sellerName}>{item.name}</Text>
                </View>
                <View style={styles.sellerStats}>
                  <Text style={styles.sellerSales}>{formatCurrency(item.sales)}</Text>
                  <Text style={styles.sellerProfit}>+{formatCurrency(item.profit)}</Text>
                  <Text style={styles.sellerOrders}>{item.orderCount} oda</Text>
                </View>
              </View>
            )}
            keyExtractor={(item) => item.name}
            scrollEnabled={false}
          />
        ) : (
          <View style={styles.emptyState}>
            <Icon name="people" size={48} color="#BDC3C7" />
            <Text style={styles.emptyText}>Hakuna mauzo leo</Text>
          </View>
        )}
      </View>
    );
  };

  const renderMonthStats = () => {
    const currentMonth = getCurrentMonthSales();
    
    return (
      <View style={styles.tabContent}>
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Icon name="attach-money" size={24} color="#27AE60" />
            <Text style={styles.statNumber}>{formatCurrency(currentMonth.totalSales)}</Text>
            <Text style={styles.statLabel}>Mauzo ya Mwezi</Text>
          </View>
          
          <View style={styles.statCard}>
            <Icon name="trending-up" size={24} color="#F39C12" />
            <Text style={styles.statNumber}>{formatCurrency(currentMonth.totalProfit)}</Text>
            <Text style={styles.statLabel}>Faida ya Mwezi</Text>
          </View>
          
          <View style={styles.statCard}>
            <Icon name="receipt" size={24} color="#3498DB" />
            <Text style={styles.statNumber}>{currentMonth.orderCount}</Text>
            <Text style={styles.statLabel}>Jumla Oda</Text>
          </View>
          
          <View style={styles.statCard}>
            <Icon name="calendar-today" size={24} color="#9B59B6" />
            <Text style={styles.statNumber}>{currentMonth.days}</Text>
            <Text style={styles.statLabel}>Siku Zilofanya Kazi</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Historia ya Miezi</Text>
        {monthlySales.length > 0 ? (
          <FlatList
            data={monthlySales}
            renderItem={({ item }) => (
              <View style={styles.monthCard}>
                <View style={styles.monthHeader}>
                  <Text style={styles.monthName}>{formatMonth(item.month)}</Text>
                  <Text style={styles.monthProfit}>
                    +{formatCurrency(item.totalProfit)}
                  </Text>
                </View>
                <View style={styles.monthDetails}>
                  <Text style={styles.monthSales}>Mauzo: {formatCurrency(item.totalSales)}</Text>
                  <Text style={styles.monthOrders}>Oda: {item.orderCount}</Text>
                  <Text style={styles.monthMargin}>
                    Margin: {calculateProfitMargin(item.totalSales, item.totalProfit)}%
                  </Text>
                </View>
              </View>
            )}
            keyExtractor={(item) => item.month}
            scrollEnabled={false}
          />
        ) : (
          <View style={styles.emptyState}>
            <Icon name="calendar-today" size={48} color="#BDC3C7" />
            <Text style={styles.emptyText}>Hakuna data ya mwezi</Text>
          </View>
        )}
      </View>
    );
  };

  const renderSellersStats = () => {
    return (
      <View style={styles.tabContent}>
        <Text style={styles.sectionTitle}>Utendaji wa Wauzaji</Text>
        {sellerPerformance.length > 0 ? (
          <FlatList
            data={sellerPerformance}
            renderItem={({ item, index }) => (
              <View style={styles.sellerPerformanceCard}>
                <View style={styles.sellerRank}>
                  <Text style={styles.rankNumber}>{index + 1}</Text>
                </View>
                
                <View style={styles.sellerMainInfo}>
                  <View style={styles.sellerHeader}>
                    <Text style={styles.sellerName}>{item.name}</Text>
                    <Text style={styles.sellerDays}>{item.daysWorked} siku</Text>
                  </View>
                  
                  <View style={styles.sellerPerformanceStats}>
                    <View style={styles.performanceStat}>
                      <Text style={styles.performanceLabel}>Mauzo</Text>
                      <Text style={styles.performanceValue}>
                        {formatCurrency(item.totalSales)}
                      </Text>
                    </View>
                    
                    <View style={styles.performanceStat}>
                      <Text style={styles.performanceLabel}>Faida</Text>
                      <Text style={[styles.performanceValue, styles.profitValue]}>
                        +{formatCurrency(item.totalProfit)}
                      </Text>
                    </View>
                    
                    <View style={styles.performanceStat}>
                      <Text style={styles.performanceLabel}>Oda</Text>
                      <Text style={styles.performanceValue}>{item.orderCount}</Text>
                    </View>
                  </View>
                  
                  <View style={styles.performanceFooter}>
                    <Text style={styles.averageSales}>
                      Wastani kwa siku: {formatCurrency(item.totalSales / Math.max(item.daysWorked, 1))}
                    </Text>
                    <Text style={styles.profitMargin}>
                      Margin: {calculateProfitMargin(item.totalSales, item.totalProfit)}%
                    </Text>
                  </View>
                </View>
              </View>
            )}
            keyExtractor={(item) => item.name}
            scrollEnabled={false}
          />
        ) : (
          <View style={styles.emptyState}>
            <Icon name="person" size={48} color="#BDC3C7" />
            <Text style={styles.emptyText}>Hakuna data ya wauzaji</Text>
          </View>
        )}
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#FF6B35" />
          <Text style={styles.loadingText}>Inapakia taarifa za mauzo...</Text>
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
          onPress={handleGoBack}
        >
          <Icon name="arrow-back" size={24} color="#FFFFFF" />
          <Text style={styles.backButtonText}>Rudi</Text>
        </TouchableOpacity>

        <View style={styles.headerLeft}>
          <Text style={styles.headerTitle}>Taarifa za Mauzo</Text>
          <Text style={styles.headerSubtitle}>
            {restaurantData?.name || 'Restaurant'}
          </Text>
        </View>
        
        <View style={styles.headerActions}>
          <TouchableOpacity 
            style={styles.refreshButton}
            onPress={fetchSalesData}
          >
            <Icon name="refresh" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabsContainer}>
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'today' && styles.tabActive]}
          onPress={() => setActiveTab('today')}
        >
          <Icon 
            name="today" 
            size={20} 
            color={activeTab === 'today' ? '#FFFFFF' : '#FF6B35'} 
          />
          <Text style={[styles.tabText, activeTab === 'today' && styles.tabTextActive]}>
            Leo
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'month' && styles.tabActive]}
          onPress={() => setActiveTab('month')}
        >
          <Icon 
            name="calendar-today" 
            size={20} 
            color={activeTab === 'month' ? '#FFFFFF' : '#FF6B35'} 
          />
          <Text style={[styles.tabText, activeTab === 'month' && styles.tabTextActive]}>
            Mwezi
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'sellers' && styles.tabActive]}
          onPress={() => setActiveTab('sellers')}
        >
          <Icon 
            name="people" 
            size={20} 
            color={activeTab === 'sellers' ? '#FFFFFF' : '#FF6B35'} 
          />
          <Text style={[styles.tabText, activeTab === 'sellers' && styles.tabTextActive]}>
            Wauzaji
          </Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {activeTab === 'today' && renderTodayStats()}
        {activeTab === 'month' && renderMonthStats()}
        {activeTab === 'sellers' && renderSellersStats()}
      </ScrollView>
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
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 6,
  },
  tabActive: {
    backgroundColor: '#FF6B35',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#FF6B35',
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  tabContent: {
    gap: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  statCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  statNumber: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2C3E50',
    marginTop: 8,
    marginBottom: 4,
    textAlign: 'center',
  },
  statLabel: {
    fontSize: 12,
    color: '#7F8C8D',
    textAlign: 'center',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2C3E50',
    marginTop: 8,
  },
  sellerCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  sellerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sellerName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2C3E50',
  },
  sellerStats: {
    alignItems: 'flex-end',
  },
  sellerSales: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#2C3E50',
  },
  sellerProfit: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#27AE60',
    marginTop: 2,
  },
  sellerOrders: {
    fontSize: 11,
    color: '#7F8C8D',
    marginTop: 2,
  },
  monthCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  monthHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  monthName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2C3E50',
  },
  monthProfit: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#27AE60',
  },
  monthDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  monthSales: {
    fontSize: 12,
    color: '#7F8C8D',
  },
  monthOrders: {
    fontSize: 12,
    color: '#7F8C8D',
  },
  monthMargin: {
    fontSize: 12,
    color: '#F39C12',
    fontWeight: '500',
  },
  sellerPerformanceCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    flexDirection: 'row',
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  sellerRank: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FF6B35',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  rankNumber: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  sellerMainInfo: {
    flex: 1,
  },
  sellerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sellerDays: {
    fontSize: 12,
    color: '#7F8C8D',
    backgroundColor: '#F8F9FA',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  sellerPerformanceStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  performanceStat: {
    alignItems: 'center',
  },
  performanceLabel: {
    fontSize: 11,
    color: '#7F8C8D',
    marginBottom: 4,
  },
  performanceValue: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#2C3E50',
  },
  profitValue: {
    color: '#27AE60',
  },
  performanceFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#E9ECEF',
    paddingTop: 8,
  },
  averageSales: {
    fontSize: 11,
    color: '#7F8C8D',
  },
  profitMargin: {
    fontSize: 11,
    color: '#F39C12',
    fontWeight: '500',
  },
  emptyState: {
    alignItems: 'center',
    padding: 40,
  },
  emptyText: {
    fontSize: 16,
    color: '#7F8C8D',
    marginTop: 12,
    textAlign: 'center',
  },
});

export default SalesScreen;