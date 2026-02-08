import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../contexts/AuthContext';
import axios from 'axios';
import Constants from 'expo-constants';
import { useFocusEffect } from 'expo-router';

const BACKEND_URL = Constants.expoConfig?.extra?.EXPO_PUBLIC_BACKEND_URL || process.env.EXPO_PUBLIC_BACKEND_URL;

// Badge configuration with colors and emojis
const BADGES = [
  { name: 'Bois', color: '#8B4513', emoji: '🪵', bgColor: 'rgba(139, 69, 19, 0.2)' },
  { name: 'Bronze', color: '#CD7F32', emoji: '🥉', bgColor: 'rgba(205, 127, 50, 0.2)' },
  { name: 'Argent', color: '#C0C0C0', emoji: '🥈', bgColor: 'rgba(192, 192, 192, 0.2)' },
  { name: 'Or', color: '#FFD700', emoji: '🥇', bgColor: 'rgba(255, 215, 0, 0.2)' },
  { name: 'Platine', color: '#E5E4E2', emoji: '💎', bgColor: 'rgba(229, 228, 226, 0.2)' },
  { name: 'Émeraude', color: '#50C878', emoji: '💚', bgColor: 'rgba(80, 200, 120, 0.2)' },
  { name: 'Rubis', color: '#E0115F', emoji: '❤️‍🔥', bgColor: 'rgba(224, 17, 95, 0.2)' },
  { name: 'Saphir', color: '#0F52BA', emoji: '💙', bgColor: 'rgba(15, 82, 186, 0.2)' },
  { name: 'Diamant', color: '#B9F2FF', emoji: '💎', bgColor: 'rgba(185, 242, 255, 0.3)' },
];

interface LeaderboardUser {
  user_id: string;
  name: string;
  email: string;
  profile_image?: string;
  score: number;
  badge_level: number;
  badge_name: string;
  rank: number;
}

