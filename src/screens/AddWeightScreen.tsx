// src/screens/AddWeightScreen.tsx
import React, { useState } from 'react';
import { View, TextInput, Button, StyleSheet, Alert, Text } from 'react-native';
import { db, auth } from '../config/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { router } from 'expo-router';
import { z } from 'zod';
import { parseDecimalInput } from '../utils/number';

const weightLogSchema = z.object({
  weight: z
    .number({ error: 'Weight must be a valid number' })
    .min(20, 'Weight must be at least 20 kg')
    .max(300, 'Weight must be less than 300 kg'),
  note: z
    .string()
    .max(200, 'Note must be less than 200 characters')
    .optional(),
});

export default function AddWeightScreen() {
  const [weight, setWeight] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ weight?: string; note?: string }>({});

  const handleSave = async () => {
    if (!auth.currentUser) return;

    const parsed = weightLogSchema.safeParse({
      weight: parseDecimalInput(weight),
      note: note || undefined,
    });

    if (!parsed.success) {
      const fieldErrors: { weight?: string; note?: string } = {};
      parsed.error.issues.forEach((err) => {
        const field = err.path[0] as 'weight' | 'note';
        fieldErrors[field] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }

    setErrors({});
    setLoading(true);
    try {
      await addDoc(collection(db, 'users', auth.currentUser.uid, 'weight_logs'), {
        weight: parsed.data.weight,
        note: parsed.data.note ?? '',
        createdAt: serverTimestamp(),
      });
      Alert.alert("Success", "Weight logged!");
      setWeight('');
      setNote('');
      router.back();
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
        onChangeText={(v) => { setWeight(v); setErrors((e) => ({ ...e, weight: undefined })); }}
        style={[styles.input, errors.weight ? styles.inputError : null]}
      />
      {errors.weight ? <Text style={styles.errorText}>{errors.weight}</Text> : null}

      <Text style={styles.label}>Notes (Optional)</Text>
      <TextInput
        placeholder="How do you feel today?"
        value={note}
        onChangeText={(v) => { setNote(v); setErrors((e) => ({ ...e, note: undefined })); }}
        style={[styles.input, styles.textArea, errors.note ? styles.inputError : null]}
        multiline
        numberOfLines={4}
      />
      {errors.note ? <Text style={styles.errorText}>{errors.note}</Text> : null}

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
    marginBottom: 4,
  },
  inputError: { borderColor: '#FF3B30' },
  errorText: { color: '#FF3B30', fontSize: 13, marginBottom: 14 },
  textArea: { height: 100, textAlignVertical: 'top' },
});
