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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { expenseAPI } from '../../services/api';
import { Expense } from '../../utils/types';
import { format } from 'date-fns';

export default function ReviewExpenseScreen() {
  const { expenseId } = useLocalSearchParams<{ expenseId: string }>();
  const router = useRouter();
  
  const [expense, setExpense] = useState<Expense | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [showRejectInput, setShowRejectInput] = useState(false);

  useEffect(() => {
    fetchExpenseDetails();
  }, [expenseId]);

  const fetchExpenseDetails = async () => {
    try {
      // Get all expenses and find the one we need
      const response = await expenseAPI.getAll();
      const foundExpense = response.data.find((e: Expense) => e.id === expenseId);
      
      if (foundExpense) {
        setExpense(foundExpense);
      } else {
        Alert.alert('Error', 'Expense not found');
        router.back();
      }
    } catch (error) {
      console.error('Error fetching expense:', error);
      Alert.alert('Error', 'Failed to load expense details');
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = () => {
    Alert.alert(
      'Approve Expense',
      `Approve expense of $${expense?.amount.toFixed(2)}?\n\nThis will deduct the amount from the group budget.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Approve',
          style: 'default',
          onPress: async () => {
            setSubmitting(true);
            try {
              await expenseAPI.review(expenseId, {
                status: 'APPROVED',
              });
              Alert.alert('Success', 'Expense approved successfully!', [
                { text: 'OK', onPress: () => router.back() },
              ]);
            } catch (error: any) {
              console.error('Error approving expense:', error);
              Alert.alert('Error', error.response?.data?.detail || 'Failed to approve expense');
            } finally {
              setSubmitting(false);
            }
          },
        },
      ]
    );
  };

  const handleReject = () => {
    if (!rejectionReason.trim()) {
      Alert.alert('Rejection Reason Required', 'Please provide a reason for rejecting this expense');
      return;
    }

    Alert.alert(
      'Reject Expense',
      `Are you sure you want to reject this expense?\n\nReason: ${rejectionReason}`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reject',
          style: 'destructive',
          onPress: async () => {
            setSubmitting(true);
            try {
              await expenseAPI.review(expenseId, {
                status: 'REJECTED',
                rejection_reason: rejectionReason.trim(),
              });
              Alert.alert('Expense Rejected', 'The expense has been rejected and the submitter will be notified.', [
                { text: 'OK', onPress: () => router.back() },
              ]);
            } catch (error: any) {
              console.error('Error rejecting expense:', error);
              Alert.alert('Error', error.response?.data?.detail || 'Failed to reject expense');
            } finally {
              setSubmitting(false);
            }
          },
        },
      ]
    );
  };

  const getCategoryIcon = (category: string) => {
    const icons: Record<string, string> = {
      GROCERIES: 'cart',
      UTILITIES: 'flash',
      RENT: 'home',
      INTERNET: 'wifi',
      CLEANING: 'brush',
      MAINTENANCE: 'construct',
      ENTERTAINMENT: 'game-controller',
      OTHER: 'ellipsis-horizontal',
    };
    return icons[category] || 'ellipsis-horizontal';
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6366f1" />
      </View>
    );
  }

  if (!expense) {
    return (
      <View style={styles.loadingContainer}>
        <Text>Expense not found</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#0f172a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Review Expense</Text>
        <View style={styles.headerRight} />
      </View>

      <ScrollView style={styles.content}>
        {/* Amount Card */}
        <View style={styles.amountCard}>
          <Text style={styles.amountLabel}>Expense Amount</Text>
          <Text style={styles.amountValue}>${expense.amount.toFixed(2)}</Text>
        </View>

        {/* Expense Details */}
        <View style={styles.card}>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Description</Text>
            <Text style={styles.detailValue}>{expense.description}</Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Category</Text>
            <View style={styles.categoryBadge}>
              <Ionicons
                name={getCategoryIcon(expense.category) as any}
                size={16}
                color="#6366f1"
                style={styles.categoryIcon}
              />
              <Text style={styles.categoryText}>{expense.category}</Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Submitted By</Text>
            <View>
              <Text style={styles.detailValue}>{expense.user_name}</Text>
              <Text style={styles.detailSubValue}>{expense.user_email}</Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Date</Text>
            <Text style={styles.detailValue}>
              {format(new Date(expense.date), 'MMM dd, yyyy')}
            </Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Submitted On</Text>
            <Text style={styles.detailValue}>
              {format(new Date(expense.submitted_at), 'MMM dd, yyyy • hh:mm a')}
            </Text>
          </View>
        </View>

        {/* Receipt Image */}
        {expense.receipt_image && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Receipt</Text>
            <Image
              source={{ uri: expense.receipt_image }}
              style={styles.receiptImage}
              resizeMode="contain"
            />
          </View>
        )}

        {/* Rejection Reason Input */}
        {showRejectInput && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Rejection Reason *</Text>
            <TextInput
              style={styles.rejectionInput}
              placeholder="Please provide a reason for rejection..."
              value={rejectionReason}
              onChangeText={setRejectionReason}
              multiline
              numberOfLines={4}
              placeholderTextColor="#94a3b8"
            />
          </View>
        )}

        {/* Action Buttons */}
        {expense.status === 'PENDING' && (
          <View style={styles.actionsContainer}>
            {showRejectInput ? (
              <>
                <TouchableOpacity
                  style={[styles.actionButton, styles.cancelButton]}
                  onPress={() => {
                    setShowRejectInput(false);
                    setRejectionReason('');
                  }}
                  disabled={submitting}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionButton, styles.rejectButton, submitting && styles.buttonDisabled]}
                  onPress={handleReject}
                  disabled={submitting}
                >
                  <Ionicons name="close-circle" size={20} color="#ffffff" />
                  <Text style={styles.rejectButtonText}>
                    {submitting ? 'Rejecting...' : 'Confirm Reject'}
                  </Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <TouchableOpacity
                  style={[styles.actionButton, styles.rejectButton, submitting && styles.buttonDisabled]}
                  onPress={() => setShowRejectInput(true)}
                  disabled={submitting}
                >
                  <Ionicons name="close-circle" size={20} color="#ffffff" />
                  <Text style={styles.rejectButtonText}>Reject</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionButton, styles.approveButton, submitting && styles.buttonDisabled]}
                  onPress={handleApprove}
                  disabled={submitting}
                >
                  <Ionicons name="checkmark-circle" size={20} color="#ffffff" />
                  <Text style={styles.approveButtonText}>
                    {submitting ? 'Approving...' : 'Approve'}
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        )}

        {/* Already Reviewed Message */}
        {expense.status !== 'PENDING' && (
          <View style={styles.card}>
            <View
              style={[
                styles.statusBanner,
                {
                  backgroundColor:
                    expense.status === 'APPROVED' ? '#dcfce7' : '#fee2e2',
                },
              ]}
            >
              <Ionicons
                name={
                  expense.status === 'APPROVED'
                    ? 'checkmark-circle'
                    : 'close-circle'
                }
                size={24}
                color={expense.status === 'APPROVED' ? '#10b981' : '#ef4444'}
              />
              <Text
                style={[
                  styles.statusText,
                  {
                    color: expense.status === 'APPROVED' ? '#10b981' : '#ef4444',
                  },
                ]}
              >
                This expense has been {expense.status.toLowerCase()}
              </Text>
            </View>
            {expense.reviewed_at && (
              <Text style={styles.reviewedDate}>
                Reviewed on {format(new Date(expense.reviewed_at), 'MMM dd, yyyy • hh:mm a')}
              </Text>
            )}
            {expense.rejection_reason && (
              <View style={styles.rejectionReasonBox}>
                <Text style={styles.rejectionReasonLabel}>Rejection Reason:</Text>
                <Text style={styles.rejectionReasonText}>{expense.rejection_reason}</Text>
              </View>
            )}
          </View>
        )}

        <View style={styles.bottomPadding} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f8fafc' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: '#ffffff', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  backButton: { padding: 4, marginRight: 12 },
  headerTitle: { flex: 1, fontSize: 18, fontWeight: 'bold', color: '#0f172a' },
  headerRight: { width: 40 },
  content: { flex: 1 },
  amountCard: { backgroundColor: '#6366f1', margin: 16, padding: 24, borderRadius: 16, alignItems: 'center' },
  amountLabel: { fontSize: 14, color: '#e0e7ff', marginBottom: 8 },
  amountValue: { fontSize: 48, fontWeight: 'bold', color: '#ffffff' },
  card: { backgroundColor: '#ffffff', marginHorizontal: 16, marginBottom: 16, padding: 16, borderRadius: 12 },
  cardTitle: { fontSize: 16, fontWeight: 'bold', color: '#0f172a', marginBottom: 12 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  detailLabel: { fontSize: 14, color: '#64748b', fontWeight: '600' },
  detailValue: { fontSize: 14, color: '#0f172a', fontWeight: '600', textAlign: 'right', flex: 1, marginLeft: 16 },
  detailSubValue: { fontSize: 12, color: '#64748b', textAlign: 'right', marginTop: 2 },
  categoryBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#eef2ff', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  categoryIcon: { marginRight: 6 },
  categoryText: { fontSize: 12, fontWeight: '600', color: '#6366f1', textTransform: 'uppercase' },
  receiptImage: { width: '100%', height: 300, borderRadius: 8, backgroundColor: '#f8fafc' },
  rejectionInput: { backgroundColor: '#f8fafc', borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0', padding: 12, fontSize: 14, color: '#0f172a', textAlignVertical: 'top', minHeight: 100 },
  actionsContainer: { flexDirection: 'row', padding: 16, gap: 12 },
  actionButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 16, borderRadius: 12 },
  approveButton: { backgroundColor: '#10b981' },
  rejectButton: { backgroundColor: '#ef4444' },
  cancelButton: { backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#e2e8f0' },
  approveButtonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  rejectButtonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  cancelButtonText: { color: '#64748b', fontSize: 16, fontWeight: '600' },
  buttonDisabled: { opacity: 0.6 },
  statusBanner: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 8, gap: 12, marginBottom: 12 },
  statusText: { fontSize: 16, fontWeight: '600' },
  reviewedDate: { fontSize: 12, color: '#64748b', textAlign: 'center', marginBottom: 12 },
  rejectionReasonBox: { backgroundColor: '#fef3c7', padding: 12, borderRadius: 8 },
  rejectionReasonLabel: { fontSize: 12, fontWeight: '600', color: '#f59e0b', marginBottom: 4 },
  rejectionReasonText: { fontSize: 14, color: '#92400e' },
  bottomPadding: { height: 24 },
});
