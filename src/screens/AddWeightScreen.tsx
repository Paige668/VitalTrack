// src/screens/AddWeightScreen.tsx
import React, { useState } from 'react';
import { View, TextInput, Button, StyleSheet, Alert, Text, TouchableOpacity } from 'react-native';
import { db, auth } from '../config/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { router } from 'expo-router';

export default function AddWeightScreen() {
  const [weight, setWeight] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSave = async () => {
    if (!auth.currentUser) return;
    if (!weight) {
      Alert.alert('Error', 'Please enter your weight');
      return;
    }

    setLoading(true);
    try {
      // Add a new document to the "weight_logs" subcollection under the current user
      await addDoc(collection(db, 'users', auth.currentUser.uid, 'weight_logs'), {
        weight: parseFloat(weight),
        note: note,
        createdAt: serverTimestamp(), // Use server timestamp for consistency
      });
      Alert.alert("Success", "Weight logged!");
      setWeight('');
      setNote('');
      router.back(); // Navigate back to the dashboard
    } catch (error: any) {
      console.error(error);
      Alert.alert("Error", error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Weight (kg)</Text>
      <TextInput
        placeholder="e.g. 75.5"
        keyboardType="numeric"
        value={weight}
        onChangeText={setWeight}
        style={styles.input}
      />
      
      <Text style={styles.label}>Notes (Optional)</Text>
      <TextInput
        placeholder="How do you feel today?"
        value={note}
        onChangeText={setNote}
        style={[styles.input, styles.textArea]}
        multiline
        numberOfLines={4}
      />
      
      <Button 
        title={loading ? "Saving..." : "Log Weight"} 
        onPress={handleSave} 
        disabled={loading}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: '#fff' },
  label: { fontSize: 16, marginBottom: 5, fontWeight: '500' },
  input: { 
    borderWidth: 1, 
    borderColor: '#ddd', 
    borderRadius: 8, 
    padding: 12, 
    fontSize: 16, 
    marginBottom: 20 
  },
  textArea: { height: 100, textAlignVertical: 'top' }
});
