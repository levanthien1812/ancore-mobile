import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, type ScrollView, View } from 'react-native';

import { useSessionStore } from '@/features/auth/session-store';
import { getErrorMessage } from '@/shared/api/api-error';
import { Button } from '@/shared/ui/button';
import { Screen } from '@/shared/ui/screen';
import { AppText } from '@/shared/ui/text';

import { reviewApi, reviewKey } from './review-api';
import { useReviewAudio } from './review-audio';
import { ReviewCard } from './review-card';
import { ReviewHistory } from './review-history';
import { ReviewLoading, ReviewRetry, ReviewSetup, reviewSurface } from './review-setup';
import { ReviewStatistics } from './review-statistics';
import { ReviewCompletion } from './review-summary';
import { useReviewSession } from './use-review-session';

const tabs = [
  { value: 'start', label: 'Start Review' },
  { value: 'history', label: 'Review history' },
  { value: 'stats', label: 'Statistics' },
] as const;
type ReviewTab = typeof tabs[number]['value'];

function Review({ userId }: { userId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const { tab: routeTab, sessionId: routeSession } = useLocalSearchParams<{ tab?: string; sessionId?: string }>();
  const [tab, setTab] = useState<ReviewTab | null>(null);
  const [sessionId, setSessionId] = useState<string | null>();
  const [date, setDate] = useState(() => new Date());
  const selected = tab ?? (routeTab === 'stats' ? 'stats' : routeTab === 'history' || routeSession ? 'history' : 'start');
  const feedback = useReviewAudio();
  const flow = useReviewSession(userId, feedback);
  const overview = useQuery({
    queryKey: [...reviewKey(userId), 'overview'], queryFn: ({ signal }) => reviewApi.overview(signal),
  });
  const showIpa = overview.data?.preferences.showIpa;
  const position = flow.active?.checkpoint.position;
  const activeId = flow.active?.session.id;
  const summaryId = flow.summary?.id;

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [selected, position, activeId, summaryId]);

  useFocusEffect(useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: reviewKey(userId) });
  }, [queryClient, userId]));

  return (
    <Screen wide edges={['left', 'right']} scrollRef={scrollRef}>
      <View className="w-full max-w-2xl self-center gap-4">
        <AppText variant="title" accessibilityRole="header">Review</AppText>
        {!flow.active && (
          <View accessibilityRole="tablist" className="flex-row flex-wrap gap-1 rounded-xl bg-slate-200 p-1 dark:bg-dark-surface">
            {tabs.map(({ label, value }) => (
              <Pressable key={value} accessibilityRole="tab" accessibilityState={{ selected: selected === value }}
                onPress={() => setTab(value)}
                className={`min-h-11 flex-1 items-center justify-center rounded-lg px-2 py-1 active:opacity-75
                  ${selected === value ? 'bg-light-surface dark:bg-slate-700' : ''}`}>
                <AppText className={`text-center text-sm ${selected === value ? 'font-bold text-blue-900 dark:text-blue-200' : 'font-medium'}`}>
                  {label}
                </AppText>
              </Pressable>
            ))}
          </View>
        )}
        {flow.active ? <ReviewCard flow={flow} />
          : selected === 'history' ? <ReviewHistory userId={userId} date={date} setDate={setDate} showIpa={showIpa}
            sessionId={sessionId === undefined ? routeSession : sessionId ?? undefined} browse={() => setSessionId(null)} />
            : selected === 'stats' ? <ReviewStatistics userId={userId} />
              : flow.summary ? (
                <ReviewCompletion key={flow.summary.id} session={flow.summary}
                  streak={overview.error ? 0 : overview.data?.currentStreak} showIpa={showIpa}
                  again={() => { flow.showSetup(); void overview.refetch(); }}
                  history={() => {
                    setSessionId(flow.summary?.completedAt ? flow.summary.id : null);
                    setDate(new Date());
                    setTab('history');
                  }} dashboard={() => router.navigate('/')} />
              ) : (
                <>
                  {(flow.saved.isPending || overview.isPending) && <ReviewLoading label="Loading review…" />}
                  {flow.saved.error && <ReviewRetry message="Your saved review could not be read. Try again to recover it."
                    retry={() => void flow.saved.refetch()} />}
                  {overview.error && <ReviewRetry message={getErrorMessage(overview.error)} retry={() => void overview.refetch()} />}
                  {overview.data && !flow.saved.isPending && !flow.saved.error && (
                    <ReviewSetup overview={overview.data} flow={flow} openWords={() => router.navigate('/words')} />
                  )}
                  {flow.saved.data && !overview.data && (
                    <View className={reviewSurface}>
                      {flow.error && <AppText variant="error" accessibilityRole="alert">{flow.error}</AppText>}
                      <Button label="Resume Review" busy={flow.running === 'resume'} onPress={() => {
                        if (flow.saved.data) void flow.resume(flow.saved.data);
                      }} />
                    </View>
                  )}
                </>
              )}
      </View>
    </Screen>
  );
}

export function ReviewScreen() {
  const session = useSessionStore((state) => state.state);
  return session.status === 'signedIn' ? <Review key={session.user.id} userId={session.user.id} /> : null;
}
