// functions/src/index.ts
import * as functions from "firebase-functions/v1";
import { initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore, Timestamp } from "firebase-admin/firestore";
import { z } from "zod";
import { calculateBMI, getBMICategory, summarizeWeights, WeightSummary } from "./stats";

initializeApp();
const db = getFirestore();

const weightLogSchema = z.object({
  weight: z.number().min(20, "Weight must be at least 20 kg").max(300, "Weight must be less than 300 kg"),
  note: z.string().max(200).optional(),
  createdAt: z.any(),
});

/**
 * Rebuilds the aggregates on users/{userId} from the latest 7 logs.
 * Firestore triggers are delivered at least once and in no guaranteed
 * order, so the stats are recomputed from the logs rather than updated
 * from the event that fired. Running it twice gives the same result.
 */
async function recomputeUserStats(userId: string): Promise<WeightSummary | null> {
  const logsSnap = await db
    .collection(`users/${userId}/weight_logs`)
    .orderBy("createdAt", "desc")
    .limit(7)
    .get();

  const recentWeights = logsSnap.docs
    .map((d) => d.data().weight)
    .filter((w): w is number => typeof w === "number");

  const summary = summarizeWeights(recentWeights);
  const userRef = db.doc(`users/${userId}`);

  if (!summary) {
    // No logs left: clear the stats so the dashboard shows placeholders
    await userRef.set({
      currentWeight: FieldValue.delete(),
      weightTrend: FieldValue.delete(),
      avgWeight7d: FieldValue.delete(),
      lastUpdated: FieldValue.serverTimestamp(),
    }, { merge: true });
    return null;
  }

  await userRef.set({
    ...summary,
    lastUpdated: FieldValue.serverTimestamp(),
  }, { merge: true });
  return summary;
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
      .where("createdAt", ">=", Timestamp.fromDate(dayStart))
      .where("createdAt", "<=", Timestamp.fromDate(dayEnd))
      .limit(1)
      .get();

    if (snap.empty) return false;
  }
  return true;
}

// ─── Trigger: on new weight log ──────────────────────────────────────────────
// Validates with Zod, recomputes the 7-day stats, and fires milestone
// push notifications when thresholds are reached. BMI is derived on the
// client from currentWeight and heightCm, so it is not stored here.
export const onWeightLogCreated = functions.firestore
  .document("users/{userId}/weight_logs/{logId}")
  .onCreate(async (snapshot, context) => {
    const newData = snapshot.data();
    const userId = context.params.userId;

    // 1. Validate with Zod. The security rules already reject malformed
    // writes from the app; this catches anything written another way
    // (console, scripts) so it never ends up in the stats.
    const parseResult = weightLogSchema.safeParse(newData);
    if (!parseResult.success) {
      console.error(`Deleting invalid weight log ${snapshot.id}:`, parseResult.error.issues);
      await snapshot.ref.delete();
      return null;
    }
    const { weight: newWeight } = parseResult.data;

    try {
      // Read the profile before recomputing, so the BMI milestone can
      // compare against the weight from before this log.
      const userDoc = await db.doc(`users/${userId}`).get();
      const userData = userDoc.data() ?? {};

      // 2. Recompute 7-day stats
      const summary = await recomputeUserStats(userId);

      // 3. Total log count (for first-log milestone)
      const countSnap = await db
        .collection(`users/${userId}/weight_logs`)
        .count()
        .get();
      const totalLogs = countSnap.data().count;

      console.log(
        `Updated user ${userId}: Weight=${summary?.currentWeight}kg, ` +
        `Trend=${summary?.weightTrend}, 7d-avg=${summary?.avgWeight7d}kg, totalLogs=${totalLogs}`
      );

      // 4. Milestone push notifications, only for users who turned them on
      const pushToken: string | undefined = userData.expoPushToken;
      if (pushToken && userData.notificationsEnabled === true) {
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

// ─── Trigger: on deleted weight log ──────────────────────────────────────────
// Keeps the dashboard stats in sync when an entry is removed.
// Milestone notifications are only sent for new entries.
export const onWeightLogDeleted = functions.firestore
  .document("users/{userId}/weight_logs/{logId}")
  .onDelete(async (_snapshot, context) => {
    try {
      await recomputeUserStats(context.params.userId);
    } catch (error) {
      console.error("Error in onWeightLogDeleted:", error);
    }
    return null;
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
      const lastUpdated: Timestamp | undefined = data.lastUpdated;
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
