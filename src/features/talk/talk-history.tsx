import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, SectionList, StyleSheet, Text, View } from 'react-native';

import { getErrorMessage } from '@/shared/api/api-error';

import { talkApi, talkKeys, type TalkSession, type TalkSummary } from './talk-api';
import { TalkMessageBubble } from './talk-message';
import { TalkAction, TalkIcon, TalkNotice, useTalkColors } from './talk-ui';

const calendar = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const shortDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

function groupByDay(sessions: TalkSummary[]) {
  const grouped = new Map<string, TalkSummary[]>();
  for (const session of sessions) {
    const key = new Date(session.createdAt).toDateString();
    const group = grouped.get(key) ?? [];
    group.push(session);
    grouped.set(key, group);
  }
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  return Array.from(grouped, ([key, data]) => ({
    key, data, title: key === today.toDateString() ? 'Today' :
      key === yesterday.toDateString() ? 'Yesterday' : calendar.format(new Date(data[0].createdAt)),
  }));
}

function HistoryCard({ session, userId, expanded, toggle, onContinue }: {
  session: TalkSummary; userId: string; expanded: boolean; toggle: () => void; onContinue: (session: TalkSession) => void;
}) {
  const colors = useTalkColors();
  const detail = useQuery({
    queryKey: talkKeys.session(userId, session.id),
    queryFn: ({ signal }) => talkApi.session(session.id, signal),
    enabled: expanded,
  });
  const conversation = detail.data;
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={toggle} style={styles.cardHeader}>
        <View style={styles.titleGroup}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>{session.title || 'Untitled Session'}</Text>
          <View style={styles.metadata}>
            <View style={styles.metaItem}>
              <TalkIcon icon="calendar" color={colors.muted} size={13} />
              <Text style={{ color: colors.muted, fontSize: 12 }}>{shortDate.format(new Date(session.createdAt))}</Text>
            </View>
            <View style={styles.metaItem}>
              <TalkIcon icon="chat" color={colors.muted} size={13} />
              <Text style={{ color: colors.muted, fontSize: 12 }}>{session.messageCount} messages</Text>
            </View>
          </View>
        </View>
        <TalkIcon icon={expanded ? 'up' : 'down'} color={colors.muted} />
      </Pressable>
      {expanded && <View style={[styles.detail, { borderTopColor: colors.border }]}>
        <View style={styles.reviewHeader}>
          <Text style={[styles.subtitle, { color: colors.muted }]}>Session Review</Text>
          {conversation && <TalkAction icon="play" label="Continue" showLabel fill={colors.primary} color={colors.onPrimary}
            onPress={() => onContinue(conversation)} />}
        </View>
        {detail.isPending && <ActivityIndicator color={colors.primary} accessibilityLabel="Loading conversation" />}
        {detail.isError && <View style={styles.retry}>
          <TalkNotice error>{getErrorMessage(detail.error, 'Could not load this conversation.')}</TalkNotice>
          <TalkAction icon="retry" label="Retry" showLabel onPress={() => void detail.refetch()} />
        </View>}
        {conversation && !conversation.messages.length && <TalkNotice>This conversation has no messages.</TalkNotice>}
        {conversation?.messages.map((message, index) => (
          <TalkMessageBubble key={message.id ?? index} message={message} compact />
        ))}
      </View>}
    </View>
  );
}

export function TalkHistory({ userId, selectedId, onBrowse, onContinue }: {
  userId: string; selectedId?: string; onBrowse: () => void; onContinue: (session: TalkSession) => void;
}) {
  const colors = useTalkColors();
  const client = useQueryClient();
  const [expanded, setExpanded] = useState<string | null>(selectedId ?? null);
  const [refreshing, setRefreshing] = useState(false);
  const history = useInfiniteQuery({
    queryKey: talkKeys.history(userId),
    queryFn: ({ pageParam, signal }) => talkApi.history(pageParam, signal),
    initialPageParam: null as { id: string; createdAt: string } | null,
    getNextPageParam: (last) => last.next,
    enabled: !selectedId,
  });
  const selected = useQuery({
    queryKey: talkKeys.session(userId, selectedId ?? ''),
    queryFn: ({ signal }) => talkApi.session(selectedId ?? '', signal),
    enabled: Boolean(selectedId),
  });
  const listing = selectedId ? selected : history;
  const sessions = selectedId
    ? selected.data ? [{ ...selected.data, messageCount: selected.data.messages.length }] : []
    : history.data?.pages.flatMap((page) => page.sessions) ?? [];

  async function refresh() {
    setRefreshing(true);
    try {
      await Promise.all([
        listing.refetch(),
        !selectedId && expanded
          ? client.invalidateQueries({ queryKey: talkKeys.session(userId, expanded), exact: true })
          : undefined,
      ]);
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <SectionList sections={groupByDay(sessions)} keyExtractor={(item) => item.id}
      contentContainerStyle={styles.list} stickySectionHeadersEnabled
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.primary} />}
      onEndReachedThreshold={0.4}
      onEndReached={() => {
        if (!selectedId && history.hasNextPage && !history.isFetching && !history.isFetchNextPageError) void history.fetchNextPage();
      }}
      renderSectionHeader={({ section }) => <Text style={[styles.date, { color: colors.muted, backgroundColor: colors.background }]}>
        {section.title}
      </Text>}
      renderItem={({ item }) => (
        <HistoryCard session={item} userId={userId} expanded={expanded === item.id}
          toggle={() => setExpanded(expanded === item.id ? null : item.id)} onContinue={onContinue} />
      )}
      ListHeaderComponent={selectedId ? <View style={styles.retry}>
        <TalkAction icon="chat" label="Browse Talk History" showLabel onPress={onBrowse} />
      </View> : undefined}
      ListEmptyComponent={listing.isPending
        ? <ActivityIndicator style={styles.empty} color={colors.primary} accessibilityLabel="Loading Talk history" />
        : !listing.isError ? <View style={styles.empty}>
          <TalkNotice>No talk history found. Start a conversation to see it here!</TalkNotice>
        </View> : undefined}
      ListFooterComponent={listing.isError ? <View style={styles.retry}>
        <TalkNotice error>{getErrorMessage(listing.error, 'Could not load Talk history.')}</TalkNotice>
        <TalkAction icon="retry" label="Retry" showLabel onPress={() =>
          void (history.isFetchNextPageError && !selectedId ? history.fetchNextPage() : listing.refetch())} />
      </View> : history.isFetchingNextPage
        ? <ActivityIndicator style={styles.empty} color={colors.primary} accessibilityLabel="Loading more conversations" />
        : undefined}
    />
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: 16 },
  card: { borderWidth: 1, borderRadius: 12, marginBottom: 8 },
  cardHeader: { padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  titleGroup: { flex: 1, gap: 5 },
  cardTitle: { fontWeight: '600', fontSize: 15 },
  metadata: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  detail: { padding: 12, borderTopWidth: 1, gap: 12 },
  reviewHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  subtitle: { fontSize: 11, textTransform: 'uppercase', fontWeight: '600', flexShrink: 1 },
  date: { fontWeight: '600', fontSize: 13, paddingHorizontal: 4, paddingVertical: 8 },
  retry: { alignItems: 'center', gap: 8, paddingVertical: 8 },
  empty: { paddingVertical: 24 },
});
