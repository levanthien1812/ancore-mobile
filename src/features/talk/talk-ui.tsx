import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import type { AppSymbol } from '@/features/navigation/destinations';
import palette from '@/shared/theme/palette.json';
import { useAppTheme } from '@/shared/theme/theme';

const icons = {
  mic: { ios: 'mic.fill', android: 'mic', web: 'mic' },
  stop: { ios: 'stop.fill', android: 'stop', web: 'stop' },
  trash: { ios: 'trash', android: 'delete', web: 'delete' },
  keyboard: { ios: 'keyboard', android: 'keyboard', web: 'keyboard' },
  send: { ios: 'paperplane.fill', android: 'send', web: 'send' },
  speaker: { ios: 'speaker.wave.2', android: 'volume_up', web: 'volume_up' },
  plus: { ios: 'plus', android: 'add', web: 'add' },
  save: { ios: 'tray.and.arrow.down', android: 'save', web: 'save' },
  retry: { ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' },
  sparkle: { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' },
  info: { ios: 'info.circle', android: 'info', web: 'info' },
  trophy: { ios: 'trophy', android: 'emoji_events', web: 'emoji_events' },
  calendar: { ios: 'calendar', android: 'calendar_today', web: 'calendar_today' },
  chat: { ios: 'bubble.left', android: 'chat_bubble_outline', web: 'chat_bubble_outline' },
  down: { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' },
  up: { ios: 'chevron.up', android: 'expand_less', web: 'expand_less' },
  play: { ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' },
} as const satisfies Record<string, AppSymbol>;

export function useTalkColors() {
  const { dark } = useAppTheme();
  return {
    ...(dark ? palette.dark : palette.light),
    green: dark ? '#86efac' : '#15803d',
    blue: dark ? '#93c5fd' : '#1d4ed8',
    yellow: dark ? '#fde68a' : '#854d0e',
    purple: dark ? '#d8b4fe' : '#7e22ce',
  };
}

type Icon = keyof typeof icons;
export function TalkIcon({ icon, color, size = 18 }: { icon: Icon; color: string; size?: number }) {
  return <SymbolView name={icons[icon]} tintColor={color} size={size} accessible={false} />;
}

export function TalkAction({ icon, label, onPress, disabled = false, selected, showLabel = false, color, fill, large = false }: {
  icon: Icon; label: string; onPress: () => void; disabled?: boolean; selected?: boolean;
  showLabel?: boolean; color?: string; fill?: string; large?: boolean;
}) {
  const colors = useTalkColors();
  const tint = color ?? colors.primary;
  return (
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled, selected }}
      disabled={disabled} onPress={onPress}
      style={[
        styles.action, large && styles.large, showLabel && styles.labelAction,
        { backgroundColor: fill ?? (showLabel || selected ? `${colors.primary}19` : 'transparent'),
          opacity: disabled ? 0.42 : 1 },
      ]}>
      <TalkIcon icon={icon} color={tint} size={large ? 28 : 16} />
      {showLabel && <Text style={[styles.label, { color: tint }]}>{label}</Text>}
    </TouchableOpacity>
  );
}

export function TalkNotice({ children, error = false }: { children: string; error?: boolean }) {
  const colors = useTalkColors();
  return <View style={styles.notice}>
    <Text accessibilityRole={error ? 'alert' : undefined} accessibilityLiveRegion="polite"
      style={{ color: error ? colors.danger : colors.muted, textAlign: 'center', fontSize: 13 }}>
      {children}
    </Text>
  </View>;
}

const styles = StyleSheet.create({
  action: { minWidth: 44, minHeight: 44, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', borderRadius: 10, gap: 6 },
  large: { width: 60, height: 60, borderRadius: 30 },
  labelAction: { paddingHorizontal: 10, flexShrink: 1 },
  label: { fontWeight: '600', fontSize: 12, flexShrink: 1 },
  notice: { paddingHorizontal: 8, paddingVertical: 4 },
});
