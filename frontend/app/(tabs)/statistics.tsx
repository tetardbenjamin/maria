import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import axios from 'axios';

const BACKEND_URL = Constants.expoConfig?.extra?.EXPO_PUBLIC_BACKEND_URL || process.env.EXPO_PUBLIC_BACKEND_URL;
const { width } = Dimensions.get('window');

interface DailyStat {
  date: string;
  completed: number;
  total: number;
  percentage: number;
}

interface WeekStats {
  total_habits: number;
  daily_stats: DailyStat[];
  week_average: number;
  perfect_days: number;
}

export default function StatisticsScreen() {
  const { user, token } = useAuth();
  const [stats, setStats] = useState<WeekStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      const response = await axios.get(`${BACKEND_URL}/api/stats/week`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setStats(response.data);
    } catch (error) {
      console.error('Error loading week stats:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadStats();
  };

  const getDayName = (dateString: string) => {
    const date = new Date(dateString);
    const days = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
    return days[date.getDay()];
  };

  const getBarHeight = (percentage: number) => {
    return Math.max((percentage / 100) * 120, 4); // Min 4px pour visibilité
  };

  const getBarColor = (percentage: number) => {
    if (percentage === 100) return '#10B981'; // Vert émeraude
    if (percentage >= 90) return '#FF6B6B'; // Rouge corail vif
    if (percentage >= 80) return '#EF4444'; // Rouge principal
    if (percentage >= 70) return '#F97316'; // Orange vif
    if (percentage >= 50) return '#FBBF24'; // Jaune doré
    if (percentage >= 30) return '#94A3B8'; // Gris bleuté
    return '#64748B'; // Gris foncé
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#EF4444" />
      </View>
    );
  }

  if (!stats) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.errorText}>Impossible de charger les statistiques</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor="#EF4444"
        />
      }
    >
      <View style={styles.header}>
        <Text style={styles.title}>Statistiques</Text>
        <Text style={styles.subtitle}>Cette semaine</Text>
      </View>

      {/* Résumé de la semaine */}
      <View style={styles.summaryCard}>
        <View style={styles.summaryRow}>
          <View style={styles.summaryItem}>
            <Ionicons name="trending-up" size={32} color="#EF4444" />
            <Text style={styles.summaryValue}>{stats.week_average}%</Text>
            <Text style={styles.summaryLabel}>Moyenne</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Ionicons name="checkmark-done" size={32} color="#10B981" />
            <Text style={styles.summaryValue}>{stats.perfect_days}</Text>
            <Text style={styles.summaryLabel}>Jours parfaits</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Ionicons name="checkbox" size={32} color="#EF4444" />
            <Text style={styles.summaryValue}>{stats.total_habits}</Text>
            <Text style={styles.summaryLabel}>Habitudes</Text>
          </View>
        </View>
      </View>

      {/* Graphique en barres */}
      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>Progression de la semaine</Text>
        <View style={styles.chart}>
          {stats.daily_stats.map((day, index) => (
            <View key={index} style={styles.barContainer}>
              <Text style={styles.percentageText}>
                {day.percentage > 0 ? `${day.percentage}%` : ''}
              </Text>
              <View style={styles.barWrapper}>
                <View
                  style={[
                    styles.bar,
                    {
                      height: getBarHeight(day.percentage),
                      backgroundColor: getBarColor(day.percentage),
                    },
                  ]}
                />
              </View>
              <Text style={styles.dayText}>{getDayName(day.date)}</Text>
            </View>
          ))}
        </View>
        <View style={styles.legend}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#10B981' }]} />
            <Text style={styles.legendText}>100%</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#FF6B6B' }]} />
            <Text style={styles.legendText}>90-99%</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#EF4444' }]} />
            <Text style={styles.legendText}>80-89%</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#F97316' }]} />
            <Text style={styles.legendText}>70-79%</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#FBBF24' }]} />
            <Text style={styles.legendText}>50-69%</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#94A3B8' }]} />
            <Text style={styles.legendText}>30-49%</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#64748B' }]} />
            <Text style={styles.legendText}>0-29%</Text>
          </View>
        </View>
      </View>

      {/* Détails quotidiens */}
      <View style={styles.detailsCard}>
        <Text style={styles.detailsTitle}>Détails par jour</Text>
        {stats.daily_stats.slice().reverse().map((day, index) => (
          <View key={index} style={styles.detailRow}>
            <View style={styles.detailLeft}>
              <Text style={styles.detailDay}>{getDayName(day.date)}</Text>
              <Text style={styles.detailDate}>
                {new Date(day.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
              </Text>
            </View>
            <View style={styles.detailCenter}>
              <View style={styles.progressBarSmall}>
                <View
                  style={[
                    styles.progressBarFillSmall,
                    { width: `${day.percentage}%`, backgroundColor: getBarColor(day.percentage) },
                  ]}
                />
              </View>
              <Text style={styles.detailCompleted}>
                {day.completed}/{day.total}
              </Text>
            </View>
            <View style={styles.detailRight}>
              <Text
                style={[
                  styles.detailPercentage,
                  { color: getBarColor(day.percentage) },
                ]}
              >
                {day.percentage}%
              </Text>
              {day.percentage === 100 && (
                <Ionicons name="checkmark-circle" size={20} color="#10B981" />
              )}
            </View>
          </View>
        ))}
      </View>

      <View style={styles.motivationCard}>
        <Ionicons name="trophy" size={48} color="#EF4444" />
        <Text style={styles.motivationTitle}>Continue comme ça !</Text>
        <Text style={styles.motivationText}>
          {stats.perfect_days === 7
            ? 'Semaine parfaite ! Tu es incroyable ! 🔥'
            : stats.perfect_days >= 5
            ? 'Excellente semaine ! Continue sur cette lancée ! 💪'
            : stats.perfect_days >= 3
            ? 'Belle progression ! Tu peux encore mieux faire ! 📈'
            : 'Chaque jour est une nouvelle opportunité ! 🌟'}
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0c0c0c',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#0c0c0c',
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    color: '#999',
    fontSize: 16,
  },
  header: {
    padding: 24,
    paddingTop: 60,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  subtitle: {
    fontSize: 16,
    color: '#999',
    marginTop: 4,
  },
  summaryCard: {
    backgroundColor: '#1a1a1a',
    marginHorizontal: 24,
    marginBottom: 24,
    padding: 24,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  summaryItem: {
    alignItems: 'center',
  },
  summaryValue: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FF6B6B',
    marginTop: 8,
  },
  summaryLabel: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
  },
  summaryDivider: {
    width: 1,
    backgroundColor: '#333',
  },
  chartCard: {
    backgroundColor: '#1a1a1a',
    marginHorizontal: 24,
    marginBottom: 24,
    padding: 24,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  chartTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 24,
  },
  chart: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-end',
    height: 180,
    marginBottom: 16,
  },
  barContainer: {
    alignItems: 'center',
    flex: 1,
  },
  percentageText: {
    fontSize: 11,
    color: '#FF6B6B',
    marginBottom: 4,
    height: 14,
    fontWeight: '600',
  },
  barWrapper: {
    height: 120,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  bar: {
    width: 32,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  dayText: {
    fontSize: 12,
    color: '#999',
    marginTop: 8,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    marginTop: 16,
    gap: 8,
    paddingHorizontal: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  legendDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    marginRight: 6,
    borderWidth: 1,
    borderColor: '#333',
  },
  legendText: {
    fontSize: 11,
    color: '#999',
  },
  detailsCard: {
    backgroundColor: '#1a1a1a',
    marginHorizontal: 24,
    marginBottom: 24,
    padding: 24,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  detailsTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  detailLeft: {
    width: 60,
  },
  detailDay: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  detailDate: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  detailCenter: {
    flex: 1,
    marginHorizontal: 16,
  },
  progressBarSmall: {
    height: 6,
    backgroundColor: '#333',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 4,
  },
  progressBarFillSmall: {
    height: '100%',
    borderRadius: 3,
  },
  detailCompleted: {
    fontSize: 11,
    color: '#666',
  },
  detailRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailPercentage: {
    fontSize: 16,
    fontWeight: '600',
  },
  motivationCard: {
    backgroundColor: '#1a1a1a',
    marginHorizontal: 24,
    marginBottom: 80,
    padding: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#333',
    alignItems: 'center',
  },
  motivationTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 16,
    marginBottom: 8,
  },
  motivationText: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    lineHeight: 20,
  },
});
