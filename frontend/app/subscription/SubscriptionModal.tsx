import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import axios from 'axios';

const BACKEND_URL = Constants.expoConfig?.extra?.EXPO_PUBLIC_BACKEND_URL || process.env.EXPO_PUBLIC_BACKEND_URL;

interface SubscriptionModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void;
  token: string;
}

export default function SubscriptionModal({ visible, onClose, onSuccess, token }: SubscriptionModalProps) {
  const [loading, setLoading] = useState(false);

  const handleSubscribe = async () => {
    setLoading(true);
    try {
      await axios.post(
        `${BACKEND_URL}/api/subscription/activate`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      onSuccess();
      onClose();
    } catch (error) {
      console.error('Erreur d\'abonnement:', error);
      alert('Erreur lors de l\'activation de l\'abonnement');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modal}>
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Ionicons name="close" size={28} color="#fff" />
          </TouchableOpacity>

          <View style={styles.header}>
            <Text style={styles.emoji}>🗿</Text>
            <Text style={styles.title}>Tracka AI Premium</Text>
            <Text style={styles.subtitle}>Débloque toutes les fonctionnalités</Text>
          </View>

          <ScrollView style={styles.features}>
            <View style={styles.featureItem}>
              <Ionicons name="flame" size={24} color="#EF4444" />
              <View style={styles.featureText}>
                <Text style={styles.featureTitle}>Score x2</Text>
                <Text style={styles.featureDesc}>Tes points sont multipliés par 2</Text>
              </View>
            </View>

            <View style={styles.featureItem}>
              <Ionicons name="checkbox" size={24} color="#EF4444" />
              <View style={styles.featureText}>
                <Text style={styles.featureTitle}>30 habitudes max</Text>
                <Text style={styles.featureDesc}>Au lieu de 10 pour les utilisateurs gratuits</Text>
              </View>
            </View>

            <View style={styles.featureItem}>
              <Text style={styles.badgeEmoji}>🗿</Text>
              <View style={styles.featureText}>
                <Text style={styles.featureTitle}>Badge exclusif</Text>
                <Text style={styles.featureDesc}>Emoji 🗿 à côté de ton nom</Text>
              </View>
            </View>

            <View style={styles.featureItem}>
              <Ionicons name="stats-chart" size={24} color="#EF4444" />
              <View style={styles.featureText}>
                <Text style={styles.featureTitle}>Statistiques avancées</Text>
                <Text style={styles.featureDesc}>Analyse détaillée de ta progression</Text>
              </View>
            </View>
          </ScrollView>

          <View style={styles.pricing}>
            <Text style={styles.price}>12€</Text>
            <Text style={styles.period}>/ mois</Text>
          </View>

          <TouchableOpacity
            style={[styles.subscribeButton, loading && styles.buttonDisabled]}
            onPress={handleSubscribe}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="diamond" size={20} color="#fff" style={{ marginRight: 8 }} />
                <Text style={styles.subscribeButtonText}>S'abonner maintenant</Text>
              </>
            )}
          </TouchableOpacity>

          <Text style={styles.disclaimer}>
            Abonnement mensuel renouvelé automatiquement.{'\n'}
            Résiliable à tout moment.
          </Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
    justifyContent: 'flex-end',
  },
  modal: {
    backgroundColor: '#1a1a1a',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingTop: 16,
    borderWidth: 1,
    borderColor: '#333',
    maxHeight: '90%',
  },
  closeButton: {
    alignSelf: 'flex-end',
    padding: 8,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  emoji: {
    fontSize: 64,
    marginBottom: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#999',
  },
  features: {
    marginBottom: 24,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0c0c0c',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#333',
  },
  badgeEmoji: {
    fontSize: 24,
  },
  featureText: {
    marginLeft: 16,
    flex: 1,
  },
  featureTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  featureDesc: {
    fontSize: 14,
    color: '#999',
  },
  pricing: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    marginBottom: 24,
  },
  price: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#EF4444',
  },
  period: {
    fontSize: 20,
    color: '#999',
    marginLeft: 8,
  },
  subscribeButton: {
    backgroundColor: '#EF4444',
    borderRadius: 12,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  subscribeButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  disclaimer: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    lineHeight: 18,
  },
});
