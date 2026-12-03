import { Stack } from 'expo-router';

import { AppHeader } from '@/features/navigation/app-header';
import { destinations } from '@/features/navigation/destinations';

export const unstable_settings = { anchor: '(tabs)' };

export default function AppLayout() {
  return (
    <Stack screenOptions={{
      header: ({ route, navigation, options, back }) => route.name === '(tabs)' ? (
        <AppHeader />
      ) : (
        <AppHeader title={options.title} goBack={back ? () => navigation.goBack() : undefined} />
      ),
    }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="account" options={{ title: 'Account' }} />
      <Stack.Screen name="settings" options={{ title: 'Settings' }} />
      <Stack.Screen name="notes" options={{ title: destinations.notes.title }} />
      <Stack.Screen name="talk" options={{ title: destinations.talk.title }} />
      <Stack.Screen name="activities" options={{ title: destinations.activities.title }} />
      <Stack.Screen name="quizzes/[quizId]" options={{ title: 'Quiz' }} />
    </Stack>
  );
}
