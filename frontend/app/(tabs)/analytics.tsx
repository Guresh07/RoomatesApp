import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { analyticsAPI, groupAPI } from '../../services/api';
import { Group, GroupStats } from '../../utils/types';
import { PieChart, LineChart, BarChart } from 'react-native-gifted-charts';

export default function AnalyticsScreen() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  const [stats, setStats] = useState<GroupStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchGroups();
  }, []);

  useEffect(() => {
    if (selectedGroup) {
      fetchGroupStats(selectedGroup.id);
    }
  }, [selectedGroup]);

  const fetchGroups = async () => {
    try {
      const response = await groupAPI.getAll();
      setGroups(response.data);
      if (response.data.length > 0) {
        setSelectedGroup(response.data[0]);
      }
    } catch (error) {
      console.error('Error fetching groups:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchGroupStats = async (groupId: string) => {
    try {
      const response = await analyticsAPI.getGroupStats(groupId);
      setStats(response.data);
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const getCategoryColor = (category: string, index: number) => {
    const colors = ['#6366f1', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#3b82f6', '#ef4444', '#64748b'];
    return colors[index % colors.length];
  };

  const categoryData = stats ? Object.entries(stats.category_breakdown).map(([category, amount], index) => ({
    value: amount,
    color: getCategoryColor(category, index),
    text: category,
  })) : [];

  const dailyData = stats ? stats.daily_spending.map((item) => ({
    value: item.amount,
    label: new Date(item.date).getDate().toString(),
  })) : [];

  const memberData = stats ? stats.member_spending.slice(0, 5).map((item, index) => ({
    value: item.amount,
    label: item.user_name.split(' ')[0],
    frontColor: getCategoryColor('', index),
  })) : [];

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6366f1" />
      </View>
    );
  }

  if (groups.length === 0) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.emptyState}>
          <Ionicons name="stats-chart-outline" size={64} color="#cbd5e1" />
          <Text style={styles.emptyTitle}>No Analytics Available</Text>
          <Text style={styles.emptyText}>Create a group to see your spending analytics</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Analytics</Text>
      </View>

      {/* Group Selector */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.groupSelector}>
        {groups.map((group) => (
          <TouchableOpacity key={group.id} style={[styles.groupPill, selectedGroup?.id === group.id && styles.groupPillActive]} onPress={() => setSelectedGroup(group)}>
            <Text style={[styles.groupPillText, selectedGroup?.id === group.id && styles.groupPillTextActive]}>{group.name}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {stats && (
        <ScrollView style={styles.content}>
          {/* Summary Cards */}
          <View style={styles.summaryGrid}>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Total Spent</Text>
              <Text style={styles.summaryValue}>${stats.total_spent.toFixed(2)}</Text>
            </View>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Remaining</Text>
              <Text style={[styles.summaryValue, { color: stats.remaining_budget < 0 ? '#ef4444' : '#10b981' }]}>${stats.remaining_budget.toFixed(2)}</Text>
            </View>
          </View>

          <View style={styles.summaryGrid}>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Total Expenses</Text>
              <Text style={styles.summaryValue}>{stats.total_expenses}</Text>
            </View>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Pending</Text>
              <Text style={[styles.summaryValue, { color: '#f59e0b' }]}>{stats.pending_expenses}</Text>
            </View>
          </View>

          {/* Category Breakdown */}
          {categoryData.length > 0 && (
            <View style={styles.chartCard}>
              <Text style={styles.chartTitle}>Spending by Category</Text>
              <View style={styles.chartContainer}>
                <PieChart data={categoryData} donut innerRadius={60} radius={90} centerLabelComponent={() => <Text style={styles.centerLabel}>${stats.total_spent.toFixed(0)}</Text>} />
              </View>
              <View style={styles.legend}>
                {categoryData.map((item, index) => (
                  <View key={index} style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: item.color }]} />
                    <Text style={styles.legendText}>{item.text}: ${item.value.toFixed(2)}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Daily Spending Trend */}
          {dailyData.length > 0 && (
            <View style={styles.chartCard}>
              <Text style={styles.chartTitle}>Daily Spending (Last 30 Days)</Text>
              <View style={styles.chartContainer}>
                <LineChart data={dailyData} height={180} width={300} color="#6366f1" thickness={3} dataPointsColor="#6366f1" areaChart startFillColor="#6366f1" startOpacity={0.3} endOpacity={0} noOfSections={4} yAxisColor="#e2e8f0" xAxisColor="#e2e8f0" />
              </View>
            </View>
          )}

          {/* Member Spending */}
          {memberData.length > 0 && (
            <View style={styles.chartCard}>
              <Text style={styles.chartTitle}>Top Spenders</Text>
              <View style={styles.chartContainer}>
                <BarChart data={memberData} height={180} width={300} barWidth={40} spacing={20} noOfSections={4} yAxisColor="#e2e8f0" xAxisColor="#e2e8f0" />
              </View>
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f8fafc' },
  header: { padding: 20, backgroundColor: '#ffffff' },
  headerTitle: { fontSize: 24, fontWeight: 'bold', color: '#0f172a' },
  groupSelector: { paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#ffffff' },
  groupPill: { backgroundColor: '#f8fafc', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8, marginRight: 8 },
  groupPillActive: { backgroundColor: '#6366f1' },
  groupPillText: { fontSize: 14, fontWeight: '600', color: '#64748b' },
  groupPillTextActive: { color: '#ffffff' },
  content: { flex: 1 },
  summaryGrid: { flexDirection: 'row', padding: 16, gap: 12 },
  summaryCard: { flex: 1, backgroundColor: '#ffffff', borderRadius: 12, padding: 16 },
  summaryLabel: { fontSize: 12, color: '#64748b', marginBottom: 8 },
  summaryValue: { fontSize: 24, fontWeight: 'bold', color: '#0f172a' },
  chartCard: { backgroundColor: '#ffffff', margin: 16, borderRadius: 16, padding: 20 },
  chartTitle: { fontSize: 16, fontWeight: 'bold', color: '#0f172a', marginBottom: 16 },
  chartContainer: { alignItems: 'center', marginVertical: 16 },
  centerLabel: { fontSize: 18, fontWeight: 'bold', color: '#0f172a' },
  legend: { marginTop: 16 },
  legendItem: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  legendDot: { width: 12, height: 12, borderRadius: 6, marginRight: 8 },
  legendText: { fontSize: 12, color: '#64748b' },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  emptyTitle: { fontSize: 20, fontWeight: 'bold', color: '#0f172a', marginTop: 16 },
  emptyText: { fontSize: 14, color: '#64748b', textAlign: 'center', marginTop: 8 },
});
