import { Link } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { AIUsageRange, AIUsageStatistics } from '@/features/ai-usage/ai-usage-api';
import { useAIUsage, useAIUsageStatistics } from '@/features/ai-usage/use-ai-usage';
import type { AppSymbol } from '@/features/navigation/destinations';
import { AppText } from '@/shared/ui/text';

import { UsageDonut, UsageHistoryChart } from './ai-usage-charts';
import { DashboardCard, DashboardError, DashboardPair, DashboardSkeleton } from './dashboard-ui';

const whole = new Intl.NumberFormat();
const decimal = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
const ranges = [7, 30] as const;
const icons = {
  WORD_AUTOFILL: { ios: 'wand.and.stars', android: 'auto_awesome', web: 'auto_awesome' },
  WORD_ENRICHMENT: { ios: 'book.closed', android: 'menu_book', web: 'menu_book' },
  REVIEW_HINT: { ios: 'lightbulb', android: 'lightbulb', web: 'lightbulb' },
  QUIZ_GENERATION: { ios: 'checkmark.seal', android: 'task_alt', web: 'task_alt' },
  TALK_RESPONSE: { ios: 'bubble.left.and.bubble.right', android: 'forum', web: 'forum' },
  DISTRACTOR_GENERATION: { ios: 'square.stack', android: 'layers', web: 'layers' },
} as const satisfies Record<AIUsageStatistics['today'][number]['feature'], AppSymbol>;

function Metrics({ items }: { items: { label: string; value: string }[] }) {
  return (
    <View className="flex-row flex-wrap gap-2">
      {items.map(({ label, value }) => (
        <View key={label} className="min-w-0 grow basis-28 gap-0.5 rounded-lg bg-slate-100 p-2 dark:bg-slate-800">
          <AppText variant="muted" className="text-xs">{label}</AppText>
          <AppText className="text-sm font-semibold tabular-nums">{value}</AppText>
        </View>
      ))}
    </View>
  );
}

function DailyOverview({ data }: { data: NonNullable<ReturnType<typeof useAIUsage>['data']> }) {
  const { allowance, remaining, used, reserved } = data;
  const ratio = allowance ? remaining / allowance : 0;
  const color = !ratio ? '#64748b' : ratio > 0.5 ? '#8b5cf6' : ratio >= 0.2 ? '#d97706' : '#dc2626';
  return (
    <>
      <View className="flex-row flex-wrap items-center gap-3">
        <UsageDonut items={[{ portion: ratio, color }]}>
          <AppText variant="heading" className="tabular-nums">{whole.format(remaining)}</AppText>
          <AppText variant="muted" className="text-xs">credits left</AppText>
        </UsageDonut>
        <View className="min-w-32 flex-1 gap-1">
          {[
            ['Daily allowance', whole.format(allowance)],
            ['Credits used', whole.format(used)],
            ['Usage', allowance ? `${decimal.format(100 * used / allowance)}%` : '—'],
            ...(reserved ? [['In progress', whole.format(reserved)]] : []),
          ].map(([label, value]) => (
            <View key={label} className="flex-row flex-wrap justify-between gap-x-2">
              <AppText variant="muted" className="text-sm">{label}</AppText>
              <AppText className="text-sm font-medium tabular-nums">{value}</AppText>
            </View>
          ))}
        </View>
      </View>
      <AppText variant="muted" className="text-xs">
        Resets {new Date(data.resetAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })} local time.
      </AppText>
    </>
  );
}

