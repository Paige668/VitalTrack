// app/index.tsx
import { Redirect } from 'expo-router';
import { useAuth } from '../src/contexts/AuthContext';
import { View, ActivityIndicator } from 'react-native';

export default function Index() {
  const { user, loading } = useAuth();

  if (loading) {
    // Show a loading spinner while the auth state is being resolved
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  // The AuthContext typically handles redirects using imperative navigation,
  // but this serves as a declarative fallback for the initial render.
  return user ? <Redirect href="/(app)/dashboard" /> : <Redirect href="/(auth)/login" />;
}
