import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, ActivityIndicator, Modal, TextInput, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { groupAPI } from '../../services/api';
import { Group } from '../../utils/types';
import { useAuth } from '../../contexts/AuthContext';

export default function GroupsScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [formData, setFormData] = useState({ name: '', description: '', monthly_budget: '', currency: 'USD' });
  const [joinGroupId, setJoinGroupId] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchGroups();
  }, []);

  const fetchGroups = async () => {
    try {
      const response = await groupAPI.getAll();
      setGroups(response.data);
    } catch (error) {
      console.error('Error fetching groups:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchGroups();
  };

  const handleCreateGroup = async () => {
    if (!formData.name || !formData.monthly_budget) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    setSubmitting(true);
    try {
      await groupAPI.create({
        name: formData.name,
        description: formData.description,
        monthly_budget: parseFloat(formData.monthly_budget),
        currency: formData.currency,
      });
      Alert.alert('Success', 'Group created successfully!');
      setShowCreateModal(false);
      setFormData({ name: '', description: '', monthly_budget: '', currency: 'USD' });
      fetchGroups();
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to create group');
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoinGroup = async () => {
    if (!joinGroupId) {
      Alert.alert('Error', 'Please enter a group ID');
      return;
    }

    setSubmitting(true);
    try {
      await groupAPI.join(joinGroupId);
      Alert.alert('Success', 'Joined group successfully!');
      setShowJoinModal(false);
      setJoinGroupId('');
      fetchGroups();
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to join group');
    } finally {
      setSubmitting(false);
    }
  };

  const getBudgetProgress = (group: Group) => {
    const progress = ((group.monthly_budget - group.current_balance) / group.monthly_budget) * 100;
    return Math.min(Math.max(progress, 0), 100);
  };

  const getProgressColor = (progress: number) => {
    if (progress < 50) return '#10b981';
    if (progress < 80) return '#f59e0b';
    return '#ef4444';
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6366f1" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Groups</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.iconButton} onPress={() => setShowJoinModal(true)}>
            <Ionicons name="enter" size={24} color="#6366f1" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.iconButton} onPress={() => setShowCreateModal(true)}>
            <Ionicons name="add-circle" size={24} color="#6366f1" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
        {groups.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="people-outline" size={64} color="#cbd5e1" />
            <Text style={styles.emptyTitle}>No Groups Yet</Text>
            <Text style={styles.emptyText}>Create a group or join an existing one to get started</Text>
            <TouchableOpacity style={styles.emptyButton} onPress={() => setShowCreateModal(true)}>
              <Text style={styles.emptyButtonText}>Create Your First Group</Text>
            </TouchableOpacity>
          </View>
        ) : (
          groups.map((group) => {
            const progress = getBudgetProgress(group);
            const progressColor = getProgressColor(progress);
            const isAdmin = group.admin_id === user?.id;

            return (
              <View key={group.id} style={styles.groupCard}>
                <View style={styles.groupHeader}>
                  <View style={styles.groupIconContainer}>
                    <Ionicons name="people" size={24} color="#6366f1" />
                  </View>
                  <View style={styles.groupInfo}>
                    <Text style={styles.groupName}>{group.name}</Text>
                    {group.description && <Text style={styles.groupDescription}>{group.description}</Text>}
                  </View>
                  {isAdmin && (
                    <View style={styles.adminBadge}>
                      <Text style={styles.adminBadgeText}>ADMIN</Text>
                    </View>
                  )}
                </View>

                <View style={styles.groupStats}>
                  <View style={styles.statItem}>
                    <Ionicons name="people-outline" size={16} color="#64748b" />
                    <Text style={styles.statText}>{group.member_count || 0} members</Text>
                  </View>
                  <View style={styles.statItem}>
                    <Ionicons name="calendar-outline" size={16} color="#64748b" />
                    <Text style={styles.statText}>Since {new Date(group.created_at).toLocaleDateString()}</Text>
                  </View>
                </View>

                <View style={styles.budgetSection}>
                  <View style={styles.budgetHeader}>
                    <Text style={styles.budgetLabel}>Budget Progress</Text>
                    <Text style={styles.budgetAmount}>
                      ${group.current_balance.toFixed(2)} / ${group.monthly_budget.toFixed(2)}
                    </Text>
                  </View>
                  <View style={styles.progressBar}>
                    <View style={[styles.progressFill, { width: `${progress}%`, backgroundColor: progressColor }]} />
                  </View>
                  <Text style={styles.progressText}>{progress.toFixed(0)}% used</Text>
                </View>

                <View style={styles.groupActions}>
                  <TouchableOpacity 
                    style={styles.actionButton}
                    onPress={() => router.push(`/group-detail/${group.id}`)}
                  >
                    <Ionicons name="eye-outline" size={18} color="#6366f1" />
                    <Text style={styles.actionButtonText}>View Details</Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    style={styles.actionButton}
                    onPress={() => router.push(`/add-expense/${group.id}`)}
                  >
                    <Ionicons name="add-outline" size={18} color="#10b981" />
                    <Text style={[styles.actionButtonText, { color: '#10b981' }]}>Add Expense</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Create Group Modal */}
      <Modal visible={showCreateModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create New Group</Text>
              <TouchableOpacity onPress={() => setShowCreateModal(false)}>
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>

            <ScrollView>
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Group Name *</Text>
                <TextInput style={styles.input} placeholder="e.g., Apartment 4B" value={formData.name} onChangeText={(text) => setFormData({ ...formData, name: text })} />
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Description</Text>
                <TextInput style={[styles.input, styles.textArea]} placeholder="Optional description" value={formData.description} onChangeText={(text) => setFormData({ ...formData, description: text })} multiline numberOfLines={3} />
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Monthly Budget *</Text>
                <TextInput style={styles.input} placeholder="1000" value={formData.monthly_budget} onChangeText={(text) => setFormData({ ...formData, monthly_budget: text })} keyboardType="numeric" />
              </View>

              <TouchableOpacity style={[styles.button, submitting && styles.buttonDisabled]} onPress={handleCreateGroup} disabled={submitting}>
                <Text style={styles.buttonText}>{submitting ? 'Creating...' : 'Create Group'}</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Join Group Modal */}
      <Modal visible={showJoinModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Join Group</Text>
              <TouchableOpacity onPress={() => setShowJoinModal(false)}>
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Group ID</Text>
              <TextInput style={styles.input} placeholder="Enter group ID" value={joinGroupId} onChangeText={setJoinGroupId} autoCapitalize="none" />
            </View>

            <TouchableOpacity style={[styles.button, submitting && styles.buttonDisabled]} onPress={handleJoinGroup} disabled={submitting}>
              <Text style={styles.buttonText}>{submitting ? 'Joining...' : 'Join Group'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f8fafc' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, backgroundColor: '#ffffff' },
  headerTitle: { fontSize: 24, fontWeight: 'bold', color: '#0f172a' },
  headerActions: { flexDirection: 'row', gap: 8 },
  iconButton: { padding: 8 },
  content: { flex: 1 },
  emptyState: { alignItems: 'center', padding: 40, marginTop: 60 },
  emptyTitle: { fontSize: 20, fontWeight: 'bold', color: '#0f172a', marginTop: 16 },
  emptyText: { fontSize: 14, color: '#64748b', textAlign: 'center', marginTop: 8 },
  emptyButton: { backgroundColor: '#6366f1', borderRadius: 12, paddingHorizontal: 24, paddingVertical: 12, marginTop: 24 },
  emptyButtonText: { color: '#ffffff', fontSize: 14, fontWeight: '600' },
  groupCard: { backgroundColor: '#ffffff', margin: 16, borderRadius: 16, padding: 16 },
  groupHeader: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 16 },
  groupIconContainer: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#eef2ff', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  groupInfo: { flex: 1 },
  groupName: { fontSize: 18, fontWeight: 'bold', color: '#0f172a' },
  groupDescription: { fontSize: 14, color: '#64748b', marginTop: 4 },
  adminBadge: { backgroundColor: '#fef3c7', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  adminBadgeText: { fontSize: 10, fontWeight: '600', color: '#f59e0b' },
  groupStats: { flexDirection: 'row', gap: 16, marginBottom: 16 },
  statItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statText: { fontSize: 12, color: '#64748b' },
  budgetSection: { marginBottom: 16 },
  budgetHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  budgetLabel: { fontSize: 14, fontWeight: '600', color: '#334155' },
  budgetAmount: { fontSize: 14, fontWeight: '600', color: '#0f172a' },
  progressBar: { height: 8, backgroundColor: '#e2e8f0', borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: '100%' },
  progressText: { fontSize: 12, color: '#64748b', marginTop: 4 },
  groupActions: { flexDirection: 'row', gap: 8 },
  actionButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, paddingVertical: 10 },
  actionButtonText: { fontSize: 14, fontWeight: '600', color: '#6366f1' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#ffffff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: '80%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: '#0f172a' },
  inputContainer: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '600', color: '#334155', marginBottom: 8 },
  input: { backgroundColor: '#f8fafc', borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0', paddingHorizontal: 16, paddingVertical: 12, fontSize: 16, color: '#0f172a' },
  textArea: { height: 80, textAlignVertical: 'top' },
  button: { backgroundColor: '#6366f1', borderRadius: 12, paddingVertical: 16, alignItems: 'center', marginTop: 8 },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
});
