import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { dateKey } from '@/features/review/review-model';
import { WordChoices, WordIconButton, WordSheet } from '@/features/words/word-controls';
import { useAppTheme } from '@/shared/theme/theme';
import { AppText } from '@/shared/ui/text';

import { dashboardApi, dashboardKey } from './dashboard-api';
import type { ActivityDay } from './dashboard-contract';
import { DashboardCard, DashboardError, DashboardSkeleton } from './dashboard-ui';

const fields = {
  totalTasks: { label: 'Total tasks', goal: 'Add words, review, and take quizzes daily.', thresholds: [1, 2, 3],
    legend: ['None', '1 task', '2 tasks', 'All 3 tasks'] },
  wordsAdded: { label: 'Words added', goal: 'Add new words daily.', thresholds: [1, 5, 10, 15],
    legend: ['None', '1–4 words', '5–9 words', '10–14 words', '15+ words'] },
  reviewSessions: { label: 'Review sessions', goal: 'Complete review sessions daily.', thresholds: [1, 2, 3],
    legend: ['None', '1 review', '2 reviews', '3+ reviews'] },
  quizzesTaken: { label: 'Quizzes taken', goal: 'Take quizzes daily.', thresholds: [1, 2, 3],
    legend: ['None', '1 quiz', '2 quizzes', '3+ quizzes'] },
} as const;
type Field = keyof typeof fields;
const detailFields: Field[] = ['wordsAdded', 'reviewSessions', 'quizzesTaken', 'totalTasks'];

export function ActivityCalendar({ userId }: { userId: string }) {
  const [month, setMonth] = useState(() => new Date());
  const [field, setField] = useState<Field>('totalTasks');
  const [selected, select] = useState<string>();
  const theme = useAppTheme();
  const year = month.getFullYear();
  const index = month.getMonth();
  const query = useQuery({
    queryKey: [...dashboardKey(userId), 'activity', year, index + 1],
    queryFn: ({ signal }) => dashboardApi.activity(year, index + 1, signal),
  });
  const days = new Date(year, index + 1, 0).getDate();
  const offset = (new Date(year, index, 1).getDay() + 6) % 7;
  const today = dateKey(new Date());
  const records = new Map(query.data?.map((day) => [day.date, day]));
  const active = selected ? records.get(selected) : undefined;
  const config = fields[field];
  const colors = config.thresholds.length === 4
    ? [theme.dark ? '#334155' : '#e5e7eb', '#fde047', '#facc15', '#eab308', '#ca8a04']
    : [theme.dark ? '#334155' : '#e5e7eb', '#fde047', '#facc15', '#ca8a04'];
  const label = (day: ActivityDay) => new Date(`${day.date}T12:00:00`).toLocaleDateString(undefined, { dateStyle: 'long' });
  return (
    <DashboardCard title="Daily Activity Heatmap" className="grow">
      <WordChoices<Field> label="Activity" value={field} onChange={setField} options={
        (Object.keys(fields) as Field[]).map((value) => ({ value, label: fields[value].label }))
      } />
      <View className="flex-row items-center justify-between">
        <WordIconButton icon="left" label="Previous activity month" onPress={() => setMonth(new Date(year, index - 1, 1))} />
        <AppText className="shrink text-center font-bold">{month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</AppText>
        <WordIconButton icon="right" label="Next activity month" onPress={() => setMonth(new Date(year, index + 1, 1))} />
      </View>
      {query.isPending && <DashboardSkeleton label="Loading monthly activity" />}
      {query.error && <DashboardError error={query.error} retry={() => void query.refetch()} />}
      {query.data && (
        <View className="gap-1">
          <View className="flex-row gap-1">
            {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((label) =>
              <AppText key={label} variant="muted" className="flex-1 text-center text-xs">{label}</AppText>)}
          </View>
          {Array.from({ length: Math.ceil((offset + days) / 7) }, (_, row) => (
            <View key={row} className="flex-row gap-1">
              {Array.from({ length: 7 }, (_, column) => {
                const day = row * 7 + column - offset + 1;
                if (day < 1 || day > days) return <View key={column} className="flex-1" />;
                const date = dateKey(new Date(year, index, day));
                const record = records.get(date);
                const value = record?.[field] ?? 0;
                const shade = config.thresholds.filter((threshold) => value >= threshold).length;
                return (
                  <Pressable key={column} accessibilityRole="button"
                    accessibilityLabel={record ? `${label(record)}, ${config.label.toLowerCase()} ${value}` : date}
                    accessibilityState={{ selected: selected === date }} disabled={!record}
                    onPress={() => select(date)} className="min-h-10 flex-1 items-center justify-center rounded-md border-2"
                    style={{ backgroundColor: colors[shade], borderColor: date === today ? '#2563eb' : 'transparent' }}>
                    <AppText className="text-xs font-semibold" style={{ color: shade ? '#422006' : theme.colors.text }}>{day}</AppText>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      )}
      <AppText variant="muted" className="text-sm">Goal: {config.goal}</AppText>
      <View className="flex-row flex-wrap gap-2">
        {config.legend.map((label, index) => (
          <View key={label} className="flex-row items-center gap-1">
            <View className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: colors[index] }} />
            <AppText variant="muted" className="text-xs">{label}</AppText>
          </View>
        ))}
      </View>
      {active && (
        <WordSheet title={label(active)} onClose={() => select(undefined)}>
          <View className="gap-2">
            {detailFields.map((key) => (
              <View key={key} className={`flex-row flex-wrap justify-between gap-2 rounded-lg p-2 ${field === key ? 'bg-amber-100 dark:bg-amber-950' : ''}`}>
                <AppText>{fields[key].label}</AppText><AppText className="font-bold">{active[key]}</AppText>
              </View>
            ))}
          </View>
        </WordSheet>
      )}
    </DashboardCard>
  );
}
