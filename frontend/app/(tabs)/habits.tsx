import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import axios from 'axios';
import SubscriptionModal from '../subscription/SubscriptionModal';

const BACKEND_URL = Constants.expoConfig?.extra?.EXPO_PUBLIC_BACKEND_URL || process.env.EXPO_PUBLIC_BACKEND_URL;

interface Habit {
  habit_id: string;
  user_id: string;
  name: string;
  created_at: string;
}

interface HabitWithCompletion extends Habit {
  completed: boolean;
}

export default function HabitsScreen() {
  const { user, token, updateUser } = useAuth();
  const [habits, setHabits] = useState<HabitWithCompletion[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [habitName, setHabitName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showSubscription, setShowSubscription] = useState(false);
  const [currentDate, setCurrentDate] = useState(new Date().toISOString().split('T')[0]);
  const [showDeleteHabitModal, setShowDeleteHabitModal] = useState(false);
  const [habitToDelete, setHabitToDelete] = useState<Habit | null>(null);
  
  const today = currentDate;
  const maxHabits = user?.is_subscribed ? 30 : 10;

  useEffect(() => {
    loadHabits();
    
    // Vérifier le changement de jour toutes les minutes
    const checkDayChange = setInterval(() => {
      const newDate = new Date().toISOString().split('T')[0];
      if (newDate !== currentDate) {
        console.log('New day detected! Date changed from', currentDate, 'to', newDate);
        setCurrentDate(newDate);
      }
    }, 60000); // Vérifier toutes les minutes
    
    return () => clearInterval(checkDayChange);
  }, []);

  // Recharger les habitudes quand la date change
  useEffect(() => {
    if (currentDate) {
      loadHabits();
    }
  }, [currentDate]);

  const loadHabits = async () => {
    try {
      const [habitsRes, completionsRes] = await Promise.all([
        axios.get(`${BACKEND_URL}/api/habits`, {
          headers: { Authorization: `Bearer ${token}` }
        }),
        axios.get(`${BACKEND_URL}/api/habits/completions/${today}`, {
          headers: { Authorization: `Bearer ${token}` }
        })
      ]);

      const habitsData = habitsRes.data;
      const completionsData = completionsRes.data;

      const habitsWithCompletion = habitsData.map((habit: Habit) => {
        const completion = completionsData.find((c: any) => c.habit_id === habit.habit_id);
        return {
          ...habit,
          completed: completion?.completed || false
        };
      });

      setHabits(habitsWithCompletion);
    } catch (error) {
      console.error('Error loading habits:', error);
      Alert.alert('Erreur', 'Impossible de charger les habitudes');
    } finally {
      setLoading(false);
    }
  };

  const toggleHabit = async (habitId: string) => {
    try {
      await axios.post(
        `${BACKEND_URL}/api/habits/${habitId}/complete?date=${today}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );

      // Update local state
      setHabits(prev =>
        prev.map(h =>
          h.habit_id === habitId ? { ...h, completed: !h.completed } : h
        )
      );
    } catch (error) {
      console.error('Error toggling habit:', error);
      Alert.alert('Erreur', 'Impossible de mettre à jour l\'habitude');
    }
  };

  const openCreateModal = () => {
    // Vérifier la limite d'habitudes
    if (habits.length >= maxHabits) {
      if (!user?.is_subscribed) {
        // Afficher la modal d'abonnement
        setShowSubscription(true);
      } else {
        Alert.alert('Limite atteinte', `Vous avez atteint la limite de ${maxHabits} habitudes.`);
      }
      return;
    }
    
    setEditingHabit(null);
    setHabitName('');
    setModalVisible(true);
  };

  const openEditModal = (habit: Habit) => {
    setEditingHabit(habit);
    setHabitName(habit.name);
    setModalVisible(true);
  };

  const handleSubmit = async () => {
    if (!habitName.trim()) {
      Alert.alert('Erreur', 'Le nom de l\'habitude ne peut pas être vide');
      return;
    }

    setSubmitting(true);
    try {
      if (editingHabit) {
        // Update
        await axios.put(
          `${BACKEND_URL}/api/habits/${editingHabit.habit_id}`,
          { name: habitName },
          { headers: { Authorization: `Bearer ${token}` } }
        );
      } else {
        // Create
        await axios.post(
          `${BACKEND_URL}/api/habits`,
          { name: habitName },
          { headers: { Authorization: `Bearer ${token}` } }
        );
      }

      setModalVisible(false);
      loadHabits();
    } catch (error: any) {
      Alert.alert('Erreur', error.response?.data?.detail || 'Une erreur est survenue');
    } finally {
      setSubmitting(false);
    }
  };

  const deleteHabit = (habit: Habit) => {
    console.log('deleteHabit called for:', habit.name);
    setHabitToDelete(habit);
    setShowDeleteHabitModal(true);
  };

  const confirmDeleteHabit = async () => {
    if (!habitToDelete) return;
    
    console.log('Confirming delete for:', habitToDelete.name);
    try {
      await axios.delete(`${BACKEND_URL}/api/habits/${habitToDelete.habit_id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      console.log('Habit deleted successfully');
      setShowDeleteHabitModal(false);
      setHabitToDelete(null);
      loadHabits();
    } catch (error) {
      console.error('Error deleting habit:', error);
      Alert.alert('Erreur', 'Impossible de supprimer l\'habitude');
    }
  };

  const completedCount = habits.filter(h => h.completed).length;
  const percentage = habits.length > 0 ? Math.round((completedCount / habits.length) * 100) : 0;

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#EF4444" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Mes Habitudes</Text>
          <Text style={styles.limitText}>
            {habits.length}/{maxHabits} habitudes {!user?.is_subscribed && '(max gratuit: 10)'}
          </Text>
        </View>
        <TouchableOpacity 
          style={[styles.addButton, habits.length >= maxHabits && styles.addButtonDisabled]} 
          onPress={openCreateModal}
        >
          <Ionicons name="add" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      {!user?.is_subscribed && habits.length >= 8 && (
        <View style={styles.warningCard}>
          <Ionicons name="warning" size={20} color="#EF4444" />
          <Text style={styles.warningText}>
            Limite proche ! Passez Premium pour avoir jusqu'à 30 habitudes 🗿
          </Text>
          <TouchableOpacity onPress={() => setShowSubscription(true)}>
            <Text style={styles.warningLink}>Voir Premium</Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.progressCard}>
        <Text style={styles.progressTitle}>Progression du jour</Text>
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${percentage}%` }]} />
        </View>
        <Text style={styles.progressText}>
          {completedCount} / {habits.length} complétées ({percentage}%)
        </Text>
      </View>

      <ScrollView style={styles.habitsList}>
        {habits.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="checkbox-outline" size={80} color="#333" />
            <Text style={styles.emptyTitle}>Aucune habitude</Text>
            <Text style={styles.emptySubtitle}>
              Crée ta première habitude pour commencer
            </Text>
            <TouchableOpacity style={styles.emptyButton} onPress={openCreateModal}>
              <Text style={styles.emptyButtonText}>Créer une habitude</Text>
            </TouchableOpacity>
          </View>
        ) : (
          habits.map((habit) => (
            <View key={habit.habit_id} style={styles.habitCard}>
              <TouchableOpacity
                style={styles.habitCheckbox}
                onPress={() => toggleHabit(habit.habit_id)}
              >
                <Ionicons
                  name={habit.completed ? 'checkmark-circle' : 'ellipse-outline'}
                  size={32}
                  color={habit.completed ? '#10B981' : '#666'}
                />
              </TouchableOpacity>
              <View style={styles.habitContent}>
                <Text style={[styles.habitName, habit.completed && styles.habitNameCompleted]}>
                  {habit.name}
                </Text>
              </View>
              <View style={styles.habitActions}>
                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={() => openEditModal(habit)}
                >
                  <Ionicons name="pencil" size={20} color="#666" />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={() => deleteHabit(habit)}
                >
                  <Ionicons name="trash" size={20} color="#EF4444" />
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>
              {editingHabit ? 'Modifier l\'habitude' : 'Nouvelle habitude'}
            </Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Nom de l'habitude"
              placeholderTextColor="#666"
              value={habitName}
              onChangeText={setHabitName}
              autoFocus
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonCancel]}
                onPress={() => setModalVisible(false)}
                disabled={submitting}
              >
                <Text style={styles.modalButtonText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonSubmit]}
                onPress={handleSubmit}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={[styles.modalButtonText, { color: '#fff' }]}>
                    {editingHabit ? 'Modifier' : 'Créer'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Delete Habit Confirmation Modal */}
      <Modal
        visible={showDeleteHabitModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDeleteHabitModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.deleteHabitModalContent}>
            <View style={styles.deleteHabitModalHeader}>
              <Ionicons name="trash" size={48} color="#EF4444" />
              <Text style={styles.deleteHabitModalTitle}>Supprimer l'habitude</Text>
            </View>

            <Text style={styles.deleteHabitModalText}>
              Êtes-vous sûr de vouloir supprimer{'\n'}
              <Text style={styles.deleteHabitModalBold}>"{habitToDelete?.name}"</Text> ?{'\n\n'}
              Cette action est définitive.
            </Text>

            <View style={styles.deleteHabitModalButtons}>
              <TouchableOpacity
                style={styles.deleteHabitModalCancelButton}
                onPress={() => {
                  console.log('Cancel delete habit');
                  setShowDeleteHabitModal(false);
                  setHabitToDelete(null);
                }}
              >
                <Text style={styles.deleteHabitModalCancelText}>Annuler</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.deleteHabitModalConfirmButton}
                onPress={confirmDeleteHabit}
              >
                <Text style={styles.deleteHabitModalConfirmText}>Supprimer</Text>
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
          loadHabits();
        }}
        token={token!}
      />
    </View>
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 24,
    paddingTop: 60,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  addButton: {
    backgroundColor: '#EF4444',
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressCard: {
    backgroundColor: '#1a1a1a',
    marginHorizontal: 24,
    marginBottom: 24,
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  progressTitle: {
    fontSize: 16,
    color: '#999',
    marginBottom: 12,
  },
  progressBar: {
    height: 8,
    backgroundColor: '#333',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#EF4444',
    borderRadius: 4,
  },
  progressText: {
    fontSize: 14,
    color: '#fff',
    fontWeight: '600',
  },
  habitsList: {
    flex: 1,
    paddingHorizontal: 24,
  },
  habitCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#333',
  },
  habitCheckbox: {
    marginRight: 16,
  },
  habitContent: {
    flex: 1,
  },
  habitName: {
    fontSize: 16,
    color: '#fff',
    fontWeight: '500',
  },
  habitNameCompleted: {
    textDecorationLine: 'line-through',
    color: '#666',
  },
  habitActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    padding: 8,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#fff',
    marginTop: 16,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 8,
    textAlign: 'center',
  },
  emptyButton: {
    backgroundColor: '#EF4444',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 24,
  },
  emptyButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalContent: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 400,
    borderWidth: 1,
    borderColor: '#333',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 20,
  },
  modalInput: {
    backgroundColor: '#0c0c0c',
    borderRadius: 8,
    padding: 16,
    fontSize: 16,
    color: '#fff',
    borderWidth: 1,
    borderColor: '#333',
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  modalButton: {
    flex: 1,
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalButtonCancel: {
    backgroundColor: '#333',
  },
  modalButtonSubmit: {
    backgroundColor: '#EF4444',
  },
  modalButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  limitText: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
  },
  addButtonDisabled: {
    opacity: 0.5,
  },
  warningCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    marginHorizontal: 24,
    marginBottom: 16,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#EF4444',
  },
  warningText: {
    flex: 1,
    fontSize: 13,
    color: '#fff',
    marginLeft: 12,
  },
  warningLink: {
    fontSize: 13,
    color: '#EF4444',
    fontWeight: '600',
    marginLeft: 8,
  },
  deleteHabitModalContent: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 400,
    borderWidth: 1,
    borderColor: '#EF4444',
  },
  deleteHabitModalHeader: {
    alignItems: 'center',
    marginBottom: 24,
  },
  deleteHabitModalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 16,
  },
  deleteHabitModalText: {
    fontSize: 16,
    color: '#999',
    marginBottom: 24,
    textAlign: 'center',
    lineHeight: 24,
  },
  deleteHabitModalBold: {
    color: '#EF4444',
    fontWeight: 'bold',
  },
  deleteHabitModalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  deleteHabitModalCancelButton: {
    flex: 1,
    backgroundColor: '#333',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  deleteHabitModalCancelText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  deleteHabitModalConfirmButton: {
    flex: 1,
    backgroundColor: '#EF4444',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  deleteHabitModalConfirmText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
