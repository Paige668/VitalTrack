// src/contexts/AuthContext.tsx
import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { User, onAuthStateChanged } from "firebase/auth";
import { auth } from "../config/firebase";
import { useRouter, useSegments, useRootNavigationState } from "expo-router";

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
    // Listen for Firebase authentication state changes
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      console.log("🔥 [AuthContext] State Changed:", currentUser ? currentUser.email : "No User");
      setUser(currentUser);
      setLoading(false);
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
