// functions/src/index.ts
import * as functions from "firebase-functions";
import * as admin from "firebase-admin";

admin.initializeApp();
const db = admin.firestore();

// Trigger: When a new weight log is created
// This function automatically calculates the user's BMI and updates their profile
export const onWeightLogCreated = functions.firestore
  .document("users/{userId}/weight_logs/{logId}")
  .onCreate(async (snapshot, context) => {
    const newData = snapshot.data();
    const userId = context.params.userId;
    const newWeight = newData.weight;

    if (!newWeight) {
      console.log("No weight provided");
      return null;
    }

    try {
      // 1. Get user profile to find height (or set a default)
      const userRef = db.doc(`users/${userId}`);
      const userDoc = await userRef.get();
      
      // Default height 1.75m if not set (In a real app, users would set this on signup)
      const heightM = userDoc.data()?.height || 1.75; 

      // 2. Calculate BMI (Body Mass Index)
      // Formula: weight (kg) / [height (m)]^2
      const bmi = newWeight / (heightM * heightM);
      const roundedBMI = parseFloat(bmi.toFixed(2));

      // 3. Update User Profile with new aggregates
      // This is a common NoSQL pattern: denormalization for faster reads on the client
      await userRef.set({
        currentWeight: newWeight,
        currentBMI: roundedBMI,
        lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
      }, { merge: true });

      console.log(`Updated user ${userId}: Weight ${newWeight}kg, BMI ${roundedBMI}`);
      return null;
    } catch (error) {
      console.error("Error updating user profile:", error);
      return null;
    }
  });

// Optional: HTTP function to verify that functions are deployed and running
export const helloWorld = functions.https.onRequest((request, response) => {
  response.send("VitalTrack Functions are alive!");
});
