import { SymbolView } from 'expo-symbols';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

import type { AppSymbol } from '@/features/navigation/destinations';

import { wordIcons } from './word-controls';

const icons = {
  ...wordIcons,
  edit: { ios: 'pencil', android: 'edit', web: 'edit' },
  quote: { ios: 'quote.closing', android: 'format_quote', web: 'format_quote' },
  synonym: { ios: 'hand.thumbsup', android: 'thumb_up', web: 'thumb_up' },
  antonym: { ios: 'hand.thumbsdown', android: 'thumb_down', web: 'thumb_down' },
  notes: { ios: 'square.and.pencil', android: 'edit_note', web: 'edit_note' },
  previous: { ios: 'arrow.left', android: 'arrow_back', web: 'arrow_back' },
  next: { ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' },
  calendar: { ios: 'calendar', android: 'calendar_today', web: 'calendar_today' },
  sparkle: { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' },
  globe: { ios: 'globe', android: 'language', web: 'language' },
  dictionary: { ios: 'book', android: 'menu_book', web: 'menu_book' },
  clock: { ios: 'clock', android: 'schedule', web: 'schedule' },
  info: { ios: 'info.circle', android: 'info', web: 'info' },
  trash: { ios: 'trash', android: 'delete_outline', web: 'delete_outline' },
} as const satisfies Record<string, AppSymbol>;

export type DetailIconName = keyof typeof icons;

export function DetailIcon({ name, color = '#fff', size = 16 }: {
  name: DetailIconName; color?: string; size?: number;
}) {
  return <SymbolView name={icons[name]} size={size} tintColor={color} accessible={false} />;
}

export function IconCircle({ name, color = '#ffffff33' }: { name: DetailIconName; color?: string }) {
  return <View style={[styles.circle, { backgroundColor: color }]}><DetailIcon name={name} /></View>;
}

export function DetailIconButton({ name, label, disabled, onPress }: {
  name: DetailIconName; label: string; disabled?: boolean; onPress: () => void;
}) {
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }}
    disabled={disabled} onPress={onPress} style={[styles.target, disabled && styles.disabled]}>
    <IconCircle name={name} />
  </TouchableOpacity>;
}

const styles = StyleSheet.create({
  circle: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  target: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.5 },
});
