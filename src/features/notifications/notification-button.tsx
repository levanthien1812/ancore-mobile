import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Keyboard, StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '@/shared/theme/theme';
import { HeaderAction, headerActionIconSize } from '@/shared/ui/header-action';

import { notificationApi, notificationKeys, refreshNotifications } from './notification-api';
import { NotificationIcon } from './notification-icons';
import { NotificationInbox } from './notification-inbox';

export function NotificationButton({ userId }: { userId: string }) {
  const { colors, dark } = useAppTheme();
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const visible = useRef(false);
  const count = useQuery({
    queryKey: notificationKeys.unread(userId), queryFn: ({ signal }) => notificationApi.count(signal),
    refetchInterval: 30_000, refetchOnWindowFocus: 'always',
  });
  const unread = count.data?.unread ?? 0;
  const close = () => { visible.current = false; setOpen(false); };

  return <>
    <HeaderAction accessibilityRole="button" accessibilityLabel={unread ? `Notifications, ${unread} unread` : 'Notifications'}
      accessibilityState={{ expanded: open }}
      onPress={() => {
        Keyboard.dismiss();
        visible.current = true;
        setOpen(true);
        void refreshNotifications(client, userId);
      }}>
      <NotificationIcon name={unread ? 'ringing' : 'bell'} size={headerActionIconSize} color={dark ? colors.primary : '#134686'} />
      {unread > 0 && <View pointerEvents="none" style={[styles.badge, { borderColor: colors.card }]}>
        <Text style={styles.badgeText}>{unread > 9 ? '9+' : unread}</Text>
      </View>}
    </HeaderAction>
    <NotificationInbox userId={userId} unread={unread} open={open} close={close} isOpen={() => visible.current} />
  </>;
}

const styles = StyleSheet.create({
  badge: { position: 'absolute', top: 0, right: 0, borderWidth: 2, paddingHorizontal: 3, minWidth: 19, minHeight: 19,
    borderRadius: 11, backgroundColor: '#dc2626', alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#fff', fontSize: 10, lineHeight: 13, fontWeight: '700' },
});
