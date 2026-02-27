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
  uid: string;
  email: string;
  currentWeight: number;
  currentBMI: number;
  lastUpdated: Timestamp;
  weightTrend?: WeightTrend;
  avgWeight7d?: number;
  expoPushToken?: string;
  notificationsEnabled?: boolean;
  reminderHour?: number;
  reminderMinute?: number;
}
