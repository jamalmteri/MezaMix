// app/screens/sales.js - WITH PROJECTED VS ACTUAL PROFIT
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
  const [todayData, setTodayData] = useState(null);
  const [todayProjections, setTodayProjections] = useState(null);
  const [weeklyData, setWeeklyData] = useState([]);
  const [monthlyData, setMonthlyData] = useState([]);
  const [dailyHistory, setDailyHistory] = useState([]);
  const [topItems, setTopItems] = useState([]);
  const [activeTab, setActiveTab] = useState('today');

  useEffect(() => {
    fetchRestaurantAndSales();
  }, []);

  const fetchRestaurantAndSales = async () => {
    try {
      const user = auth.currentUser;
      if (!user) {
        Alert.alert('Hitilafu', 'Tafadhali ingia tena');
        router.replace('/');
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
        await fetchAllSalesData(user.uid, restaurant.id);
      } else {
        Alert.alert('Hitilafu', 'Hakuna restaurant iliyosajiliwa');
        setLoading(false);
      }
    } catch (error) {
      console.error('Error fetching restaurant:', error);
      Alert.alert('Hitilafu', 'Imeshindikana kupakia data');
      setLoading(false);
    }
  };

  const fetchAllSalesData = async (userId, restaurantId) => {
    try {
      setLoading(true);
      const today = new Date().toISOString().split('T')[0];

      // 1. Get today's projections (from push menu)
      const dailyMenuRef = ref(db, `MezaMix/${userId}/restaurants/${restaurantId}/dailyMenus/${today}`);
      const dailyMenuSnapshot = await get(dailyMenuRef);
      
      if (dailyMenuSnapshot.exists()) {
        const menuData = dailyMenuSnapshot.val();
        setTodayProjections(menuData.summary || null);
      } else {
        setTodayProjections(null);
      }

      // 2. Get today's actual sales (from orders)
      const todayRef = ref(db, `MezaMix/${userId}/restaurants/${restaurantId}/reports/daily/${today}`);
      const todaySnapshot = await get(todayRef);
      
      if (todaySnapshot.exists()) {
        const actualData = todaySnapshot.val();
        // Only use actual sales data (from orders, not projections)
        setTodayData({
          date: today,
          totalSales: actualData.totalSales || 0,
          totalProfit: actualData.totalProfit || 0,
          totalMaterialCost: actualData.totalMaterialCost || 0,
          totalProductionCost: actualData.totalProductionCost || 0,
          orderCount: actualData.orderCount || 0,
          sellers: actualData.sellers || {},
          items: actualData.items || {}
        });
      } else {
        setTodayData({
          date: today,
          totalSales: 0,
          totalProfit: 0,
          totalMaterialCost: 0,
          totalProductionCost: 0,
          orderCount: 0,
          sellers: {},
          items: {}
        });
      }

      // 3. Fetch daily history
      const dailyRef = ref(db, `MezaMix/${userId}/restaurants/${restaurantId}/reports/daily`);
      const dailySnapshot = await get(dailyRef);
      
      if (dailySnapshot.exists()) {
        const dailyData = dailySnapshot.val();
        const dailyArray = Object.keys(dailyData)
          .map(date => ({
            date,
            ...dailyData[date]
          }))
          .filter(day => day.orderCount && day.orderCount > 0) // Only days with actual sales
          .sort((a, b) => new Date(b.date) - new Date(a.date))
          .slice(0, 30);
        
        setDailyHistory(dailyArray);
        
        // Extract top selling items from actual sales
        const itemsMap = {};
        dailyArray.forEach(day => {
          if (day.items) {
            Object.keys(day.items).forEach(itemId => {
              const item = day.items[itemId];
              if (!itemsMap[itemId]) {
                itemsMap[itemId] = {
                  id: itemId,
                  name: item.name,
                  totalQuantity: 0,
                  totalSales: 0,
                  totalProfit: 0,
                  totalMaterialCost: 0,
                  totalProductionCost: 0
                };
              }
              itemsMap[itemId].totalQuantity += item.quantity || 0;
              itemsMap[itemId].totalSales += item.totalSales || 0;
              itemsMap[itemId].totalProfit += item.totalProfit || 0;
              itemsMap[itemId].totalMaterialCost += item.materialCost || 0;
              itemsMap[itemId].totalProductionCost += item.productionCost || 0;
            });
          }
        });
        
        const topItemsArray = Object.values(itemsMap)
          .sort((a, b) => b.totalQuantity - a.totalQuantity)
          .slice(0, 10)
          .map(item => ({
            ...item,
            profitPerPiece: item.totalQuantity > 0 ? item.totalProfit / item.totalQuantity : 0,
            pricePerPiece: item.totalQuantity > 0 ? item.totalSales / item.totalQuantity : 0,
            costPerPiece: item.totalQuantity > 0 ? (item.totalMaterialCost + item.totalProductionCost) / item.totalQuantity : 0
          }));
        
        setTopItems(topItemsArray);
      } else {
        setDailyHistory([]);
        setTopItems([]);
      }

      // 4. Fetch weekly data
      const weeklyRef = ref(db, `MezaMix/${userId}/restaurants/${restaurantId}/reports/weekly`);
      const weeklySnapshot = await get(weeklyRef);
      
      if (weeklySnapshot.exists()) {
        const weeklyDataObj = weeklySnapshot.val();
        const weeklyArray = Object.keys(weeklyDataObj)
          .map(key => ({
            weekKey: key,
            ...weeklyDataObj[key]
          }))
          .sort((a, b) => {
            const aYear = a.year || 0;
            const bYear = b.year || 0;
            if (aYear !== bYear) return bYear - aYear;
            return (b.weekNumber || 0) - (a.weekNumber || 0);
          })
          .slice(0, 8);
        
        setWeeklyData(weeklyArray);
      } else {
        setWeeklyData([]);
      }

      // 5. Fetch monthly data
      const monthlyRef = ref(db, `MezaMix/${userId}/restaurants/${restaurantId}/reports/monthly`);
      const monthlySnapshot = await get(monthlyRef);
      
      if (monthlySnapshot.exists()) {
        const monthlyDataObj = monthlySnapshot.val();
        const monthlyArray = Object.keys(monthlyDataObj)
          .map(key => ({
            monthKey: key,
            ...monthlyDataObj[key]
          }))
          .sort((a, b) => b.monthKey.localeCompare(a.monthKey))
          .slice(0, 12);
        
        setMonthlyData(monthlyArray);
      } else {
        setMonthlyData([]);
      }

      setLoading(false);
    } catch (error) {
      console.error('Error fetching sales data:', error);
      Alert.alert('Hitilafu', 'Imeshindikana kupakia taarifa za mauzo');
      setLoading(false);
    }
  };

  const formatCurrency = (amount) => {
    return `TSh ${(amount || 0).toLocaleString()}`;
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('sw-TZ', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const formatMonthFromKey = (monthKey) => {
    const parts = monthKey.split('_');
    if (parts.length !== 2) return monthKey;
    
    const month = parseInt(parts[0]);
    const year = parseInt(parts[1]);
    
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
    }
  };

  const renderTodayStats = () => {
    if (!todayData) return null;
    
    const hasActualSales = todayData.orderCount > 0;
    const hasProjections = todayProjections && todayProjections.totalItems > 0;
    
    return (
      <View style={styles.tabContent}>
        {/* Projected vs Actual Comparison */}
        {hasProjections && (
          <View style={styles.comparisonCard}>
            <Text style={styles.comparisonTitle}>📊 Projected vs Actual (Leo)</Text>
            
            <View style={styles.comparisonRow}>
              <View style={styles.comparisonItem}>
                <Text style={styles.comparisonLabel}>Projected Sales</Text>
                <Text style={styles.comparisonValue}>
                  {formatCurrency(todayProjections.totalSales)}
                </Text>
              </View>
              <Icon name="arrow-forward" size={20} color="#7F8C8D" />
              <View style={styles.comparisonItem}>
                <Text style={styles.comparisonLabel}>Actual Sales</Text>
                <Text style={[styles.comparisonValue, styles.actualValue]}>
                  {formatCurrency(todayData.totalSales)}
                </Text>
              </View>
            </View>
            
            <View style={styles.comparisonRow}>
              <View style={styles.comparisonItem}>
                <Text style={styles.comparisonLabel}>Projected Profit</Text>
                <Text style={styles.comparisonValue}>
                  {formatCurrency(todayProjections.totalProfit)}
                </Text>
              </View>
              <Icon name="arrow-forward" size={20} color="#7F8C8D" />
              <View style={styles.comparisonItem}>
                <Text style={styles.comparisonLabel}>Actual Profit</Text>
                <Text style={[styles.comparisonValue, styles.profitValue]}>
                  {formatCurrency(todayData.totalProfit)}
                </Text>
              </View>
            </View>
            
            {hasActualSales && (
              <View style={styles.achievementBadge}>
                <Text style={styles.achievementText}>
                  Achievement: {((todayData.totalSales / todayProjections.totalSales) * 100).toFixed(1)}% of target
                </Text>
              </View>
            )}
          </View>
        )}

        {/* Actual Sales Summary */}
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Icon name="attach-money" size={28} color="#27AE60" />
            <Text style={styles.statNumber}>{formatCurrency(todayData.totalSales)}</Text>
            <Text style={styles.statLabel}>Actual Sales</Text>
          </View>
          
          <View style={styles.statCard}>
            <Icon name="trending-up" size={28} color="#F39C12" />
            <Text style={styles.statNumber}>{formatCurrency(todayData.totalProfit)}</Text>
            <Text style={styles.statLabel}>Actual Profit</Text>
          </View>
          
          <View style={styles.statCard}>
            <Icon name="receipt" size={28} color="#3498DB" />
            <Text style={styles.statNumber}>{todayData.orderCount || 0}</Text>
            <Text style={styles.statLabel}>Orders Placed</Text>
          </View>
          
          <View style={styles.statCard}>
            <Icon name="percent" size={28} color="#9B59B6" />
            <Text style={styles.statNumber}>
              {calculateProfitMargin(todayData.totalSales, todayData.totalProfit)}%
            </Text>
            <Text style={styles.statLabel}>Profit Margin</Text>
          </View>
        </View>

        {/* Cost Breakdown */}
        {hasActualSales && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Gharama za Uzalishaji (Halisi)</Text>
            <View style={styles.costBreakdown}>
              <View style={styles.costItem}>
                <Text style={styles.costLabel}>Material Cost:</Text>
                <Text style={styles.costValue}>
                  {formatCurrency(todayData.totalMaterialCost)}
                </Text>
              </View>
              <View style={styles.costItem}>
                <Text style={styles.costLabel}>Production Cost:</Text>
                <Text style={styles.costValue}>
                  {formatCurrency(todayData.totalProductionCost)}
                </Text>
              </View>
              <View style={styles.costItem}>
                <Text style={styles.costLabel}>Jumla ya Gharama:</Text>
                <Text style={[styles.costValue, styles.costTotal]}>
                  {formatCurrency((todayData.totalMaterialCost || 0) + (todayData.totalProductionCost || 0))}
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* Today's Items with Profit Per Piece */}
        {todayData.items && Object.keys(todayData.items).length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Bidhaa Zilizoouzwa Leo (Halisi + Faida/Pc)</Text>
            {Object.keys(todayData.items).map((itemId) => {
              const item = todayData.items[itemId];
              const profitPerPiece = item.quantity > 0 ? item.totalProfit / item.quantity : 0;
              const pricePerPiece = item.quantity > 0 ? item.totalSales / item.quantity : 0;
              
              return (
                <View key={itemId} style={styles.itemDetailCard}>
                  <View style={styles.itemHeader}>
                    <Text style={styles.itemName}>{item.name}</Text>
                    <View style={styles.quantityBadge}>
                      <Text style={styles.quantityBadgeText}>x{item.quantity}</Text>
                    </View>
                  </View>
                  
                  <View style={styles.itemMetrics}>
                    <View style={styles.metricBox}>
                      <Text style={styles.metricLabel}>Bei/Pc</Text>
                      <Text style={styles.metricValue}>{formatCurrency(pricePerPiece)}</Text>
                    </View>
                    
                    <View style={styles.metricBox}>
                      <Text style={styles.metricLabel}>Faida/Pc</Text>
                      <Text style={[styles.metricValue, styles.profitText]}>
                        +{formatCurrency(profitPerPiece)}
                      </Text>
                    </View>
                    
                    <View style={styles.metricBox}>
                      <Text style={styles.metricLabel}>Jumla</Text>
                      <Text style={styles.metricValue}>{formatCurrency(item.totalSales)}</Text>
                    </View>
                  </View>
                  
                  <View style={styles.itemFooter}>
                    <Text style={styles.totalProfitText}>
                      Faida Jumla: +{formatCurrency(item.totalProfit)}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* Today's Sellers */}
        {hasActualSales && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Wauzaji wa Leo</Text>
            {todayData.sellers && Object.keys(todayData.sellers).length > 0 ? (
              <View>
                {Object.keys(todayData.sellers).map((sellerName) => {
                  const seller = todayData.sellers[sellerName];
                  return (
                    <View key={sellerName} style={styles.sellerCard}>
                      <View style={styles.sellerInfo}>
                        <Icon name="person" size={22} color="#FF6B35" />
                        <Text style={styles.sellerName}>{sellerName}</Text>
                      </View>
                      <View style={styles.sellerStats}>
                        <Text style={styles.sellerSales}>{formatCurrency(seller.sales)}</Text>
                        <Text style={styles.sellerProfit}>Faida: +{formatCurrency(seller.profit)}</Text>
                        <Text style={styles.sellerOrders}>{seller.orderCount} oda</Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : (
              <View style={styles.emptyState}>
                <Icon name="people" size={48} color="#BDC3C7" />
                <Text style={styles.emptyText}>Hakuna mauzo leo</Text>
              </View>
            )}
          </View>
        )}

        {!hasActualSales && (
          <View style={styles.noSalesCard}>
            <Icon name="info" size={48} color="#3498DB" />
            <Text style={styles.noSalesTitle}>Hakuna Mauzo Bado</Text>
            <Text style={styles.noSalesText}>
              {hasProjections 
                ? `Menu ya leo imepushwa (${todayProjections.totalItems} bidhaa). Subiri wauzaji waanze kuuza.`
                : 'Menu ya leo haijapushwa bado. Wasiliana na msimamizi.'
              }
            </Text>
          </View>
        )}
      </View>
    );
  };

  const renderItemsStats = () => {
    return (
      <View style={styles.tabContent}>
        <Text style={styles.sectionTitle}>Bidhaa Zinazouzwa Zaidi (Actual Sales)</Text>
        {topItems.length > 0 ? (
          <FlatList
            data={topItems}
            renderItem={({ item, index }) => (
              <View style={styles.topItemCard}>
                <View style={styles.itemRank}>
                  <Text style={styles.rankNumber}>{index + 1}</Text>
                </View>
                
                <View style={styles.itemMainInfo}>
                  <Text style={styles.itemName}>{item.name}</Text>
                  
                  <View style={styles.itemStatsRow}>
                    <View style={styles.itemStatBox}>
                      <Text style={styles.itemStatLabel}>Sold</Text>
                      <Text style={styles.itemStatValue}>{item.totalQuantity}</Text>
                    </View>
                    
                    <View style={styles.itemStatBox}>
                      <Text style={styles.itemStatLabel}>Bei/Pc</Text>
                      <Text style={styles.itemStatValue}>
                        {formatCurrency(item.pricePerPiece)}
                      </Text>
                    </View>
                    
                    <View style={styles.itemStatBox}>
                      <Text style={styles.itemStatLabel}>Faida/Pc</Text>
                      <Text style={[styles.itemStatValue, styles.profitValue]}>
                        +{formatCurrency(item.profitPerPiece)}
                      </Text>
                    </View>
                  </View>
                  
                  <View style={styles.itemTotalRow}>
                    <Text style={styles.totalLabel}>Total Sales:</Text>
                    <Text style={styles.totalValue}>{formatCurrency(item.totalSales)}</Text>
                  </View>
                  
                  <View style={styles.itemTotalRow}>
                    <Text style={styles.totalLabel}>Total Profit:</Text>
                    <Text style={[styles.totalValue, styles.profitValue]}>
                      +{formatCurrency(item.totalProfit)}
                    </Text>
                  </View>
                </View>
              </View>
            )}
            keyExtractor={(item) => item.id}
            scrollEnabled={false}
          />
        ) : (
          <View style={styles.emptyState}>
            <Icon name="restaurant-menu" size={48} color="#BDC3C7" />
            <Text style={styles.emptyText}>Hakuna data ya bidhaa (actual sales)</Text>
          </View>
        )}
      </View>
    );
  };

  const renderProfitStats = () => {
    return (
      <View style={styles.tabContent}>
        <Text style={styles.sectionTitle}>Historia ya Faida (Actual Sales - 30 Days)</Text>
        
        {dailyHistory.length > 0 ? (
          <View>
            {/* Summary Card */}
            <View style={styles.profitSummaryCard}>
              <View style={styles.summaryRow}>
                <View style={styles.summaryItem}>
                  <Text style={styles.summaryLabel}>Total Sales</Text>
                  <Text style={styles.summaryValue}>
                    {formatCurrency(dailyHistory.reduce((sum, day) => sum + (day.totalSales || 0), 0))}
                  </Text>
                </View>
                <View style={styles.summaryItem}>
                  <Text style={styles.summaryLabel}>Total Profit</Text>
                  <Text style={[styles.summaryValue, styles.profitValue]}>
                    {formatCurrency(dailyHistory.reduce((sum, day) => sum + (day.totalProfit || 0), 0))}
                  </Text>
                </View>
              </View>
              
              <View style={styles.summaryRow}>
                <View style={styles.summaryItem}>
                  <Text style={styles.summaryLabel}>Avg Profit/Day</Text>
                  <Text style={[styles.summaryValue, styles.profitValue]}>
                    {formatCurrency(
                      dailyHistory.reduce((sum, day) => sum + (day.totalProfit || 0), 0) / Math.max(dailyHistory.length, 1)
                    )}
                  </Text>
                </View>
                <View style={styles.summaryItem}>
                  <Text style={styles.summaryLabel}>Days with Sales</Text>
                  <Text style={styles.summaryValue}>{dailyHistory.length}</Text>
                </View>
              </View>
            </View>

            {/* Daily Profit List */}
            <Text style={[styles.sectionTitle, { marginTop: 16 }]}>Faida kwa Tarehe</Text>
            <FlatList
              data={dailyHistory}
              renderItem={({ item }) => (
                <View style={styles.profitCard}>
                  <View style={styles.profitCardHeader}>
                    <View style={styles.dateSection}>
                      <Icon name="calendar-today" size={16} color="#FF6B35" />
                      <Text style={styles.profitDate}>{formatDate(item.date)}</Text>
                    </View>
                    <View style={styles.orderCountBadge}>
                      <Text style={styles.orderCountText}>{item.orderCount || 0} oda</Text>
                    </View>
                  </View>
                  
                  <View style={styles.profitCardBody}>
                    <View style={styles.profitRow}>
                      <Text style={styles.profitLabel}>Sales (Actual):</Text>
                      <Text style={styles.profitAmount}>{formatCurrency(item.totalSales)}</Text>
                    </View>
                    
                    <View style={styles.profitRow}>
                      <Text style={styles.profitLabel}>Material Cost:</Text>
                      <Text style={styles.costAmount}>
                        -{formatCurrency(item.totalMaterialCost || 0)}
                      </Text>
                    </View>
                    
                    <View style={styles.profitRow}>
                      <Text style={styles.profitLabel}>Production Cost:</Text>
                      <Text style={styles.costAmount}>
                        -{formatCurrency(item.totalProductionCost || 0)}
                      </Text>
                    </View>
                    
                    <View style={[styles.profitRow, styles.totalProfitRow]}>
                      <Text style={styles.totalProfitLabel}>Net Profit:</Text>
                      <Text style={styles.totalProfitAmount}>
                        +{formatCurrency(item.totalProfit)}
                      </Text>
                    </View>
                  </View>
                  
                  <View style={styles.profitCardFooter}>
                    <View style={styles.marginBadge}>
                      <Icon name="percent" size={12} color="#F39C12" />
                      <Text style={styles.marginText}>
                        Margin: {calculateProfitMargin(item.totalSales, item.totalProfit)}%
                      </Text>
                    </View>
                    
                    <Text style={styles.averagePerOrder}>
                      Avg/Order: {formatCurrency((item.totalProfit || 0) / Math.max(item.orderCount || 1, 1))}
                    </Text>
                  </View>
                </View>
              )}
              keyExtractor={(item) => item.date}
              scrollEnabled={false}
            />
          </View>
        ) : (
          <View style={styles.emptyState}>
            <Icon name="trending-up" size={48} color="#BDC3C7" />
            <Text style={styles.emptyText}>Hakuna data ya faida (actual sales)</Text>
          </View>
        )}
      </View>
    );
  };

  const renderWeeklyStats = () => {
    const currentWeek = weeklyData.length > 0 ? weeklyData[0] : null;

    return (
      <View style={styles.tabContent}>
        {currentWeek && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Wiki Hii (Wiki {currentWeek.weekNumber})</Text>
            <View style={styles.statsGrid}>
              <View style={styles.statCard}>
                <Icon name="attach-money" size={24} color="#27AE60" />
                <Text style={styles.statNumber}>{formatCurrency(currentWeek.totalSales)}</Text>
                <Text style={styles.statLabel}>Sales</Text>
              </View>
              
              <View style={styles.statCard}>
                <Icon name="trending-up" size={24} color="#F39C12" />
                <Text style={styles.statNumber}>{formatCurrency(currentWeek.totalProfit)}</Text>
                <Text style={styles.statLabel}>Profit</Text>
              </View>
              
              <View style={styles.statCard}>
                <Icon name="calendar-today" size={24} color="#3498DB" />
                <Text style={styles.statNumber}>{currentWeek.daysRecorded || 0}</Text>
                <Text style={styles.statLabel}>Days</Text>
              </View>
              
              <View style={styles.statCard}>
                <Icon name="percent" size={24} color="#9B59B6" />
                <Text style={styles.statNumber}>
                  {calculateProfitMargin(currentWeek.totalSales, currentWeek.totalProfit)}%
                </Text>
                <Text style={styles.statLabel}>Margin</Text>
              </View>
            </View>
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Weekly History</Text>
          {weeklyData.length > 0 ? (
            <FlatList
              data={weeklyData}
              renderItem={({ item }) => (
                <View style={styles.periodCard}>
                  <View style={styles.periodHeader}>
                    <Text style={styles.periodName}>
                      Wiki {item.weekNumber}, {item.year}
                    </Text>
                    <Text style={styles.periodProfit}>
                      +{formatCurrency(item.totalProfit)}
                    </Text>
                  </View>
                  <View style={styles.periodDetails}>
                    <Text style={styles.periodSales}>
                      Sales: {formatCurrency(item.totalSales)}
                    </Text>
                    <Text style={styles.periodDays}>
                      {item.daysRecorded} days
                    </Text>
                    <Text style={styles.periodMargin}>
                      {calculateProfitMargin(item.totalSales, item.totalProfit)}%
                    </Text>
                  </View>
                </View>
              )}
              keyExtractor={(item) => item.weekKey}
              scrollEnabled={false}
            />
          ) : (
            <View style={styles.emptyState}>
              <Icon name="calendar-today" size={48} color="#BDC3C7" />
              <Text style={styles.emptyText}>No weekly data</Text>
            </View>
          )}
        </View>
      </View>
    );
  };

  const renderMonthlyStats = () => {
    const currentMonth = monthlyData.length > 0 ? monthlyData[0] : null;

    return (
      <View style={styles.tabContent}>
        {currentMonth && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{formatMonthFromKey(currentMonth.monthKey)}</Text>
            <View style={styles.statsGrid}>
              <View style={styles.statCard}>
                <Icon name="attach-money" size={24} color="#27AE60" />
                <Text style={styles.statNumber}>{formatCurrency(currentMonth.totalSales)}</Text>
                <Text style={styles.statLabel}>Sales</Text>
              </View>
              
              <View style={styles.statCard}>
                <Icon name="trending-up" size={24} color="#F39C12" />
                <Text style={styles.statNumber}>{formatCurrency(currentMonth.totalProfit)}</Text>
                <Text style={styles.statLabel}>Profit</Text>
              </View>
              
              <View style={styles.statCard}>
                <Icon name="calendar-today" size={24} color="#3498DB" />
                <Text style={styles.statNumber}>{currentMonth.daysRecorded || 0}</Text>
                <Text style={styles.statLabel}>Days</Text>
              </View>
              
              <View style={styles.statCard}>
                <Icon name="percent" size={24} color="#9B59B6" />
                <Text style={styles.statNumber}>
                  {calculateProfitMargin(currentMonth.totalSales, currentMonth.totalProfit)}%
                </Text>
                <Text style={styles.statLabel}>Margin</Text>
              </View>
            </View>

            <View style={styles.averageCard}>
              <Text style={styles.averageLabel}>Avg/Day:</Text>
              <Text style={styles.averageValue}>
                {formatCurrency((currentMonth.totalSales || 0) / Math.max(currentMonth.daysRecorded || 1, 1))}
              </Text>
            </View>
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Monthly History</Text>
          {monthlyData.length > 0 ? (
            <FlatList
              data={monthlyData}
              renderItem={({ item }) => (
                <View style={styles.periodCard}>
                  <View style={styles.periodHeader}>
                    <Text style={styles.periodName}>
                      {formatMonthFromKey(item.monthKey)}
                    </Text>
                    <Text style={styles.periodProfit}>
                      +{formatCurrency(item.totalProfit)}
                    </Text>
                  </View>
                  <View style={styles.periodDetails}>
                    <Text style={styles.periodSales}>
                      Sales: {formatCurrency(item.totalSales)}
                    </Text>
                    <Text style={styles.periodDays}>
                      {item.daysRecorded} days
                    </Text>
                    <Text style={styles.periodMargin}>
                      {calculateProfitMargin(item.totalSales, item.totalProfit)}%
                    </Text>
                  </View>
                </View>
              )}
              keyExtractor={(item) => item.monthKey}
              scrollEnabled={false}
            />
          ) : (
            <View style={styles.emptyState}>
              <Icon name="calendar-today" size={48} color="#BDC3C7" />
              <Text style={styles.emptyText}>No monthly data</Text>
            </View>
          )}
        </View>
      </View>
    );
  };

  const renderSellersStats = () => {
    const sellerMap = {};
    
    dailyHistory.forEach(day => {
      if (day.sellers) {
        Object.keys(day.sellers).forEach(sellerName => {
          const seller = day.sellers[sellerName];
          
          if (!sellerMap[sellerName]) {
            sellerMap[sellerName] = {
              name: sellerName,
              totalSales: 0,
              totalProfit: 0,
              orderCount: 0,
              daysWorked: 0,
              materialCost: 0,
              productionCost: 0
            };
          }
          
          sellerMap[sellerName].totalSales += seller.sales || 0;
          sellerMap[sellerName].totalProfit += seller.profit || 0;
          sellerMap[sellerName].orderCount += seller.orderCount || 0;
          sellerMap[sellerName].materialCost += seller.materialCost || 0;
          sellerMap[sellerName].productionCost += seller.productionCost || 0;
          sellerMap[sellerName].daysWorked += 1;
        });
      }
    });
    
    const sellerArray = Object.values(sellerMap)
      .sort((a, b) => b.totalSales - a.totalSales);

    return (
      <View style={styles.tabContent}>
        <Text style={styles.sectionTitle}>Seller Performance (Actual Sales)</Text>
        {sellerArray.length > 0 ? (
          <FlatList
            data={sellerArray}
            renderItem={({ item, index }) => (
              <View style={styles.sellerPerformanceCard}>
                <View style={styles.sellerRank}>
                  <Text style={styles.rankNumber}>{index + 1}</Text>
                </View>
                
                <View style={styles.sellerMainInfo}>
                  <View style={styles.sellerHeader}>
                    <Text style={styles.sellerName}>{item.name}</Text>
                    <Text style={styles.sellerDays}>{item.daysWorked} days</Text>
                  </View>
                  
                  <View style={styles.sellerPerformanceStats}>
                    <View style={styles.performanceStat}>
                      <Text style={styles.performanceLabel}>Sales</Text>
                      <Text style={styles.performanceValue}>
                        {formatCurrency(item.totalSales)}
                      </Text>
                    </View>
                    
                    <View style={styles.performanceStat}>
                      <Text style={styles.performanceLabel}>Profit</Text>
                      <Text style={[styles.performanceValue, styles.profitValue]}>
                        +{formatCurrency(item.totalProfit)}
                      </Text>
                    </View>
                    
                    <View style={styles.performanceStat}>
                      <Text style={styles.performanceLabel}>Orders</Text>
                      <Text style={styles.performanceValue}>{item.orderCount}</Text>
                    </View>
                  </View>
                  
                  <View style={styles.performanceFooter}>
                    <Text style={styles.averageSales}>
                      Avg: {formatCurrency(item.totalSales / Math.max(item.daysWorked, 1))}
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
            <Text style={styles.emptyText}>No seller data</Text>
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
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Sales Reports</Text>
          <Text style={styles.headerSubtitle}>
            {restaurantData?.name || 'Restaurant'}
          </Text>
        </View>
        
        <TouchableOpacity 
          style={styles.refreshButton}
          onPress={() => fetchAllSalesData(auth.currentUser?.uid, restaurantData?.id)}
        >
          <Icon name="refresh" size={22} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <View style={styles.tabsContainer}>
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsScroll}
        >
          <TouchableOpacity 
            style={[styles.tab, activeTab === 'today' && styles.tabActive]}
            onPress={() => setActiveTab('today')}
          >
            <Icon 
              name="today" 
              size={18} 
              color={activeTab === 'today' ? '#FFFFFF' : '#FF6B35'} 
            />
            <Text style={[styles.tabText, activeTab === 'today' && styles.tabTextActive]}>
              Leo
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.tab, activeTab === 'profit' && styles.tabActive]}
            onPress={() => setActiveTab('profit')}
          >
            <Icon 
              name="trending-up" 
              size={18} 
              color={activeTab === 'profit' ? '#FFFFFF' : '#FF6B35'} 
            />
            <Text style={[styles.tabText, activeTab === 'profit' && styles.tabTextActive]}>
              Faida
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.tab, activeTab === 'items' && styles.tabActive]}
            onPress={() => setActiveTab('items')}
          >
            <Icon 
              name="restaurant-menu" 
              size={18} 
              color={activeTab === 'items' ? '#FFFFFF' : '#FF6B35'} 
            />
            <Text style={[styles.tabText, activeTab === 'items' && styles.tabTextActive]}>
              Bidhaa
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.tab, activeTab === 'week' && styles.tabActive]}
            onPress={() => setActiveTab('week')}
          >
            <Icon 
              name="view-week" 
              size={18} 
              color={activeTab === 'week' ? '#FFFFFF' : '#FF6B35'} 
            />
            <Text style={[styles.tabText, activeTab === 'week' && styles.tabTextActive]}>
              Wiki
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.tab, activeTab === 'month' && styles.tabActive]}
            onPress={() => setActiveTab('month')}
          >
            <Icon 
              name="calendar-today" 
              size={18} 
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
              size={18} 
              color={activeTab === 'sellers' ? '#FFFFFF' : '#FF6B35'} 
            />
            <Text style={[styles.tabText, activeTab === 'sellers' && styles.tabTextActive]}>
              Wauzaji
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* Content */}
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {activeTab === 'today' && renderTodayStats()}
        {activeTab === 'profit' && renderProfitStats()}
        {activeTab === 'items' && renderItemsStats()}
        {activeTab === 'week' && renderWeeklyStats()}
        {activeTab === 'month' && renderMonthlyStats()}
        {activeTab === 'sellers' && renderSellersStats()}
      </ScrollView>
    </SafeAreaView>
  );
};

// Styles remain the same but add these new ones:
const styles = StyleSheet.create({
  // ... (keep all previous styles)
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
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerCenter: { flex: 1, marginLeft: 12 },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: '#FFFFFF' },
  headerSubtitle: { fontSize: 12, color: 'rgba(255,255,255,0.9)', marginTop: 2 },
  refreshButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabsContainer: { backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E9ECEF' },
  tabsScroll: { paddingHorizontal: 12, paddingVertical: 8 },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    marginHorizontal: 4,
    backgroundColor: '#F8F9FA',
    gap: 6,
  },
  tabActive: { backgroundColor: '#FF6B35' },
  tabText: { fontSize: 13, fontWeight: '600', color: '#FF6B35' },
  tabTextActive: { color: '#FFFFFF' },
  content: { flex: 1 },
  tabContent: { padding: 16, gap: 16 },
  
  // NEW: Comparison Card Styles
  comparisonCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    elevation: 3,
    borderLeftWidth: 4,
    borderLeftColor: '#3498DB',
  },
  comparisonTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2C3E50',
    marginBottom: 16,
  },
  comparisonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  comparisonItem: {
    flex: 1,
    alignItems: 'center',
  },
  comparisonLabel: {
    fontSize: 11,
    color: '#7F8C8D',
    marginBottom: 4,
  },
  comparisonValue: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#2C3E50',
  },
  actualValue: {
    color: '#3498DB',
  },
  achievementBadge: {
    backgroundColor: '#E8F8F5',
    padding: 10,
    borderRadius: 8,
    marginTop: 8,
    alignItems: 'center',
  },
  achievementText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#27AE60',
  },
  
  // NEW: No Sales Card
  noSalesCard: {
    backgroundColor: '#FFFFFF',
    padding: 24,
    borderRadius: 12,
    alignItems: 'center',
    elevation: 1,
  },
  noSalesTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2C3E50',
    marginTop: 12,
  },
  noSalesText: {
    fontSize: 14,
    color: '#7F8C8D',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  
  section: { gap: 12 },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#2C3E50', marginBottom: 4 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  statCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    elevation: 2,
  },
  statNumber: { fontSize: 16, fontWeight: 'bold', color: '#2C3E50', marginTop: 8, textAlign: 'center' },
  statLabel: { fontSize: 11, color: '#7F8C8D', marginTop: 4, textAlign: 'center' },
  costBreakdown: { backgroundColor: '#FFFFFF', padding: 16, borderRadius: 12, gap: 10, elevation: 1 },
  costItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  costLabel: { fontSize: 13, color: '#7F8C8D' },
  costValue: { fontSize: 14, fontWeight: '600', color: '#2C3E50' },
  costTotal: { color: '#E74C3C', fontSize: 15, fontWeight: 'bold' },
  itemDetailCard: { backgroundColor: '#FFFFFF', padding: 14, borderRadius: 12, marginBottom: 10, elevation: 2 },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E9ECEF',
  },
  itemName: { fontSize: 14, fontWeight: '700', color: '#2C3E50', flex: 1 },
  quantityBadge: { backgroundColor: '#FF6B35', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  quantityBadgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: 'bold' },
  itemMetrics: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  metricBox: { alignItems: 'center' },
  metricLabel: { fontSize: 10, color: '#7F8C8D', marginBottom: 4 },
  metricValue: { fontSize: 13, fontWeight: 'bold', color: '#2C3E50' },
  profitText: { color: '#27AE60' },
  itemFooter: { paddingTop: 10, borderTopWidth: 1, borderTopColor: '#E9ECEF' },
  totalProfitText: { fontSize: 13, fontWeight: 'bold', color: '#27AE60', textAlign: 'center' },
  sellerCard: {
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    elevation: 1,
  },
  sellerInfo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sellerName: { fontSize: 14, fontWeight: '600', color: '#2C3E50' },
  sellerStats: { alignItems: 'flex-end' },
  sellerSales: { fontSize: 14, fontWeight: 'bold', color: '#2C3E50' },
  sellerProfit: { fontSize: 12, fontWeight: 'bold', color: '#27AE60', marginTop: 2 },
  sellerOrders: { fontSize: 11, color: '#7F8C8D', marginTop: 2 },
  topItemCard: { backgroundColor: '#FFFFFF', padding: 14, borderRadius: 12, flexDirection: 'row', marginBottom: 10, elevation: 2 },
  itemRank: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FF6B35',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  rankNumber: { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold' },
  itemMainInfo: { flex: 1 },
  itemStatsRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, marginBottom: 8 },
  itemStatBox: { alignItems: 'center' },
  itemStatLabel: { fontSize: 10, color: '#7F8C8D', marginBottom: 2 },
  itemStatValue: { fontSize: 12, fontWeight: 'bold', color: '#2C3E50' },
  profitValue: { color: '#27AE60' },
  itemTotalRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  totalLabel: { fontSize: 11, color: '#7F8C8D' },
  totalValue: { fontSize: 12, fontWeight: 'bold', color: '#2C3E50' },
  profitSummaryCard: { backgroundColor: '#FFFFFF', padding: 16, borderRadius: 12, elevation: 2, gap: 12 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  summaryItem: { flex: 1, alignItems: 'center', padding: 12, backgroundColor: '#F8F9FA', borderRadius: 8 },
  summaryLabel: { fontSize: 11, color: '#7F8C8D', marginBottom: 6, textAlign: 'center' },
  summaryValue: { fontSize: 15, fontWeight: 'bold', color: '#2C3E50', textAlign: 'center' },
  profitCard: { backgroundColor: '#FFFFFF', padding: 16, borderRadius: 12, marginBottom: 12, elevation: 2 },
  profitCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E9ECEF',
  },
  dateSection: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  profitDate: { fontSize: 14, fontWeight: '600', color: '#2C3E50' },
  orderCountBadge: { backgroundColor: '#E8F5E9', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  orderCountText: { fontSize: 11, fontWeight: '600', color: '#27AE60' },
  profitCardBody: { gap: 8 },
  profitRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  profitLabel: { fontSize: 13, color: '#7F8C8D' },
  profitAmount: { fontSize: 14, fontWeight: '600', color: '#2C3E50' },
  costAmount: { fontSize: 14, fontWeight: '600', color: '#E74C3C' },
  totalProfitRow: { marginTop: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#E9ECEF' },
  totalProfitLabel: { fontSize: 14, fontWeight: 'bold', color: '#2C3E50' },
  totalProfitAmount: { fontSize: 16, fontWeight: 'bold', color: '#27AE60' },
  profitCardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E9ECEF',
  },
  marginBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF3E0',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  marginText: { fontSize: 11, fontWeight: '600', color: '#F39C12' },
  averagePerOrder: { fontSize: 11, color: '#7F8C8D' },
  periodCard: { backgroundColor: '#FFFFFF', padding: 16, borderRadius: 12, marginBottom: 8, elevation: 1 },
  periodHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  periodName: { fontSize: 15, fontWeight: 'bold', color: '#2C3E50' },
  periodProfit: { fontSize: 15, fontWeight: 'bold', color: '#27AE60' },
  periodDetails: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 10, borderTopWidth: 1, borderTopColor: '#E9ECEF' },
  periodSales: { fontSize: 12, color: '#7F8C8D' },
  periodDays: { fontSize: 12, color: '#7F8C8D' },
  periodMargin: { fontSize: 12, color: '#F39C12', fontWeight: '600' },
  averageCard: {
    backgroundColor: '#E8F5E9',
    padding: 12,
    borderRadius: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  averageLabel: { fontSize: 13, color: '#27AE60', fontWeight: '600' },
  averageValue: { fontSize: 14, fontWeight: 'bold', color: '#27AE60' },
  sellerPerformanceCard: { backgroundColor: '#FFFFFF', padding: 16, borderRadius: 12, flexDirection: 'row', marginBottom: 12, elevation: 2 },
  sellerRank: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FF6B35',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  sellerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sellerDays: { fontSize: 11, color: '#7F8C8D', backgroundColor: '#F8F9FA', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 4 },
  sellerPerformanceStats: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  performanceStat: { alignItems: 'center' },
  performanceLabel: { fontSize: 10, color: '#7F8C8D', marginBottom: 4 },
  performanceValue: { fontSize: 13, fontWeight: 'bold', color: '#2C3E50' },
  performanceFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#E9ECEF',
    paddingTop: 8,
  },
  averageSales: { fontSize: 11, color: '#7F8C8D' },
  profitMargin: { fontSize: 11, color: '#F39C12', fontWeight: '600' },
  emptyState: { alignItems: 'center', padding: 40 },
  emptyText: { fontSize: 14, color: '#7F8C8D', marginTop: 12 },
});

export default SalesScreen;