export default function BadgesScreen() {
  const { user, token } = useAuth();
  const [leaderboard, setLeaderboard] = useState<LeaderboardUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [myBadgeInfo, setMyBadgeInfo] = useState<any>(null);

  const fetchData = async () => {
    try {
      const [leaderboardRes, badgeRes] = await Promise.all([
        axios.get(`${BACKEND_URL}/api/leaderboard`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        axios.get(`${BACKEND_URL}/api/badge-info`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);
      setLeaderboard(leaderboardRes.data);
      setMyBadgeInfo(badgeRes.data);
    } catch (error) {
      console.error('Error fetching leaderboard:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [token])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const getBadge = (level: number) => BADGES[level] || BADGES[0];

  const renderMyBadge = () => {
    const badge = getBadge(myBadgeInfo?.badge_level || 0);
    const myRank = leaderboard.find(u => u.user_id === user?.user_id)?.rank || '-';
    
    return (
      <View style={[styles.myBadgeCard, { borderColor: badge.color }]}>
        <View style={styles.myBadgeHeader}>
          <Text style={styles.myBadgeTitle}>Mon Badge</Text>
          <View style={styles.rankBadge}>
            <Text style={styles.rankText}>#{myRank}</Text>
          </View>
        </View>
        
        <View style={styles.myBadgeContent}>
          <View style={[styles.badgeCircle, { backgroundColor: badge.bgColor, borderColor: badge.color }]}>
            <Text style={styles.badgeEmoji}>{badge.emoji}</Text>
          </View>
          <View style={styles.myBadgeInfo}>
            <Text style={[styles.myBadgeName, { color: badge.color }]}>{badge.name}</Text>
            <Text style={styles.myBadgeScore}>{user?.score || 0} points</Text>
            {!myBadgeInfo?.is_max_level && (
              <Text style={styles.nextBadgeText}>
                Prochain : {myBadgeInfo?.next_badge}
              </Text>
            )}
            {myBadgeInfo?.is_max_level && (
              <Text style={[styles.maxLevelText, { color: badge.color }]}>
                ✨ Niveau Maximum !
              </Text>
            )}
          </View>
        </View>
        
        <View style={styles.badgeProgressContainer}>
          <View style={styles.badgeProgress}>
            {BADGES.map((b, i) => (
              <View
                key={i}
                style={[
                  styles.badgeProgressDot,
                  {
                    backgroundColor: i <= (myBadgeInfo?.badge_level || 0) ? b.color : '#333',
                    borderColor: i === (myBadgeInfo?.badge_level || 0) ? '#fff' : 'transparent',
                  }
                ]}
              />
            ))}
          </View>
        </View>
      </View>
    );
  };

  const renderLeaderboardItem = ({ item, index }: { item: LeaderboardUser; index: number }) => {
    const badge = getBadge(item.badge_level || 0);
    const isMe = item.user_id === user?.user_id;
    
    return (
      <View style={[styles.leaderboardItem, isMe && styles.leaderboardItemMe]}>
        <View style={styles.rankContainer}>
          {item.rank <= 3 ? (
            <Text style={styles.topRankEmoji}>
              {item.rank === 1 ? '🥇' : item.rank === 2 ? '🥈' : '🥉'}
            </Text>
          ) : (
            <Text style={styles.rankNumber}>#{item.rank}</Text>
          )}
        </View>
        
        <View style={styles.userInfo}>
          {item.profile_image ? (
            <Image source={{ uri: item.profile_image }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Ionicons name="person" size={20} color="#666" />
            </View>
          )}
          <View style={styles.userDetails}>
            <Text style={[styles.userName, isMe && styles.userNameMe]}>
              {item.name} {isMe && '(Toi)'}
            </Text>
            <Text style={styles.userScore}>{item.score} pts</Text>
          </View>
        </View>
        
        <View style={[styles.badgeTag, { backgroundColor: badge.bgColor, borderColor: badge.color }]}>
          <Text style={styles.badgeTagEmoji}>{badge.emoji}</Text>
          <Text style={[styles.badgeTagName, { color: badge.color }]}>{badge.name}</Text>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>🏆 Classement</Text>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#EF4444" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>🏆 Classement</Text>
      </View>

      <FlatList
        data={leaderboard}
        renderItem={renderLeaderboardItem}
        keyExtractor={(item) => item.user_id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={renderMyBadge}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#EF4444"
            colors={['#EF4444']}
          />
        }
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>Aucun utilisateur dans le classement</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0c0c0c',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#1a1a1a',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  list: {
    padding: 16,
  },
  myBadgeCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 20,
    padding: 20,
    marginBottom: 24,
    borderWidth: 2,
  },
  myBadgeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  myBadgeTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
  },
  rankBadge: {
    backgroundColor: '#EF4444',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  rankText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  myBadgeContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  badgeCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
  },
  badgeEmoji: {
    fontSize: 36,
  },
  myBadgeInfo: {
    marginLeft: 20,
    flex: 1,
  },
  myBadgeName: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  myBadgeScore: {
    fontSize: 16,
    color: '#999',
    marginTop: 4,
  },
  nextBadgeText: {
    fontSize: 14,
    color: '#666',
    marginTop: 8,
  },
  maxLevelText: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 8,
  },
  badgeProgressContainer: {
    marginTop: 20,
  },
  badgeProgress: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  badgeProgressDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
  },
  leaderboardItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  leaderboardItemMe: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderWidth: 1,
    borderColor: '#EF4444',
  },
  rankContainer: {
    width: 40,
    alignItems: 'center',
  },
  topRankEmoji: {
    fontSize: 24,
  },
  rankNumber: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#666',
  },
  userInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 8,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  avatarPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
  },
  userDetails: {
    marginLeft: 12,
    flex: 1,
  },
  userName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
  },
  userNameMe: {
    color: '#EF4444',
  },
  userScore: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  badgeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  badgeTagEmoji: {
    fontSize: 14,
    marginRight: 4,
  },
  badgeTagName: {
    fontSize: 12,
    fontWeight: '600',
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: '#666',
  },
});
