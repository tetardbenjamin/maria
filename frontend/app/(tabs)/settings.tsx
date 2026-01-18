import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  TextInput,
  Modal,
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
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [showCancelSubscriptionModal, setShowCancelSubscriptionModal] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleCancelSubscription = () => {
    console.log('handleCancelSubscription called - opening modal');
    setShowCancelSubscriptionModal(true);
  };

  const confirmCancelSubscription = async () => {
    console.log('confirmCancelSubscription called');
    setIsProcessing(true);
    try {
      console.log('Calling API to cancel subscription...');
      const response = await axios.post(
        `${BACKEND_URL}/api/subscription/cancel`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      console.log('Subscription cancelled successfully:', response.data);
      
      // Mettre à jour l'utilisateur avec les nouvelles données
      updateUser(response.data.user);
      
      setShowCancelSubscriptionModal(false);
      Alert.alert(
        'Succès', 
        'Abonnement résilié avec succès. Vous êtes maintenant en mode gratuit (10 habitudes max).'
      );
    } catch (error: any) {
      console.error('Error cancelling subscription:', error);
      console.error('Error details:', error.response?.data);
      Alert.alert('Erreur', error.response?.data?.detail || 'Impossible de résilier l\'abonnement');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleLogout = () => {
    console.log('Logout button pressed - opening modal');
    setShowLogoutModal(true);
  };

  const confirmLogout = async () => {
    console.log('confirmLogout called');
    setShowLogoutModal(false);
    await logout();
    router.replace('/auth/login');
  };

  const handleDeleteAccount = () => {
    console.log('handleDeleteAccount called - opening first modal');
    setShowDeleteModal(true);
  };

  const confirmDeleteAccount = async () => {
    if (deleteConfirmText.toLowerCase() !== 'oui') {
      Alert.alert('Erreur', 'Vous devez taper "oui" pour confirmer la suppression');
      return;
    }

    try {
      console.log('Deleting account...');
      await axios.delete(`${BACKEND_URL}/api/users/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      setShowDeleteModal(false);
      Alert.alert(
        'Compte supprimé',
        'Votre compte a été supprimé définitivement.',
        [
          {
            text: 'OK',
            onPress: async () => {
              await logout();
              router.replace('/auth/login');
            }
          }
        ]
      );
    } catch (error: any) {
      console.error('Error deleting account:', error);
      Alert.alert('Erreur', error.response?.data?.detail || 'Impossible de supprimer le compte');
    }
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
        <Text style={styles.sectionTitle}>Abonnement</Text>
        <View style={styles.card}>
          <View style={styles.subscriptionInfo}>
            <View style={styles.subscriptionHeader}>
              <Ionicons 
                name={user?.is_subscribed ? "diamond" : "diamond-outline"} 
                size={24} 
                color={user?.is_subscribed ? "#EF4444" : "#999"} 
              />
              <View style={styles.subscriptionDetails}>
                <Text style={styles.subscriptionStatus}>
                  {user?.is_subscribed ? 'Premium 🗿' : 'Gratuit'}
                </Text>
                <Text style={styles.subscriptionDescription}>
                  {user?.is_subscribed 
                    ? '30 habitudes • Score x2 • Badge exclusif' 
                    : '10 habitudes maximum'}
                </Text>
              </View>
            </View>
            
            {user?.is_subscribed ? (
              <>
                <View style={styles.divider} />
                <View style={styles.premiumFeatures}>
                  <View style={styles.featureRow}>
                    <Ionicons name="checkmark-circle" size={18} color="#10B981" />
                    <Text style={styles.featureText}>Score multiplié par 2</Text>
                  </View>
                  <View style={styles.featureRow}>
                    <Ionicons name="checkmark-circle" size={18} color="#10B981" />
                    <Text style={styles.featureText}>Jusqu'à 30 habitudes</Text>
                  </View>
                  <View style={styles.featureRow}>
                    <Ionicons name="checkmark-circle" size={18} color="#10B981" />
                    <Text style={styles.featureText}>Badge exclusif 🗿</Text>
                  </View>
                </View>
              </>
            ) : null}
          </View>
        </View>

        {user?.is_subscribed ? (
          <TouchableOpacity 
            style={styles.cancelButton} 
            onPress={handleCancelSubscription}
            activeOpacity={0.7}
          >
            <Ionicons name="close-circle" size={20} color="#EF4444" style={{ marginRight: 8 }} />
            <Text style={styles.cancelButtonText}>Résilier l'abonnement</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity 
            style={styles.subscribeButton} 
            onPress={() => setShowSubscription(true)}
            activeOpacity={0.7}
          >
            <Ionicons name="diamond" size={20} color="#fff" style={{ marginRight: 8 }} />
            <Text style={styles.subscribeButtonText}>Passer Premium - 12€/mois</Text>
          </TouchableOpacity>
        )}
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

      <TouchableOpacity 
        style={styles.logoutButton} 
        onPress={handleLogout}
        activeOpacity={0.7}
      >
        <Ionicons name="log-out" size={20} color="#fff" style={{ marginRight: 8 }} />
        <Text style={styles.logoutText}>Se déconnecter</Text>
      </TouchableOpacity>

      <TouchableOpacity 
        style={styles.deleteButton} 
        onPress={handleDeleteAccount}
        activeOpacity={0.7}
      >
        <Ionicons name="trash" size={20} color="#EF4444" style={{ marginRight: 8 }} />
        <Text style={styles.deleteButtonText}>Supprimer le compte</Text>
      </TouchableOpacity>

      <Text style={styles.footer}>Tracka AI © 2025</Text>

      {/* Cancel Subscription Modal */}
      <Modal
        visible={showCancelSubscriptionModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCancelSubscriptionModal(false)}
      >
        <View style={styles.deleteModalOverlay}>
          <View style={styles.deleteModalContent}>
            <View style={styles.deleteModalHeader}>
              <Ionicons name="warning" size={48} color="#EF4444" />
              <Text style={styles.deleteModalTitle}>Résilier l'abonnement</Text>
            </View>

            <Text style={styles.deleteModalText}>
              Êtes-vous sûr de vouloir résilier votre abonnement Premium ?{'\n\n'}
              Vous perdrez tous les avantages :{'\n'}
              • Score x2{'\n'}
              • 30 habitudes max{'\n'}
              • Badge exclusif 🗿
            </Text>

            <View style={styles.deleteModalButtons}>
              <TouchableOpacity
                style={styles.deleteModalCancelButton}
                onPress={() => {
                  console.log('Cancel subscription modal closed');
                  setShowCancelSubscriptionModal(false);
                }}
              >
                <Text style={styles.deleteModalCancelText}>Annuler</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.deleteModalConfirmButton}
                onPress={confirmCancelSubscription}
                disabled={isProcessing}
              >
                {isProcessing ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.deleteModalConfirmText}>Résilier</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Logout Modal */}
      <Modal
        visible={showLogoutModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLogoutModal(false)}
      >
        <View style={styles.deleteModalOverlay}>
          <View style={styles.deleteModalContent}>
            <View style={styles.deleteModalHeader}>
              <Ionicons name="log-out" size={48} color="#EF4444" />
              <Text style={styles.deleteModalTitle}>Déconnexion</Text>
            </View>

            <Text style={styles.deleteModalText}>
              Êtes-vous sûr de vouloir vous déconnecter ?
            </Text>

            <View style={styles.deleteModalButtons}>
              <TouchableOpacity
                style={styles.deleteModalCancelButton}
                onPress={() => {
                  console.log('Logout modal closed');
                  setShowLogoutModal(false);
                }}
              >
                <Text style={styles.deleteModalCancelText}>Annuler</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.deleteModalConfirmButton}
                onPress={confirmLogout}
              >
                <Text style={styles.deleteModalConfirmText}>Déconnecter</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Delete Account Confirmation Modal */}
      <Modal
        visible={showDeleteModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDeleteModal(false)}
      >
        <View style={styles.deleteModalOverlay}>
          <View style={styles.deleteModalContent}>
            <View style={styles.deleteModalHeader}>
              <Ionicons name="warning" size={48} color="#EF4444" />
              <Text style={styles.deleteModalTitle}>Supprimer le compte</Text>
            </View>

            <Text style={styles.deleteModalText}>
              Cette action est DÉFINITIVE et IRRÉVERSIBLE.{'\n\n'}
              Pour confirmer, tapez le mot <Text style={styles.deleteModalBold}>oui</Text> ci-dessous :
            </Text>

            <TextInput
              style={styles.deleteModalInput}
              placeholder="Tapez 'oui' pour confirmer"
              placeholderTextColor="#666"
              value={deleteConfirmText}
              onChangeText={setDeleteConfirmText}
              autoCapitalize="none"
              autoCorrect={false}
            />

            <View style={styles.deleteModalButtons}>
              <TouchableOpacity
                style={styles.deleteModalCancelButton}
                onPress={() => {
                  setShowDeleteModal(false);
                  setDeleteConfirmText('');
                }}
              >
                <Text style={styles.deleteModalCancelText}>Annuler</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.deleteModalConfirmButton,
                  deleteConfirmText.toLowerCase() !== 'oui' && styles.deleteModalConfirmButtonDisabled
                ]}
                onPress={confirmDeleteAccount}
                disabled={deleteConfirmText.toLowerCase() !== 'oui'}
              >
                <Text style={styles.deleteModalConfirmText}>Supprimer définitivement</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Subscription Modal */}
      <SubscriptionModal
        visible={showSubscription}
        onClose={() => setShowSubscription(false)}
        onSuccess={async () => {
          const response = await axios.get(`${BACKEND_URL}/api/auth/me`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          updateUser(response.data);
        }}
        token={token!}
      />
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
    marginBottom: 16,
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
  subscriptionInfo: {
    padding: 16,
  },
  subscriptionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  subscriptionDetails: {
    marginLeft: 16,
    flex: 1,
  },
  subscriptionStatus: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  subscriptionDescription: {
    fontSize: 13,
    color: '#999',
  },
  premiumFeatures: {
    paddingTop: 16,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  featureText: {
    fontSize: 14,
    color: '#fff',
    marginLeft: 12,
  },
  subscribeButton: {
    backgroundColor: '#EF4444',
    marginHorizontal: 24,
    marginTop: 16,
    padding: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  subscribeButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  cancelButton: {
    backgroundColor: '#1a1a1a',
    marginHorizontal: 24,
    marginTop: 16,
    padding: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#EF4444',
  },
  cancelButtonText: {
    color: '#EF4444',
    fontSize: 16,
    fontWeight: '600',
  },
  deleteButton: {
    backgroundColor: '#1a1a1a',
    marginHorizontal: 24,
    marginTop: 8,
    marginBottom: 16,
    padding: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#EF4444',
  },
  deleteButtonText: {
    color: '#EF4444',
    fontSize: 16,
    fontWeight: '600',
  },
  deleteModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  deleteModalContent: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 400,
    borderWidth: 1,
    borderColor: '#EF4444',
  },
  deleteModalHeader: {
    alignItems: 'center',
    marginBottom: 24,
  },
  deleteModalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 16,
  },
  deleteModalText: {
    fontSize: 16,
    color: '#999',
    marginBottom: 24,
    lineHeight: 24,
  },
  deleteModalBold: {
    color: '#EF4444',
    fontWeight: 'bold',
  },
  deleteModalInput: {
    backgroundColor: '#0c0c0c',
    borderRadius: 8,
    padding: 16,
    fontSize: 16,
    color: '#fff',
    borderWidth: 1,
    borderColor: '#333',
    marginBottom: 24,
  },
  deleteModalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  deleteModalCancelButton: {
    flex: 1,
    backgroundColor: '#333',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  deleteModalCancelText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  deleteModalConfirmButton: {
    flex: 1,
    backgroundColor: '#EF4444',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  deleteModalConfirmButtonDisabled: {
    opacity: 0.4,
  },
  deleteModalConfirmText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
