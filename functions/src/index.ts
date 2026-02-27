// functions/src/index.ts
import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import { z } from "zod";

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
  // weights are in desc order (newest first), so weights[0] is newest
  const newest = weights[0];
  const oldest = weights[weights.length - 1];
  const delta = newest - oldest;
  if (delta > 0.5) return "increasing";
  if (delta < -0.5) return "decreasing";
  return "stable";
}

// Trigger: When a new weight log is created
// Validates input with Zod, calculates BMI, and runs 7-day trend analysis
export const onWeightLogCreated = functions.firestore
  .document("users/{userId}/weight_logs/{logId}")
  .onCreate(async (snapshot, context) => {
    const newData = snapshot.data();
    const userId = context.params.userId;

    // 1. Validate incoming data with Zod
    const parseResult = weightLogSchema.safeParse(newData);
    if (!parseResult.success) {
      console.error("Invalid weight log data:", parseResult.error.flatten());
      return null;
    }
    const { weight: newWeight } = parseResult.data;

    try {
      // 2. Get user profile to find height
      const userRef = db.doc(`users/${userId}`);
      const userDoc = await userRef.get();
      // Default height 1.75m if not set (users would set this on profile setup)
      const heightM: number = userDoc.data()?.height ?? 1.75;

      // 3. Calculate BMI: weight (kg) / [height (m)]²
      const roundedBMI = parseFloat((newWeight / (heightM * heightM)).toFixed(2));

      // 4. 7-day trend analysis: fetch the latest 7 logs (including current one)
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

      // 5. Update user profile with all computed aggregates (denormalization)
      await userRef.set({
        currentWeight: newWeight,
        currentBMI: roundedBMI,
        weightTrend: trend,
        avgWeight7d,
        lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
      }, { merge: true });

      console.log(
        `Updated user ${userId}: Weight=${newWeight}kg, BMI=${roundedBMI}, ` +
        `Trend=${trend}, 7d-avg=${avgWeight7d}kg`
      );
      return null;
    } catch (error) {
      console.error("Error updating user profile:", error);
      return null;
    }
  });

// HTTP function to verify that functions are deployed and running
export const helloWorld = functions.https.onRequest((request, response) => {
  response.send("VitalTrack Functions are alive!");
});
