import '@/global.css';

import { Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, AppState, View } from 'react-native';

import { useSessionStore } from '@/features/auth/session-store';
import { QueryProvider } from '@/shared/query/query-provider';
import { AppPreferences } from '@/shared/preferences/app-preferences';
import { useAppTheme } from '@/shared/theme/theme';
import { Button } from '@/shared/ui/button';
import { Screen } from '@/shared/ui/screen';
import { AppText } from '@/shared/ui/text';

function RootNavigator() {
  const state = useSessionStore((store) => store.state);
  const restore = useSessionStore((store) => store.restore);
  const signOut = useSessionStore((store) => store.signOut);
  const revalidate = useSessionStore((store) => store.revalidate);
  const theme = useAppTheme();

  useEffect(() => {
    void restore();
  }, [restore]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') void revalidate().catch(() => undefined);
    });
    return () => subscription.remove();
  }, [revalidate]);

  if (state.status === 'restoring' || state.status === 'signingOut') {
    return (
      <Screen>
        <View className="flex-1 items-center justify-center gap-3">
          <ActivityIndicator color={theme.colors.primary} />
          <AppText variant="muted" accessibilityLiveRegion="polite">
            {state.status === 'restoring' ? 'Opening Ancore…' : 'Signing out…'}
          </AppText>
        </View>
      </Screen>
    );
  }

  if (state.status === 'restoreError' || state.status === 'cleanupError') {
    return (
      <Screen>
        <View className="flex-1 justify-center gap-4">
          <AppText variant="heading" accessibilityRole="header">Ancore</AppText>
          <AppText variant="error" accessibilityRole="alert">{state.message}</AppText>
          {state.status === 'restoreError' && <Button label="Retry" onPress={restore} />}
          <Button label="Clear saved session" variant="secondary" onPress={signOut} />
        </View>
      </Screen>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={state.status === 'signedOut'}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={state.status === 'signedIn'}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const theme = useAppTheme();

  return (
    <ThemeProvider value={theme}>
      <QueryProvider>
        <AppPreferences />
        <StatusBar style={theme.dark ? 'light' : 'dark'} />
        <RootNavigator />
      </QueryProvider>
    </ThemeProvider>
  );
}
