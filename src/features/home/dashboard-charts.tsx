import { useQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';

import { useReviewAnimation } from '@/features/review/use-review-animation';
import { masteryLevels } from '@/features/words/word-contract';
import { WordChoices, WordIconButton } from '@/features/words/word-controls';
import { useAppTheme } from '@/shared/theme/theme';
import { AppText } from '@/shared/ui/text';

import { dashboardApi, dashboardKey, type Period } from './dashboard-api';
import type { Dashboard, ProgressPoint } from './dashboard-contract';
import { DashboardCard, DashboardError, DashboardSkeleton } from './dashboard-ui';

export const masteryColors = { New: '#3B82F6', Learning: '#F59E0B', Familiar: '#8B5CF6', Mastered: '#22C55E' };
const levelPair = [{ label: 'New', color: masteryColors.New }, { label: 'Mastered', color: masteryColors.Mastered }];
const progressPair = [{ label: 'Words added', color: masteryColors.New }, { label: 'Words mastered', color: masteryColors.Mastered }];
const periods = {
  day: { options: [3, 5, 7], initial: 7 }, week: { options: [2, 4, 6, 8], initial: 4 }, month: { options: [6, 12], initial: 12 },
} as const;

function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <View className="flex-row flex-wrap justify-center gap-x-4 gap-y-1">
      {items.map(({ label, color }) => (
        <View key={label} className="flex-row items-center gap-1">
          <View className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: color }} />
          <AppText variant="muted" className="text-xs">{label}</AppText>
        </View>
      ))}
    </View>
  );
}

type Bar = { label: string; color: string; value: number };
function Bars({ groups, label }: { groups: { label: string; values: Bar[] }[]; label: string }) {
  const [selected, select] = useState<number>();
  const max = Math.max(1, ...groups.flatMap(({ values }) => values.map(({ value }) => value)));
  const fade = useReviewAnimation(groups.map(({ label, values }) => label + values.map(({ value }) => value).join(',')).join('|'), 220);
  const active = selected === undefined ? undefined : groups[selected];
  return (
    <Animated.View style={{ opacity: fade, gap: 8 }}>
      <View className="flex-row gap-1 border-b border-light-border dark:border-dark-border" accessibilityLabel={label}>
        {groups.map(({ label, values }, index) => (
          <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected: selected === index }}
            accessibilityLabel={`${label}, ${values.map((value) => `${value.label} ${value.value}`).join(', ')}`}
            onPress={() => select(index)} className="min-w-0 flex-1 items-center justify-end gap-1 px-0.5">
            <View className="h-28 w-full flex-row items-end justify-center gap-0.5">
              {values.map(({ color, value, label }) => (
                <View key={label} className="flex-1 items-center justify-end" style={{ height: '100%', maxWidth: 56 }}>
                  {groups.length <= 4 && <AppText className="text-xs font-bold">{value}</AppText>}
                  <View className="w-full rounded-t-md" style={{
                    height: value ? Math.max(2, Math.round(88 * value / max)) : 0, backgroundColor: color,
                    opacity: selected === undefined || selected === index ? 1 : 0.65,
                  }} />
                </View>
              ))}
            </View>
            {(groups.length <= 8 || index === 0 || index % 3 === 2 || index === groups.length - 1) &&
              <AppText numberOfLines={1} className="w-full text-center text-[10px] text-light-muted dark:text-dark-muted">{label}</AppText>}
          </Pressable>
        ))}
      </View>
      {active && <AppText variant="muted" accessibilityLiveRegion="polite" className="text-center text-sm">
        {active.label} · {active.values.map(({ label, value }) => `${label} ${value}`).join(' · ')}
      </AppText>}
    </Animated.View>
  );
}

