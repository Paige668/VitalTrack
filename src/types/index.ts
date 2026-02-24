// src/types/index.ts
import { Timestamp } from "firebase/firestore";

export interface WeightLog {
  id: string;
  weight: number;
  note: string;
  createdAt: Timestamp;
}

export interface UserProfile {
  uid: string;
  email: string;
  currentWeight: number;
  currentBMI: number;
  lastUpdated: Timestamp;
}
