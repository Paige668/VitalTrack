// app/_layout.tsx
import { Slot } from 'expo-router';
import { AuthProvider } from '../src/contexts/AuthContext';
import { SafeAreaProvider } from 'react-native-safe-area-context';

export default function RootLayout() {
  return (
    // SafeAreaProvider handles safe area insets (notches, home indicator) across the app
    <SafeAreaProvider>
      {/* AuthProvider wraps the app to provide global authentication state */}
      <AuthProvider>
        {/* Slot renders the current matching route component */}
        <Slot />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
