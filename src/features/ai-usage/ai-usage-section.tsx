import { View } from 'react-native';
import { AppText } from '@/shared/ui/text';
import { Button } from '@/shared/ui/button';
import { features, type AIFeature } from './ai-usage-api';
import { useAIUsage } from './use-ai-usage';

export function AIUsageSection() {
  const { data, isError, refetch } = useAIUsage();
  if (isError) return <Button label="Retry loading AI usage" variant="secondary" onPress={() => void refetch()} />;
  if (!data) return <AppText accessibilityLiveRegion="polite">Loading AI usage…</AppText>;
  const progress = Math.min(100, Math.round(100 * data.used / Math.max(1, data.allowance)));
  return <View className="gap-3 rounded-xl border border-light-border p-4 dark:border-dark-border">
    <AppText variant="heading">{data.remaining} of {data.allowance} daily credits remaining</AppText>
    <AppText variant="muted">{data.used} used{data.reserved ? ` · ${data.reserved} in progress` : ''}</AppText>
    <View accessibilityRole="progressbar" accessibilityLabel="Daily AI credits used" accessibilityValue={{ min: 0, max: 100, now: progress }}
      className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
      <View className="h-full rounded-full bg-blue-600" style={{ width: `${progress}%` }} />
    </View>
    <AppText variant="muted">Resets {new Date(data.resetAt).toLocaleString()}</AppText>
    {data.warning && <AppText accessibilityLiveRegion="polite">You’ve reached your daily allowance.
      {data.mode === 'SOFT_LIMIT' ? ' AI actions can still run.' : ''}</AppText>}
    {data.mode === 'MONITOR_ONLY' && <AppText variant="muted">Your allowance is tracked for reference.</AppText>}
    {(Object.keys(features) as AIFeature[]).map((feature) => (
      <View key={feature} className="gap-1 border-t border-light-border pt-2 dark:border-dark-border">
        <AppText>{features[feature][0]}</AppText>
        <AppText variant="muted">
          {data.costs[feature] ? `${data.costs[feature]} credits${feature === 'QUIZ_GENERATION' ? ' per 10 words' : ''}` : 'Free'}
          {' · '}{data.breakdown[feature] ?? 0} used today
        </AppText>
      </View>
    ))}
    <AppText variant="muted">Manual entry, Cambridge and Free Dictionary imports, standard reviews and quizzes, saved hints, and available cached AI results are free.</AppText>
  </View>;
}
