import { Image } from 'expo-image';
import { Link, router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useSessionStore } from '@/features/auth/session-store';
import { NotificationButton } from '@/features/notifications/notification-button';
import { useAppTheme } from '@/shared/theme/theme';
import { HeaderAction, headerActionIconSize } from '@/shared/ui/header-action';

type AppHeaderProps = { title?: string; goBack?: () => void };

export function AppHeader({ title, goBack }: AppHeaderProps) {
  const theme = useAppTheme();
  const user = useSessionStore(({ state }) => state.status === 'signedIn' ? state.user : null);
  const name = user?.name;
  const initials = name?.trim().split(/\s+/).filter(Boolean).slice(0, 2)
    .map((part) => Array.from(part)[0]).join('').toUpperCase();

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={{ backgroundColor: theme.colors.card, borderBottomColor: theme.colors.border, borderBottomWidth: 1 }}>
      <View className="mx-auto min-h-16 w-full max-w-4xl flex-row items-center justify-between gap-3 px-5">
        {title ? (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              className="h-11 w-11 items-center justify-center rounded-full active:opacity-70"
              onPress={goBack ?? (() => router.replace('/'))}>
              <SymbolView
                accessible={false}
                name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }}
                tintColor={theme.colors.text}
                size={22}
              />
            </Pressable>
            <Text
              accessibilityRole="header"
              numberOfLines={1}
              className="flex-1 text-center text-lg font-semibold text-light-text dark:text-dark-text">
              {title}
            </Text>
            {user ? <NotificationButton key={user.id} userId={user.id} /> : <View className="w-11" />}
          </>
        ) : (
          <>
            <Link href="/" asChild>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel="Ancore home"
                className="min-h-11 justify-center rounded-xl active:opacity-75">
                <View className="rounded-lg bg-white px-1">
                  <Image
                    source={require('@/assets/images/ancore-logo.png')}
                    contentFit="contain"
                    accessible={false}
                    style={{ width: 111, height: 38 }}
                  />
                </View>
              </Pressable>
            </Link>
            <View className="flex-row items-center gap-2">
              {user && <NotificationButton key={user.id} userId={user.id} />}
              <Link href="/account" asChild>
                <HeaderAction accessibilityRole="link" accessibilityLabel="Account">
                  {initials ? (
                    <Text
                      numberOfLines={1}
                      className="text-sm font-bold text-light-primary dark:text-dark-primary">
                      {initials}
                    </Text>
                  ) : (
                    <SymbolView
                      accessible={false}
                      name={{ ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' }}
                      tintColor={theme.colors.primary}
                      size={headerActionIconSize}
                    />
                  )}
                </HeaderAction>
              </Link>
            </View>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}
