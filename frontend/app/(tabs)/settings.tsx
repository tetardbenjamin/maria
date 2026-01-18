import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import axios from 'axios';
import SubscriptionModal from '../subscription/SubscriptionModal';

const BACKEND_URL = Constants.expoConfig?.extra?.EXPO_PUBLIC_BACKEND_URL || process.env.EXPO_PUBLIC_BACKEND_URL;

export default function SettingsScreen() {
  const { user, token, logout, updateUser } = useAuth();
  const router = useRouter();
  const [showSubscription, setShowSubscription] = useState(false);

  const handleCancelSubscription = () => {
    Alert.alert(
      'Résilier l\'abonnement',
      'Êtes-vous sûr de vouloir résilier votre abonnement Premium ? Vous perdrez tous les avantages.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Résilier',
          style: 'destructive',
          onPress: async () => {
            try {
              const response = await axios.post(
                `${BACKEND_URL}/api/subscription/cancel`,
                {},
                { headers: { Authorization: `Bearer ${token}` } }
              );
              updateUser(response.data.user);
              Alert.alert('Succès', 'Abonnement résilié avec succès');
            } catch (error) {
              Alert.alert('Erreur', 'Impossible de résilier l\'abonnement');
            }
          }
        }
      ]
    );
  };

  const handleLogout = () => {
    Alert.alert(
      'Déconnexion',
      'Êtes-vous sûr de vouloir vous déconnecter ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Déconnecter',
          style: 'destructive',
          onPress: async () => {
            await logout();
            router.replace('/auth/login');
          }
        }
      ]
    );
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Paramètres</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Compte</Text>
        <View style={styles.card}>
          <View style={styles.infoRow}>
            <Ionicons name="person" size={20} color="#999" />
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Nom</Text>
              <Text style={styles.infoValue}>{user?.name}</Text>
            </View>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <Ionicons name="mail" size={20} color="#999" />
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Email</Text>
              <Text style={styles.infoValue}>{user?.email}</Text>
            </View>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <Ionicons name="flame" size={20} color="#EF4444" />
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Score total</Text>
              <Text style={styles.infoValue}>{user?.score || 0} points</Text>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>À propos</Text>
        <View style={styles.card}>
          <View style={styles.menuItem}>
            <Ionicons name="information-circle" size={20} color="#999" />
            <Text style={styles.menuText}>Version 1.0.0</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.menuItem}>
            <Ionicons name="help-circle" size={20} color="#999" />
            <Text style={styles.menuText}>Comment ça marche ?</Text>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.card}>
          <View style={styles.infoBox}>
            <Ionicons name="information-circle" size={24} color="#EF4444" />
            <Text style={styles.infoBoxText}>
              Complète toutes tes habitudes chaque jour pour gagner 1 point !
            </Text>
          </View>
        </View>
      </View>

      <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
        <Ionicons name="log-out" size={20} color="#fff" style={{ marginRight: 8 }} />
        <Text style={styles.logoutText}>Se déconnecter</Text>
      </TouchableOpacity>

      <Text style={styles.footer}>Tracka AI © 2025</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0c0c0c',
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
  section: {
    padding: 24,
    paddingTop: 0,
  },
  sectionTitle: {
    fontSize: 12,
    color: '#999',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  card: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  infoContent: {
    marginLeft: 16,
    flex: 1,
  },
  infoLabel: {
    fontSize: 12,
    color: '#999',
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 16,
    color: '#fff',
    fontWeight: '500',
  },
  divider: {
    height: 1,
    backgroundColor: '#333',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
  },
  menuText: {
    fontSize: 16,
    color: '#fff',
    marginLeft: 16,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 4,
  },
  infoBoxText: {
    flex: 1,
    fontSize: 14,
    color: '#999',
    marginLeft: 12,
    lineHeight: 20,
  },
  logoutButton: {
    backgroundColor: '#EF4444',
    marginHorizontal: 24,
    marginTop: 8,
    padding: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  footer: {
    textAlign: 'center',
    color: '#666',
    fontSize: 12,
    marginVertical: 32,
  },
});