function FeatureBreakdown({ features }: { features: AIUsageStatistics['today'] }) {
  const total = features.reduce((sum, feature) => sum + feature.credits, 0);
  if (!total && !features.some((feature) => feature.generations > 0)) {
    return <AppText variant="muted" className="text-sm">No AI credits used today. Your feature breakdown will appear here as you use AI.</AppText>;
  }

  return (
    <View className="gap-3">
      {total > 0 ? (
        <View className="self-center">
          <UsageDonut items={features.map(({ color, credits }) => ({ color, portion: credits / total }))}>
            <AppText variant="heading" className="tabular-nums">{whole.format(total)}</AppText>
            <AppText variant="muted" className="text-xs">credits used</AppText>
          </UsageDonut>
        </View>
      ) : <AppText variant="muted" className="text-sm">No credits used today.</AppText>}
      <View className="flex-row flex-wrap gap-2">
        {features.map(({ feature, label, color, credits, generations }) => (
          <View key={feature} className="min-w-0 grow basis-36 flex-row items-start gap-1.5">
            <SymbolView name={icons[feature]} size={16} tintColor={color} accessible={false} />
            <View className="min-w-0 flex-1">
              <AppText className="text-sm font-medium">{label}</AppText>
              <AppText variant="muted" className="text-xs">{whole.format(generations)} generated · {whole.format(credits)} credits</AppText>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

function History({ data, range }: { data: AIUsageStatistics; range: AIUsageRange }) {
  const { days, history, today } = data;
  const top = today.find(({ feature }) => feature === history.topFeature)?.label;
  return (
    <>
      <UsageHistoryChart key={range} days={days} />
      {history.used === 0 && <AppText variant="muted" className="text-sm">No credits used in this period.</AppText>}
      <AppText variant="muted" className="text-xs">
        Dashed line shows the daily allowance. Days follow the UTC quota reset.
        {history.unknownAllowanceDays > 0 && ' Gaps mark days without a recorded allowance.'}
      </AppText>
      <Metrics items={[
        { label: 'Total credits used', value: whole.format(history.used) },
        { label: 'Daily average', value: decimal.format(history.average) },
        { label: 'Daily peak', value: whole.format(history.peak) },
        { label: 'Successful generations', value: whole.format(history.generations) },
        { label: 'Most used feature', value: top ?? '—' },
        { label: 'Days at allowance', value: whole.format(history.limitDays) },
      ]} />
    </>
  );
}

function Efficiency({ data, range }: { data: AIUsageStatistics['efficiency']; range: AIUsageRange }) {
  return (
    <>
      <AppText variant="muted" className="text-xs">Last {range} days</AppText>
      <Metrics items={[
        { label: 'Credits saved', value: data.creditsSaved === null ? '—' : whole.format(data.creditsSaved) },
        { label: 'Cache hits', value: whole.format(data.cacheHits) },
        { label: 'Words without AI autofill', value: data.nonAIWordPercent === null ? '—' : `${decimal.format(data.nonAIWordPercent)}%` },
      ]} />
      {data.unpricedCacheHits > 0 && (
        <AppText variant="muted" className="text-xs">The original credit price is unavailable for {whole.format(data.unpricedCacheHits)} of these cache hits.</AppText>
      )}
      {data.nonAIWordPercent === null ? (
        <AppText variant="muted" className="text-sm">No saved words were added in this period.</AppText>
      ) : (
        <View className="gap-2">
          <AppText className="text-sm font-semibold">Word creation methods</AppText>
          <View className="h-2.5 flex-row overflow-hidden rounded-full" accessible={false}>
            {data.words.map(({ method, percent, color }) => (
              <View key={method} style={{ width: `${percent}%`, backgroundColor: color }} />
            ))}
          </View>
          {data.words.map(({ method, label, color, percent, count }) => (
            <View key={method} className="flex-row items-center justify-between gap-2">
              <View className="min-w-0 flex-1 flex-row items-center gap-1.5">
                <View className="size-2 rounded-full" style={{ backgroundColor: color }} />
                <AppText className="shrink text-xs">{label}</AppText>
              </View>
              <AppText variant="muted" className="text-xs tabular-nums">{whole.format(count)} · {decimal.format(percent)}%</AppText>
            </View>
          ))}
          <AppText variant="muted" className="text-xs">
            Uses the source saved with each word. Some older words were assigned the Cambridge source. Words added without AI autofill can still use AI enrichment.
          </AppText>
        </View>
      )}
    </>
  );
}

export function AIUsageDashboard({ userId, wide }: { userId: string; wide: boolean }) {
  const [range, setRange] = useState<AIUsageRange>(7);
  const usage = useAIUsage();
  const statistics = useAIUsageStatistics(userId, range);
  const data = statistics.data;
  const fallback = statistics.error
    ? <DashboardError error={statistics.error} retry={() => void statistics.refetch()} />
    : <DashboardSkeleton label="Loading AI usage statistics" />;

  return (
    <View className="gap-3 pt-2">
      <AppText variant="heading" accessibilityRole="header">AI Usage</AppText>
      <DashboardPair wide={wide}
        left={<DashboardCard title="Today’s credits" action={
          <Link href={{ pathname: '/settings', params: { section: 'ai-usage' } }} asChild>
            <Pressable accessibilityRole="link" className="min-h-11 justify-center px-1 active:opacity-70">
              <AppText className="text-xs font-semibold text-blue-800 dark:text-blue-200">AI Usage settings</AppText>
            </Pressable>
          </Link>
        }>
          {usage.data ? <DailyOverview data={usage.data} /> : usage.error
            ? <DashboardError error={usage.error} retry={() => void usage.refetch()} />
            : <DashboardSkeleton label="Loading daily AI usage" />}
        </DashboardCard>}
        right={<DashboardCard title="Today by feature">
          {data ? <FeatureBreakdown features={data.today} /> : fallback}
        </DashboardCard>}
      />
      <DashboardPair wide={wide}
        left={<DashboardCard title="Usage history">
          <View className="flex-row flex-wrap gap-2">
            {ranges.map((option) => (
              <Pressable key={option} accessibilityRole="button" accessibilityState={{ selected: option === range }}
                onPress={() => setRange(option)} className={`min-h-11 justify-center rounded-lg border px-3 active:opacity-70 ${
                  option === range ? 'border-violet-300 bg-violet-100 dark:border-violet-600 dark:bg-violet-950'
                    : 'border-light-border dark:border-dark-border'}`}>
                <AppText className="text-sm font-medium">Last {option} days</AppText>
              </Pressable>
            ))}
          </View>
          {data ? <History data={data} range={range} /> : fallback}
        </DashboardCard>}
        right={<DashboardCard title="AI efficiency">
          {data ? <Efficiency data={data.efficiency} range={range} /> : fallback}
        </DashboardCard>}
      />
    </View>
  );
}
