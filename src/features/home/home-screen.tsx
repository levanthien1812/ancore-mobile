import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, Text, useWindowDimensions, View } from 'react-native';

import { aiUsageKey } from '@/features/ai-usage/use-ai-usage';
import { useSessionStore } from '@/features/auth/session-store';
import { destinations, type AppSymbol } from '@/features/navigation/destinations';
import { wordQueryKey } from '@/features/words/use-words';
import type { WordDraft } from '@/features/words/word-contract';
import { wordIcons } from '@/features/words/word-controls';
import { newWord, WordEditor } from '@/features/words/word-editor';
import { useAppTheme } from '@/shared/theme/theme';
import { Screen } from '@/shared/ui/screen';
import { AppText } from '@/shared/ui/text';

import { ActivityCalendar } from './dashboard-activity';
import { AIUsageDashboard } from './ai-usage-dashboard';
import { dashboardApi, dashboardKey, invalidateDashboard } from './dashboard-api';
import { MasteryChart, PeriodChart, ProgressChart } from './dashboard-charts';
import type { Dashboard } from './dashboard-contract';
import { DashboardOnboarding } from './dashboard-onboarding';
import { DashboardCard, DashboardError, DashboardPair, DashboardSkeleton } from './dashboard-ui';
import { DailyWordCard, RecentVocabulary } from './dashboard-words';