export function MasteryChart({ data }: { data: Dashboard['mastery'] }) {
  const total = masteryLevels.reduce((sum, level) => sum + data[level], 0);
  const groups = masteryLevels.map((level) => ({
    label: level, values: [{ label: 'Words', value: data[level], color: masteryColors[level] }],
  }));
  return (
    <DashboardCard title="Word counts by mastery level" className="grow">
      {total > 0 ? <Bars groups={groups} label="Mastery level counts" /> : <AppText variant="muted">Add words to see your mastery breakdown.</AppText>}
      <View className="flex-row flex-wrap gap-2">
        <View className="flex-1 basis-[76px] rounded-md bg-slate-100 p-2 dark:bg-slate-800">
          <AppText className="font-bold">{total}</AppText><AppText variant="muted" className="text-xs">Total words</AppText>
        </View>
        {masteryLevels.map((level) => (
          <View key={level} className="flex-1 basis-[66px] rounded-md bg-slate-100 p-2 dark:bg-slate-800">
            <View className="flex-row items-center gap-1">
              <View className="h-2 w-2 rounded-sm" style={{ backgroundColor: masteryColors[level] }} />
              <AppText className="font-bold">{total ? Math.round(data[level] * 100 / total) : 0}%</AppText>
            </View>
            <AppText variant="muted" className="text-xs">{level}</AppText>
          </View>
        ))}
      </View>
    </DashboardCard>
  );
}

const shortDate = (value: string) => new Date(value.length === 10 ? `${value}T00:00:00Z` : value)
  .toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });

