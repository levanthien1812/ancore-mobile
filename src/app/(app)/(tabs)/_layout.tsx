import { Tabs } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { destinations, homeSymbol, moreSymbol } from '@/features/navigation/destinations';
import { useAppTheme } from '@/shared/theme/theme';
import palette from '@/shared/theme/palette.json';

const tabs = [
  { name: 'index', title: 'Home', symbol: homeSymbol },
  { name: 'words', ...destinations.words },
  { name: 'review', ...destinations.review },
  { name: 'quizzes', ...destinations.quizzes },
  { name: 'more', title: 'More', symbol: moreSymbol },
] as const;

export default function MainTabsLayout() {
  const { dark } = useAppTheme();
  const { bottom } = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const colors = dark ? palette.dark : palette.light;

  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        tabBarLabelPosition: 'below-icon',
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        tabBarStyle: {
          height: 61 + bottom + Math.max(0, fontScale - 1) * 12,
          paddingTop: 5,
          paddingBottom: Math.max(bottom, 6),
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
      }}>
      {tabs.map(({ name, title, symbol }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ focused }) => (
              <View
                className={`h-7 w-11 items-center justify-center rounded-full ${focused ? 'bg-[#e7efff] dark:bg-[#233660]' : ''}`}>
                <SymbolView
                  accessible={false}
                  name={symbol}
                  size={21}
                  tintColor={focused ? colors.primary : colors.muted}
                />
              </View>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
