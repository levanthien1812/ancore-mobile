import { type InfiniteData, useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, Modal, Platform, Pressable, RefreshControl, StyleSheet, Text,
  TouchableOpacity, useWindowDimensions, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getErrorMessage } from '@/shared/api/api-error';
import palette from '@/shared/theme/palette.json';
import { useAppTheme } from '@/shared/theme/theme';

import {
  notificationApi, notificationKeys, refreshNotifications, type Notification, type NotificationAction, type NotificationPage,
} from './notification-api';
import { NotificationIcon } from './notification-icons';
import { notificationDestination } from './notification-link';

type Props = { userId: string; unread: number; open: boolean; close: () => void; isOpen: () => boolean };

export function NotificationInbox({ userId, unread, open, close, isOpen }: Props) {
  const theme = useAppTheme();
  const { width } = useWindowDimensions();
  const colors = theme.dark ? palette.dark : palette.light;
  const tint = theme.dark ? '#93c5fd' : '#2563eb';
  const client = useQueryClient();
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const query = useInfiniteQuery({
    queryKey: notificationKeys.list(userId), enabled: open,
    queryFn: ({ pageParam, signal }) => notificationApi.list(pageParam, signal),
    initialPageParam: null as NotificationPage['next'],
    getNextPageParam: (page) => page.next,
    refetchInterval: open ? 30_000 : false, refetchOnWindowFocus: 'always',
  });
  const mutation = useMutation({
    mutationFn: notificationApi.change,
    onMutate: async () => {
      setError('');
      await client.cancelQueries({ queryKey: notificationKeys.root(userId) });
    },
    onSuccess: (count, action) => {
      client.setQueryData(notificationKeys.unread(userId), count);
      client.setQueryData<InfiniteData<NotificationPage>>(notificationKeys.list(userId), (current) => current && ({
        ...current, pages: current.pages.map((page) => ({
          ...page, items: changeVisibleItems(page.items, action),
        })),
      }));
    },
    onError: (cause) => setError(getErrorMessage(cause, 'Could not update notifications.')),
    onSettled: () => { void refreshNotifications(client, userId); },
  });

  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  const canLoad = query.hasNextPage && !query.isFetching && !mutation.isPending;

  async function refresh() {
    setRefreshing(true);
    setError('');
    try { await refreshNotifications(client, userId); } finally { setRefreshing(false); }
  }

  async function select(item: Notification) {
    if (mutation.isPending) return;
    if (!item.isRead) {
      try { await mutation.mutateAsync({ action: 'read', id: item.id }); } catch { return; }
    }
    const destination = notificationDestination(item.actionUrl);
    if (!destination || !isOpen()) return;
    if ('href' in destination) {
      close();
      router.push(destination.href);
    } else {
      try {
        await WebBrowser.openBrowserAsync(destination.webUrl);
        close();
      } catch {
        setError('Could not open the notification link.');
      }
    }
  }

  function confirmRemoval(id: string) {
    const remove = () => mutation.mutate({ action: 'delete', id });
    if (Platform.OS === 'web') {
      if (globalThis.confirm('Delete this notification?')) remove();
      return;
    }
    Alert.alert('Delete notification?', undefined, [
      { text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: remove },
    ]);
  }

  return <Modal transparent visible={open} animationType="fade" onRequestClose={close}>
    <SafeAreaView style={[styles.screen, { paddingHorizontal: Math.max(12, (width - 896) / 2 + 20) }]}
      edges={['top', 'left', 'right']}>
      <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel="Close notifications" onPress={close} />
      <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border }]} accessibilityViewIsModal>
        <View style={[styles.header, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <View style={styles.titleGroup}>
            <NotificationIcon name="bell" color={theme.dark ? colors.primary : '#134686'} size={18} />
            <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>Notifications</Text>
            {unread > 0 && <Text accessibilityLabel={`${unread} unread`}
              style={[styles.count, { backgroundColor: theme.dark ? colors.primary : '#134686', color: colors.onPrimary }]}>{unread}</Text>}
          </View>
          {unread > 0 && <TouchableOpacity accessibilityRole="button" disabled={mutation.isPending}
            onPress={() => mutation.mutate({ action: 'read-all' })} style={styles.bulk}>
            <Text style={[styles.link, { color: tint }]}>Mark all as read</Text>
          </TouchableOpacity>}
        </View>
        {!!error && <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>{error}</Text>}
        <FlatList data={items} keyExtractor={(item) => item.id} style={styles.list}
          ItemSeparatorComponent={() => <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border }} />}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.primary} />}
          onEndReachedThreshold={0.25}
          onEndReached={() => { if (canLoad && !query.isFetchNextPageError) void query.fetchNextPage(); }}
          renderItem={({ item }) => (
            <View style={[styles.row, !item.isRead && { backgroundColor: theme.dark ? '#233351' : '#eff6ff80' }]}>
              <TouchableOpacity style={styles.item} accessibilityRole="button"
                accessibilityLabel={`${item.title}${item.isRead ? '' : ', unread'}`}
                accessibilityHint={item.message}
                disabled={mutation.isPending} onPress={() => void select(item)}>
                <View style={styles.itemText}>
                  <Text numberOfLines={1} style={[styles.itemTitle, { color: colors.text }]}>{item.title}</Text>
                  <Text numberOfLines={2} style={[styles.message, { color: colors.muted }]}>{item.message}</Text>
                  <Text style={[styles.timestamp, { color: colors.muted }]}>{new Date(item.createdAt).toLocaleString()}</Text>
                </View>
                {!item.isRead && <View style={[styles.dot, { backgroundColor: tint }]} />}
              </TouchableOpacity>
              <TouchableOpacity style={styles.delete} disabled={mutation.isPending} accessibilityRole="button"
                accessibilityLabel={`Delete notification: ${item.title}`} onPress={() => confirmRemoval(item.id)}>
                <NotificationIcon name="delete" color={colors.muted} size={16} />
              </TouchableOpacity>
            </View>
          )}
          ListEmptyComponent={query.isPending ? <View style={styles.state}>
            <ActivityIndicator color={colors.primary} />
            <Text style={[styles.message, { color: colors.muted }]}>Loading notifications…</Text>
          </View> : query.isError ? <View style={styles.state}>
            <Text accessibilityRole="alert" style={[styles.message, { color: colors.danger }]}>
              {getErrorMessage(query.error, 'Could not load notifications.')}
            </Text>
            <Retry color={tint} label="Retry" run={() => void refresh()} />
          </View> : <View style={styles.state}>
            <NotificationIcon name="empty" color={colors.muted} size={32} />
            <Text style={[styles.empty, { color: colors.muted }]}>No notifications yet</Text>
          </View>}
          ListFooterComponent={query.isFetchingNextPage
            ? <ActivityIndicator style={styles.loadingMore} color={colors.primary} accessibilityLabel="Loading more notifications" />
            : query.isFetchNextPageError ? <Retry color={tint} label="Retry loading more" run={() => { if (canLoad) void query.fetchNextPage(); }} />
              : query.isRefetchError && items.length > 0 ? <Retry color={tint} label="Retry refreshing" run={() => void refresh()} />
                : query.hasNextPage && items.length > 0 ? <Retry color={tint} label="Load more" run={() => { if (canLoad) void query.fetchNextPage(); }} />
                  : undefined}
        />
      </View>
    </SafeAreaView>
  </Modal>;
}

