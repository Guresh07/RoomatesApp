import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Image,
  Alert,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { expenseAPI } from '../../services/api';
import { ExpenseCategory } from '../../utils/types';

const CATEGORIES: { value: ExpenseCategory; label: string; icon: string }[] = [
  { value: 'GROCERIES', label: 'Groceries', icon: 'cart' },
  { value: 'UTILITIES', label: 'Utilities', icon: 'flash' },
  { value: 'RENT', label: 'Rent', icon: 'home' },
  { value: 'INTERNET', label: 'Internet', icon: 'wifi' },
  { value: 'CLEANING', label: 'Cleaning', icon: 'brush' },
  { value: 'MAINTENANCE', label: 'Maintenance', icon: 'construct' },
  { value: 'ENTERTAINMENT', label: 'Entertainment', icon: 'game-controller' },
  { value: 'OTHER', label: 'Other', icon: 'ellipsis-horizontal' },
];

export default function AddExpenseScreen() {
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const router = useRouter();
  
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('GROCERIES');
  const [receiptImage, setReceiptImage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const requestPermissions = async () => {
    if (Platform.OS !== 'web') {
      const { status: cameraStatus } = await ImagePicker.requestCameraPermissionsAsync();
      const { status: mediaStatus } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      
      if (cameraStatus !== 'granted' || mediaStatus !== 'granted') {
        Alert.alert(
          'Permissions Required',
          'Camera and photo library permissions are required to upload receipts.'
        );
        return false;
      }
    }
    return true;
  };

  const pickImageFromCamera = async () => {
    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.5,
        base64: true,
      });

      if (!result.canceled && result.assets[0].base64) {
        setReceiptImage(`data:image/jpeg;base64,${result.assets[0].base64}`);
      }
    } catch (error) {
      console.error('Error picking image from camera:', error);
      Alert.alert('Error', 'Failed to capture image');
    }
  };

  const pickImageFromGallery = async () => {
    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.5,
        base64: true,
      });

      if (!result.canceled && result.assets[0].base64) {
        setReceiptImage(`data:image/jpeg;base64,${result.assets[0].base64}`);
      }
    } catch (error) {
      console.error('Error picking image from gallery:', error);
      Alert.alert('Error', 'Failed to select image');
    }
  };

  const showImagePickerOptions = () => {
    Alert.alert(
      'Add Receipt',
      'Choose an option',
      [
        { text: 'Take Photo', onPress: pickImageFromCamera },
        { text: 'Choose from Gallery', onPress: pickImageFromGallery },
        { text: 'Cancel', style: 'cancel' },
      ],
      { cancelable: true }
    );
  };

  const removeReceipt = () => {
    Alert.alert(
      'Remove Receipt',
      'Are you sure you want to remove this receipt?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: () => setReceiptImage(null) },
      ]
    );
  };

  const validateForm = () => {
    if (!amount || parseFloat(amount) <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid amount greater than 0');
      return false;
    }

    if (!description || description.trim().length < 3) {
      Alert.alert('Invalid Description', 'Please enter a description (at least 3 characters)');
      return false;
    }

    return true;
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;

    setSubmitting(true);
    try {
      await expenseAPI.create({
        group_id: groupId,
        amount: parseFloat(amount),
        description: description.trim(),
        category,
        date: new Date().toISOString(),
        receipt_image: receiptImage,
      });

      Alert.alert('Success', 'Expense submitted successfully!', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (error: any) {
      console.error('Error submitting expense:', error);
      Alert.alert('Error', error.response?.data?.detail || 'Failed to submit expense');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#0f172a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Add Expense</Text>
        <View style={styles.headerRight} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView style={styles.content} keyboardShouldPersistTaps="handled">
          {/* Amount Input */}
          <View style={styles.section}>
            <Text style={styles.label}>Amount *</Text>
            <View style={styles.amountInputContainer}>
              <Text style={styles.currencySymbol}>$</Text>
              <TextInput
                style={styles.amountInput}
                placeholder="0.00"
                value={amount}
                onChangeText={setAmount}
                keyboardType="decimal-pad"
                placeholderTextColor="#94a3b8"
              />
            </View>
          </View>

          {/* Description Input */}
          <View style={styles.section}>
            <Text style={styles.label}>Description *</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="What was this expense for?"
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={3}
              placeholderTextColor="#94a3b8"
            />
            <Text style={styles.helperText}>Minimum 3 characters</Text>
          </View>

          {/* Category Selection */}
          <View style={styles.section}>
            <Text style={styles.label}>Category *</Text>
            <View style={styles.categoryGrid}>
              {CATEGORIES.map((cat) => (
                <TouchableOpacity
                  key={cat.value}
                  style={[
                    styles.categoryCard,
                    category === cat.value && styles.categoryCardActive,
                  ]}
                  onPress={() => setCategory(cat.value)}
                >
                  <View
                    style={[
                      styles.categoryIcon,
                      category === cat.value && styles.categoryIconActive,
                    ]}
                  >
                    <Ionicons
                      name={cat.icon as any}
                      size={20}
                      color={category === cat.value ? '#fff' : '#6366f1'}
                    />
                  </View>
                  <Text
                    style={[
                      styles.categoryLabel,
                      category === cat.value && styles.categoryLabelActive,
                    ]}
                  >
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Receipt Upload */}
          <View style={styles.section}>
            <Text style={styles.label}>Receipt (Optional)</Text>
            {receiptImage ? (
              <View style={styles.receiptContainer}>
                <Image source={{ uri: receiptImage }} style={styles.receiptImage} />
                <TouchableOpacity style={styles.removeReceiptButton} onPress={removeReceipt}>
                  <Ionicons name="close-circle" size={24} color="#ef4444" />
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.uploadButton}
                onPress={showImagePickerOptions}
              >
                <Ionicons name="camera" size={32} color="#6366f1" />
                <Text style={styles.uploadText}>Add Receipt</Text>
                <Text style={styles.uploadSubtext}>Take photo or choose from gallery</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Submit Button */}
          <TouchableOpacity
            style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
            onPress={handleSubmit}
            disabled={submitting}
          >
            <Text style={styles.submitButtonText}>
              {submitting ? 'Submitting...' : 'Submit Expense'}
            </Text>
          </TouchableOpacity>

          <View style={styles.bottomPadding} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: '#ffffff', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  backButton: { padding: 4, marginRight: 12 },
  headerTitle: { flex: 1, fontSize: 18, fontWeight: 'bold', color: '#0f172a' },
  headerRight: { width: 40 },
  keyboardView: { flex: 1 },
  content: { flex: 1 },
  section: { padding: 16, backgroundColor: '#ffffff', marginBottom: 8 },
  label: { fontSize: 14, fontWeight: '600', color: '#334155', marginBottom: 8 },
  amountInputContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f8fafc', borderRadius: 12, borderWidth: 2, borderColor: '#6366f1', paddingHorizontal: 16, height: 64 },
  currencySymbol: { fontSize: 28, fontWeight: 'bold', color: '#6366f1', marginRight: 8 },
  amountInput: { flex: 1, fontSize: 28, fontWeight: 'bold', color: '#0f172a' },
  input: { backgroundColor: '#f8fafc', borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0', paddingHorizontal: 16, paddingVertical: 12, fontSize: 16, color: '#0f172a' },
  textArea: { height: 80, textAlignVertical: 'top' },
  helperText: { fontSize: 12, color: '#64748b', marginTop: 4 },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  categoryCard: { width: '23%', backgroundColor: '#f8fafc', borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0', padding: 12, alignItems: 'center' },
  categoryCardActive: { backgroundColor: '#eef2ff', borderColor: '#6366f1', borderWidth: 2 },
  categoryIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#eef2ff', justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  categoryIconActive: { backgroundColor: '#6366f1' },
  categoryLabel: { fontSize: 11, fontWeight: '600', color: '#64748b', textAlign: 'center' },
  categoryLabelActive: { color: '#6366f1' },
  uploadButton: { backgroundColor: '#f8fafc', borderRadius: 12, borderWidth: 2, borderStyle: 'dashed', borderColor: '#cbd5e1', padding: 32, alignItems: 'center' },
  uploadText: { fontSize: 16, fontWeight: '600', color: '#0f172a', marginTop: 12 },
  uploadSubtext: { fontSize: 12, color: '#64748b', marginTop: 4 },
  receiptContainer: { position: 'relative', borderRadius: 12, overflow: 'hidden' },
  receiptImage: { width: '100%', height: 200, borderRadius: 12 },
  removeReceiptButton: { position: 'absolute', top: 8, right: 8, backgroundColor: '#ffffff', borderRadius: 12, padding: 4 },
  submitButton: { backgroundColor: '#6366f1', borderRadius: 12, paddingVertical: 16, alignItems: 'center', margin: 16 },
  submitButtonDisabled: { opacity: 0.6 },
  submitButtonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  bottomPadding: { height: 24 },
});
