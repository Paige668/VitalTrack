// src/screens/DashboardScreen.tsx
import React, { useEffect, useState, useMemo, useCallback } from "react";
import { View, Text, FlatList, Button, StyleSheet, ActivityIndicator, TouchableOpacity, Dimensions, Alert } from "react-native";
import { useAuth } from "../contexts/AuthContext";
import { db, auth } from "../config/firebase";
import { collection, query, orderBy, onSnapshot, limit, doc, deleteDoc } from "firebase/firestore";
import { signOut } from "firebase/auth";
import { WeightLog, UserProfile, WeightTrend } from "../types";
import { calculateBMI, getBMICategory, BMICategory } from "../utils/bmi";
import { cancelReminders } from "../utils/notifications";
import { useReminderSchedule } from "../hooks/useReminderSchedule";
import { router } from "expo-router";
import { LineChart } from "react-native-chart-kit";

export default function DashboardScreen() {
  const { user } = useAuth();
  const [logs, setLogs] = useState<WeightLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  // Derive chart data from logs using useMemo to avoid recomputing on every render
  const chartData = useMemo(() => {
    if (logs.length === 0) return null;
    const chartSourceData = logs.slice(0, 7);
    const reversedData = [...chartSourceData].reverse();
    const labels = reversedData.map((log) => {
      if (!log.createdAt?.toDate) return "";
      const date = log.createdAt.toDate();
      return `${date.getMonth() + 1}/${date.getDate()}`;
    });
    const dataPoints = reversedData.map((log) => log.weight);
    return { labels, datasets: [{ data: dataPoints }] };
  }, [logs]);

  const heightCm = userProfile?.heightCm;
  const currentWeight = userProfile?.currentWeight;
  const bmi = heightCm && currentWeight !== undefined ? calculateBMI(currentWeight, heightCm) : null;

  // Whether the newest entry is from today. An entry that was just added has
  // no server timestamp yet, so it counts as today.
  const loggedToday = useMemo(() => {
    if (logs.length === 0) return false;
    const createdAt = logs[0].createdAt?.toDate?.() ?? new Date();
    return createdAt.toDateString() === new Date().toDateString();
  }, [logs]);

  useReminderSchedule(userProfile, loggedToday, !loading);

  const handleSignOut = useCallback(async () => {
    try {
      await signOut(auth);
      // Scheduled reminders belong to the device, not the account
      await cancelReminders();
    } catch (error) {
      console.error("Sign Out Error:", error);
    }
  }, []);

  const handleDeleteLog = useCallback((logId: string) => {
    if (!user) return;
    Alert.alert(
      "Delete Entry",
      "Are you sure you want to delete this weight log?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              const logDocRef = doc(db, "users", user.uid, "weight_logs", logId);
              await deleteDoc(logDocRef);
              Alert.alert("Success", "Entry deleted");
            } catch (error: any) {
              console.error("Delete Error:", error);
              Alert.alert("Error", "Could not delete entry");
            }
          },
        },
      ]
    );
  }, [user]);

  useEffect(() => {
    if (!user) return;

    // 1. Real-time listener for user profile (height, trend, 7d-avg)
    const userDocRef = doc(db, "users", user.uid);
    const userUnsub = onSnapshot(userDocRef, (docSnap) => {
      if (docSnap.exists()) {
        setUserProfile(docSnap.data() as UserProfile);
      }
    });

    // 2. Real-time listener for weight history logs (latest 20)
    const logsColRef = collection(db, "users", user.uid, "weight_logs");
    const q = query(logsColRef, orderBy("createdAt", "desc"), limit(20));

    const logsUnsub = onSnapshot(q, (snapshot) => {
      const logData: WeightLog[] = snapshot.docs.map((d) => ({
        id: d.id,
        weight: d.data().weight,
        note: d.data().note,
        createdAt: d.data().createdAt,
      }));
      setLogs(logData);
      setLoading(false);
    }, (error) => {
      console.error("Snapshot Error:", error);
      setLoading(false);
    });

    return () => {
      userUnsub();
      logsUnsub();
    };
  }, [user]);

  const renderItem = useCallback(({ item }: { item: WeightLog }) => (
    <TouchableOpacity
      onLongPress={() => handleDeleteLog(item.id)}
      activeOpacity={0.7}
    >
      <View style={styles.card}>
        <Text style={styles.weight}>{item.weight} kg</Text>
        {item.note ? <Text style={styles.note}>{item.note}</Text> : null}
        <Text style={styles.date}>
          {item.createdAt?.toDate ? item.createdAt.toDate().toLocaleDateString() : "Just now"}
        </Text>
      </View>
    </TouchableOpacity>
  ), [handleDeleteLog]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header Section */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Text style={styles.greeting}>Hello, {user?.email}</Text>
          <View style={styles.headerActions}>
            <TouchableOpacity
              onPress={() => router.push("/settings")}
              style={styles.iconButton}
            >
              <Text style={styles.iconButtonText}>⚙️</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleSignOut} style={styles.logoutButton}>
              <Text style={styles.logoutText}>Sign Out</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* User Stats: Weight, BMI, Trend */}
        <View style={styles.stats}>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Current Weight</Text>
            <Text style={styles.statValue}>{currentWeight ?? "--"} kg</Text>
          </View>
          {heightCm ? (
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Current BMI</Text>
              <Text style={[styles.statValue, bmi !== null && { color: BMI_COLORS[getBMICategory(bmi)] }]}>
                {bmi ?? "--"}
              </Text>
            </View>
          ) : (
            <TouchableOpacity style={styles.statBox} onPress={() => router.push("/settings")}>
              <Text style={styles.statLabel}>Current BMI</Text>
              <Text style={styles.statHint}>Add your height to see BMI</Text>
            </TouchableOpacity>
          )}
          {userProfile?.weightTrend && (
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>7-Day Trend</Text>
              <Text style={[styles.statValue, { color: getTrendColor(userProfile.weightTrend) }]}>
                {getTrendLabel(userProfile.weightTrend)}
              </Text>
            </View>
          )}
        </View>
        {userProfile?.avgWeight7d !== undefined && (
          <Text style={styles.avgText}>7-day avg: {userProfile.avgWeight7d} kg</Text>
        )}
      </View>

      <FlatList
        data={logs}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <>
            {/* Chart Section */}
            {chartData && chartData.labels.length > 1 && (
              <View style={styles.chartContainer}>
                <Text style={styles.sectionTitle}>Trend (Last 7 Days)</Text>
                <LineChart
                  data={chartData}
                  width={Dimensions.get("window").width - 40} // Screen width minus padding
                  height={220}
                  yAxisSuffix="kg"
                  chartConfig={{
                    backgroundColor: "#fff",
                    backgroundGradientFrom: "#fff",
                    backgroundGradientTo: "#fff",
                    decimalPlaces: 1,
                    color: (opacity = 1) => `rgba(0, 122, 255, ${opacity})`, // Blue line
                    labelColor: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
                    style: { borderRadius: 16 },
                    propsForDots: {
                      r: "4",
                      strokeWidth: "2",
                      stroke: "#007AFF"
                    }
                  }}
                  bezier // Curved line
                  style={{
                    marginVertical: 8,
                    borderRadius: 16
                  }}
                />
              </View>
            )}
            <Text style={styles.sectionTitle}>History</Text>
            <Text style={styles.helperText}>Long press an item to delete</Text>
          </>
        }
        ListEmptyComponent={<Text style={styles.emptyText}>No logs yet. Add your first weight!</Text>}
      />

      {/* Floating Action Button for Adding New Entry */}
      <View style={styles.fabContainer}>
        <Button title="+ Add Weight" onPress={() => router.push("/add-weight")} />
      </View>
    </View>
  );
}

