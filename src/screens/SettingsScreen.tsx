// src/screens/SettingsScreen.tsx
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  Switch,
  StyleSheet,
  Alert,
  Linking,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { deleteField, doc, getDoc, setDoc } from "firebase/firestore";
import { z } from "zod";
import { db } from "../config/firebase";
import { useAuth } from "../contexts/AuthContext";
import { getPushTokenIfPermitted, requestNotificationPermission } from "../utils/notifications";
import { parseDecimalInput } from "../utils/number";
import { router } from "expo-router";

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = [0, 15, 30, 45];

const formatTime = (hour: number, minute: number) =>
  `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;

const heightSchema = z
  .number({ error: "Height must be a valid number" })
  .min(100, "Height must be at least 100 cm")
  .max(250, "Height must be at most 250 cm");

export default function SettingsScreen() {
  const { user } = useAuth();
  const [height, setHeight] = useState("");
  const [heightError, setHeightError] = useState<string>();
  const [enabled, setEnabled] = useState(false);
  const [reminderHour, setReminderHour] = useState(8);
  const [reminderMinute, setReminderMinute] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Read once rather than subscribe: a live listener would overwrite the
  // form whenever a Cloud Function updates the same document.
  useEffect(() => {
    if (!user) return;
    getDoc(doc(db, "users", user.uid))
      .then((snap) => {
        const data = snap.data();
        if (!data) return;
        setHeight(data.heightCm ? String(data.heightCm) : "");
        setEnabled(data.notificationsEnabled ?? false);
        setReminderHour(data.reminderHour ?? 8);
        setReminderMinute(data.reminderMinute ?? 0);
      })
      .catch((error) => console.error("Failed to load settings:", error))
      .finally(() => setLoading(false));
  }, [user]);

  // The system prompt can only be shown once. After a denial, point the user
  // to the device settings instead of silently leaving reminders off.
  const ensurePermission = async () => {
    if (await requestNotificationPermission()) return true;
    Alert.alert(
      "Notifications are turned off",
      "To get reminders, allow notifications for VitalTrack in your device settings.",
      [
        { text: "Not now", style: "cancel" },
        { text: "Open Settings", onPress: () => Linking.openSettings() },
      ]
    );
    return false;
  };

  const handleToggle = async (value: boolean) => {
    setEnabled(value && (await ensurePermission()));
  };

  const handleSave = async () => {
    if (!user) return;

    // Height is optional; an empty field removes it and hides the BMI.
    let heightCm: number | undefined;
    if (height.trim() !== "") {
      const parsed = heightSchema.safeParse(parseDecimalInput(height));
      if (!parsed.success) {
        setHeightError(parsed.error.issues[0].message);
        return;
      }
      heightCm = parsed.data;
    }

    // Permission can be revoked in the system settings at any time
    if (enabled && !(await ensurePermission())) {
      setEnabled(false);
      return;
    }

    setSaving(true);
    try {
      // The reminders themselves are scheduled by the dashboard
      // (useReminderSchedule), which also knows whether today is logged.
      const expoPushToken = enabled ? await getPushTokenIfPermitted() : null;
      await setDoc(
        doc(db, "users", user.uid),
        {
          heightCm: heightCm ?? deleteField(),
          notificationsEnabled: enabled,
          reminderHour,
          reminderMinute,
          ...(expoPushToken && { expoPushToken }),
        },
        { merge: true }
      );

      Alert.alert(
        "Saved",
        enabled
          ? `Reminder set for ${formatTime(reminderHour, reminderMinute)} on days you haven't logged yet`
          : "Settings saved"
      );
      router.back();
    } catch (error: any) {
      Alert.alert("Error", error.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.sectionTitle}>Profile</Text>
      <View style={styles.card}>
        <Text style={styles.rowLabel}>Height (cm)</Text>
        <Text style={styles.rowSub}>Used to calculate your BMI</Text>
        <TextInput
          placeholder="e.g. 172"
          keyboardType="numeric"
          value={height}
          onChangeText={(v) => { setHeight(v); setHeightError(undefined); }}
          style={[styles.input, heightError ? styles.inputError : null]}
        />
        {heightError ? <Text style={styles.errorText}>{heightError}</Text> : null}
      </View>

      <Text style={styles.sectionTitle}>Reminders</Text>
      {/* Master toggle */}
      <View style={styles.row}>
        <View>
          <Text style={styles.rowLabel}>Daily Reminder</Text>
          <Text style={styles.rowSub}>A nudge on days you haven't logged yet</Text>
        </View>
        <Switch
          value={enabled}
          onValueChange={handleToggle}
          trackColor={{ true: "#007AFF" }}
        />
      </View>

      {/* Time picker — only visible when enabled */}
      {enabled && (
        <View style={styles.pickerSection}>
          <Text style={styles.pickerLabel}>Reminder Time</Text>

          <Text style={styles.pickerSub}>Hour</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scroll}>
            {HOURS.map((h) => (
              <TouchableOpacity
                key={h}
                style={[styles.chip, reminderHour === h && styles.chipActive]}
                onPress={() => setReminderHour(h)}
              >
                <Text style={[styles.chipText, reminderHour === h && styles.chipTextActive]}>
                  {String(h).padStart(2, "0")}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <Text style={styles.pickerSub}>Minute</Text>
          <View style={styles.minuteRow}>
            {MINUTES.map((m) => (
              <TouchableOpacity
                key={m}
                style={[styles.chip, reminderMinute === m && styles.chipActive]}
                onPress={() => setReminderMinute(m)}
              >
                <Text style={[styles.chipText, reminderMinute === m && styles.chipTextActive]}>
                  :{String(m).padStart(2, "0")}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.previewBox}>
            <Text style={styles.previewText}>
              Reminder at {formatTime(reminderHour, reminderMinute)} unless you've already logged
            </Text>
          </View>
        </View>
      )}

      <TouchableOpacity
        style={[styles.saveButton, saving && styles.saveButtonDisabled]}
        onPress={handleSave}
        disabled={saving}
      >
        <Text style={styles.saveButtonText}>{saving ? "Saving..." : "Save Settings"}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f5f5f5" },
  content: { padding: 20 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  sectionTitle: { fontSize: 13, fontWeight: "600", color: "#888", textTransform: "uppercase", marginBottom: 8, marginLeft: 4 },
  card: {
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 12,
    marginBottom: 24,
    elevation: 1,
  },
  input: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginTop: 12,
  },
  inputError: { borderColor: "#FF3B30" },
  errorText: { color: "#FF3B30", fontSize: 13, marginTop: 6 },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    elevation: 1,
  },
  rowLabel: { fontSize: 16, fontWeight: "600", color: "#1a1a1a" },
  rowSub: { fontSize: 13, color: "#888", marginTop: 2 },
  pickerSection: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    elevation: 1,
  },
  pickerLabel: { fontSize: 16, fontWeight: "600", marginBottom: 12, color: "#1a1a1a" },
  pickerSub: { fontSize: 13, color: "#888", marginBottom: 8, marginTop: 8 },
  scroll: { flexGrow: 0, marginBottom: 4 },
  minuteRow: { flexDirection: "row", gap: 8, marginBottom: 4 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#f0f0f0",
    marginRight: 8,
  },
  chipActive: { backgroundColor: "#007AFF" },
  chipText: { fontSize: 14, color: "#555", fontWeight: "500" },
  chipTextActive: { color: "#fff" },
  previewBox: {
    marginTop: 14,
    backgroundColor: "#EFF6FF",
    borderRadius: 8,
    padding: 12,
    alignItems: "center",
  },
  previewText: { fontSize: 15, fontWeight: "600", color: "#007AFF" },
  saveButton: {
    backgroundColor: "#007AFF",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 8,
  },
  saveButtonDisabled: { opacity: 0.6 },
  saveButtonText: { color: "#fff", fontSize: 16, fontWeight: "700" },
});