function changeVisibleItems(items: Notification[], action: NotificationAction) {
  if (action.action === 'delete') return items.filter((item) => item.id !== action.id);
  return items.map((item) => action.action === 'read-all' || action.id === item.id ? { ...item, isRead: true } : item);
}

function Retry({ color, label, run }: { color: string; label: string; run: () => void }) {
  return <TouchableOpacity accessibilityRole="button" style={styles.retry} onPress={run}>
    <Text style={[styles.link, { color }]}>{label}</Text>
  </TouchableOpacity>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'flex-end', paddingTop: 57, backgroundColor: '#0002' },
  panel: { width: '100%', maxWidth: 320, maxHeight: '90%', borderWidth: 1, borderRadius: 9,
    overflow: 'hidden', elevation: 5, shadowColor: '#000', shadowOpacity: 0.16, shadowRadius: 8 },
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between',
    columnGap: 8, borderBottomWidth: 1, paddingHorizontal: 16, paddingVertical: 6, minHeight: 56 },
  titleGroup: { flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '100%' },
  title: { fontSize: 16, fontWeight: '700', flexShrink: 1 },
  count: { fontSize: 10, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 12, overflow: 'hidden' },
  bulk: { minHeight: 44, justifyContent: 'center' },
  link: { fontSize: 12, fontWeight: '600' },
  list: { maxHeight: 400, flexGrow: 0 },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  item: { flex: 1, paddingLeft: 16, paddingVertical: 14, flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  itemText: { flex: 1 },
  itemTitle: { fontWeight: '700', fontSize: 14 },
  message: { marginTop: 2, fontSize: 12, lineHeight: 17 },
  timestamp: { fontSize: 10, marginTop: 7 },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 5 },
  delete: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  state: { alignItems: 'center', justifyContent: 'center', padding: 28, gap: 8 },
  empty: { fontSize: 14, textAlign: 'center' },
  error: { fontSize: 12, paddingHorizontal: 16, paddingVertical: 8 },
  loadingMore: { padding: 12 },
  retry: { minHeight: 44, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
});
