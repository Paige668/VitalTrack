// src/screens/DashboardScreen.tsx
import React, { useEffect, useState } from "react";
import { View, Text, FlatList, Button, StyleSheet, ActivityIndicator, TouchableOpacity, Dimensions, Alert } from "react-native";
import { useAuth } from "../contexts/AuthContext";
import { db, auth } from "../config/firebase";
import { collection, query, orderBy, onSnapshot, limit, Timestamp, doc, deleteDoc } from "firebase/firestore";
import { signOut } from "firebase/auth";
import { WeightLog, UserProfile } from "../types";
import { router } from "expo-router";
import { LineChart } from "react-native-chart-kit";

export default function DashboardScreen() {
  const { user } = useAuth();
  const [logs, setLogs] = useState<WeightLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [chartData, setChartData] = useState<{ labels: string[], datasets: { data: number[] }[] } | null>(null);

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      // AuthContext will automatically redirect to Login screen
    } catch (error) {
      console.error("Sign Out Error:", error);
    }
  };

  const handleDeleteLog = (logId: string) => {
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
              // Delete the document from Firestore
              const logDocRef = doc(db, "users", user.uid, "weight_logs", logId);
              await deleteDoc(logDocRef);
              Alert.alert("Success", "Entry deleted");
            } catch (error: any) {
              console.error("Delete Error:", error);
              Alert.alert("Error", "Could not delete entry");
            }
          }
        }
      ]
    );
  };

  useEffect(() => {
    if (!user) return;

    // 1. Real-time listener for user profile updates
    const userDocRef = doc(db, "users", user.uid);
    const userUnsub = onSnapshot(userDocRef, (docSnap) => {
      if (docSnap.exists()) {
        setUserProfile(docSnap.data() as UserProfile);
      }
    });

    // 2. Real-time listener for weight history logs
    const logsColRef = collection(db, "users", user.uid, "weight_logs");
    
    // Construct query to get the latest 20 entries
    const q = query(logsColRef, orderBy("createdAt", "desc"), limit(20)); // Limit to 20 for history list

    const logsUnsub = onSnapshot(q, (snapshot) => {
      const logData: WeightLog[] = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        logData.push({ 
          id: doc.id, 
          weight: data.weight,
          note: data.note,
          createdAt: data.createdAt 
        } as WeightLog);
      });
      setLogs(logData);
      
      // Process data for chart (needs to be in chronological order: oldest -> newest)
      // Only chart the latest 7-10 entries to avoid overcrowding
      if (logData.length > 0) {
        // Take a slice for the chart (e.g., last 7 entries)
        const chartSourceData = logData.slice(0, 7);
        const reversedData = [...chartSourceData].reverse();
        
        const labels = reversedData.map(log => {
          if (!log.createdAt?.toDate) return "";
          const date = log.createdAt.toDate();
          return `${date.getMonth() + 1}/${date.getDate()}`;
        });
        const dataPoints = reversedData.map(log => log.weight);
        
        setChartData({
          labels,
          datasets: [{ data: dataPoints }]
        });
      } else {
        setChartData(null);
      }

      setLoading(false);
    }, (error) => {
      console.error("Snapshot Error:", error);
      setLoading(false);
    });

    // Cleanup listeners on unmount
    return () => {
      userUnsub();
      logsUnsub();
    };
  }, [user]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const renderItem = ({ item }: { item: WeightLog }) => (
    <TouchableOpacity 
      onLongPress={() => handleDeleteLog(item.id)}
      activeOpacity={0.7}
    >
      <View style={styles.card}>
        <Text style={styles.weight}>{item.weight} kg</Text>
        {item.note ? <Text style={styles.note}>{item.note}</Text> : null}
        <Text style={styles.date}>
          {item.createdAt?.toDate ? item.createdAt.toDate().toLocaleDateString() : 'Just now'}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      {/* Header Section with User Greeting & Sign Out */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Text style={styles.greeting}>Hello, {user?.email}</Text>
          <TouchableOpacity onPress={handleSignOut} style={styles.logoutButton}>
            <Text style={styles.logoutText}>Sign Out</Text>
          </TouchableOpacity>
        </View>

        {/* User Stats: Current Weight & BMI */}
        {userProfile && (
          <View style={styles.stats}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Current Weight</Text>
              <Text style={styles.statValue}>{userProfile.currentWeight || '--'} kg</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Current BMI</Text>
              <Text style={[styles.statValue, { color: getBMIColor(userProfile.currentBMI || 0) }]}>
                {userProfile.currentBMI || '--'}
              </Text>
            </View>
          </View>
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

// Helper function to determine BMI color coding
const getBMIColor = (bmi: number) => {
  if (bmi === 0) return "#000";
  if (bmi < 18.5) return "#FFA500"; // Underweight
  if (bmi < 25) return "#4CAF50";   // Normal
  if (bmi < 30) return "#FFC107";   // Overweight
  return "#F44336";                 // Obese
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: "#f5f5f5" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: { marginBottom: 10, marginTop: 40 }, // Reduced margin since chart is below
  headerTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 15 },
  greeting: { fontSize: 18, fontWeight: "bold", maxWidth: '70%' },
  logoutButton: { padding: 8, backgroundColor: "#FF3B30", borderRadius: 5 },
  logoutText: { color: "#fff", fontWeight: "600", fontSize: 12 },
  stats: { flexDirection: "row", justifyContent: "space-between", marginBottom: 20 },
  statBox: { backgroundColor: "#fff", padding: 15, borderRadius: 10, flex: 0.48, alignItems: "center", elevation: 2 },
  statLabel: { fontSize: 14, color: "#666" },
  statValue: { fontSize: 22, fontWeight: "bold", marginTop: 5 },
  sectionTitle: { fontSize: 18, fontWeight: "600", marginBottom: 5, marginTop: 10 },
  helperText: { fontSize: 12, color: "#999", marginBottom: 10, fontStyle: 'italic' },
  list: { paddingBottom: 80 },
  card: { backgroundColor: "#fff", padding: 15, borderRadius: 8, marginBottom: 10, elevation: 1 },
  weight: { fontSize: 18, fontWeight: "bold" },
  note: { fontSize: 14, color: "#555", marginTop: 5 },
  date: { fontSize: 12, color: "#999", marginTop: 5, textAlign: "right" },
  emptyText: { textAlign: "center", color: "#999", marginTop: 20 },
  fabContainer: { position: "absolute", bottom: 40, right: 20, left: 20 },
  chartContainer: { marginBottom: 20, alignItems: 'center' }
});
