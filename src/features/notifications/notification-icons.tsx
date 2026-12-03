import { SymbolView } from 'expo-symbols';

import type { AppSymbol } from '@/features/navigation/destinations';

const icons = {
  bell: { ios: 'bell', android: 'notifications_none', web: 'notifications_none' },
  ringing: { ios: 'bell.badge', android: 'notifications_active', web: 'notifications_active' },
  empty: { ios: 'bell.slash', android: 'notifications_off', web: 'notifications_off' },
  delete: { ios: 'trash', android: 'delete_outline', web: 'delete_outline' },
} as const satisfies Record<string, AppSymbol>;

export function NotificationIcon({ name, color, size }: {
  name: keyof typeof icons; color: string; size: number;
}) {
  return <SymbolView name={icons[name]} tintColor={color} size={size} accessible={false} />;
}
