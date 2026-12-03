import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';
import type { AppSymbol } from '@/features/navigation/destinations';
import type { Mastery } from '@/features/words/word-contract';
import { displayWordText } from '@/features/words/word-list-model';
import { useAppTheme } from '@/shared/theme/theme';
import palette from '@/shared/theme/palette.json';

import type { Activity, ActivityType } from './activities-api';

type Appearance = { label: string; tag: string; icon: AppSymbol; color: string; darkColor: string };
export const appearance = {
  word_added: {
    label: 'Words', tag: 'Word Added', icon: { ios: 'book', android: 'menu_book', web: 'menu_book' },
    color: '#2563eb', darkColor: '#93c5fd',
  },
  review_session: {
    label: 'Reviews', tag: 'Review', icon: { ios: 'star', android: 'star', web: 'star' },
    color: '#a16207', darkColor: '#fde047',
  },
  quiz: {
    label: 'Quizzes', tag: 'Quiz', icon: { ios: 'questionmark.circle', android: 'help_outline', web: 'help_outline' },
    color: '#7e22ce', darkColor: '#d8b4fe',
  },
  conversation: {
    label: 'Talk', tag: 'Talk', icon: { ios: 'mic', android: 'mic', web: 'mic' },
    color: '#15803d', darkColor: '#86efac',
  },
} as const satisfies Record<ActivityType, Appearance>;

const pillColors = {
  neutral: ['#334155', '#e2e8f0'],
  yellow: ['#854d0e', '#fef08a'],
  purple: ['#6b21a8', '#e9d5ff'],
  green: ['#166534', '#bbf7d0'],
  blue: ['#1e40af', '#bfdbfe'],
  red: ['#991b1b', '#fecaca'],
} as const;
const quizStatuses = {
  Perfect: ['Perfect', 'green'],
  Excellent: ['Excellent', 'blue'],
  NeedsReview: ['Needs Review', 'red'],
  InProgress: ['In Progress', 'yellow'],
} as const;
const masteryTones = { New: 'blue', Learning: 'yellow', Familiar: 'purple', Mastered: 'green' } as const satisfies Record<Mastery, keyof typeof pillColors>;

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14, borderWidth: 1, borderLeftWidth: 4, borderRadius: 16 },
  icon: { width: 36, height: 36, flexShrink: 0, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  content: { flex: 1, minWidth: 0, gap: 6 },
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 8, rowGap: 4 },
  pill: { borderRadius: 12, paddingHorizontal: 8, paddingVertical: 2, maxWidth: '100%' },
  tag: { borderRadius: 6 },
  smallText: { fontSize: 12, lineHeight: 16, includeFontPadding: false },
  tagText: { fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4 },
  title: { fontSize: 16, lineHeight: 21, fontWeight: '700', includeFontPadding: false },
  description: { fontSize: 14, lineHeight: 20, includeFontPadding: false },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
});

function Pill({ label, dark, tone = 'neutral' }: { label: string; dark: boolean; tone?: keyof typeof pillColors }) {
  const color = pillColors[tone][dark ? 1 : 0];
  return (
    <View style={[styles.pill, { backgroundColor: `${color}19` }]}>
      <Text style={[styles.smallText, { color, fontWeight: '500' }]}>{label}</Text>
    </View>
  );
}

function ActivityChips({ item, dark }: { item: Activity; dark: boolean }) {
  const meta = item.metadata;
  const duration = meta.durationSeconds && meta.durationSeconds > 0 ? Math.max(1, Math.round(meta.durationSeconds / 60)) : null;
  const status = meta.status && Object.hasOwn(quizStatuses, meta.status)
    ? quizStatuses[meta.status as keyof typeof quizStatuses] : undefined;
  return (
    <View style={styles.chips}>
      {item.type === 'word_added' && <>
        {meta.masteryLevel && <Pill label={meta.masteryLevel} tone={masteryTones[meta.masteryLevel]} dark={dark} />}
        {meta.partOfSpeech && <Pill label={meta.partOfSpeech} dark={dark} />}
        {meta.type && <Pill label={meta.type} dark={dark} />}
      </>}
      {item.type === 'review_session' && meta.wordsReviewedCount != null && (
        <Pill label={`${meta.wordsReviewedCount} words reviewed`} tone="yellow" dark={dark} />
      )}
      {item.type === 'quiz' && <>
        {status ? <Pill label={status[0]} tone={status[1]} dark={dark} /> : meta.status && <Pill label={meta.status} dark={dark} />}
        {meta.correctAnswers != null && meta.totalQuestions != null && (
          <Pill label={`${meta.correctAnswers}/${meta.totalQuestions} correct`} tone="purple" dark={dark} />
        )}
      </>}
      {item.type === 'conversation' && <Pill label={meta.isNew ? 'New Session' : 'Continued Session'} tone="green" dark={dark} />}
      {duration != null && <Pill label={`${duration} ${duration === 1 ? 'min' : 'mins'}`} dark={dark} />}
    </View>
  );
}

export function ActivityCard({ item }: { item: Activity }) {
  const theme = useAppTheme();
  const colors = theme.dark ? palette.dark : palette.light;
  const config = appearance[item.type];
  const color = theme.dark ? config.darkColor : config.color;
  const words = [...new Set(item.descriptionWords)].join(', ');
  const description = words ? `${item.description} ${words}` : item.description.replace(/:$/, '');
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderLeftColor: color }]}>
      <View style={[styles.icon, { backgroundColor: `${color}1f` }]}>
        <SymbolView name={config.icon} size={20} tintColor={color} accessible={false} />
      </View>
      <View style={styles.content}>
        <View style={styles.header}>
          <View style={[styles.pill, styles.tag, { backgroundColor: `${color}19` }]}>
            <Text style={[styles.smallText, styles.tagText, { color }]}>{config.tag}</Text>
          </View>
          <Text style={[styles.smallText, { color: colors.muted }]}>
            {new Date(item.createdAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
          </Text>
        </View>
        <Text style={[styles.title, { color: colors.text }]}>{item.title}</Text>
        {!!description && <Text numberOfLines={2} style={[styles.description, { color: colors.muted }]}>{displayWordText(description)}</Text>}
        <ActivityChips item={item} dark={theme.dark} />
      </View>
    </View>
  );
}
