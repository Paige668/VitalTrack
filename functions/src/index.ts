// functions/src/index.ts
import * as functions from "firebase-functions/v1";
import * as admin from "firebase-admin";
import { z } from "zod";
import { calculateBMI, getBMICategory } from "./stats";

admin.initializeApp();
const db = admin.firestore();

type WeightTrend = "increasing" | "decreasing" | "stable";

const weightLogSchema = z.object({
  weight: z.number().min(20, "Weight must be at least 20 kg").max(300, "Weight must be less than 300 kg"),
  note: z.string().max(200).optional(),
  createdAt: z.any(),
});

function calcTrend(weights: number[]): WeightTrend {
  if (weights.length < 2) return "stable";
  const delta = weights[0] - weights[weights.length - 1];
  if (delta > 0.5) return "increasing";
  if (delta < -0.5) return "decreasing";
  return "stable";
}

/**
 * Sends a push notification via the Expo Push API.
 */
async function sendExpoPush(token: string, title: string, body: string): Promise<void> {
  const message = { to: token, sound: "default", title, body };
  const res = await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(message),
  });
  const json = await res.json() as { data?: { status: string } };
  if (json.data?.status !== "ok") {
    console.warn("Expo Push API response:", JSON.stringify(json));
  }
}

/**
 * Checks if the user has logged weight on each of the last N consecutive calendar days.
 */
async function checkStreak(userId: string, days: number): Promise<boolean> {
  const now = new Date();
  for (let i = 1; i <= days; i++) {
    const dayStart = new Date(now);
    dayStart.setDate(now.getDate() - i);
    dayStart.setHours(0, 0, 0, 0);

    const dayEnd = new Date(dayStart);
    dayEnd.setHours(23, 59, 59, 999);

    const snap = await db
      .collection(`users/${userId}/weight_logs`)
      .where("createdAt", ">=", admin.firestore.Timestamp.fromDate(dayStart))
      .where("createdAt", "<=", admin.firestore.Timestamp.fromDate(dayEnd))
      .limit(1)
      .get();

    if (snap.empty) return false;
  }
  return true;
}

// ─── Trigger: on new weight log ──────────────────────────────────────────────
// Validates with Zod, runs 7-day trend analysis, and fires milestone
// push notifications when thresholds are reached. BMI is derived on the
// client from currentWeight and heightCm, so it is not stored here.
export const onWeightLogCreated = functions.firestore
  .document("users/{userId}/weight_logs/{logId}")
  .onCreate(async (snapshot, context) => {
    const newData = snapshot.data();
    const userId = context.params.userId;

    // 1. Validate with Zod
    const parseResult = weightLogSchema.safeParse(newData);
    if (!parseResult.success) {
      console.error("Invalid weight log data:", parseResult.error.flatten());
      return null;
    }
    const { weight: newWeight } = parseResult.data;

    try {
      const userRef = db.doc(`users/${userId}`);
      const userDoc = await userRef.get();
      const userData = userDoc.data() ?? {};

      // 2. 7-day trend analysis
      const logsSnap = await db
        .collection(`users/${userId}/weight_logs`)
        .orderBy("createdAt", "desc")
        .limit(7)
        .get();

      const recentWeights = logsSnap.docs
        .map((d) => d.data().weight as number)
        .filter((w) => typeof w === "number");

      const trend: WeightTrend = calcTrend(recentWeights);
      const avgWeight7d = parseFloat(
        (recentWeights.reduce((sum, w) => sum + w, 0) / recentWeights.length).toFixed(2)
      );

      // 3. Total log count (for first-log milestone)
      const countSnap = await db
        .collection(`users/${userId}/weight_logs`)
        .count()
        .get();
      const totalLogs = countSnap.data().count;

      // 4. Persist aggregates
      await userRef.set({
        currentWeight: newWeight,
        weightTrend: trend,
        avgWeight7d,
        lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
      }, { merge: true });

      console.log(
        `Updated user ${userId}: Weight=${newWeight}kg, ` +
        `Trend=${trend}, 7d-avg=${avgWeight7d}kg, totalLogs=${totalLogs}`
      );

      // 5. Milestone push notifications
      const pushToken: string | undefined = userData.expoPushToken;
      if (pushToken) {
        if (totalLogs === 1) {
          await sendExpoPush(pushToken, "Welcome to VitalTrack! 🎉", "First log recorded. Your health journey starts now!");
        } else if (totalLogs % 7 === 0) {
          const hasStreak = await checkStreak(userId, 7);
          if (hasStreak) {
            await sendExpoPush(pushToken, "7-Day Streak! 🔥", `You've logged your weight every day for ${totalLogs >= 14 ? totalLogs / 7 : 1} week(s). Keep it up!`);
          }
        }

        // Milestone: BMI just entered the Normal range
        const heightCm: number | undefined = userData.heightCm;
        const prevWeight: number | undefined = userData.currentWeight;
        if (heightCm && prevWeight !== undefined) {
          const prevBMI = calculateBMI(prevWeight, heightCm);
          const newBMI = calculateBMI(newWeight, heightCm);
          if (getBMICategory(prevBMI) !== "normal" && getBMICategory(newBMI) === "normal") {
            await sendExpoPush(pushToken, "Healthy BMI Achieved! 💚", `Your BMI is now ${newBMI} — right in the normal range!`);
          }
        }
      }

      return null;
    } catch (error) {
      console.error("Error in onWeightLogCreated:", error);
      return null;
    }
  });

// ─── Scheduled: daily reminder at 08:00 UTC ──────────────────────────────────
// Queries all users with notifications enabled who haven't logged today,
// and sends a reminder via Expo Push API.
export const sendDailyReminders = functions.pubsub
  .schedule("0 8 * * *")
  .timeZone("UTC")
  .onRun(async () => {
    const todayStart = new Date();
    todayStart.setUTCHours(0, 0, 0, 0);

    const usersSnap = await db
      .collection("users")
      .where("notificationsEnabled", "==", true)
      .get();

    const tasks = usersSnap.docs.map(async (userDoc) => {
      const data = userDoc.data();
      const token: string | undefined = data.expoPushToken;
      if (!token) return;

      // Skip users who already logged today
      const lastUpdated: admin.firestore.Timestamp | undefined = data.lastUpdated;
      if (lastUpdated && lastUpdated.toDate() >= todayStart) return;

      await sendExpoPush(token, "VitalTrack Reminder", "Don't forget to log your weight today! 📊");
    });

    await Promise.allSettled(tasks);
    console.log(`Daily reminders sent to eligible users (${usersSnap.size} checked)`);
    return null;
  });

// HTTP function to verify that functions are deployed and running
export const helloWorld = functions.https.onRequest((request, response) => {
  response.send("VitalTrack Functions are alive!");
});
