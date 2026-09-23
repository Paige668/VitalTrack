// src/contexts/AuthContext.tsx
import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { User, onAuthStateChanged } from "firebase/auth";
import { auth, db } from "../config/firebase";
import { doc, setDoc } from "firebase/firestore";
import { useRouter, useSegments, useRootNavigationState } from "expo-router";
import { getPushTokenIfPermitted } from "../utils/notifications";

interface AuthContextType {
  user: User | null;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const segments = useSegments();
  const navigationState = useRootNavigationState();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      console.log("🔥 [AuthContext] State Changed:", currentUser ? currentUser.email : "No User");
      setUser(currentUser);
      setLoading(false);

      // Refresh the push token on sign-in, but only if permission was already
      // granted. The prompt is shown when the user turns reminders on.
      if (currentUser) {
        const token = await getPushTokenIfPermitted();
        if (token) {
          await setDoc(
            doc(db, "users", currentUser.uid),
            { expoPushToken: token },
            { merge: true }
          );
        }
      }
    });

    return () => unsubscribe();
  }, []);

  // Protected Route Logic
  useEffect(() => {
    if (loading) return;
    if (!navigationState?.key) return; // Wait for navigation system to be ready

    const inAuthGroup = segments[0] === "(auth)";

    // If user is authenticated but on the login screen -> Redirect to Dashboard
    if (user && inAuthGroup) {
      console.log("🔀 [AuthContext] Redirecting to Dashboard...");
      router.replace("/(app)/dashboard");
    } 
    // If user is NOT authenticated but trying to access protected screens -> Redirect to Login
    else if (!user && !inAuthGroup) {
      console.log("🔀 [AuthContext] Redirecting to Login...");
      router.replace("/(auth)/login");
    }
  }, [user, loading, segments, navigationState?.key]);

  return (
    <AuthContext.Provider value={{ user, loading }}>
      {!loading && children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