function Welcome({ name, data, loading, add, review, quiz }: {
  name: string; data?: Dashboard; loading: boolean; add: () => void; review: () => void; quiz: () => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const theme = useAppTheme();
  const showIllustration = width >= 375 && fontScale < 1.25;
  const goal = data?.dailyNewWordsGoal ?? 0;
  const progress = goal ? Math.min(1, (data?.addedToday ?? 0) / goal) : 0;
  const actions: { label: string; icon: AppSymbol; run: () => void }[] = [
    { label: 'Add word', icon: wordIcons.plus, run: add },
    { label: 'Review now', icon: destinations.review.symbol, run: review },
    { label: 'Take quiz', icon: destinations.quizzes.symbol, run: quiz },
  ];
  return (
    <View className="min-w-0 grow gap-3 rounded-2xl border border-light-border bg-light-surface p-4 dark:border-dark-border dark:bg-dark-surface">
      <AppText variant="title" accessibilityRole="header" className="text-[#134686] dark:text-blue-200">Hi {name}!</AppText>
      <AppText variant="muted">Keep up the great work!</AppText>
      {loading && <DashboardSkeleton label="Loading learning statistics" />}
      <View className="flex-row items-end gap-2">
        <View className="min-w-0 flex-1 gap-2">
          {data && ([
            { label: 'Words learned', value: data.learned, image: require('@/assets/images/star.png') },
            { label: 'Current streak', value: `${data.streak} ${data.streak === 1 ? 'day' : 'days'}`, image: require('@/assets/images/fire.png') },
          ].map(({ label, value, image }) => (
            <View key={label} className="flex-row items-center gap-2 rounded-lg bg-orange-50 p-2 dark:bg-orange-950">
              <View className="rounded-full bg-orange-100 p-2 dark:bg-orange-900">
                <Image source={image} contentFit="contain" accessible={false} style={{ width: 24, height: 24 }} />
              </View>
              <View className="min-w-0 flex-1">
                <AppText variant="muted" className="text-xs">{label}</AppText>
                <AppText variant="heading">{value}</AppText>
              </View>
            </View>
          )))}
          {actions.map(({ label, run, icon }, index) => (
            <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={run}
              className={`min-h-11 flex-row items-center gap-2 rounded-lg border px-3 py-2 active:opacity-75 ${index === 0
                ? 'border-[#134686] bg-[#134686]' : 'border-light-border dark:border-dark-border'}`}>
              <SymbolView name={icon} size={18} tintColor={index === 0 ? '#fff' : theme.dark ? '#bfdbfe' : '#134686'} accessible={false} />
              <Text className={`shrink font-semibold ${index === 0 ? 'text-white' : 'text-[#134686] dark:text-blue-200'}`}>{label}</Text>
            </Pressable>
          ))}
        </View>
        {showIllustration && (
          <Image source={require('@/assets/images/learning-fire.png')} contentFit="contain" accessible={false}
            style={{ width: width >= 800 ? 102 : 94, height: 152 }} />
        )}
      </View>
      {data && (
        <View className="gap-1.5 rounded-lg bg-slate-100 p-3 dark:bg-slate-800">
          <View className="flex-row flex-wrap items-center justify-between gap-1">
            <AppText className="font-semibold">Daily new words goal</AppText>
            <AppText variant="muted" className="text-sm">{data.addedToday} / {goal} words</AppText>
          </View>
          <View accessibilityRole="progressbar" accessibilityLabel="Daily new words goal"
            accessibilityValue={{ min: 0, max: Math.max(goal, 1), now: Math.min(data.addedToday, goal) }}
            className="h-2 overflow-hidden rounded-full bg-blue-100 dark:bg-blue-950">
            <View className="h-full rounded-full bg-[#3b82f6]" style={{ width: `${progress * 100}%` }} />
          </View>
        </View>
      )}
    </View>
  );
}

function DashboardView({ userId, fallbackName }: { userId: string; fallbackName?: string | null }) {
  const router = useRouter();
  const theme = useAppTheme();
  const client = useQueryClient();
  const { width, fontScale } = useWindowDimensions();
  const [editor, setEditor] = useState<WordDraft>();
  const [refreshing, setRefreshing] = useState(false);
  const overview = useQuery({
    queryKey: [...dashboardKey(userId), 'overview'], queryFn: ({ signal }) => dashboardApi.overview(signal),
  });
  const wide = width >= 800 && fontScale <= 1.2;
  const firstName = (overview.data?.name || fallbackName || 'there').trim().split(/\s+/)[0];

  useFocusEffect(useCallback(() => {
    void invalidateDashboard(client, userId, 'active');
    void client.invalidateQueries({ queryKey: aiUsageKey(userId) });
  }, [client, userId]));

  async function refresh() {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await Promise.all([
        client.invalidateQueries({ queryKey: dashboardKey(userId) }),
        client.invalidateQueries({ queryKey: aiUsageKey(userId) }),
      ]);
    } finally {
      setRefreshing(false);
    }
  }

  async function changed() {
    await Promise.all([
      invalidateDashboard(client, userId, 'active'),
      client.invalidateQueries({ queryKey: wordQueryKey(userId) }),
    ]);
  }
  return (
    <Screen wide edges={['left', 'right']}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={theme.colors.primary} />}>
      <View className="gap-3">
        {overview.error && <DashboardError error={overview.error} retry={() => void overview.refetch()} />}
        <DashboardPair wide={wide}
          left={<Welcome name={firstName} data={overview.data} loading={overview.isPending} add={() => setEditor(newWord())}
            review={() => router.navigate('/review')} quiz={() => router.navigate('/quizzes')} />}
          right={overview.data ? <MasteryChart data={overview.data.mastery} /> :
            overview.isPending ? <DashboardCard title="Word counts by mastery level" className="grow">
              <DashboardSkeleton label="Loading mastery counts" />
            </DashboardCard> : null} />
        <RecentVocabulary userId={userId} showIpa={overview.data?.showIpa} add={() => setEditor(newWord())}
          edit={(word) => setEditor({ ...word, tags: word.tags ?? undefined })}
          openWords={() => router.navigate('/words')} changed={changed} />
        <DashboardPair wide={wide} left={<PeriodChart userId={userId} overview={overview.data} />}
          right={<ActivityCalendar userId={userId} />} />
        <DashboardPair wide={wide} left={<ProgressChart userId={userId} />}
          right={(overview.data || overview.isPending) && <DailyWordCard userId={userId} overview={overview.data} edit={setEditor} />} />
        <AIUsageDashboard userId={userId} wide={wide} />
      </View>
      {editor && <WordEditor initial={editor} userId={userId} close={() => setEditor(undefined)}
        saved={async () => { setEditor(undefined); await changed(); }} />}
      {overview.data && !overview.data.onboarded && <DashboardOnboarding topics={overview.data.topics}
        done={() => {
          client.setQueryData<Dashboard>([...dashboardKey(userId), 'overview'], (current) =>
            current ? { ...current, onboarded: true } : current);
          void overview.refetch();
        }} />}
    </Screen>
  );
}

export function HomeScreen() {
  const session = useSessionStore(({ state }) => state);
  return session.status === 'signedIn'
    ? <DashboardView key={session.user.id} userId={session.user.id} fallbackName={session.user.name} />
    : null;
}