const BMI_COLORS: Record<BMICategory, string> = {
  underweight: "#FFA500",
  normal: "#4CAF50",
  overweight: "#FFC107",
  obese: "#F44336",
};

const getTrendColor = (trend: WeightTrend) => {
  if (trend === "increasing") return "#F44336";
  if (trend === "decreasing") return "#4CAF50";
  return "#888";
};

const getTrendLabel = (trend: WeightTrend) => {
  if (trend === "increasing") return "↑ Rising";
  if (trend === "decreasing") return "↓ Falling";
  return "→ Stable";
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: "#f5f5f5" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: { marginBottom: 10, marginTop: 40 },
  headerTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 15 },
  greeting: { fontSize: 18, fontWeight: "bold", maxWidth: "55%" },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  iconButton: { padding: 8, backgroundColor: "#fff", borderRadius: 8, elevation: 1 },
  iconButtonText: { fontSize: 16 },
  logoutButton: { padding: 8, backgroundColor: "#FF3B30", borderRadius: 5 },
  logoutText: { color: "#fff", fontWeight: "600", fontSize: 12 },
  stats: { flexDirection: "row", justifyContent: "space-between", marginBottom: 8, gap: 8 },
  statBox: { backgroundColor: "#fff", padding: 12, borderRadius: 10, flex: 1, alignItems: "center", elevation: 2 },
  statLabel: { fontSize: 12, color: "#666" },
  statValue: { fontSize: 20, fontWeight: "bold", marginTop: 4 },
  statHint: { fontSize: 12, color: "#007AFF", marginTop: 6, textAlign: "center" },
  avgText: { fontSize: 13, color: "#888", textAlign: "center", marginBottom: 12 },
  sectionTitle: { fontSize: 18, fontWeight: "600", marginBottom: 5, marginTop: 10 },
  helperText: { fontSize: 12, color: "#999", marginBottom: 10, fontStyle: "italic" },
  list: { paddingBottom: 80 },
  card: { backgroundColor: "#fff", padding: 15, borderRadius: 8, marginBottom: 10, elevation: 1 },
  weight: { fontSize: 18, fontWeight: "bold" },
  note: { fontSize: 14, color: "#555", marginTop: 5 },
  date: { fontSize: 12, color: "#999", marginTop: 5, textAlign: "right" },
  emptyText: { textAlign: "center", color: "#999", marginTop: 20 },
  fabContainer: { position: "absolute", bottom: 40, right: 20, left: 20 },
  chartContainer: { marginBottom: 20, alignItems: "center" },
});
