import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { untilNextUtcDay } from '@/features/ai-usage/use-ai-usage';
import { useIsFocused } from 'expo-router';
import { useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { pronounce } from '@/features/review/review-audio';
import { ReviewWordAnswer } from '@/features/review/review-card';
import { useReviewAnimation } from '@/features/review/use-review-animation';
import { wordApi } from '@/features/words/word-api';
import { MasteryBadge } from '@/features/words/word-card';
import { masteryLevels, type Word, type WordDraft, type WordPatch } from '@/features/words/word-contract';
import { WordChoices, WordIconButton, WordSheet } from '@/features/words/word-controls';
import { WordDetail } from '@/features/words/word-detail';
import { newWord } from '@/features/words/word-editor';
import { displayWordText, formatPronunciation } from '@/features/words/word-list-model';
import { getErrorMessage } from '@/shared/api/api-error';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';

import { dashboardApi, dashboardKey } from './dashboard-api';
import { masteryColors } from './dashboard-charts';
import type { Dashboard } from './dashboard-contract';
import { DashboardCard, DashboardError, DashboardSkeleton } from './dashboard-ui';

type Dialog = { kind: 'recent' | 'notable' | 'delete' | 'mastery'; word: Word };

export function RecentVocabulary({ userId, showIpa, add, edit, openWords, changed }: {
  userId: string; showIpa?: boolean; add: () => void; edit: (word: Word) => void;
  openWords: () => void; changed: () => Promise<unknown>;
}) {
  const focused = useIsFocused();
  const [dialog, setDialog] = useState<Dialog>();
  const [error, setError] = useState('');
  const recent = useQuery({
    queryKey: [...dashboardKey(userId), 'recent'], queryFn: ({ signal }) => dashboardApi.words('recent', signal),
  });
  const notable = useQuery({
    queryKey: [...dashboardKey(userId), 'notable'], queryFn: ({ signal }) => dashboardApi.words('notable', signal),
    refetchInterval: focused ? 12000 : false,
  });
  const words = recent.data ?? [];
  const position = words.findIndex(({ id }) => id === dialog?.word.id);
  const previous = position > 0 ? words[position - 1] : undefined;
  const next = position >= 0 ? words[position + 1] : undefined;
  const shimmer = useReviewAnimation(notable.data?.map(({ id }) => id).join(',') ?? '', 220);
  const update = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: WordPatch }) => wordApi.patch(id, patch),
    onSuccess: async (word) => {
      setDialog((current) => current?.word.id === word.id
        ? current.kind === 'mastery' ? undefined : { ...current, word }
        : current);
      await changed();
    },
    onError: (failure) => setError(getErrorMessage(failure)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => wordApi.bulk({ action: 'delete', ids: [id] }),
    onSuccess: async () => { setDialog(undefined); await changed(); },
    onError: (failure) => setError(getErrorMessage(failure)),
  });
  function open(word: Word, kind: Dialog['kind']) {
    setError('');
    setDialog({ kind, word });
    if (kind === 'recent' || kind === 'notable') pronounce(word.word);
  }
  function refresh() {
    void Promise.all([recent.refetch(), notable.refetch()]);
  }
  return (
    <DashboardCard title="Recent words" action={<WordIconButton icon="refresh" label="Refresh recent and notable words" onPress={refresh} />}>
      {recent.isPending && <DashboardSkeleton label="Loading recent words" />}
      {recent.error && <DashboardError error={recent.error} retry={() => void recent.refetch()} />}
      {recent.data && (words.length ? <>
        <View>
          {words.map((word, index) => (
            <View key={word.id} className="min-h-12 flex-row flex-wrap items-center gap-x-2 border-b border-light-border py-1 dark:border-dark-border">
              <Pressable accessibilityRole="button" accessibilityLabel={`Open recent word ${word.word}`} onPress={() => open(word, 'recent')}
                className="min-h-10 min-w-24 flex-1 justify-center">
                <AppText className={`font-bold ${index % 2 === 0 ? 'text-amber-800 dark:text-amber-300' : 'text-[#134686] dark:text-blue-200'}`}>{word.word}</AppText>
              </Pressable>
              <MasteryBadge value={word.masteryLevel} onPress={() => open(word, 'mastery')} />
              <AppText variant="muted" className="text-xs">{new Date(word.updatedAt).toLocaleDateString('en-GB')}</AppText>
            </View>
          ))}
        </View>
        <Button label="Go to word list" variant="secondary" onPress={openWords} className="self-end" />
      </> : <>
        <AppText variant="muted">You have no words yet. Start by adding some!</AppText>
        <Button label="Add word" onPress={add} className="self-start" />
      </>)}
      <View className="gap-2 border-t border-light-border pt-3 dark:border-dark-border">
        <AppText variant="heading" accessibilityRole="header" className="text-[#134686] dark:text-blue-200">Notable words</AppText>
        {notable.isPending && <DashboardSkeleton label="Loading notable words" />}
        {notable.error && <DashboardError error={notable.error} retry={() => void notable.refetch()} />}
        {notable.data && (notable.data.length ? (
          <Animated.View style={{ opacity: shimmer, flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {notable.data.map((word) => (
              <Pressable key={word.id} accessibilityRole="button" accessibilityLabel={`Open notable word ${word.word}`}
                onPress={() => open(word, 'notable')} className="min-h-10 justify-center rounded-md border px-2 active:opacity-70"
                style={{ borderColor: masteryColors[word.masteryLevel], backgroundColor: `${masteryColors[word.masteryLevel]}20` }}>
                <AppText className="text-sm">{word.word}</AppText>
              </Pressable>
            ))}
          </Animated.View>
        ) : <AppText variant="muted">Words you practise will appear here.</AppText>)}
      </View>
      {dialog?.kind === 'recent' && (
        <WordDetail key={dialog.word.id} word={dialog.word} userId={userId} close={() => setDialog(undefined)}
          edit={() => { setDialog(undefined); edit(dialog.word); }}
          remove={() => open(dialog.word, 'delete')}
          patch={(patch) => { setError(''); update.mutate({ id: dialog.word.id, patch }); }}
          pronounce={pronounce} busy={update.isPending} error={error}
          previous={previous ? () => open(previous, 'recent') : undefined}
          next={next ? () => open(next, 'recent') : undefined} />
      )}
      {dialog?.kind === 'notable' && (
        <WordSheet title={dialog.word.word} onClose={() => setDialog(undefined)}>
          <View className="rounded-xl bg-[#134686] p-4"><ReviewWordAnswer word={dialog.word} showIpa={showIpa} /></View>
        </WordSheet>
      )}
      {dialog?.kind === 'mastery' && (
        <WordSheet title={`Mastery level · ${dialog.word.word}`} onClose={() => setDialog(undefined)}>
          <WordChoices label="Mastery level" options={masteryLevels} value={dialog.word.masteryLevel}
            onChange={(masteryLevel) => {
              if (!update.isPending && masteryLevel !== dialog.word.masteryLevel) {
                setError('');
                update.mutate({ id: dialog.word.id, patch: { masteryLevel } });
              }
            }} />
          {!!error && <AppText variant="error" accessibilityRole="alert">{error}</AppText>}
        </WordSheet>
      )}
      {dialog?.kind === 'delete' && (
        <WordSheet title="Delete word?" onClose={() => { if (!remove.isPending) open(dialog.word, 'recent'); }}>
          <View className="gap-3">
            <AppText>Delete {dialog.word.word} from your vocabulary?</AppText>
            {!!error && <AppText variant="error" accessibilityRole="alert">{error}</AppText>}
            <Button label="Delete word" busy={remove.isPending} onPress={() => { setError(''); remove.mutate(dialog.word.id); }} />
          </View>
        </WordSheet>
      )}
    </DashboardCard>
  );
}

export function DailyWordCard({ userId, overview, edit }: {
  userId: string; overview?: Dashboard; edit: (draft: WordDraft) => void;
}) {
  const client = useQueryClient();
  const [menu, setMenu] = useState(false);
  const enabled = overview?.wordOfTheDayEnabled === true;
  const query = useQuery({
    queryKey: [...dashboardKey(userId), 'daily-word'], queryFn: ({ signal }) => dashboardApi.dailyWord(signal),
    enabled: enabled && overview?.onboarded === true, staleTime: 60_000, retry: false,
    refetchOnWindowFocus: 'always', refetchInterval: untilNextUtcDay,
  });
  const toggle = useMutation({
    mutationFn: dashboardApi.toggleDailyWord,
    onSuccess: () => {
      setMenu(false);
      return client.invalidateQueries({ queryKey: [...dashboardKey(userId), 'overview'] });
    },
  });
  const word = query.data;
  function save() {
    if (!word) return;
    edit({ ...newWord(word.word), meanings: word.meanings.map((meaning) => ({
      ...meaning, pronunciation: word.pronunciation, cefrLevel: word.cefrLevel,
    })) });
  }
  return (
    <DashboardCard title="Word of the Day" className="grow border-purple-200 bg-purple-50 dark:border-purple-800 dark:bg-purple-950"
      action={enabled ? <WordIconButton icon="more" label="Word of the Day options" onPress={() => setMenu(true)} /> : undefined}>
      {(!overview || (enabled && query.isPending)) && <DashboardSkeleton label="Loading Word of the Day" />}
      {overview && !enabled && <>
        <AppText variant="muted">Word of the Day is stopped.</AppText>
        <Button label="Enable Word of the Day" onPress={() => toggle.mutate(true)} busy={toggle.isPending} className="self-start" />
      </>}
      {toggle.error && !menu && <AppText variant="error" accessibilityRole="alert">{getErrorMessage(toggle.error)}</AppText>}
      {enabled && query.error && <DashboardError error={query.error} retry={() => void query.refetch()} />}
      {enabled && !query.isPending && !query.error && !word && <>
        <AppText variant="muted">Word of the Day is unavailable.</AppText>
        <Button label="Retry" variant="secondary" onPress={() => void query.refetch()} className="self-start" />
      </>}
      {enabled && word && <>
        <View className="items-center gap-1 rounded-xl bg-purple-100 p-3 dark:bg-purple-900">
          <View className="flex-row items-center gap-2">
            <AppText variant="heading" className="shrink text-purple-800 dark:text-purple-200">{word.word}</AppText>
            <WordIconButton icon="sound" label={`Pronounce ${word.word}`} onPress={() => pronounce(word.word)} />
          </View>
          {overview?.showIpa && <AppText variant="muted" className="text-sm">{formatPronunciation(word.pronunciation)}</AppText>}
        </View>
        {word.meanings.slice(0, 1).map((meaning, index) => (
          <View key={index} className="gap-2">
            <AppText className="font-semibold text-purple-800 dark:text-purple-200">Meaning</AppText>
            <AppText>{[meaning.partOfSpeech && `(${meaning.partOfSpeech})`, displayWordText(meaning.definition)].filter(Boolean).join(' ')}</AppText>
            {meaning.examples.length > 0 && <AppText className="font-semibold text-purple-800 dark:text-purple-200">Examples</AppText>}
            {meaning.examples.map((example, index) => <AppText key={index} variant="muted" className="text-sm italic">{displayWordText(example)}</AppText>)}
          </View>
        ))}
        <Button label="Save word" variant="secondary" onPress={save} className="self-end" />
      </>}
      {menu && <WordSheet title="Word of the Day" onClose={() => { if (!toggle.isPending) setMenu(false); }}>
        <View className="gap-2">
          <Button label="Stop Word of the Day" variant="secondary" onPress={() => toggle.mutate(false)} busy={toggle.isPending} />
          {toggle.error && <AppText variant="error" accessibilityRole="alert">{getErrorMessage(toggle.error)}</AppText>}
        </View>
      </WordSheet>}
    </DashboardCard>
  );
}
