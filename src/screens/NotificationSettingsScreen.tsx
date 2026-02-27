// src/screens/NotificationSettingsScreen.tsx
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  Switch,
  StyleSheet,
  Alert,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { doc, onSnapshot, setDoc } from "firebase/firestore";
import { db } from "../config/firebase";
import { useAuth } from "../contexts/AuthContext";
import { scheduleDailyReminder, cancelDailyReminder } from "../utils/notifications";
import { router } from "expo-router";

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = [0, 15, 30, 45];

export default function NotificationSettingsScreen() {
  const { user } = useAuth();
  const [enabled, setEnabled] = useState(false);
  const [reminderHour, setReminderHour] = useState(8);
  const [reminderMinute, setReminderMinute] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Load current settings from Firestore
  useEffect(() => {
    if (!user) return;
    const unsub = onSnapshot(doc(db, "users", user.uid), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setEnabled(data.notificationsEnabled ?? false);
        setReminderHour(data.reminderHour ?? 8);
        setReminderMinute(data.reminderMinute ?? 0);
      }
      setLoading(false);
    });
    return unsub;
  }, [user]);

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      if (enabled) {
        await scheduleDailyReminder(reminderHour, reminderMinute);
      } else {
        await cancelDailyReminder();
      }

      await setDoc(
        doc(db, "users", user.uid),
        { notificationsEnabled: enabled, reminderHour, reminderMinute },
        { merge: true }
      );

      Alert.alert(
        "Saved",
        enabled
          ? `Daily reminder set for ${reminderHour}:${String(reminderMinute).padStart(2, "0")}`
          : "Notifications disabled"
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
      <Text style={styles.title}>Notification Settings</Text>

      {/* Master toggle */}
      <View style={styles.row}>
        <View>
          <Text style={styles.rowLabel}>Daily Reminder</Text>
          <Text style={styles.rowSub}>Get a nudge to log your weight each day</Text>
        </View>
        <Switch
          value={enabled}
          onValueChange={setEnabled}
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
              Reminder at {String(reminderHour).padStart(2, "0")}:{String(reminderMinute).padStart(2, "0")} every day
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
  content: { padding: 20, paddingTop: 30 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  title: { fontSize: 22, fontWeight: "700", marginBottom: 24, color: "#1a1a1a" },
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
