import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { colors } from '@/components/ui';
import { AccountProvider } from '@/lib/account';
import { AuthProvider, useAuth } from '@/lib/auth';

function RootNavigator() {
  const { session, loading } = useAuth();
  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }
  const signedIn = !!session;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="index" />
        <Stack.Screen name="setup" />
        {/* No swipe-back during a session: leaving must be a deliberate choice. */}
        <Stack.Screen name="session/[id]" options={{ gestureEnabled: false, animation: 'fade' }} />
        <Stack.Screen name="shop" />
        <Stack.Screen name="history" />
        <Stack.Screen name="profile" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="sign-in" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <AccountProvider>
          <StatusBar style="dark" />
          <RootNavigator />
        </AccountProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
