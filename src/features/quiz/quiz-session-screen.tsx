import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Animated, type ScrollView, View } from 'react-native';

import { useSessionStore } from '@/features/auth/session-store';
import { invalidateDashboard } from '@/features/home/dashboard-api';
import { ReviewLoading, ReviewRetry, reviewSurface } from '@/features/review/review-setup';
import { useReviewAnimation } from '@/features/review/use-review-animation';
import { wordQueryKey } from '@/features/words/use-words';
import { getErrorMessage } from '@/shared/api/api-error';
import { Button } from '@/shared/ui/button';
import { Screen } from '@/shared/ui/screen';
import { AppText } from '@/shared/ui/text';

import { quizApi, quizKey } from './quiz-api';
import { useQuizFeedback } from './quiz-audio';
import type { Quiz } from './quiz-contract';
import { retryAnswers } from './quiz-model';
import { QuizQuestion } from './quiz-question';
import { QuizResults } from './quiz-summary';
import { useQuizDuration } from './use-quiz-duration';

const sessionKey = (userId: string, quizId: string) => [...quizKey(userId), 'session', quizId] as const;

function QuizSession({ quiz, userId, reload }: { quiz: Quiz; userId: string; reload: () => void }) {
  const router = useRouter();
  const client = useQueryClient();
  const feedback = useQuizFeedback();
  const duration = useQuizDuration(quiz.durationSeconds, !quiz.complete);
  const [pinned, pin] = useState<string>();
  const [retry, setRetry] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const working = useRef(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const answers = retry ? retryAnswers(quiz) : quiz.quizAnswers;
  const isReady = (answer: Quiz['quizAnswers'][number]) => retry ? answer.retried : answer.isUnreached === false;
  const index = pinned ? answers.findIndex((answer) => answer.id === pinned) : answers.findIndex((answer) => !isReady(answer));
  const current = answers[index];
  const reveal = !!current && isReady(current);
  const finalStep = !answers.some((answer) => answer.id !== current?.id && !isReady(answer));
  const showFeedback = retry || quiz.preferences.showFeedback;
  const fade = useReviewAnimation(current?.id ?? quiz.status, 150);

  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [current?.id, quiz.complete, retry]);

  const answerMutation = useMutation({ mutationFn: ({ answerId, value }: { answerId: string; value: string | null }) =>
    quizApi.answer(quiz.id, answerId, value, duration(), retry) });
  const progress = useMutation({ mutationFn: (finish: boolean) => quizApi.progress(quiz.id, duration(), finish) });
  const newAttempt = useMutation({ mutationFn: () => quizApi.retry(quiz.id) });

  function update(updated: Quiz, words = false) {
    if (words || updated.complete) void invalidateDashboard(client, userId);
    client.setQueryData(sessionKey(userId, quiz.id), updated);
    void client.invalidateQueries({ queryKey: quizKey(userId), predicate: (query) => query.queryKey[2] !== 'session' });
    if (words) {
      void client.invalidateQueries({ queryKey: wordQueryKey(userId) });
    }
  }

  async function run(task: () => Promise<void>) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setError('');
    try {
      await client.cancelQueries({ queryKey: sessionKey(userId, quiz.id) });
      await task();
    } catch (failure) {
      setError(getErrorMessage(failure));
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  async function finish() {
    const result = await progress.mutateAsync(true);
    pin(undefined);
    update(result);
    if (result.complete) {
      setCelebrating(true);
      feedback('complete');
    }
  }

  function next() {
    if (retry) {
      pin(undefined);
      if (finalStep) setRetry(false);
    } else if (finalStep) void run(finish);
    else pin(undefined);
  }

  function submit(value: string | null, timedOut: boolean) {
    if (!current || reveal) return;
    void run(async () => {
      pin(current.id);
      const updated = await answerMutation.mutateAsync({ answerId: current.id, value });
      const result = updated.quizAnswers.find((answer) => answer.id === current.id);
      update(updated, !retry);
      if (showFeedback && result && (value !== null || timedOut)) {
        feedback((retry ? result.isCorrectAfterRetry : result.isCorrect) ? 'correct' : 'wrong');
      }
      if ((retry && value === null) || (!showFeedback && !timedOut)) {
        pin(undefined);
        if (finalStep && retry) setRetry(false);
        else if (finalStep) await finish();
      }
    });
  }

  function back(tab: 'start' | 'history') {
    router.dismissTo({ pathname: '/quizzes', params: { tab, words: '', quizId: '' } });
  }

  return (
    <Screen wide edges={['left', 'right', 'bottom']} scrollRef={scroll}>
      <View className="w-full max-w-2xl self-center gap-3">
        {error && <View className="gap-2">
          <AppText variant="error" accessibilityRole="alert">{error}</AppText>
          <Button label="Reload quiz" variant="secondary" onPress={() => { setError(''); pin(undefined); reload(); }} />
        </View>}
        {quiz.complete && !retry ? (
          <QuizResults quiz={quiz} celebrating={celebrating} endCelebration={() => setCelebrating(false)}
            retryMissed={() => { pin(undefined); setRetry(true); }} retrying={busy}
            retryQuiz={() => void run(async () => {
              const created = await newAttempt.mutateAsync();
              void client.invalidateQueries({ queryKey: quizKey(userId) });
              router.replace({ pathname: '/quizzes/[quizId]', params: { quizId: created.id } } as Href);
            })}
            history={() => back('history')} again={() => back('start')} />
        ) : (
          <>
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              <AppText variant="heading" accessibilityRole="header">{retry ? 'Retry round' : 'Quiz session'}</AppText>
              <Button label={retry ? 'Back to results' : 'Pause quiz'} variant="secondary" disabled={busy}
                onPress={retry ? () => { pin(undefined); setRetry(false); } : () => void run(async () => {
                  const updated = await progress.mutateAsync(false);
                  update(updated);
                  back('start');
                })} />
            </View>
            <View className="flex-row gap-1" accessibilityRole="progressbar" accessibilityLabel="Quiz progress"
              accessibilityValue={{ min: 0, max: answers.length, now: answers.filter(isReady).length }}>
              {answers.map((answer) => <View key={answer.id} className={`h-1.5 flex-1 rounded-full ${answer.id === current?.id
                ? 'bg-[#efa206]' : isReady(answer) ? 'bg-[#4988c4]' : 'bg-slate-200 dark:bg-slate-700'}`} />)}
            </View>
            {current ? <Animated.View style={{ opacity: fade }}>
              <QuizQuestion key={`${current.id}:${retry}`} answer={current} index={index} total={answers.length}
                limit={retry ? 0 : quiz.preferences.timeLimit} busy={busy} retry={retry} revealed={reveal}
                feedback={showFeedback} showIpa={quiz.preferences.showIpa} includeAudioQuestions={quiz.preferences.includeAudioQuestions}
                finalStep={finalStep} submit={submit} next={next}
                keySound={() => feedback('key')} selectionSound={() => feedback('selection')} />
            </Animated.View> : <View className={reviewSurface}>
              <AppText>{retry ? 'Retry round complete.' : 'All questions are saved.'}</AppText>
              <Button label={retry ? 'View results' : 'Finish quiz'} busy={busy}
                onPress={retry ? () => setRetry(false) : () => void run(finish)} />
            </View>}
          </>
        )}
      </View>
    </Screen>
  );
}

function OwnedQuiz({ userId, quizId }: { userId: string; quizId: string }) {
  const query = useQuery({
    queryKey: sessionKey(userId, quizId), queryFn: ({ signal }) => quizApi.session(quizId, signal),
  });
  if (query.data) return <QuizSession quiz={query.data} userId={userId} reload={() => void query.refetch()} />;
  return (
    <Screen wide edges={['left', 'right', 'bottom']}>
      {query.isPending ? <ReviewLoading label="Loading quiz…" />
        : <ReviewRetry message={getErrorMessage(query.error)} retry={() => void query.refetch()} />}
    </Screen>
  );
}

export function QuizSessionScreen() {
  const { quizId } = useLocalSearchParams<{ quizId: string }>();
  const user = useSessionStore((state) => state.state);
  return user.status === 'signedIn' && quizId
    ? <OwnedQuiz key={`${user.user.id}:${quizId}`} userId={user.user.id} quizId={quizId} /> : null;
}
