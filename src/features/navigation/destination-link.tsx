import { Link } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable, Text, View } from 'react-native';

import { useAppTheme } from '@/shared/theme/theme';
import palette from '@/shared/theme/palette.json';
import { AppText } from '@/shared/ui/text';

import type { Destination } from './destinations';

const tones = {
  blue: { light: ['#e7efff', '#3158cf'], dark: ['#233660', '#abc0ff'] },
  mint: { light: ['#e0f5ee', '#087457'], dark: ['#173e3a', '#8de3c8'] },
  amber: { light: ['#fff0d8', '#92520d'], dark: ['#493522', '#ffce8a'] },
  purple: { light: ['#f0e9ff', '#6841b0'], dark: ['#382d57', '#d2b9ff'] },
} as const;

export function DestinationIcon({ destination, size = 23 }: { destination: Destination; size?: number }) {
  const { dark } = useAppTheme();
  const [backgroundColor, tintColor] = tones[destination.tone][dark ? 'dark' : 'light'];

  return (
    <View className="h-12 w-12 items-center justify-center rounded-2xl" style={{ backgroundColor }}>
      <SymbolView accessible={false} name={destination.symbol} size={size} tintColor={tintColor} />
    </View>
  );
}

export function DestinationLink({ destination }: { destination: Destination }) {
  const { dark } = useAppTheme();
  const muted = (dark ? palette.dark : palette.light).muted;

  return (
    <Link href={destination.href} asChild>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={destination.title}
        accessibilityHint={destination.description}
        className="min-h-20 flex-row items-center gap-3 rounded-2xl border border-light-border bg-light-surface px-3 py-3 active:opacity-75 dark:border-dark-border dark:bg-dark-surface">
        <DestinationIcon destination={destination} />
        <View className="min-w-0 flex-1 gap-0.5">
          <AppText className="font-semibold">{destination.title}</AppText>
          <Text className="text-sm leading-5 text-light-muted dark:text-dark-muted">{destination.description}</Text>
        </View>
        <SymbolView
          accessible={false}
          name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
          tintColor={muted}
          size={18}
        />
      </Pressable>
    </Link>
  );
}
