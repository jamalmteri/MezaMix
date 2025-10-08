import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { get, ref } from 'firebase/database';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Dimensions, SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { auth, db } from './../../config/firebaseconfig';

const { width } = Dimensions.get('window');

const ReportsScreen = () => {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [restaurantData, setRestaurantData] = useState(null);
  const [reportData, setReportData] = useState({
    todaySales: 0,
    todayProfit: 0,
    monthlySales: 0,
    monthlyProfit: 0,
    totalCapital: 0,
    investedCapital: 0,
    currentStockValue: 0,
    topSellingProducts: [],
    dailySalesChart: [],
  });

  useEffect(() => {
    fetchRestaurantAndReports();
  }, []);

  const fetchRestaurantAndReports = async () => {
    try {
      const user = auth.currentUser;
      if (!user) {
        router.replace('/auth/sign-in');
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
        await fetchReportsData(user.uid, firstKey);
      } else {
        setLoading(false);
      }
    } catch (error) {
      console.error('Error fetching restaurant:', error);
      setLoading(false);
    }
  };

  const fetchReportsData = async (userId, restaurantId) => {
    try {
      const dailySalesRef = ref(db, `MezaMix/${userId}/restaurants/${restaurantId}/dailySales`);
      const dailySalesSnapshot = await get(dailySalesRef);
      
      let todaySales = 0;
      let todayProfit = 0;
      let monthlySales = 0;
      let monthlyProfit = 0;
      let dailySalesChart = [];
      let productSalesMap = {};
      
      const currentDate = new Date();
      const todayString = currentDate.toISOString().split('T')[0];
      const currentMonth = currentDate.getMonth();
      const currentYear = currentDate.getFullYear();

      if (dailySalesSnapshot.exists()) {
        const dailySalesData = dailySalesSnapshot.val();
        
        Object.keys(dailySalesData).forEach(date => {
          const sale = dailySalesData[date];
          const saleDate = new Date(date);
          
          // Leo
          if (date === todayString) {
            todaySales += sale.totalSales || 0;
            todayProfit += sale.totalProfit || 0;
          }
          
          // Mwezi huu
          if (saleDate.getMonth() === currentMonth && saleDate.getFullYear() === currentYear) {
            monthlySales += sale.totalSales || 0;
            monthlyProfit += sale.totalProfit || 0;
            
            // Chart data
            dailySalesChart.push({
              date: date,
              sales: sale.totalSales || 0,
              profit: sale.totalProfit || 0,
            });

            // Top selling products
            if (sale.items) {
              Object.keys(sale.items).forEach(itemKey => {
                const item = sale.items[itemKey];
                if (!productSalesMap[item.name]) {
                  productSalesMap[item.name] = {
                    name: item.name,
                    quantity: 0,
                    revenue: 0,
                  };
                }
                productSalesMap[item.name].quantity += item.quantity || 0;
                productSalesMap[item.name].revenue += (item.quantity * item.sellingPrice) || 0;
              });
            }
          }
        });

        // Sort chart data by date
        dailySalesChart.sort((a, b) => new Date(a.date) - new Date(b.date));
      }

      // Top selling products
      const topSellingProducts = Object.values(productSalesMap)
        .sort((a, b) => b.quantity - a.quantity)
        .slice(0, 5);

      // Fetch menu items
      const menuRef = ref(db, `MezaMix/${userId}/restaurants/${restaurantId}/menu`);
      const menuSnapshot = await get(menuRef);
      let totalCapital = 0;
      let investedCapital = 0;
      let currentStockValue = 0;

      if (menuSnapshot.exists()) {
        const menuData = menuSnapshot.val();
        Object.keys(menuData).forEach(key => {
          const item = menuData[key];
          
          // Gharama ya bidhaa moja
          totalCapital += (item.costPrice || 0);
          
          // Mtaji uliowekeza (dailyQuantity * costPrice)
          if (item.dailyQuantity && item.costPrice) {
            investedCapital += (item.dailyQuantity * item.costPrice);
          }
          
          // Thamani ya hisa ya sasa
          if (item.currentStock && item.costPrice) {
            currentStockValue += (item.currentStock * item.costPrice);
          }
        });
      }

      setReportData({
        todaySales,
        todayProfit,
        monthlySales,
        monthlyProfit,
        totalCapital,
        investedCapital,
        currentStockValue,
        topSellingProducts,
        dailySalesChart,
      });
      setLoading(false);
    } catch (error) {
      console.error('Error fetching reports data:', error);
      setLoading(false);
    }
  };

  const formatCurrency = (amount) => {
    return `TSh ${amount?.toLocaleString() || '0'}`;
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return `${date.getDate()}/${date.getMonth() + 1}`;
  };

  const getMaxValue = () => {
    if (reportData.dailySalesChart.length === 0) return 1000;
    return Math.max(...reportData.dailySalesChart.map(item => item.sales));
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#FF6B35" />
          <Text style={styles.loadingText}>Inapakia taarifa...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const profitMargin = reportData.monthlySales > 0 
    ? ((reportData.monthlyProfit / reportData.monthlySales) * 100).toFixed(1)
    : 0;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Feather name="arrow-left" size={24} color="#2C3E50" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Ripoti za Biashara</Text>
        <View style={styles.headerRight} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Quick Stats */}
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: '#E3F2FD' }]}>
              <MaterialCommunityIcons name="cash" size={24} color="#1976D2" />
            </View>
            <Text style={styles.statNumber}>{formatCurrency(reportData.todaySales)}</Text>
            <Text style={styles.statLabel}>Mauzo ya Leo</Text>
          </View>

          <View style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: '#E8F5E9' }]}>
              <MaterialCommunityIcons name="trending-up" size={24} color="#388E3C" />
            </View>
            <Text style={styles.statNumber}>{formatCurrency(reportData.todayProfit)}</Text>
            <Text style={styles.statLabel}>Faida ya Leo</Text>
          </View>

          <View style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: '#FFF3E0' }]}>
              <MaterialCommunityIcons name="calendar-month" size={24} color="#F57C00" />
            </View>
            <Text style={styles.statNumber}>{formatCurrency(reportData.monthlySales)}</Text>
            <Text style={styles.statLabel}>Mauzo ya Mwezi</Text>
          </View>

          <View style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: '#E0F2F1' }]}>
              <MaterialCommunityIcons name="finance" size={24} color="#00796B" />
            </View>
            <Text style={styles.statNumber}>{formatCurrency(reportData.monthlyProfit)}</Text>
            <Text style={styles.statLabel}>Faida ya Mwezi</Text>
          </View>
        </View>

        {/* Capital Overview */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Muhtasari wa Mtaji</Text>
          <View style={styles.capitalGrid}>
            <View style={styles.capitalCard}>
              <MaterialCommunityIcons name="sack" size={28} color="#FF6B35" />
              <Text style={styles.capitalAmount}>{formatCurrency(reportData.investedCapital)}</Text>
              <Text style={styles.capitalLabel}>Mtaji Uliowekeza</Text>
              <Text style={styles.capitalNote}>Kiasi cha siku × Gharama</Text>
            </View>

            <View style={styles.capitalCard}>
              <MaterialCommunityIcons name="package-variant-closed" size={28} color="#3498DB" />
              <Text style={styles.capitalAmount}>{formatCurrency(reportData.currentStockValue)}</Text>
              <Text style={styles.capitalLabel}>Thamani ya Hisa</Text>
              <Text style={styles.capitalNote}>Hisa ya sasa × Gharama</Text>
            </View>
          </View>

          {/* Capital Insights */}
          <View style={styles.insightsContainer}>
            <View style={styles.insightRow}>
              <MaterialCommunityIcons name="chart-line" size={18} color="#27AE60" />
              <Text style={styles.insightText}>
                Profit Margin: <Text style={styles.insightValue}>{profitMargin}%</Text>
              </Text>
            </View>
            
            {reportData.investedCapital > 0 && reportData.monthlyProfit > 0 && (
              <View style={styles.insightRow}>
                <MaterialCommunityIcons name="clock-outline" size={18} color="#F39C12" />
                <Text style={styles.insightText}>
                  ROI Period: <Text style={styles.insightValue}>
                    {(reportData.investedCapital / reportData.monthlyProfit).toFixed(1)} miezi
                  </Text>
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Top Selling Products */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Bidhaa Zinazouzwa Zaidi</Text>
          {reportData.topSellingProducts.length > 0 ? (
            <View style={styles.productsList}>
              {reportData.topSellingProducts.map((product, index) => (
                <View key={index} style={styles.productItem}>
                  <View style={styles.productRank}>
                    <Text style={styles.rankNumber}>{index + 1}</Text>
                  </View>
                  <View style={styles.productInfo}>
                    <Text style={styles.productName}>{product.name}</Text>
                    <Text style={styles.productStats}>
                      {product.quantity} vitengo • {formatCurrency(product.revenue)}
                    </Text>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={20} color="#BDC3C7" />
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.emptyState}>
              <MaterialCommunityIcons name="cart-off" size={48} color="#BDC3C7" />
              <Text style={styles.emptyText}>Hakuna data ya mauzo bado</Text>
            </View>
          )}
        </View>

        {/* Daily Sales Chart */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Mauzo kwa Siku (Mwezi Huu)</Text>
          {reportData.dailySalesChart.length > 0 ? (
            <View style={styles.chartContainer}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.chart}>
                  {reportData.dailySalesChart.map((item, index) => {
                    const maxValue = getMaxValue();
                    const barHeight = (item.sales / maxValue) * 120;
                    
                    return (
                      <View key={index} style={styles.barContainer}>
                        <View style={styles.barWrapper}>
                          <Text style={styles.barValue}>
                            {(item.sales / 1000).toFixed(0)}k
                          </Text>
                          <View 
                            style={[
                              styles.bar, 
                              { 
                                height: Math.max(barHeight, 10),
                                backgroundColor: index === reportData.dailySalesChart.length - 1 
                                  ? '#FF6B35' 
                                  : '#3498DB'
                              }
                            ]} 
                          />
                        </View>
                        <Text style={styles.barLabel}>{formatDate(item.date)}</Text>
                      </View>
                    );
                  })}
                </View>
              </ScrollView>
            </View>
          ) : (
            <View style={styles.emptyState}>
              <MaterialCommunityIcons name="chart-line" size={48} color="#BDC3C7" />
              <Text style={styles.emptyText}>Hakuna data ya mauzo ya siku bado</Text>
            </View>
          )}
        </View>

        {/* Business Insights */}
        <View style={[styles.section, styles.adviceSection]}>
          <Text style={styles.sectionTitle}>Maarifa ya Biashara</Text>
          <View style={styles.adviceContent}>
            {reportData.monthlySales > 0 && (
              <View style={styles.adviceCard}>
                <MaterialCommunityIcons name="lightbulb-on-outline" size={24} color="#F39C12" />
                <View style={styles.adviceTextContainer}>
                  <Text style={styles.adviceTitle}>Wastani wa Mauzo</Text>
                  <Text style={styles.adviceDescription}>
                    {formatCurrency(reportData.monthlySales / 30)} kwa siku
                  </Text>
                </View>
              </View>
            )}

            {reportData.currentStockValue > 0 && reportData.investedCapital > 0 && (
              <View style={styles.adviceCard}>
                <MaterialCommunityIcons name="package-variant" size={24} color="#3498DB" />
                <View style={styles.adviceTextContainer}>
                  <Text style={styles.adviceTitle}>Hisa Iliyobaki</Text>
                  <Text style={styles.adviceDescription}>
                    {((reportData.currentStockValue / reportData.investedCapital) * 100).toFixed(0)}% ya mtaji
                  </Text>
                </View>
              </View>
            )}

            {reportData.monthlyProfit > 0 && reportData.monthlySales > 0 && (
              <View style={styles.adviceCard}>
                <MaterialCommunityIcons name="trending-up" size={24} color="#27AE60" />
                <View style={styles.adviceTextContainer}>
                  <Text style={styles.adviceTitle}>Faida Wastani</Text>
                  <Text style={styles.adviceDescription}>
                    {formatCurrency(reportData.monthlyProfit / 30)} kwa siku
                  </Text>
                </View>
              </View>
            )}
          </View>
        </View>

        <View style={{ height: 20 }} />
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E9ECEF',
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2C3E50',
  },
  headerRight: {
    width: 40,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  statCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  statIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  statNumber: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#2C3E50',
    marginBottom: 4,
    textAlign: 'center',
  },
  statLabel: {
    fontSize: 12,
    color: '#7F8C8D',
    textAlign: 'center',
  },
  section: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2C3E50',
    marginBottom: 16,
  },
  capitalGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  capitalCard: {
    flex: 1,
    backgroundColor: '#F8F9FA',
    borderRadius: 10,
    padding: 16,
    alignItems: 'center',
    marginHorizontal: 4,
  },
  capitalAmount: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2C3E50',
    marginTop: 8,
    marginBottom: 4,
    textAlign: 'center',
  },
  capitalLabel: {
    fontSize: 13,
    color: '#7F8C8D',
    marginBottom: 4,
    textAlign: 'center',
  },
  capitalNote: {
    fontSize: 10,
    color: '#95A5A6',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  insightsContainer: {
    backgroundColor: '#F8F9FA',
    borderRadius: 8,
    padding: 12,
  },
  insightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
  },
  insightText: {
    fontSize: 14,
    color: '#7F8C8D',
    marginLeft: 8,
  },
  insightValue: {
    fontWeight: 'bold',
    color: '#2C3E50',
  },
  productsList: {
    gap: 8,
  },
  productItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    borderRadius: 8,
    padding: 12,
  },
  productRank: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FF6B35',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  rankNumber: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 14,
  },
  productInfo: {
    flex: 1,
  },
  productName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2C3E50',
    marginBottom: 2,
  },
  productStats: {
    fontSize: 12,
    color: '#7F8C8D',
  },
  chartContainer: {
    marginTop: 8,
  },
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 160,
    paddingBottom: 20,
  },
  barContainer: {
    alignItems: 'center',
    marginHorizontal: 6,
  },
  barWrapper: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: 140,
  },
  barValue: {
    fontSize: 10,
    color: '#7F8C8D',
    marginBottom: 4,
    fontWeight: '600',
  },
  bar: {
    width: 28,
    borderRadius: 4,
    minHeight: 10,
  },
  barLabel: {
    fontSize: 10,
    color: '#95A5A6',
    marginTop: 4,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  emptyText: {
    fontSize: 14,
    color: '#7F8C8D',
    marginTop: 12,
    textAlign: 'center',
  },
  adviceSection: {
    backgroundColor: '#E8F8F5',
  },
  adviceContent: {
    gap: 12,
  },
  adviceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 12,
  },
  adviceTextContainer: {
    flex: 1,
    marginLeft: 12,
  },
  adviceTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2C3E50',
    marginBottom: 2,
  },
  adviceDescription: {
    fontSize: 13,
    color: '#7F8C8D',
  },
});

export default ReportsScreen;