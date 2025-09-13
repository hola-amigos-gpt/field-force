import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';
import Constants from 'expo-constants';
import { router } from 'expo-router';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;

interface AttendanceRecord {
  id: string;
  user_id: string;
  user_role: string;
  check_in_time: string;
  check_in_location: {
    latitude: number;
    longitude: number;
    address: string;
  };
  check_out_time?: string;
  check_out_location?: {
    latitude: number;
    longitude: number;
    address: string;
  };
  total_hours?: number;
  date: string;
  created_at: string;
}

export default function AttendanceRecordsScreen() {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    loadRecords();
  }, []);

  const loadRecords = async () => {
    try {
      setIsLoading(true);
      const response = await axios.get(`${BACKEND_URL}/api/attendance/records`);
      setRecords(response.data);
    } catch (error) {
      console.error('Error loading attendance records:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const onRefresh = async () => {
    setIsRefreshing(true);
    await loadRecords();
    setIsRefreshing(false);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const formatTime = (timeString: string) => {
    return new Date(timeString).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatHours = (hours?: number) => {
    if (!hours) return '--';
    const h = Math.floor(hours);
    const m = Math.floor((hours - h) * 60);
    return `${h}h ${m}m`;
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#007AFF" />
          <Text style={styles.loadingText}>Loading attendance records...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#007AFF" />
        </TouchableOpacity>
        <Text style={styles.title}>Attendance Records</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} />
        }
      >
        {records.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="time-outline" size={48} color="#ccc" />
            <Text style={styles.emptyText}>No attendance records found</Text>
          </View>
        ) : (
          records.map((record) => (
            <View key={record.id} style={styles.recordCard}>
              <View style={styles.recordHeader}>
                <View>
                  <Text style={styles.recordDate}>{formatDate(record.date)}</Text>
                  <Text style={styles.recordDay}>
                    {new Date(record.date).toLocaleDateString('en-IN', { weekday: 'long' })}
                  </Text>
                </View>
                <View style={[
                  styles.statusBadge,
                  record.check_out_time ? styles.completeBadge : styles.activeBadge
                ]}>
                  <Text style={[
                    styles.statusText,
                    record.check_out_time ? styles.completeText : styles.activeText
                  ]}>
                    {record.check_out_time ? 'Complete' : 'Active'}
                  </Text>
                </View>
              </View>

              <View style={styles.timeSection}>
                <View style={styles.timeRow}>
                  <View style={styles.timeItem}>
                    <Ionicons name="log-in" size={16} color="#34C759" />
                    <Text style={styles.timeLabel}>Check In</Text>
                    <Text style={styles.timeValue}>{formatTime(record.check_in_time)}</Text>
                  </View>
                  <View style={styles.timeItem}>
                    <Ionicons name="log-out" size={16} color="#FF9500" />
                    <Text style={styles.timeLabel}>Check Out</Text>
                    <Text style={styles.timeValue}>
                      {record.check_out_time ? formatTime(record.check_out_time) : '--'}
                    </Text>
                  </View>
                  <View style={styles.timeItem}>
                    <Ionicons name="time" size={16} color="#007AFF" />
                    <Text style={styles.timeLabel}>Total</Text>
                    <Text style={styles.timeValue}>{formatHours(record.total_hours)}</Text>
                  </View>
                </View>
              </View>

              <View style={styles.locationSection}>
                <View style={styles.locationItem}>
                  <Ionicons name="location" size={14} color="#666" />
                  <Text style={styles.locationText} numberOfLines={2}>
                    In: {record.check_in_location.address}
                  </Text>
                </View>
                {record.check_out_location && (
                  <View style={styles.locationItem}>
                    <Ionicons name="location" size={14} color="#666" />
                    <Text style={styles.locationText} numberOfLines={2}>
                      Out: {record.check_out_location.address}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e1e5e9',
  },
  backButton: {
    padding: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1a1a1a',
  },
  placeholder: {
    width: 40,
  },
  scrollView: {
    flex: 1,
  },
  emptyState: {
    alignItems: 'center',
    padding: 48,
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
    marginTop: 16,
  },
  recordCard: {
    backgroundColor: '#ffffff',
    margin: 16,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e1e5e9',
  },
  recordHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  recordDate: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1a1a1a',
  },
  recordDay: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  completeBadge: {
    backgroundColor: '#34C75920',
  },
  activeBadge: {
    backgroundColor: '#FF950020',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  completeText: {
    color: '#34C759',
  },
  activeText: {
    color: '#FF9500',
  },
  timeSection: {
    marginBottom: 16,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeItem: {
    alignItems: 'center',
    flex: 1,
  },
  timeLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
    marginBottom: 2,
  },
  timeValue: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1a1a1a',
  },
  locationSection: {
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#e1e5e9',
  },
  locationItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  locationText: {
    fontSize: 12,
    color: '#666',
    marginLeft: 8,
    flex: 1,
  },
});