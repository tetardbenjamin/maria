import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  TextInput,
  Alert,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import axios from 'axios';
import * as ImagePicker from 'expo-image-picker';
import QRCode from 'react-native-qrcode-svg';
import SubscriptionModal from '../subscription/SubscriptionModal';

const BACKEND_URL = Constants.expoConfig?.extra?.EXPO_PUBLIC_BACKEND_URL || process.env.EXPO_PUBLIC_BACKEND_URL;

export default function ProfileScreen() {
  const { user, token, updateUser } = useAuth();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user?.name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [profileImage, setProfileImage] = useState(user?.profile_image || '');
  const [loading, setLoading] = useState(false);
  const [showQR, setShowQR] = useState(false);
  const [followers, setFollowers] = useState<any[]>([]);
  const [following, setFollowing] = useState<any[]>([]);
  const [showFollowersModal, setShowFollowersModal] = useState(false);
  const [showFollowingModal, setShowFollowingModal] = useState(false);
  const [showSubscription, setShowSubscription] = useState(false);

  useEffect(() => {
    loadFollowData();
  }, []);

  const loadFollowData = async () => {
    try {
      const [followersRes, followingRes] = await Promise.all([
        axios.get(`${BACKEND_URL}/api/followers`, {
          headers: { Authorization: `Bearer ${token}` }
        }),
        axios.get(`${BACKEND_URL}/api/following`, {
          headers: { Authorization: `Bearer ${token}` }
        })
      ]);

      setFollowers(followersRes.data);
      setFollowing(followingRes.data);
    } catch (error) {
      console.error('Error loading follow data:', error);
    }
  };

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission refusée', 'Nous avons besoin de la permission pour accéder à ta galerie');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
      base64: true,
    });

    if (!result.canceled && result.assets[0].base64) {
      setProfileImage(`data:image/jpeg;base64,${result.assets[0].base64}`);
    }
  };

  const handleSave = async () => {
    if (bio.length > 300) {
      Alert.alert('Erreur', 'La bio ne peut pas dépasser 300 caractères');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.put(
        `${BACKEND_URL}/api/users/me`,
        {
          name: name || undefined,
          bio: bio || undefined,
          profile_image: profileImage || undefined,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      updateUser(response.data);
      setEditing(false);
      Alert.alert('Succès', 'Profil mis à jour !');
    } catch (error: any) {
      Alert.alert('Erreur', error.response?.data?.detail || 'Impossible de mettre à jour le profil');
    } finally {
      setLoading(false);
    }
  };

  const profileUrl = `${BACKEND_URL}/profile/${user?.user_id}`;

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Mon Profil</Text>
        <TouchableOpacity onPress={() => setShowQR(true)}>
          <Ionicons name="qr-code" size={28} color="#EF4444" />
        </TouchableOpacity>
      </View>

      <View style={styles.profileSection}>
        <TouchableOpacity onPress={editing ? pickImage : undefined} disabled={!editing}>
          {profileImage ? (
            <Image source={{ uri: profileImage }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Ionicons name="person" size={64} color="#666" />
            </View>
          )}
          {editing && (
            <View style={styles.editBadge}>
              <Ionicons name="camera" size={20} color="#fff" />
            </View>
          )}
        </TouchableOpacity>

        <Text style={styles.userName}>
          {user?.name} {user?.is_subscribed && '🗿'}
        </Text>

        <View style={styles.scoreContainer}>
          <Ionicons name="flame" size={32} color="#EF4444" />
          <Text style={styles.scoreValue}>
            {(user?.score || 0) * (user?.is_subscribed ? 2 : 1)}
          </Text>
          <Text style={styles.scoreLabel}>Points</Text>
        </View>

        {!user?.is_subscribed && (
          <TouchableOpacity
            style={styles.premiumButton}
            onPress={() => setShowSubscription(true)}
          >
            <Ionicons name="diamond" size={20} color="#fff" style={{ marginRight: 8 }} />
            <Text style={styles.premiumButtonText}>Passer Premium 🗿</Text>
          </TouchableOpacity>
        )}

        {user?.is_subscribed && (
          <View style={styles.premiumBadge}>
            <Text style={styles.premiumBadgeText}>Premium 🗿</Text>
          </View>
        )}
      </View>

      <View style={styles.statsRow}>
        <TouchableOpacity style={styles.statItem} onPress={() => setShowFollowersModal(true)}>
          <Text style={styles.statValue}>{followers.length}</Text>
          <Text style={styles.statLabel}>Abonnés</Text>
        </TouchableOpacity>
        <View style={styles.statDivider} />
        <TouchableOpacity style={styles.statItem} onPress={() => setShowFollowingModal(true)}>
          <Text style={styles.statValue}>{following.length}</Text>
          <Text style={styles.statLabel}>Abonnements</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.infoSection}>
        {editing ? (
          <>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Nom</Text>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder="Ton nom"
                placeholderTextColor="#666"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Bio ({bio.length}/300)</Text>
              <TextInput
                style={[styles.input, styles.bioInput]}
                value={bio}
                onChangeText={setBio}
                placeholder="Parle-nous de toi..."
                placeholderTextColor="#666"
                multiline
                maxLength={300}
              />
            </View>

            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={[styles.button, styles.cancelButton]}
                onPress={() => {
                  setEditing(false);
                  setName(user?.name || '');
                  setBio(user?.bio || '');
                  setProfileImage(user?.profile_image || '');
                }}
                disabled={loading}
              >
                <Text style={styles.buttonText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.button, styles.saveButton]}
                onPress={handleSave}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={[styles.buttonText, { color: '#fff' }]}>Enregistrer</Text>
                )}
              </TouchableOpacity>
            </View>
          </>
        ) : (
          <>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Nom</Text>
              <Text style={styles.infoValue}>{user?.name}</Text>
            </View>

            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Email</Text>
              <Text style={styles.infoValue}>{user?.email}</Text>
            </View>

            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Bio</Text>
              <Text style={styles.infoValue}>
                {user?.bio || 'Aucune bio'}
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.button, styles.editButton]}
              onPress={() => setEditing(true)}
            >
              <Ionicons name="pencil" size={20} color="#fff" style={{ marginRight: 8 }} />
              <Text style={[styles.buttonText, { color: '#fff' }]}>Modifier le profil</Text>
            </TouchableOpacity>
          </>
        )}
      </View>

      {/* QR Code Modal */}
      <Modal
        visible={showQR}
        transparent
        animationType="fade"
        onRequestClose={() => setShowQR(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.qrModal}>
            <Text style={styles.qrTitle}>Mon QR Code</Text>
            <Text style={styles.qrSubtitle}>Partage ton profil</Text>
            <View style={styles.qrContainer}>
              <QRCode value={profileUrl} size={200} backgroundColor="white" />
            </View>
            <Text style={styles.qrUrl} numberOfLines={1}>
              {profileUrl}
            </Text>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setShowQR(false)}
            >
              <Text style={styles.closeButtonText}>Fermer</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Followers Modal */}
      <Modal
        visible={showFollowersModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowFollowersModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.listModal}>
            <View style={styles.listHeader}>
              <Text style={styles.listTitle}>Abonnés</Text>
              <TouchableOpacity onPress={() => setShowFollowersModal(false)}>
                <Ionicons name="close" size={24} color="#fff" />
              </TouchableOpacity>
            </View>
            <ScrollView>
              {followers.length === 0 ? (
                <Text style={styles.emptyText}>Aucun abonné</Text>
              ) : (
                followers.map((follower) => (
                  <View key={follower.user_id} style={styles.listItem}>
                    {follower.profile_image ? (
                      <Image source={{ uri: follower.profile_image }} style={styles.listAvatar} />
                    ) : (
                      <View style={styles.listAvatarPlaceholder}>
                        <Ionicons name="person" size={20} color="#666" />
                      </View>
                    )}
                    <Text style={styles.listName}>{follower.name}</Text>
                  </View>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Following Modal */}
      <Modal
        visible={showFollowingModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowFollowingModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.listModal}>
            <View style={styles.listHeader}>
              <Text style={styles.listTitle}>Abonnements</Text>
              <TouchableOpacity onPress={() => setShowFollowingModal(false)}>
                <Ionicons name="close" size={24} color="#fff" />
              </TouchableOpacity>
            </View>
            <ScrollView>
              {following.length === 0 ? (
                <Text style={styles.emptyText}>Aucun abonnement</Text>
              ) : (
                following.map((followedUser) => (
                  <View key={followedUser.user_id} style={styles.listItem}>
                    {followedUser.profile_image ? (
                      <Image source={{ uri: followedUser.profile_image }} style={styles.listAvatar} />
                    ) : (
                      <View style={styles.listAvatarPlaceholder}>
                        <Ionicons name="person" size={20} color="#666" />
                      </View>
                    )}
                    <Text style={styles.listName}>{followedUser.name}</Text>
                  </View>
                ))
              )}
            </ScrollView>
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
  profileSection: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 16,
    marginBottom: 8,
  },
  avatar: {
    width: 120,
    height: 120,
    borderRadius: 60,
    marginBottom: 16,
  },
  avatarPlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#1a1a1a',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 2,
    borderColor: '#333',
  },
  editBadge: {
    position: 'absolute',
    bottom: 16,
    right: 0,
    backgroundColor: '#EF4444',
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#0c0c0c',
  },
  scoreContainer: {
    alignItems: 'center',
  },
  scoreValue: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 8,
  },
  scoreLabel: {
    fontSize: 14,
    color: '#999',
    marginTop: 4,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 24,
    marginHorizontal: 24,
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#EF4444',
  },
  statLabel: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
  },
  statDivider: {
    width: 1,
    backgroundColor: '#333',
  },
  infoSection: {
    padding: 24,
  },
  infoItem: {
    marginBottom: 24,
  },
  infoLabel: {
    fontSize: 12,
    color: '#999',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  infoValue: {
    fontSize: 16,
    color: '#fff',
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 12,
    color: '#999',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  input: {
    backgroundColor: '#1a1a1a',
    borderRadius: 8,
    padding: 16,
    fontSize: 16,
    color: '#fff',
    borderWidth: 1,
    borderColor: '#333',
  },
  bioInput: {
    height: 100,
    textAlignVertical: 'top',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  button: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
  },
  cancelButton: {
    backgroundColor: '#333',
  },
  saveButton: {
    backgroundColor: '#EF4444',
  },
  editButton: {
    backgroundColor: '#EF4444',
    marginTop: 8,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  qrModal: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#333',
  },
  qrTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  qrSubtitle: {
    fontSize: 14,
    color: '#999',
    marginBottom: 24,
  },
  qrContainer: {
    padding: 16,
    backgroundColor: '#fff',
    borderRadius: 8,
    marginBottom: 16,
  },
  qrUrl: {
    fontSize: 12,
    color: '#666',
    marginBottom: 24,
  },
  closeButton: {
    backgroundColor: '#EF4444',
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 8,
  },
  closeButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  listModal: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    width: '100%',
    maxHeight: '80%',
    borderWidth: 1,
    borderColor: '#333',
  },
  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  listTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#fff',
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  listAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
  },
  listAvatarPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  listName: {
    fontSize: 16,
    color: '#fff',
  },
  emptyText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    padding: 32,
  },
  premiumButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EF4444',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
    marginTop: 16,
  },
  premiumButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  premiumBadge: {
    backgroundColor: '#1a1a1a',
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#EF4444',
    marginTop: 16,
  },
  premiumBadgeText: {
    color: '#EF4444',
    fontSize: 14,
    fontWeight: '600',
  },
});
