// tests/firestore.rules.test.ts
// Runs against the Firestore emulator: npm run test:rules
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from "firebase/firestore";

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: "demo-vitaltrack",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

const dbAs = (uid: string) => testEnv.authenticatedContext(uid).firestore();
const anonymousDb = () => testEnv.unauthenticatedContext().firestore();

async function seed(path: string, data: Record<string, unknown>) {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), path), data);
  });
}

describe("users/{userId}", () => {
  it("lets a user read their own profile", async () => {
    await seed("users/alice", { currentWeight: 70 });
    await assertSucceeds(getDoc(doc(dbAs("alice"), "users/alice")));
  });

  it("denies reading another user's profile", async () => {
    await seed("users/alice", { currentWeight: 70 });
    await assertFails(getDoc(doc(dbAs("bob"), "users/alice")));
    await assertFails(getDoc(doc(anonymousDb(), "users/alice")));
  });

  it("allows the settings the app writes", async () => {
    const ref = doc(dbAs("alice"), "users/alice");
    await assertSucceeds(
      setDoc(ref, { heightCm: 172, notificationsEnabled: true, reminderHour: 8, reminderMinute: 30 }, { merge: true })
    );
    await assertSucceeds(setDoc(ref, { expoPushToken: "ExponentPushToken[abc]" }, { merge: true }));
  });

  it("allows settings updates next to server-computed fields", async () => {
    await seed("users/alice", { currentWeight: 70, weightTrend: "stable", avgWeight7d: 70.2 });
    await assertSucceeds(updateDoc(doc(dbAs("alice"), "users/alice"), { heightCm: 180 }));
  });

  it("allows removing the height", async () => {
    await seed("users/alice", { heightCm: 172 });
    await assertSucceeds(updateDoc(doc(dbAs("alice"), "users/alice"), { heightCm: deleteField() }));
  });

  it.each([
    ["currentWeight", 60],
    ["weightTrend", "decreasing"],
    ["avgWeight7d", 60],
    ["lastUpdated", Timestamp.now()],
    ["currentBMI", 22],
  ])("denies writing the server-computed field %s", async (field, value) => {
    await seed("users/alice", { heightCm: 172 });
    const ref = doc(dbAs("alice"), "users/alice");
    await assertFails(updateDoc(ref, { [field]: value }));
    await assertFails(setDoc(doc(dbAs("carol"), "users/carol"), { [field]: value }));
  });

  it.each([
    ["heightCm", 99],
    ["heightCm", 251],
    ["heightCm", "172"],
    ["reminderHour", 24],
    ["reminderMinute", 7.5],
    ["notificationsEnabled", "yes"],
  ])("denies an invalid %s of %s", async (field, value) => {
    await assertFails(setDoc(doc(dbAs("alice"), "users/alice"), { [field]: value }, { merge: true }));
  });

  it("denies writing another user's profile", async () => {
    await assertFails(setDoc(doc(dbAs("bob"), "users/alice"), { heightCm: 172 }, { merge: true }));
  });

  it("denies deleting the profile", async () => {
    await seed("users/alice", { heightCm: 172 });
    await assertFails(deleteDoc(doc(dbAs("alice"), "users/alice")));
  });
});

describe("users/{userId}/weight_logs", () => {
  const validLog = () => ({ weight: 72.5, note: "Morning", createdAt: serverTimestamp() });

  it("allows creating a valid log", async () => {
    const logs = collection(dbAs("alice"), "users/alice/weight_logs");
    await assertSucceeds(addDoc(logs, validLog()));
    await assertSucceeds(addDoc(logs, { weight: 72.5, createdAt: serverTimestamp() }));
  });

  it("denies creating a log for another user", async () => {
    await assertFails(addDoc(collection(dbAs("bob"), "users/alice/weight_logs"), validLog()));
  });

  it.each([19.9, 300.1, "72.5"])("denies a weight of %s", async (weight) => {
    const logs = collection(dbAs("alice"), "users/alice/weight_logs");
    await assertFails(addDoc(logs, { ...validLog(), weight }));
  });

  it("denies a note longer than 200 characters", async () => {
    const logs = collection(dbAs("alice"), "users/alice/weight_logs");
    await assertFails(addDoc(logs, { ...validLog(), note: "x".repeat(201) }));
  });

  it("denies unexpected fields", async () => {
    const logs = collection(dbAs("alice"), "users/alice/weight_logs");
    await assertFails(addDoc(logs, { ...validLog(), bmi: 22 }));
  });

  it("denies a client-chosen timestamp", async () => {
    const logs = collection(dbAs("alice"), "users/alice/weight_logs");
    await assertFails(addDoc(logs, { ...validLog(), createdAt: Timestamp.fromDate(new Date("2020-01-01")) }));
  });

  it("denies editing an existing log", async () => {
    await seed("users/alice/weight_logs/log1", { weight: 72.5, note: "", createdAt: Timestamp.now() });
    await assertFails(updateDoc(doc(dbAs("alice"), "users/alice/weight_logs/log1"), { weight: 71 }));
  });

  it("lets the owner read and delete a log", async () => {
    await seed("users/alice/weight_logs/log1", { weight: 72.5, note: "", createdAt: Timestamp.now() });
    const ref = doc(dbAs("alice"), "users/alice/weight_logs/log1");
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(deleteDoc(ref));
  });

  it("denies other users reading or deleting a log", async () => {
    await seed("users/alice/weight_logs/log1", { weight: 72.5, note: "", createdAt: Timestamp.now() });
    const ref = doc(dbAs("bob"), "users/alice/weight_logs/log1");
    await assertFails(getDoc(ref));
    await assertFails(deleteDoc(ref));
  });

  it("denies access to other subcollections", async () => {
    await assertFails(setDoc(doc(dbAs("alice"), "users/alice/notes/n1"), { text: "hi" }));
  });
});