export function PeriodChart({ userId, overview }: { userId: string; overview?: Dashboard }) {
  const [period, setPeriod] = useState<Period>('week');
  const [quantity, setQuantity] = useState<number>(periods.week.initial);
  const query = useQuery({
    queryKey: [...dashboardKey(userId), 'period', period, quantity],
    queryFn: ({ signal }) => dashboardApi.period(period, quantity, signal),
  });
  const groups = query.data?.map((point) => ({
    label: shortDate(point.periodStart), values: levelPair.map((item) => ({
      ...item, value: item.label === 'New' ? point.New : point.Mastered,
    })),
  }));
  return (
    <DashboardCard title="Word counts by period" className="grow">
      <WordChoices<Period> label="Period" value={period} options={[
        { value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' },
      ]} onChange={(value) => { setPeriod(value); setQuantity(periods[value].initial); }} />
      <WordChoices label="Quantity" options={periods[period].options.map(String)} value={String(quantity)}
        onChange={(value) => setQuantity(Number(value))} />
      {query.isPending && <DashboardSkeleton label="Loading word counts by period" />}
      {query.error && <DashboardError error={query.error} retry={() => void query.refetch()} />}
      {groups && <><Bars key={`${period}-${quantity}`} groups={groups} label="New and mastered words by period" /><Legend items={levelPair} /></>}
      {overview && (
        <View className="flex-row flex-wrap gap-2">
          {([
            ['Words this week', overview.week.thisWeek],
            ['vs last week', `${overview.week.percentageChange > 0 ? '+' : ''}${overview.week.percentageChange}%`],
            [overview.best ? `Best day · ${shortDate(overview.best.date)}` : 'Best day', overview.best?.count ?? 0],
          ] as const).map(([label, value]) => (
            <View key={label} className="flex-1 basis-24 rounded-lg bg-slate-100 p-2 dark:bg-slate-800">
              <AppText className="font-bold">{value}</AppText><AppText variant="muted" className="text-xs">{label}</AppText>
            </View>
          ))}
        </View>
      )}
    </DashboardCard>
  );
}

const windows = { Week: 7, Month: 30, Quarter: 90, Year: 365 } as const;
type TimeWindow = keyof typeof windows;
const plot = { width: 320, height: 152, start: 28, right: 315, top: 10, bottom: 143 };

function ProgressPlot({ points, total }: { points: ProgressPoint[]; total: boolean }) {
  const theme = useAppTheme();
  const gradient = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [selection, select] = useState<number>();
  const [width, setWidth] = useState(plot.width);
  const added = points.map((item) => total ? item.addedTotal : item.addedDaily);
  const mastered = points.map((item) => total ? item.masteredTotal : item.masteredDaily);
  const max = Math.max(1, ...added, ...mastered);
  const bands = Math.min(max, 4);
  const x = (index: number) => plot.start + index * (plot.right - plot.start) / Math.max(1, points.length - 1);
  const y = (value: number) => plot.bottom - value * (plot.bottom - plot.top) / max;
  const path = (values: number[]) => values.map((value, index) => `${index === 0 ? 'M' : 'L'}${x(index).toFixed(2)},${y(value).toFixed(2)}`).join(' ');
  const index = Math.min(points.length - 1, selection ?? points.length - 1);
  const active = points[index];
  const fade = useReviewAnimation(`${points[0]?.date}:${points.length}:${total}`, 230);
  if (!active) return <AppText variant="muted">No learning progress yet.</AppText>;
  return (
    <Animated.View style={{ opacity: fade, gap: 5 }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Learning progress chart"
        accessibilityHint="Tap the chart or use the day buttons below to inspect a date."
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width || plot.width)}
        onPress={({ nativeEvent }) => {
          const relative = (nativeEvent.locationX * plot.width / width - plot.start) / (plot.right - plot.start);
          select(Math.min(points.length - 1, Math.max(0, Math.round(relative * (points.length - 1)))));
        }}>
        <View pointerEvents="none">
          <Svg width="100%" height={170} viewBox={`0 0 ${plot.width} ${plot.height}`} preserveAspectRatio="none">
            <Defs>
              {progressPair.map(({ label, color }, series) => (
                <LinearGradient key={label} id={`${gradient}${series}`} x1="0%" y1="0%" x2="0%" y2="100%">
                  <Stop offset="0" stopColor={color} stopOpacity="0.34" /><Stop offset="1" stopColor={color} stopOpacity="0.03" />
                </LinearGradient>
              ))}
            </Defs>
            {Array.from({ length: bands + 1 }, (_, band) => {
              const level = y(Math.round(max * band / bands));
              return <Line key={band} x1={plot.start} x2={plot.right} y1={level} y2={level} stroke={theme.colors.border} strokeDasharray="3 4" />;
            })}
            {[added, mastered].map((values, series) => {
              const line = path(values);
              return <Path key={progressPair[series].label} d={`${line} L${x(values.length - 1)},${plot.bottom} L${plot.start},${plot.bottom} Z`}
                fill={`url(#${gradient}${series})`} />;
            })}
            {[added, mastered].map((values, series) => (
              <Path key={progressPair[series].label} d={path(values)} fill="none" stroke={progressPair[series].color} strokeWidth={2} />
            ))}
            <Line x1={x(index)} x2={x(index)} y1={plot.top} y2={plot.bottom} stroke={theme.colors.text} strokeOpacity={0.55} strokeDasharray="3 4" />
            {[added, mastered].map((values, series) => (
              <Circle key={progressPair[series].label} cx={x(index)} cy={y(values[index])} r={4} fill={progressPair[series].color} />
            ))}
          </Svg>
        </View>
        <View pointerEvents="none" className="absolute bottom-2 left-0 top-1 items-start justify-between">
          <AppText variant="muted" className="text-xs">{max}</AppText><AppText variant="muted" className="text-xs">0</AppText>
        </View>
      </Pressable>
      <View className="flex-row justify-between pl-6">
        <AppText variant="muted" className="text-xs">{shortDate(points[0].date)}</AppText>
        <AppText variant="muted" className="text-xs">{shortDate(points[points.length - 1].date)}</AppText>
      </View>
      <Legend items={progressPair} />
      <View className="flex-row items-center justify-between gap-2">
        <WordIconButton icon="left" label="Previous progress day" disabled={index === 0} onPress={() => select(index - 1)} />
        <AppText accessibilityLiveRegion="polite" className="shrink text-center text-sm">
          {shortDate(active.date)} · {added[index]} added · {mastered[index]} mastered
        </AppText>
        <WordIconButton icon="right" label="Next progress day" disabled={index === points.length - 1} onPress={() => select(index + 1)} />
      </View>
    </Animated.View>
  );
}

export function ProgressChart({ userId }: { userId: string }) {
  const [period, setPeriod] = useState<TimeWindow>('Month');
  const [mode, setMode] = useState<'Daily Words' | 'Total Words'>('Daily Words');
  const query = useQuery({
    queryKey: [...dashboardKey(userId), 'progress'], queryFn: ({ signal }) => dashboardApi.progress(signal),
  });
  return (
    <DashboardCard title="Learning Progress" className="grow">
      <WordChoices label="View mode" value={mode} onChange={setMode} options={['Daily Words', 'Total Words']} />
      <WordChoices label="Time period" value={period} onChange={setPeriod} options={Object.keys(windows) as TimeWindow[]} />
      {query.isPending && <DashboardSkeleton label="Loading learning progress" />}
      {query.error && <DashboardError error={query.error} retry={() => void query.refetch()} />}
      {query.data && <ProgressPlot key={period} points={query.data.slice(-windows[period])} total={mode === 'Total Words'} />}
    </DashboardCard>
  );
}
