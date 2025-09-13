import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Switch,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Image } from 'expo-image';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;

interface LocationData {
  latitude: number;
  longitude: number;
  address: string;
}

export default function ShopVisitScreen() {
  const [shopName, setShopName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerContact, setOwnerContact] = useState('');
  const [orderReceived, setOrderReceived] = useState(false);
  const [orderAmount, setOrderAmount] = useState('');
  const [quotedPrice, setQuotedPrice] = useState('');
  const [discountGiven, setDiscountGiven] = useState('');
  const [categories, setCategories] = useState('');
  const [productsOffered, setProductsOffered] = useState('');
  const [competitorInfo, setCompetitorInfo] = useState('');
  const [isClosed, setIsClosed] = useState(false);
  const [followUpNotes, setFollowUpNotes] = useState('');
  
  const [location, setLocation] = useState<LocationData | null>(null);
  const [shopImage, setShopImage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isGettingLocation, setIsGettingLocation] = useState(false);

  useEffect(() => {
    requestPermissions();
  }, []);

  const requestPermissions = async () => {
    // Request location permission
    const { status: locationStatus } = await Location.requestForegroundPermissionsAsync();
    if (locationStatus !== 'granted') {
      Alert.alert('Permission denied', 'Location permission is required to log shop visits');
      return;
    }

    // Request camera permission
    const { status: cameraStatus } = await ImagePicker.requestCameraPermissionsAsync();
    if (cameraStatus !== 'granted') {
      Alert.alert('Permission denied', 'Camera permission is required to take shop photos');
    }
  };

  const getCurrentLocation = async () => {
    try {
      setIsGettingLocation(true);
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

      setLocation({
        latitude,
        longitude,
        address,
      });

      Alert.alert('Success', 'Location captured successfully!');
    } catch (error) {
      console.error('Location error:', error);
      Alert.alert('Error', 'Failed to get location. Please try again.');
    } finally {
      setIsGettingLocation(false);
    }
  };

  const takePhoto = async () => {
    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.7,
        base64: true,
      });

      if (!result.canceled && result.assets[0].base64) {
        setShopImage(result.assets[0].base64);
        Alert.alert('Success', 'Shop photo captured!');
      }
    } catch (error) {
      console.error('Camera error:', error);
      Alert.alert('Error', 'Failed to take photo. Please try again.');
    }
  };

  const submitVisit = async () => {
    // Validation
    if (!shopName.trim()) {
      Alert.alert('Error', 'Please enter shop name');
      return;
    }
    if (!ownerName.trim()) {
      Alert.alert('Error', 'Please enter owner name');
      return;
    }
    if (!ownerContact.trim()) {
      Alert.alert('Error', 'Please enter owner contact');
      return;
    }
    if (!location) {
      Alert.alert('Error', 'Please capture location first');
      return;
    }
    if (!shopImage) {
      Alert.alert('Error', 'Please take a shop photo');
      return;
    }

    if (orderReceived) {
      if (!orderAmount.trim()) {
        Alert.alert('Error', 'Please enter order amount');
        return;
      }
      if (!quotedPrice.trim()) {
        Alert.alert('Error', 'Please enter quoted price');
        return;
      }
    }

    try {
      setIsLoading(true);

      const visitData = {
        shop_name: shopName.trim(),
        owner_name: ownerName.trim(),
        owner_contact: ownerContact.trim(),
        location,
        shop_image: shopImage,
        order_received: orderReceived,
        order_amount: orderReceived ? parseFloat(orderAmount) : null,
        quoted_price: orderReceived ? parseFloat(quotedPrice) : null,
        discount_given: orderReceived && discountGiven ? parseFloat(discountGiven) : null,
        categories: categories.trim() ? categories.split(',').map(c => c.trim()) : [],
        products_offered: productsOffered.trim() ? productsOffered.split(',').map(p => p.trim()) : [],
        competitor_info: competitorInfo.trim() || null,
        is_closed: isClosed,
        follow_up_notes: isClosed && followUpNotes.trim() ? followUpNotes.trim() : null,
      };

      await axios.post(`${BACKEND_URL}/api/shop-visits`, visitData);

      Alert.alert(
        'Success!',
        'Shop visit logged successfully',
        [
          {
            text: 'OK',
            onPress: () => router.back(),
          },
        ]
      );
    } catch (error) {
      console.error('Submit error:', error);
      Alert.alert('Error', 'Failed to submit visit. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView 
        style={styles.keyboardAvoid} 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#007AFF" />
          </TouchableOpacity>
          <Text style={styles.title}>Log Shop Visit</Text>
          <View style={styles.placeholder} />
        </View>

        <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
          {/* Location Section */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Location (Required)</Text>
            <Text style={styles.gpsNote}>📍 GPS location must be captured automatically</Text>
            <TouchableOpacity 
              style={[styles.locationButton, location && styles.locationButtonSuccess]}
              onPress={getCurrentLocation}
              disabled={isGettingLocation}
            >
              {isGettingLocation ? (
                <ActivityIndicator size="small" color="#007AFF" />
              ) : (
                <Ionicons 
                  name={location ? "location" : "location-outline"} 
                  size={24} 
                  color={location ? "#34C759" : "#007AFF"} 
                />
              )}
              <Text style={[styles.locationButtonText, location && styles.locationButtonTextSuccess]}>
                {location ? `✓ Location Captured: ${location.address}` : 'Tap to Capture GPS Location'}
              </Text>
            </TouchableOpacity>
            
            {location && (
              <View style={styles.locationDetails}>
                <Text style={styles.coordsText}>
                  📍 Lat: {location.latitude.toFixed(6)}, Long: {location.longitude.toFixed(6)}
                </Text>
              </View>
            )}
          </View>

          {/* Photo Section */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Shop Photo (Required)</Text>
            <TouchableOpacity 
              style={[styles.photoButton, shopImage && styles.photoButtonSuccess]}
              onPress={takePhoto}
            >
              <Ionicons 
                name={shopImage ? "camera" : "camera-outline"} 
                size={24} 
                color={shopImage ? "#34C759" : "#007AFF"} 
              />
              <Text style={[styles.photoButtonText, shopImage && styles.photoButtonTextSuccess]}>
                {shopImage ? 'Photo Captured' : 'Take Shop Photo'}
              </Text>
            </TouchableOpacity>
            {shopImage && (
              <Image 
                source={{ uri: `data:image/jpeg;base64,${shopImage}` }}
                style={styles.previewImage}
              />
            )}
          </View>

          {/* Shop Details */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Shop Details</Text>
            
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Shop Name *</Text>
              <TextInput
                style={styles.input}
                value={shopName}
                onChangeText={setShopName}
                placeholder="Enter shop name"
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Owner Name *</Text>
              <TextInput
                style={styles.input}
                value={ownerName}
                onChangeText={setOwnerName}
                placeholder="Enter owner name"
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Owner Contact *</Text>
              <TextInput
                style={styles.input}
                value={ownerContact}
                onChangeText={setOwnerContact}
                placeholder="Enter phone number"
                keyboardType="phone-pad"
              />
            </View>
          </View>

          {/* Order Information */}
          <View style={styles.section}>
            <View style={styles.switchContainer}>
              <Text style={styles.sectionTitle}>Order Received</Text>
              <Switch
                value={orderReceived}
                onValueChange={setOrderReceived}
                trackColor={{ false: '#e1e5e9', true: '#007AFF' }}
                thumbColor="#ffffff"
              />
            </View>

            {orderReceived && (
              <>
                <View style={styles.inputContainer}>
                  <Text style={styles.inputLabel}>Order Amount (₹) *</Text>
                  <TextInput
                    style={styles.input}
                    value={orderAmount}
                    onChangeText={setOrderAmount}
                    placeholder="Enter order amount"
                    keyboardType="numeric"
                  />
                </View>

                <View style={styles.inputContainer}>
                  <Text style={styles.inputLabel}>Quoted Price (₹) *</Text>
                  <TextInput
                    style={styles.input}
                    value={quotedPrice}
                    onChangeText={setQuotedPrice}
                    placeholder="Enter quoted price"
                    keyboardType="numeric"
                  />
                </View>

                <View style={styles.inputContainer}>
                  <Text style={styles.inputLabel}>Discount Given (₹)</Text>
                  <TextInput
                    style={styles.input}
                    value={discountGiven}
                    onChangeText={setDiscountGiven}
                    placeholder="Enter discount amount"
                    keyboardType="numeric"
                  />
                </View>
              </>
            )}
          </View>

          {/* Additional Information */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Additional Information</Text>
            
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Categories (comma separated)</Text>
              <TextInput
                style={styles.input}
                value={categories}
                onChangeText={setCategories}
                placeholder="e.g., Electronics, Mobile Accessories"
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Products Offered (comma separated)</Text>
              <TextInput
                style={styles.input}
                value={productsOffered}
                onChangeText={setProductsOffered}
                placeholder="e.g., Smartphones, Headphones"
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Competitor Information</Text>
              <TextInput
                style={styles.textArea}
                value={competitorInfo}
                onChangeText={setCompetitorInfo}
                placeholder="Any competitor information"
                multiline
                numberOfLines={3}
              />
            </View>
          </View>

          {/* Follow-up Section */}
          <View style={styles.section}>
            <View style={styles.switchContainer}>
              <Text style={styles.sectionTitle}>Shop Closed?</Text>
              <Switch
                value={isClosed}
                onValueChange={setIsClosed}
                trackColor={{ false: '#e1e5e9', true: '#FF9500' }}
                thumbColor="#ffffff"
              />
            </View>

            {isClosed && (
              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Follow-up Notes</Text>
                <TextInput
                  style={styles.textArea}
                  value={followUpNotes}
                  onChangeText={setFollowUpNotes}
                  placeholder="When to follow up and any notes"
                  multiline
                  numberOfLines={3}
                />
              </View>
            )}
          </View>

          {/* Submit Button */}
          <TouchableOpacity
            style={[styles.submitButton, isLoading && styles.submitButtonDisabled]}
            onPress={submitVisit}
            disabled={isLoading}
          >
            <Text style={styles.submitButtonText}>
              {isLoading ? 'Submitting...' : 'Submit Visit'}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  keyboardAvoid: {
    flex: 1,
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
  section: {
    backgroundColor: '#ffffff',
    margin: 16,
    padding: 16,
    borderRadius: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1a1a1a',
    marginBottom: 16,
  },
  locationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#007AFF',
    borderStyle: 'dashed',
  },
  locationButtonSuccess: {
    borderColor: '#34C759',
    borderStyle: 'solid',
    backgroundColor: '#34C75910',
  },
  locationButtonText: {
    fontSize: 16,
    color: '#007AFF',
    marginLeft: 12,
    flex: 1,
  },
  locationButtonTextSuccess: {
    color: '#34C759',
  },
  photoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#007AFF',
    borderStyle: 'dashed',
    marginBottom: 12,
  },
  photoButtonSuccess: {
    borderColor: '#34C759',
    borderStyle: 'solid',
    backgroundColor: '#34C75910',
  },
  photoButtonText: {
    fontSize: 16,
    color: '#007AFF',
    marginLeft: 12,
  },
  photoButtonTextSuccess: {
    color: '#34C759',
  },
  previewImage: {
    width: '100%',
    height: 200,
    borderRadius: 8,
  },
  inputContainer: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#e1e5e9',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#1a1a1a',
    backgroundColor: '#ffffff',
  },
  textArea: {
    borderWidth: 1,
    borderColor: '#e1e5e9',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#1a1a1a',
    backgroundColor: '#ffffff',
    minHeight: 80,
    textAlignVertical: 'top',
  },
  switchContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  submitButton: {
    backgroundColor: '#007AFF',
    margin: 16,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  submitButtonDisabled: {
    backgroundColor: '#ccc',
  },
  submitButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  gpsNote: {
    fontSize: 12,
    color: '#666',
    marginBottom: 12,
    fontStyle: 'italic',
  },
  locationDetails: {
    marginTop: 8,
    padding: 8,
    backgroundColor: '#f0f8ff',
    borderRadius: 6,
  },
  coordsText: {
    fontSize: 12,
    color: '#666',
    fontFamily: 'monospace',
  },
});