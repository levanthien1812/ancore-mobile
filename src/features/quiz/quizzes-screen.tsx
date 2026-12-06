import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useFocusEffect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';

import { useSessionStore } from '@/features/auth/session-store';
import { creditLabel, quizCreditUnits, useAIOperation } from '@/features/ai-usage/use-ai-usage';
import { ReviewLoading, ReviewRetry, reviewSurface } from '@/features/review/review-setup';
import { getErrorMessage } from '@/shared/api/api-error';
import { Button } from '@/shared/ui/button';
import { Screen } from '@/shared/ui/screen';
import { AppText } from '@/shared/ui/text';

import { quizApi, quizKey } from './quiz-api';
import { useQuizLoading } from './quiz-audio';
import { dismissIncompleteQuiz, isIncompleteQuizDismissed } from './quiz-dismissal';
import { QuizHistory } from './quiz-history';
import { parseSelection } from './quiz-model';

function QuizSetup({ userId, words, open }: { userId: string; words?: string[]; open: (id: string) => void }) {
  const router = useRouter();
  const client = useQueryClient();
  const ai = useAIOperation('QUIZ_GENERATION');
  const overview = useQuery({
    queryKey: [...quizKey(userId), 'overview', words], queryFn: ({ signal }) => quizApi.overview(words, signal),
  });
  const incomplete = overview.data?.incomplete;
  const dismissalKey = ['quiz-dismissal', userId, incomplete?.id] as const;
  const dismissal = useQuery({
    queryKey: dismissalKey,
    queryFn: () => incomplete ? isIncompleteQuizDismissed(userId, incomplete.id) : false,
    enabled: !!incomplete,
    staleTime: Infinity,
  });
  const showIncomplete = incomplete && !dismissal.isPending && !dismissal.data;
  const start = useMutation({
    mutationFn: (enhanced: boolean) => enhanced ? ai.run(words, (key) => quizApi.start(words, key)) : quizApi.start(words),
    onSettled: () => { void client.invalidateQueries({ queryKey: quizKey(userId) }); },
    onSuccess: (quiz) => open(quiz.id),
  });
  useQuizLoading(start.isPending);
  if (overview.isPending) return <ReviewLoading label="Loading quiz setup…" />;
  if (!overview.data) return <ReviewRetry message={getErrorMessage(overview.error)} retry={() => void overview.refetch()} />;
  const { count, estimatedMinutes } = overview.data;
  return (
    <>
      {showIncomplete && <View className={reviewSurface}>
        <AppText variant="heading">Incomplete Quiz Found</AppText>
        <AppText variant="muted">Started {new Date(incomplete.createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}</AppText>
        <AppText variant="muted">{incomplete.answeredCount} of {incomplete.totalQuestions} questions reached</AppText>
        <View className="flex-row flex-wrap gap-2">
          <Button label="Continue Quiz" onPress={() => open(incomplete.id)} disabled={start.isPending} />
          <Button label="Dismiss" variant="secondary" onPress={() => {
            client.setQueryData(dismissalKey, true);
            void dismissIncompleteQuiz(userId, incomplete.id);
          }} />
        </View>
      </View>}
      <View className={`${reviewSurface} items-center`}>
        <AppText variant="heading" accessibilityRole="header" className="text-center text-2xl font-bold">
          {count ? 'Ready for a Quiz?' : 'No words to quiz!'}
        </AppText>
        {count > 0 && <>
          <Image source={require('@/assets/quiz/quiz-illustration.jpg')} contentFit="contain"
            style={{ width: '100%', maxWidth: 420, height: 195, borderRadius: 16 }} accessibilityElementsHidden />
          <AppText variant="muted" className="text-center">
            You have {count} {count === 1 ? 'word' : 'words'} ready to be quizzed.
          </AppText>
          <AppText variant="muted" className="text-center text-sm">
            Approx. {estimatedMinutes} {estimatedMinutes === 1 ? 'minute' : 'minutes'}
          </AppText>
          {start.error && <AppText variant="error" accessibilityRole="alert">{getErrorMessage(start.error)}</AppText>}
          <Button label={start.isPending ? 'Preparing quiz…' : 'Start Standard Quiz'}
            busy={start.isPending} onPress={() => start.mutate(false)} />
          {count <= 20 && <Button label={creditLabel('Generate AI Quiz', ai.cost === undefined ? undefined : ai.cost * quizCreditUnits(count))}
            variant="secondary" disabled={start.isPending} onPress={() => start.mutate(true)} />}
          {!!ai.balance && <AppText variant="muted">{ai.balance}{ai.warning ? ' · Daily allowance reached' : ''}</AppText>}
        </>}
        {!count && <>
          <AppText variant="muted" className="text-center">Add some new words or start learning existing ones to generate a quiz.</AppText>
          <Button label="Go to Word List" onPress={() => router.navigate('/words')} />
        </>}
      </View>
    </>
  );
}

function Quizzes({ userId }: { userId: string }) {
  const router = useRouter();
  const client = useQueryClient();
  const params = useLocalSearchParams<{ words?: string; tab?: string; quizId?: string }>();
  const tab = params.tab === 'history' ? 'history' : 'start';
  const [ignoredSelection, ignoreSelection] = useState<string>();
  const words = params.words !== ignoredSelection ? parseSelection(params.words) : undefined;
  const open = (quizId: string) => router.push({ pathname: '/quizzes/[quizId]', params: { quizId } } as Href);
  useFocusEffect(useCallback(() => {
    void client.invalidateQueries({ queryKey: quizKey(userId), predicate: (query) => query.queryKey[2] !== 'session' });
  }, [client, userId]));
  return (
    <Screen wide edges={['left', 'right']}>
      <View className="w-full max-w-2xl self-center gap-4">
        <AppText variant="title" accessibilityRole="header">Quizzes</AppText>
        <View accessibilityRole="tablist" className="flex-row gap-1 rounded-xl bg-slate-200 p-1 dark:bg-dark-surface">
          {(['start', 'history'] as const).map((value) => (
            <Pressable key={value} accessibilityRole="tab" accessibilityState={{ selected: tab === value }}
              onPress={() => router.setParams({ tab: value })}
              className={`min-h-11 flex-1 items-center justify-center rounded-lg px-2 py-1 ${tab === value
                ? 'bg-light-surface dark:bg-slate-700' : ''}`}>
              <AppText className="text-center text-sm font-semibold">{value === 'start' ? 'Start Quiz' : 'Recent Quizzes'}</AppText>
            </Pressable>
          ))}
        </View>
        {tab === 'history' ? <QuizHistory key={params.quizId || 'all'} userId={userId} initialId={params.quizId || undefined} open={open} /> :
          <>
            {words?.length ? <Button label="Use my usual word selection" variant="secondary" onPress={() => ignoreSelection(params.words)} /> : null}
            <QuizSetup key={words?.join('\n') ?? 'default'} userId={userId} words={words} open={open} />
          </>}
      </View>
    </Screen>
  );
}

export function QuizzesScreen() {
  const session = useSessionStore((state) => state.state);
  return session.status === 'signedIn' ? <Quizzes key={session.user.id} userId={session.user.id} /> : null;
}
