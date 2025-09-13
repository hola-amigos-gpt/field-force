import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import * as Location from 'expo-location';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;

interface User {
  id: string;
  username: string;
  role: string;
  full_name: string;
  is_active: boolean;
  created_at: string;
}

interface AttendanceStatus {
  checked_in: boolean;
  check_in_time?: string;
  check_out_time?: string;
  total_hours_today: number;
}

export default function DriverHomeScreen() {
  const [user, setUser] = useState<User | null>(null);
  const [attendanceStatus, setAttendanceStatus] = useState<AttendanceStatus>({
    checked_in: false,
    total_hours_today: 0,
  });
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isProcessingAttendance, setIsProcessingAttendance] = useState(false);

  useEffect(() => {
    loadUserData();
    loadAttendanceStatus();
    requestLocationPermission();
  }, []);

  const requestLocationPermission = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission denied', 'Location permission is required for attendance');
    }
  };

  const loadUserData = async () => {
    try {
      const storedUser = await AsyncStorage.getItem('@fieldforce_user');
      if (storedUser) {
        setUser(JSON.parse(storedUser));
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    }
  };

  const loadAttendanceStatus = async () => {
    try {
      const response = await axios.get(`${BACKEND_URL}/api/attendance/status`);
      setAttendanceStatus(response.data);
    } catch (error) {
      console.error('Error loading attendance status:', error);
    }
  };

  const getCurrentLocation = async () => {
    try {
      const locationResult = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      const { latitude, longitude } = locationResult.coords;
      
      // Reverse geocoding to get address
      const reverseGeocode = await Location.reverseGeocodeAsync({
        latitude,
        longitude,
      });

      let address = 'Location captured';
      if (reverseGeocode.length > 0) {
        const addr = reverseGeocode[0];
        address = `${addr.street || ''} ${addr.city || ''} ${addr.region || ''} ${addr.country || ''}`.trim();
      }

      return {
        latitude,
        longitude,
        address,
      };
    } catch (error) {
      console.error('Location error:', error);
      throw error;
    }
  };

  const handleCheckIn = async () => {
    try {
      setIsProcessingAttendance(true);
      const location = await getCurrentLocation();
      
      await axios.post(`${BACKEND_URL}/api/attendance/check-in`, {
        location
      });

      Alert.alert('Success', 'Checked in successfully!');
      loadAttendanceStatus();
    } catch (error: any) {
      console.error('Check-in error:', error);
      const errorMessage = error.response?.data?.detail || 'Failed to check in. Please try again.';
      Alert.alert('Error', errorMessage);
    } finally {
      setIsProcessingAttendance(false);
    }
  };

  const handleCheckOut = async () => {
    try {
      setIsProcessingAttendance(true);
      const location = await getCurrentLocation();
      
      await axios.post(`${BACKEND_URL}/api/attendance/check-out`, {
        location
      });

      Alert.alert('Success', 'Checked out successfully!');
      loadAttendanceStatus();
    } catch (error: any) {
      console.error('Check-out error:', error);
      const errorMessage = error.response?.data?.detail || 'Failed to check out. Please try again.';
      Alert.alert('Error', errorMessage);
    } finally {
      setIsProcessingAttendance(false);
    }
  };

  const onRefresh = async () => {
    setIsRefreshing(true);
    await loadAttendanceStatus();
    setIsRefreshing(false);
  };

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Logout', 
          style: 'destructive', 
          onPress: async () => {
            try {
              await AsyncStorage.removeItem('@fieldforce_token');
              await AsyncStorage.removeItem('@fieldforce_user');
              delete axios.defaults.headers.common['Authorization'];
              router.replace('/');
            } catch (error) {
              console.error('Logout error:', error);
            }
          }
        },
      ]
    );
  };

  const formatTime = (timeString?: string) => {
    if (!timeString) return '--';
    return new Date(timeString).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatHours = (hours: number) => {
    const h = Math.floor(hours);
    const m = Math.floor((hours - h) * 60);
    return `${h}h ${m}m`;
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Welcome back,</Text>
            <Text style={styles.userName}>{user?.full_name}</Text>
            <Text style={styles.userRole}>Driver</Text>
          </View>
          <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
            <Ionicons name="log-out-outline" size={24} color="#FF3B30" />
          </TouchableOpacity>
        </View>

        {/* Attendance Card */}
        <View style={styles.attendanceCard}>
          <View style={styles.attendanceHeader}>
            <Text style={styles.attendanceTitle}>Today's Attendance</Text>
            <View style={[
              styles.statusBadge,
              attendanceStatus.checked_in ? styles.checkedInBadge : styles.checkedOutBadge
            ]}>
              <Text style={[
                styles.statusText,
                attendanceStatus.checked_in ? styles.checkedInText : styles.checkedOutText
              ]}>
                {attendanceStatus.checked_in ? 'Checked In' : 'Checked Out'}
              </Text>
            </View>
          </View>

          <View style={styles.timeInfo}>
            <View style={styles.timeItem}>
              <Text style={styles.timeLabel}>Check In</Text>
              <Text style={styles.timeValue}>{formatTime(attendanceStatus.check_in_time)}</Text>
            </View>
            <View style={styles.timeItem}>
              <Text style={styles.timeLabel}>Check Out</Text>
              <Text style={styles.timeValue}>{formatTime(attendanceStatus.check_out_time)}</Text>
            </View>
            <View style={styles.timeItem}>
              <Text style={styles.timeLabel}>Total Hours</Text>
              <Text style={styles.timeValue}>{formatHours(attendanceStatus.total_hours_today)}</Text>
            </View>
          </View>

          <TouchableOpacity
            style={[
              styles.attendanceButton,
              attendanceStatus.checked_in ? styles.checkOutButton : styles.checkInButton,
              isProcessingAttendance && styles.attendanceButtonDisabled
            ]}
            onPress={attendanceStatus.checked_in ? handleCheckOut : handleCheckIn}
            disabled={isProcessingAttendance}
          >
            {isProcessingAttendance ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Ionicons 
                name={attendanceStatus.checked_in ? "log-out" : "log-in"} 
                size={20} 
                color="#ffffff" 
              />
            )}
            <Text style={styles.attendanceButtonText}>
              {isProcessingAttendance 
                ? 'Processing...' 
                : attendanceStatus.checked_in 
                  ? 'Check Out' 
                  : 'Check In'
              }
            </Text>
          </TouchableOpacity>
        </View>

        {/* Quick Actions */}
        <View style={styles.actionsContainer}>
          <TouchableOpacity 
            style={styles.actionCard}
            onPress={() => router.push('/attendance-records')}
          >
            <Ionicons name="time" size={32} color="#5856D6" />
            <Text style={styles.actionTitle}>Attendance</Text>
            <Text style={styles.actionSubtitle}>View Records</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.actionCard}
            onPress={() => Alert.alert('Info', 'Delivery routes feature coming soon!')}
          >
            <Ionicons name="map" size={32} color="#FF9500" />
            <Text style={styles.actionTitle}>Routes</Text>
            <Text style={styles.actionSubtitle}>Delivery Routes</Text>
          </TouchableOpacity>
        </View>

        {/* Today's Summary */}
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>Today's Summary</Text>
          <View style={styles.summaryItem}>
            <Ionicons name="time-outline" size={20} color="#007AFF" />
            <Text style={styles.summaryText}>
              Working Hours: {formatHours(attendanceStatus.total_hours_today)}
            </Text>
          </View>
          <View style={styles.summaryItem}>
            <Ionicons name="location-outline" size={20} color="#34C759" />
            <Text style={styles.summaryText}>
              Status: {attendanceStatus.checked_in ? 'On Duty' : 'Off Duty'}
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  scrollView: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e1e5e9',
  },
  greeting: {
    fontSize: 16,
    color: '#666',
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1a1a1a',
  },
  userRole: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '600',
  },
  logoutButton: {
    padding: 8,
  },
  attendanceCard: {
    backgroundColor: '#ffffff',
    margin: 20,
    padding: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e1e5e9',
  },
  attendanceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  attendanceTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1a1a1a',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  checkedInBadge: {
    backgroundColor: '#34C75920',
  },
  checkedOutBadge: {
    backgroundColor: '#66666620',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  checkedInText: {
    color: '#34C759',
  },
  checkedOutText: {
    color: '#666',
  },
  timeInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  timeItem: {
    alignItems: 'center',
  },
  timeLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  timeValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1a1a1a',
  },
  attendanceButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    gap: 8,
  },
  checkInButton: {
    backgroundColor: '#34C759',
  },
  checkOutButton: {
    backgroundColor: '#FF9500',
  },
  attendanceButtonDisabled: {
    backgroundColor: '#ccc',
  },
  attendanceButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  actionsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 16,
  },
  actionCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e1e5e9',
  },
  actionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1a1a1a',
    marginTop: 8,
  },
  actionSubtitle: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  summaryCard: {
    backgroundColor: '#ffffff',
    margin: 20,
    padding: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e1e5e9',
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1a1a1a',
    marginBottom: 16,
  },
  summaryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  summaryText: {
    fontSize: 16,
    color: '#1a1a1a',
    marginLeft: 12,
  },
});