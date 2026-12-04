import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { DetailIcon, type DetailIconName } from './word-detail-icons';
import type { wordApi } from './word-api';

type ReviewInfo = Awaited<ReturnType<typeof wordApi.review>>;
const shortDate = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
const historyDate = new Intl.DateTimeFormat('en-US', { day: '2-digit', month: 'short', year: 'numeric' });
const duration = (hours: number) => `${Math.floor(hours / 24)}d ${hours % 24}h`;

export function WordReviewStats({ addedAt, data, loading, error, showHistory, retry }: {
  addedAt: string; data?: ReviewInfo; loading: boolean; error?: string;
  showHistory: () => void; retry: () => void;
}) {
  const items: { label: string; value: string; name: DetailIconName; interactive?: boolean; isWordMetadata?: boolean }[] = [];
  if (data?.nextReviewIn && data.nextReviewIn > 0) {
    items.push({ label: 'Review in', value: duration(data.nextReviewIn), name: 'calendar' });
  }
  if (data?.overdueIn && data.overdueIn > 0) {
    items.push({ label: 'Overdue', value: duration(data.overdueIn), name: 'calendar' });
  }
  items.push({
    label: 'Reviewed', value: data ? `${data.reviewedTimes} times` : '--',
    name: 'refresh', interactive: Boolean(data?.reviewHistory.length),
  });
  if (data?.lastReviewAt) {
    items.push({ label: 'Last Review', value: shortDate.format(new Date(data.lastReviewAt)), name: 'clock' });
  }
  items.push({ label: 'Added At', value: shortDate.format(new Date(addedAt)), name: 'plus', isWordMetadata: true });

  return <View style={styles.stats} accessibilityLabel="Review statistics">
    <ScrollView horizontal nestedScrollEnabled keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.statRow}>
      {items.map((item) => {
        const content = <>
          <DetailIcon name={item.name} size={21} color="#60a5fa" />
          <View style={styles.statText}>
            <View style={styles.captionRow}>
              <Text style={styles.caption}>{item.label}</Text>
              {item.interactive && <DetailIcon name="info" size={14} color="#93c5fd" />}
            </View>
            {loading && !item.isWordMetadata
              ? <View style={styles.skeleton} accessible={false} />
              : <Text style={styles.value}>{item.value}</Text>}
          </View>
        </>;
        return item.interactive
          ? <TouchableOpacity key={item.label} style={styles.stat} onPress={showHistory}
            accessibilityRole="button" accessibilityLabel="Review history" accessibilityHint={item.value}>{content}</TouchableOpacity>
          : <View key={item.label} style={styles.stat}>{content}</View>;
      })}
    </ScrollView>
    {!!error && <TouchableOpacity onPress={retry} accessibilityLabel="Retry loading review statistics" accessibilityRole="button"
      style={styles.error}><Text style={styles.caption}>{error} Tap to retry.</Text></TouchableOpacity>}
  </View>;
}

export function WordReviewHistory({ entries }: { entries: ReviewInfo['reviewHistory'] }) {
  return <ScrollView style={styles.historyScroll} nestedScrollEnabled contentContainerStyle={styles.timeline}>
    {entries.map((entry, index) => (
      <View key={entry.id} style={[styles.entry, index === entries.length - 1 && styles.lastEntry]}>
        <View style={styles.marker} />
        <Text style={styles.date}>
          <Text style={styles.index}>#{index + 1}</Text>
          {'  •  '}{entry.completedAt ? historyDate.format(new Date(entry.completedAt)) : 'Pending'}
        </Text>
        {entry.performance && <Text style={styles.performance}>{entry.performance.toLowerCase()}</Text>}
        {(Boolean(entry.wordLevelBefore) || Boolean(entry.wordLevelAfter)) && <Text style={styles.transition}>
          {entry.wordLevelBefore ?? '—'} → {entry.wordLevelAfter ?? '—'}
        </Text>}
      </View>
    ))}
  </ScrollView>;
}

const styles = StyleSheet.create({
  stats: { backgroundColor: '#172554', borderRadius: 8, padding: 8 },
  statRow: { flexGrow: 1, justifyContent: 'space-between', gap: 8 },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4, minWidth: 92, minHeight: 44 },
  statText: { gap: 3 },
  captionRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  caption: { fontSize: 12, color: '#fff' },
  value: { fontSize: 16, color: '#fff', fontWeight: '700' },
  skeleton: { width: 56, height: 18, borderRadius: 4, backgroundColor: '#1e40af80' },
  error: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  historyScroll: { maxHeight: 250 },
  timeline: { paddingLeft: 9, paddingRight: 4, paddingTop: 2 },
  entry: { borderLeftWidth: 1, borderLeftColor: '#1d4ed8', paddingLeft: 16, paddingBottom: 16, gap: 3 },
  lastEntry: { paddingBottom: 4 },
  marker: { position: 'absolute', width: 10, height: 10, borderRadius: 5, left: -5.5, top: 3,
    borderWidth: 1, borderColor: '#172554', backgroundColor: '#3b82f6' },
  date: { color: '#bfdbfe', fontSize: 12 },
  index: { fontWeight: '600' },
  performance: { color: '#fff', fontSize: 14, fontWeight: '600', textTransform: 'capitalize' },
  transition: { color: '#93c5fd', fontSize: 12 },
});
