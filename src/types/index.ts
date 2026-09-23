// src/types/index.ts
import { Timestamp } from "firebase/firestore";

export interface WeightLog {
  id: string;
  weight: number;
  note: string;
  createdAt: Timestamp;
}

export type WeightTrend = "increasing" | "decreasing" | "stable";

export interface UserProfile {
  // Written by the client
  heightCm?: number;
  expoPushToken?: string;
  notificationsEnabled?: boolean;
  reminderHour?: number;
  reminderMinute?: number;

  // Written by Cloud Functions; absent until the first log exists
  currentWeight?: number;
  weightTrend?: WeightTrend;
  avgWeight7d?: number;
  lastUpdated?: Timestamp;
}
