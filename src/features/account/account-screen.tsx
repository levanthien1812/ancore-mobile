import { SymbolView } from 'expo-symbols';
import { View } from 'react-native';

import { useSessionStore } from '@/features/auth/session-store';
import { useAppTheme } from '@/shared/theme/theme';
import { Button } from '@/shared/ui/button';
import { Screen } from '@/shared/ui/screen';
import { AppText } from '@/shared/ui/text';

export function AccountScreen() {
  const state = useSessionStore((store) => store.state);
  const signOut = useSessionStore((store) => store.signOut);
  const theme = useAppTheme();

  if (state.status !== 'signedIn') return null;

  return (
    <Screen wide edges={['left', 'right', 'bottom']}>
      <View className="w-full max-w-md gap-5 self-center">
        <View className="flex-row items-center gap-4 rounded-3xl border border-light-border bg-light-surface p-5 dark:border-dark-border dark:bg-dark-surface">
          <View className="h-14 w-14 items-center justify-center rounded-full bg-[#e7efff] dark:bg-[#233660]">
            <SymbolView
              accessible={false}
              name={{ ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' }}
              tintColor={theme.colors.primary}
              size={29}
            />
          </View>
          <View className="min-w-0 flex-1 gap-1">
            {state.user.name && <AppText variant="heading">{state.user.name}</AppText>}
            <AppText variant="muted" selectable>{state.user.email}</AppText>
          </View>
        </View>
        <Button label="Sign out" variant="secondary" onPress={signOut} />
      </View>
    </Screen>
  );
}
