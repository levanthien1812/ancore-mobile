import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';

import { dateKey, durationLabel } from '@/features/review/review-model';
import { invalidateDashboard } from '@/features/home/dashboard-api';
import { ReviewLoading, ReviewRetry, reviewSurface } from '@/features/review/review-setup';
import { WordChoices, WordSheet } from '@/features/words/word-controls';
import { getErrorMessage } from '@/shared/api/api-error';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';

import { quizApi, quizKey } from './quiz-api';
import { statuses, type QuizSummary } from './quiz-contract';

const treatments = {
  InProgress: { label: 'In progress', color: '#b65b00' },
  Perfect: { label: 'Perfect', color: '#3e78c9' },
  Excellent: { label: 'Excellent', color: '#488212' },
  NeedsReview: { label: 'Needs review', color: '#c53131' },
};
type Filter = 'All' | typeof statuses[number];

export function QuizHistory({ userId, open, initialId }: { userId: string; open: (id: string) => void; initialId?: string }) {
  const client = useQueryClient();
  const [id, setId] = useState(initialId);
  const [status, setStatus] = useState<Filter>('All');
  const [date, setDate] = useState('');
  const [picker, setPicker] = useState(false);
  const [visible, setVisible] = useState(5);
  const [removing, setRemoving] = useState<QuizSummary>();
  const [error, setError] = useState('');
  const history = useQuery({
    queryKey: [...quizKey(userId), 'history', id], queryFn: ({ signal }) => quizApi.history(id, signal),
    placeholderData: keepPreviousData,
  });
  const refresh = () => void client.invalidateQueries({ queryKey: quizKey(userId) });
  const retry = useMutation({
    mutationFn: quizApi.retry,
    onSuccess: (quiz) => { refresh(); open(quiz.id); },
    onError: (failure) => setError(getErrorMessage(failure)),
  });
  const remove = useMutation({
    mutationFn: quizApi.remove,
    onSuccess: () => { refresh(); void invalidateDashboard(client, userId); setRemoving(undefined); },
    onError: (failure) => setError(getErrorMessage(failure)),
  });
  const items = history.data ?? [];
  const day = (quiz: QuizSummary) => dateKey(new Date(quiz.createdAt));
  const dates = [...new Set(items.map(day))];
  const onDate = items.filter((quiz) => !date || day(quiz) === date);
  const filtered = onDate.filter((quiz) => status === 'All' || quiz.status === status);
  return (
    <View className="gap-3">
      <View className={reviewSurface}>
        <AppText variant="heading" accessibilityRole="header">Recent Quizzes</AppText>
        {id && <Button label="Browse all quizzes" variant="secondary" onPress={() => setId(undefined)} />}
        <Button label={date || 'Filter by date'} variant="secondary" onPress={() => setPicker(true)} />
        <WordChoices<Filter> label="Status" value={status}
          options={[{ value: 'All', label: `All (${onDate.length})` }, ...statuses.map((value) => ({
            value, label: `${treatments[value].label} (${onDate.filter((quiz) => quiz.status === value).length})`,
          }))]} onChange={(value) => { setStatus(value); setVisible(5); }} />
      </View>
      {history.isPending && <ReviewLoading label="Loading recent quizzes…" />}
      {history.error && <ReviewRetry message={getErrorMessage(history.error)} retry={() => void history.refetch()} />}
      {!!error && <AppText variant="error" accessibilityRole="alert">{error}</AppText>}
      {!history.isPending && !history.error && !filtered.length && (
        <View className={reviewSurface}><AppText variant="muted">No quizzes found.</AppText></View>
      )}
      {filtered.slice(0, visible).map((quiz) => {
        const { label, color } = treatments[quiz.status];
        const inProgress = quiz.status === 'InProgress';
        const percentage = quiz.totalQuestions ? Math.round((inProgress ? quiz.completedQuestions : quiz.correctAnswers) * 100 / quiz.totalQuestions) : 0;
        return (
          <View key={quiz.id} className={reviewSurface}>
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              <View className="rounded-full border px-2 py-1" style={{ borderColor: color, backgroundColor: `${color}22` }}>
                <AppText className="text-sm font-semibold">{label}</AppText>
              </View>
              <AppText variant="muted" className="text-sm">{new Date(quiz.createdAt).toLocaleDateString()}</AppText>
            </View>
            <AppText variant="heading">{percentage}% {inProgress ? 'completed' : 'score'}</AppText>
            <View accessibilityRole="progressbar" accessibilityLabel={inProgress ? 'Questions completed' : 'Quiz score'}
              accessibilityValue={{ min: 0, max: 100, now: percentage }}
              className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
              <View className="h-full" style={{ width: `${percentage}%`, backgroundColor: color }} />
            </View>
            <AppText variant="muted">{quiz.totalQuestions} questions · {durationLabel(quiz.durationSeconds)}</AppText>
            <View className="flex-row flex-wrap gap-2">
              <Button label={inProgress ? 'Continue Quiz' : 'View details'} onPress={() => open(quiz.id)} />
              {!inProgress && <Button label="Retry quiz" variant="secondary" disabled={retry.isPending}
                onPress={() => { setError(''); retry.mutate(quiz.id); }} />}
              <Button label="Delete" variant="secondary" onPress={() => { setError(''); setRemoving(quiz); }} />
            </View>
          </View>
        );
      })}
      {visible < filtered.length && <Button label="Load more" variant="secondary" onPress={() => setVisible(visible + 5)} />}
      {picker && (
        <WordSheet title="Filter by date" onClose={() => setPicker(false)}>
          <View className="gap-2">
            <Button label="Any date" onPress={() => { setDate(''); setVisible(5); setPicker(false); }} />
            {dates.map((value) => <Button key={value} label={value} variant="secondary"
              onPress={() => { setDate(value); setVisible(5); setPicker(false); }} />)}
          </View>
        </WordSheet>
      )}
      {removing && (
        <WordSheet title="Delete this quiz?" onClose={() => { if (!remove.isPending) setRemoving(undefined); }}>
          <View className="gap-3">
            <AppText>This removes the session from your history. Word proficiency changes are kept.</AppText>
            {!!error && <AppText variant="error" accessibilityRole="alert">{error}</AppText>}
            <Button label="Delete quiz" busy={remove.isPending} onPress={() => { setError(''); remove.mutate(removing.id); }} />
          </View>
        </WordSheet>
      )}
    </View>
  );
}
