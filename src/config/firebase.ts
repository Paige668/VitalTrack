// src/config/firebase.ts
import { initializeApp } from "firebase/app";
import { getAuth, Auth } from "firebase/auth";
import { getFirestore, Firestore } from "firebase/firestore";
// @ts-ignore
import { getReactNativePersistence, initializeAuth } from 'firebase/auth';
import ReactNativeAsyncStorage from '@react-native-async-storage/async-storage';

// Replace these values with your Firebase project configuration
// Go to Firebase Console -> Project Settings -> General -> Your apps -> Web app
const firebaseConfig = {
  apiKey: "AIzaSyBsGWHsCUerXqSrFty_6ZaePrXlQoIOiUo",
  authDomain: "vitaltrack-3c1d4.firebaseapp.com",
  projectId: "vitaltrack-3c1d4",
  storageBucket: "vitaltrack-3c1d4.firebasestorage.app",
  messagingSenderId: "320127401358",
  appId: "1:320127401358:web:05a84acdb97e1dbfbc38df"
};

// Initialize Firebase App
const app = initializeApp(firebaseConfig);

// Initialize Auth with AsyncStorage persistence for React Native
// The standard getAuth() uses in-memory persistence by default in React Native,
// which causes the user to be logged out on app reload. We fix this by using AsyncStorage.
let auth: Auth;
try {
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(ReactNativeAsyncStorage)
  });
} catch (e) {
  // If already initialized (e.g. during hot reload), use existing instance
  auth = getAuth(app);
}

// Initialize Firestore
const db: Firestore = getFirestore(app);

export { auth, db };
