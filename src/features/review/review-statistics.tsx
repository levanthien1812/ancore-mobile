import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';

import { WordChoices } from '@/features/words/word-controls';
import { getErrorMessage } from '@/shared/api/api-error';
import { AppText } from '@/shared/ui/text';

import { reviewApi, reviewKey } from './review-api';
import type { Period } from './review-contract';
import { durationLabel, ratingOrder, ratings } from './review-model';
import { ReviewLoading, ReviewRetry, reviewSurface } from './review-setup';

const options = [
  { value: '7_days', label: '7 days' }, { value: '1_month', label: '1 month' }, { value: 'all_time', label: 'All time' },
] as const;
const change = (value: number) => value > 0 ? `+${value}` : String(value);

export function ReviewStatistics({ userId }: { userId: string }) {
  const [period, setPeriod] = useState<Period>('7_days');
  const stats = useQuery({
    queryKey: [...reviewKey(userId), 'stats', period], queryFn: ({ signal }) => reviewApi.stats(period, signal),
  });
  const data = stats.data;
  const previous = data?.periodComparison;
  const max = Math.max(1, ...(data?.dailyPerformanceTrend.map(({ totalWords }) => totalWords) ?? []));
  const rated = data && Object.values(data.performanceCounts).reduce((sum, count) => sum + count, 0);
  return (
    <View className="gap-3">
      <View className={reviewSurface}>
        <AppText variant="heading" accessibilityRole="header">Review statistics</AppText>
        <WordChoices label="Period" options={options} value={period} onChange={setPeriod} />
      </View>
      {stats.isPending && <ReviewLoading label="Loading review statistics…" />}
      {stats.error && <ReviewRetry message={getErrorMessage(stats.error)} retry={() => void stats.refetch()} />}
      {data && (
        <>
          <View className="flex-row flex-wrap gap-2">
            {[
              { label: 'Words reviewed', value: data.totalWordsReviewed, delta: previous && `${change(previous.wordsReviewedChangePercentage)}%` },
              { label: 'Study time', value: durationLabel(data.totalStudyTimeSeconds), delta: previous && `${change(previous.studyTimeChangeAmount)}s` },
              { label: 'Accuracy', value: `${data.accuracyPercentage}%`, delta: previous && `${change(previous.accuracyChangePercentage)} pts` },
              { label: 'Words per day', value: data.wordsPerDay },
              { label: 'Current streak', value: `${data.currentReviewStreak} ${data.currentReviewStreak === 1 ? 'day' : 'days'}` },
              { label: 'Best streak', value: `${data.bestReviewStreak} ${data.bestReviewStreak === 1 ? 'day' : 'days'}` },
            ].map(({ label, value, delta }) => (
              <View key={label} className="min-w-[145px] flex-1 gap-1 rounded-xl border border-light-border bg-light-surface p-3 dark:border-dark-border dark:bg-dark-surface">
                <AppText variant="muted" className="text-sm">{label}</AppText>
                <AppText variant="heading">{value}</AppText>
                {delta && <AppText variant="muted" className="text-xs">{delta} vs previous period</AppText>}
              </View>
            ))}
          </View>
          <View className={reviewSurface}>
            <AppText variant="heading">Words reviewed this week</AppText>
            {data.dailyPerformanceTrend.map(({ date, totalWords, goodEasyPercentage }) => (
              <View key={date} accessibilityLabel={`${date}, ${totalWords} reviewed, ${goodEasyPercentage}% good or easy`}
                className="flex-row flex-wrap items-center gap-2">
                <AppText className="w-12 text-sm">{date}</AppText>
                <View className="min-w-8 flex-1 overflow-hidden rounded-full bg-blue-50 dark:bg-blue-950">
                  <View className="h-2 rounded-full bg-[#4988c4]" style={{ width: `${100 * totalWords / max}%` }}>
                    <View className="h-full rounded-full bg-[#134686] dark:bg-blue-300" style={{ width: `${goodEasyPercentage}%` }} />
                  </View>
                </View>
                <AppText className="text-sm">{totalWords} · {goodEasyPercentage}% good/easy</AppText>
              </View>
            ))}
          </View>
          <View className={reviewSurface}>
            <AppText variant="heading">Review outcomes</AppText>
            {rated ? (
              <>
                <View className="h-3 flex-row overflow-hidden rounded-full">
                  {ratingOrder.map((rating) => data.performanceCounts[rating] > 0 && (
                    <View key={rating} style={{ flex: data.performanceCounts[rating], backgroundColor: ratings[rating].color }} />
                  ))}
                </View>
                <View className="flex-row flex-wrap gap-x-4 gap-y-2">
                  {ratingOrder.map((rating) => (
                    <View key={rating} className="flex-row items-center gap-2">
                      <View className="h-3 w-3 rounded-full border border-light-border dark:border-dark-border" style={{ backgroundColor: ratings[rating].color }} />
                      <AppText className="text-sm">{ratings[rating].label} ({data.performanceCounts[rating]})</AppText>
                    </View>
                  ))}
                </View>
              </>
            ) : <AppText variant="muted">No review outcomes in this period.</AppText>}
          </View>
        </>
      )}
    </View>
  );
}
