import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { groupAPI, expenseAPI, workAPI, invitationAPI } from '../../services/api';
import { Group, Expense, Work, WorkAssignment } from '../../utils/types';
import { useAuth } from '../../contexts/AuthContext';
import { format } from 'date-fns';

type TabType = 'overview' | 'expenses' | 'members' | 'chores';

export default function GroupDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>('overview');
  
  const [group, setGroup] = useState<Group | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [works, setWorks] = useState<Work[]>([]);
  const [todayAssignments, setTodayAssignments] = useState<WorkAssignment[]>([]);
  
  // Modals
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showAddWorkModal, setShowAddWorkModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [newWork, setNewWork] = useState({ name: '', type: 'CUSTOM', description: '' });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchData();
  }, [id]);

  const fetchData = async () => {
    try {
      const [groupRes, expensesRes, worksRes, assignmentsRes] = await Promise.all([
        groupAPI.getById(id),
        expenseAPI.getAll({ group_id: id }),
        workAPI.getAll(id),
        workAPI.getTodayAssignments(id),
      ]);

      setGroup(groupRes.data);
      setExpenses(expensesRes.data);
      setWorks(worksRes.data);
      setTodayAssignments(assignmentsRes.data);
    } catch (error) {
      console.error('Error fetching group details:', error);
      Alert.alert('Error', 'Failed to load group details');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const handleInvite = async () => {
    if (!inviteEmail) {
      Alert.alert('Error', 'Please enter an email address');
      return;
    }

    setSubmitting(true);
    try {
      await invitationAPI.sendInvite(id, inviteEmail);
      Alert.alert('Success', `Invitation sent to ${inviteEmail}`);
      setShowInviteModal(false);
      setInviteEmail('');
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to send invitation');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddWork = async () => {
    if (!newWork.name) {
      Alert.alert('Error', 'Please enter a work name');
      return;
    }

    setSubmitting(true);
    try {
      await workAPI.create({
        name: newWork.name,
        work_type: newWork.type,
        description: newWork.description,
        group_id: id,
      });
      Alert.alert('Success', 'Chore added successfully');
      setShowAddWorkModal(false);
      setNewWork({ name: '', type: 'CUSTOM', description: '' });
      fetchData();
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to add chore');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssignWorks = async () => {
    Alert.alert(
      'Assign Chores',
      'This will automatically assign all chores to members for today. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Assign',
          onPress: async () => {
            try {
              await workAPI.assign(id);
              Alert.alert('Success', 'Chores assigned successfully');
              fetchData();
            } catch (error: any) {
              Alert.alert('Error', error.response?.data?.detail || 'Failed to assign chores');
            }
          },
        },
      ]
    );
  };

  const handleCompleteWork = async (assignmentId: string) => {
    try {
      await workAPI.completeAssignment(assignmentId);
      Alert.alert('Success', 'Chore marked as completed!');
      fetchData();
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to complete chore');
    }
  };

  const isAdmin = group?.admin_id === user?.id;

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6366f1" />
      </View>
    );
  }

  if (!group) {
    return (
      <View style={styles.loadingContainer}>
        <Text>Group not found</Text>
      </View>
    );
  }

  const budgetProgress = ((group.monthly_budget - group.current_balance) / group.monthly_budget) * 100;
  const progressColor = budgetProgress < 50 ? '#10b981' : budgetProgress < 80 ? '#f59e0b' : '#ef4444';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#0f172a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{group.name}</Text>
        <View style={styles.headerRight}>
          {isAdmin && (
            <TouchableOpacity style={styles.iconButton} onPress={() => setShowInviteModal(true)}>
              <Ionicons name="person-add" size={22} color="#6366f1" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        {(['overview', 'expenses', 'members', 'chores'] as TabType[]).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, activeTab === tab && styles.tabActive]}
            onPress={() => setActiveTab(tab)}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView style={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <View style={styles.tabContent}>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Group Information</Text>
              {group.description && (
                <Text style={styles.description}>{group.description}</Text>
              )}
              <View style={styles.infoRow}>
                <Ionicons name="people" size={16} color="#64748b" />
                <Text style={styles.infoText}>{group.member_count || 0} members</Text>
              </View>
              <View style={styles.infoRow}>
                <Ionicons name="calendar" size={16} color="#64748b" />
                <Text style={styles.infoText}>Created {format(new Date(group.created_at), 'MMM dd, yyyy')}</Text>
              </View>
              <View style={styles.infoRow}>
                <Ionicons name="key" size={16} color="#64748b" />
                <Text style={styles.infoText}>ID: {id}</Text>
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Budget Overview</Text>
              <View style={styles.budgetHeader}>
                <Text style={styles.budgetLabel}>Monthly Budget</Text>
                <Text style={styles.budgetAmount}>${group.monthly_budget.toFixed(2)}</Text>
              </View>
              <View style={styles.progressBar}>
                <View style={[styles.progressFill, { width: `${budgetProgress}%`, backgroundColor: progressColor }]} />
              </View>
              <View style={styles.budgetDetails}>
                <View>
                  <Text style={styles.budgetDetailLabel}>Spent</Text>
                  <Text style={[styles.budgetDetailValue, { color: '#ef4444' }]}>
                    ${(group.monthly_budget - group.current_balance).toFixed(2)}
                  </Text>
                </View>
                <View>
                  <Text style={styles.budgetDetailLabel}>Remaining</Text>
                  <Text style={[styles.budgetDetailValue, { color: '#10b981' }]}>
                    ${group.current_balance.toFixed(2)}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        )}

        {/* Expenses Tab */}
        {activeTab === 'expenses' && (
          <View style={styles.tabContent}>
            {expenses.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="receipt-outline" size={48} color="#cbd5e1" />
                <Text style={styles.emptyText}>No expenses yet</Text>
              </View>
            ) : (
              expenses.map((expense) => (
                <TouchableOpacity
                  key={expense.id}
                  style={styles.expenseCard}
                  onPress={() => {
                    if (expense.status === 'PENDING' && isAdmin) {
                      router.push(`/review-expense/${expense.id}`);
                    }
                  }}
                >
                  <View style={styles.expenseHeader}>
                    <Text style={styles.expenseDescription}>{expense.description}</Text>
                    <Text style={styles.expenseAmount}>${expense.amount.toFixed(2)}</Text>
                  </View>
                  <View style={styles.expenseFooter}>
                    <Text style={styles.expenseDetail}>
                      {expense.user_name} • {expense.category}
                    </Text>
                    <View style={[styles.statusBadge, { backgroundColor: getStatusColor(expense.status) + '20' }]}>
                      <Text style={[styles.statusText, { color: getStatusColor(expense.status) }]}>
                        {expense.status}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              ))
            )}
          </View>
        )}

        {/* Members Tab */}
        {activeTab === 'members' && (
          <View style={styles.tabContent}>
            {group.members && group.members.length > 0 ? (
              group.members.map((member) => (
                <View key={member.id} style={styles.memberCard}>
                  <View style={styles.memberAvatar}>
                    <Text style={styles.memberAvatarText}>{member.name.charAt(0)}</Text>
                  </View>
                  <View style={styles.memberInfo}>
                    <Text style={styles.memberName}>{member.name}</Text>
                    <Text style={styles.memberEmail}>{member.email}</Text>
                  </View>
                  {member.id === group.admin_id && (
                    <View style={styles.adminBadge}>
                      <Text style={styles.adminBadgeText}>ADMIN</Text>
                    </View>
                  )}
                </View>
              ))
            ) : (
              <View style={styles.emptyState}>
                <Ionicons name="people-outline" size={48} color="#cbd5e1" />
                <Text style={styles.emptyText}>No members found</Text>
              </View>
            )}
          </View>
        )}

        {/* Chores Tab */}
        {activeTab === 'chores' && (
          <View style={styles.tabContent}>
            <View style={styles.choreHeader}>
              <Text style={styles.cardTitle}>Today's Assignments</Text>
              {isAdmin && (
                <View style={styles.choreActions}>
                  <TouchableOpacity style={styles.choreActionButton} onPress={() => setShowAddWorkModal(true)}>
                    <Ionicons name="add-circle-outline" size={20} color="#6366f1" />
                    <Text style={styles.choreActionText}>Add Chore</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.choreActionButton} onPress={handleAssignWorks}>
                    <Ionicons name="shuffle-outline" size={20} color="#10b981" />
                    <Text style={[styles.choreActionText, { color: '#10b981' }]}>Assign All</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>

            {todayAssignments.length > 0 ? (
              todayAssignments.map((assignment) => (
                <View key={assignment.id} style={styles.assignmentCard}>
                  <View style={styles.assignmentHeader}>
                    <View style={[styles.workIcon, getWorkIconStyle(assignment.work_type || 'CUSTOM')]}>
                      <Ionicons name={getWorkIcon(assignment.work_type || 'CUSTOM')} size={20} color="#fff" />
                    </View>
                    <View style={styles.assignmentInfo}>
                      <Text style={styles.assignmentWorkName}>{assignment.work_name}</Text>
                      <Text style={styles.assignmentUserName}>Assigned to: {assignment.user_name}</Text>
                    </View>
                    {assignment.status === 'PENDING' && assignment.user_id === user?.id && (
                      <TouchableOpacity
                        style={styles.completeButton}
                        onPress={() => handleCompleteWork(assignment.id)}
                      >
                        <Ionicons name="checkmark-circle" size={28} color="#10b981" />
                      </TouchableOpacity>
                    )}
                    {assignment.status === 'COMPLETED' && (
                      <View style={styles.completedBadge}>
                        <Ionicons name="checkmark-circle" size={20} color="#10b981" />
                        <Text style={styles.completedText}>Done</Text>
                      </View>
                    )}
                  </View>
                </View>
              ))
            ) : (
              <View style={styles.emptyState}>
                <Ionicons name="calendar-outline" size={48} color="#cbd5e1" />
                <Text style={styles.emptyText}>No chores assigned for today</Text>
                {isAdmin && (
                  <TouchableOpacity style={styles.emptyButton} onPress={handleAssignWorks}>
                    <Text style={styles.emptyButtonText}>Assign Chores</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {works.length > 0 && (
              <>
                <Text style={[styles.cardTitle, { marginTop: 24 }]}>All Chores</Text>
                {works.map((work) => (
                  <View key={work.id} style={styles.workCard}>
                    <View style={[styles.workIcon, getWorkIconStyle(work.work_type)]}>
                      <Ionicons name={getWorkIcon(work.work_type)} size={18} color="#fff" />
                    </View>
                    <View style={styles.workInfo}>
                      <Text style={styles.workName}>{work.name}</Text>
                      {work.description && <Text style={styles.workDescription}>{work.description}</Text>}
                    </View>
                  </View>
                ))}
              </>
            )}
          </View>
        )}
      </ScrollView>

      {/* Invite Modal */}
      <Modal visible={showInviteModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Invite Member</Text>
              <TouchableOpacity onPress={() => setShowInviteModal(false)}>
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalDescription}>
              Send an email invitation to join this group
            </Text>
            <TextInput
              style={styles.input}
              placeholder="member@example.com"
              value={inviteEmail}
              onChangeText={setInviteEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <TouchableOpacity
              style={[styles.button, submitting && styles.buttonDisabled]}
              onPress={handleInvite}
              disabled={submitting}
            >
              <Text style={styles.buttonText}>{submitting ? 'Sending...' : 'Send Invitation'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Add Work Modal */}
      <Modal visible={showAddWorkModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Chore</Text>
              <TouchableOpacity onPress={() => setShowAddWorkModal(false)}>
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>
            <View style={styles.inputContainer}>
              <Text style={styles.label}>Chore Name *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., Utensils Cleaning"
                value={newWork.name}
                onChangeText={(text) => setNewWork({ ...newWork, name: text })}
              />
            </View>
            <View style={styles.inputContainer}>
              <Text style={styles.label}>Type</Text>
              <View style={styles.typeSelector}>
                {['UTENSILS_CLEANING', 'FLOOR_CLEANING', 'CUSTOM'].map((type) => (
                  <TouchableOpacity
                    key={type}
                    style={[styles.typeOption, newWork.type === type && styles.typeOptionActive]}
                    onPress={() => setNewWork({ ...newWork, type })}
                  >
                    <Text style={[styles.typeOptionText, newWork.type === type && styles.typeOptionTextActive]}>
                      {type.replace('_', ' ')}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            <View style={styles.inputContainer}>
              <Text style={styles.label}>Description (Optional)</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Add details..."
                value={newWork.description}
                onChangeText={(text) => setNewWork({ ...newWork, description: text })}
                multiline
                numberOfLines={3}
              />
            </View>
            <TouchableOpacity
              style={[styles.button, submitting && styles.buttonDisabled]}
              onPress={handleAddWork}
              disabled={submitting}
            >
              <Text style={styles.buttonText}>{submitting ? 'Adding...' : 'Add Chore'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const getStatusColor = (status: string) => {
  const colors: Record<string, string> = {
    PENDING: '#f59e0b',
    APPROVED: '#10b981',
    REJECTED: '#ef4444',
  };
  return colors[status] || '#6b7280';
};

const getWorkIcon = (type: string): any => {
  const icons: Record<string, any> = {
    UTENSILS_CLEANING: 'restaurant',
    FLOOR_CLEANING: 'brush',
    CUSTOM: 'construct',
  };
  return icons[type] || 'construct';
};

const getWorkIconStyle = (type: string) => {
  const colors: Record<string, string> = {
    UTENSILS_CLEANING: '#3b82f6',
    FLOOR_CLEANING: '#10b981',
    CUSTOM: '#8b5cf6',
  };
  return { backgroundColor: colors[type] || '#6366f1' };
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f8fafc' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: '#ffffff', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  backButton: { padding: 4, marginRight: 12 },
  headerTitle: { flex: 1, fontSize: 18, fontWeight: 'bold', color: '#0f172a' },
  headerRight: { flexDirection: 'row', gap: 8 },
  iconButton: { padding: 8 },
  tabs: { flexDirection: 'row', backgroundColor: '#ffffff', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  tab: { flex: 1, paddingVertical: 16, alignItems: 'center' },
  tabActive: { borderBottomWidth: 2, borderBottomColor: '#6366f1' },
  tabText: { fontSize: 14, fontWeight: '600', color: '#64748b' },
  tabTextActive: { color: '#6366f1' },
  content: { flex: 1 },
  tabContent: { padding: 16 },
  card: { backgroundColor: '#ffffff', borderRadius: 12, padding: 16, marginBottom: 16 },
  cardTitle: { fontSize: 16, fontWeight: 'bold', color: '#0f172a', marginBottom: 12 },
  description: { fontSize: 14, color: '#64748b', marginBottom: 16 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  infoText: { fontSize: 14, color: '#64748b' },
  budgetHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  budgetLabel: { fontSize: 14, color: '#64748b' },
  budgetAmount: { fontSize: 18, fontWeight: 'bold', color: '#0f172a' },
  progressBar: { height: 8, backgroundColor: '#e2e8f0', borderRadius: 4, marginBottom: 16, overflow: 'hidden' },
  progressFill: { height: '100%' },
  budgetDetails: { flexDirection: 'row', justifyContent: 'space-around' },
  budgetDetailLabel: { fontSize: 12, color: '#64748b', marginBottom: 4 },
  budgetDetailValue: { fontSize: 16, fontWeight: 'bold' },
  expenseCard: { backgroundColor: '#ffffff', borderRadius: 12, padding: 16, marginBottom: 12 },
  expenseHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  expenseDescription: { flex: 1, fontSize: 14, fontWeight: '600', color: '#0f172a' },
  expenseAmount: { fontSize: 16, fontWeight: 'bold', color: '#0f172a', marginLeft: 8 },
  expenseFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  expenseDetail: { fontSize: 12, color: '#64748b' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  statusText: { fontSize: 10, fontWeight: '600', textTransform: 'uppercase' },
  memberCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#ffffff', borderRadius: 12, padding: 16, marginBottom: 12 },
  memberAvatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#6366f1', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  memberAvatarText: { fontSize: 18, fontWeight: 'bold', color: '#ffffff' },
  memberInfo: { flex: 1 },
  memberName: { fontSize: 14, fontWeight: '600', color: '#0f172a' },
  memberEmail: { fontSize: 12, color: '#64748b', marginTop: 2 },
  adminBadge: { backgroundColor: '#fef3c7', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  adminBadgeText: { fontSize: 10, fontWeight: '600', color: '#f59e0b' },
  choreHeader: { marginBottom: 16 },
  choreActions: { flexDirection: 'row', gap: 8, marginTop: 8 },
  choreActionButton: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#ffffff', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: '#e2e8f0' },
  choreActionText: { fontSize: 12, fontWeight: '600', color: '#6366f1' },
  assignmentCard: { backgroundColor: '#ffffff', borderRadius: 12, padding: 16, marginBottom: 12 },
  assignmentHeader: { flexDirection: 'row', alignItems: 'center' },
  workIcon: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  assignmentInfo: { flex: 1 },
  assignmentWorkName: { fontSize: 14, fontWeight: '600', color: '#0f172a' },
  assignmentUserName: { fontSize: 12, color: '#64748b', marginTop: 2 },
  completeButton: { padding: 4 },
  completedBadge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  completedText: { fontSize: 12, fontWeight: '600', color: '#10b981' },
  workCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#ffffff', borderRadius: 12, padding: 12, marginBottom: 8 },
  workInfo: { flex: 1 },
  workName: { fontSize: 14, fontWeight: '600', color: '#0f172a' },
  workDescription: { fontSize: 12, color: '#64748b', marginTop: 2 },
  emptyState: { alignItems: 'center', padding: 40 },
  emptyText: { fontSize: 14, color: '#94a3b8', marginTop: 12 },
  emptyButton: { backgroundColor: '#6366f1', borderRadius: 8, paddingHorizontal: 20, paddingVertical: 10, marginTop: 16 },
  emptyButtonText: { color: '#ffffff', fontSize: 14, fontWeight: '600' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#ffffff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: '80%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: '#0f172a' },
  modalDescription: { fontSize: 14, color: '#64748b', marginBottom: 16 },
  inputContainer: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '600', color: '#334155', marginBottom: 8 },
  input: { backgroundColor: '#f8fafc', borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0', paddingHorizontal: 16, paddingVertical: 12, fontSize: 16, color: '#0f172a' },
  textArea: { height: 80, textAlignVertical: 'top' },
  typeSelector: { flexDirection: 'row', gap: 8 },
  typeOption: { flex: 1, backgroundColor: '#f8fafc', borderRadius: 8, borderWidth: 1, borderColor: '#e2e8f0', paddingVertical: 10, alignItems: 'center' },
  typeOptionActive: { backgroundColor: '#eef2ff', borderColor: '#6366f1' },
  typeOptionText: { fontSize: 11, fontWeight: '600', color: '#64748b' },
  typeOptionTextActive: { color: '#6366f1' },
  button: { backgroundColor: '#6366f1', borderRadius: 12, paddingVertical: 16, alignItems: 'center', marginTop: 8 },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
});
