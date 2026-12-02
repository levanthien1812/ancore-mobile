import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { getErrorMessage } from '@/shared/api/api-error';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';

import { wordApi } from './word-api';
import { MasteryBadge } from './word-card';
import { masteryLevels, type Word, type WordPatch } from './word-contract';
import { WordChoices, WordIconButton, WordSheet } from './word-controls';
import { displayWordText, formatPronunciation } from './word-list-model';
import { wordQueryKey } from './use-words';

const formatDate = (value?: string | null) => value ? new Date(value).toLocaleDateString('en-GB') : '—';
const hoursLabel = (hours: number) => hours >= 24 ? `${Math.floor(hours / 24)}d ${hours % 24}h` : `${hours}h`;

export function WordDetail({ word, userId, close, edit, remove, patch, pronounce, previous, next, busy, error }: {
  word: Word; userId: string; close: () => void; edit: () => void; remove: () => void;
  patch: (patch: WordPatch) => void; pronounce: (word: string) => void;
  previous?: () => void; next?: () => void; busy: boolean; error: string;
}) {
  const [index, setIndex] = useState(0);
  const [showMastery, setShowMastery] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const review = useQuery({
    queryKey: [...wordQueryKey(userId), 'review', word.id],
    queryFn: ({ signal }) => wordApi.review(word.id, signal),
  });
  const current = word.meanings[index] ?? word.meanings[0];
  const pronunciation = formatPronunciation(current?.pronunciation || word.meanings[0]?.pronunciation);

  return (
    <WordSheet title={word.word} onClose={close}>
      <View className="gap-3">
        <View className="gap-3 rounded-lg bg-[#134686] p-4 dark:bg-[#173b69]">
          <View className="flex-row flex-wrap items-center gap-2">
            <Text className="text-3xl font-bold text-white">{word.word}</Text>
            <WordIconButton icon="sound" label={`Pronounce ${word.word}`} onPress={() => pronounce(word.word)} onBlue />
          </View>
          <View className="flex-row flex-wrap items-center gap-2">
            <MasteryBadge value={word.masteryLevel} onPress={() => setShowMastery(!showMastery)} />
            {pronunciation && <Text className="text-sm text-white">{pronunciation}</Text>}
            <Text className="font-semibold text-blue-200">{current?.partOfSpeech || word.type}</Text>
            {current?.cefrLevel && <Text className="rounded-sm bg-[#efa206] px-2 text-xs font-bold text-[#132441]">{current.cefrLevel}</Text>}
            {word.highlighted && <Text className="text-sm text-[#ffd675]">★ Highlighted</Text>}
          </View>
          {current && (
            <View className="gap-2 rounded-lg border border-white/40 bg-white/5 p-3">
              {current.guideWord && <Text className="font-bold text-purple-200">[{current.guideWord.toUpperCase()}]</Text>}
              <Text className="text-xl font-bold text-white">{displayWordText(current.definition)}</Text>
              {current.examples.some((item) => item.trim()) && (
                <View className="gap-1 border-t border-white/25 pt-2">
                  <Text className="font-semibold text-white">Examples</Text>
                  {current.examples.filter((item) => item.trim()).map((example, position) => (
                    <Text key={position} className="text-sm italic text-white">• {displayWordText(example)}</Text>
                  ))}
                </View>
              )}
              {[
                ['Synonyms', current.synonyms], ['Antonyms', current.antonyms], ['Usage notes', current.usageNotes],
              ].map(([label, text]) => text && (
                <View key={label} className="border-t border-white/25 pt-2">
                  <Text className="font-semibold text-white">{label}</Text>
                  <Text className="text-sm text-blue-100">{displayWordText(text)}</Text>
                </View>
              ))}
            </View>
          )}
          {word.meanings.length > 1 && (
            <View className="flex-row items-center justify-between">
              <WordIconButton icon="left" label="Previous meaning" onPress={() => setIndex(index - 1)} disabled={index === 0} onBlue />
              <Text className="text-sm text-white">Meaning {index + 1} of {word.meanings.length}</Text>
              <WordIconButton icon="right" label="Next meaning" onPress={() => setIndex(index + 1)} disabled={index >= word.meanings.length - 1} onBlue />
            </View>
          )}
        </View>
        <View className="flex-row flex-wrap gap-2">
          <Button label="Edit word" variant="secondary" onPress={edit} disabled={busy} />
          <Button label={word.highlighted ? 'Remove highlight' : 'Highlight word'} variant="secondary"
            onPress={() => patch({ highlighted: !word.highlighted })} disabled={busy} />
          <Button label="Delete word" variant="secondary" onPress={remove} disabled={busy} />
        </View>
        {!!error && <AppText variant="error" accessibilityRole="alert">{error}</AppText>}
        {showMastery && (
          <WordChoices label="Mastery level" value={word.masteryLevel} options={masteryLevels}
            onChange={(masteryLevel) => { if (!busy) { patch({ masteryLevel }); setShowMastery(false); } }} />
        )}
        {!!word.tags && <AppText variant="muted">Tags · {word.tags}</AppText>}
        <View className="gap-2 rounded-lg bg-blue-950 p-3">
          <Text className="text-sm text-white">Added at · {formatDate(word.createdAt)}</Text>
          {review.isPending && <Text className="text-sm text-white">Loading review history…</Text>}
          {review.error && <Text className="text-sm text-blue-100">{getErrorMessage(review.error)}</Text>}
          {review.data && (
            <>
              {review.data.nextReviewIn !== null && <Text className="text-sm text-white">Review in · {hoursLabel(review.data.nextReviewIn)}</Text>}
              {review.data.overdueIn !== null && <Text className="text-sm text-white">Overdue · {hoursLabel(review.data.overdueIn)}</Text>}
              <Text className="text-sm text-white">Reviewed · {review.data.reviewedTimes} times</Text>
              {review.data.lastReviewAt && <Text className="text-sm text-white">Last review · {formatDate(review.data.lastReviewAt)}</Text>}
              {review.data.reviewHistory.length > 0 && (
                <Button label={showHistory ? 'Hide review history' : 'Review history'} variant="secondary" onPress={() => setShowHistory(!showHistory)} />
              )}
              {showHistory && review.data.reviewHistory.map((entry) => (
                <Text key={entry.id} className="text-sm text-blue-100">
                  {formatDate(entry.completedAt)} · {entry.performance}
                  {entry.wordLevelBefore && entry.wordLevelAfter ? ` · ${entry.wordLevelBefore} → ${entry.wordLevelAfter}` : ''}
                </Text>
              ))}
            </>
          )}
        </View>
        <View className="flex-row justify-between gap-2">
          <Button label="Previous word" variant="secondary" onPress={previous} disabled={!previous || busy} />
          <Button label="Next word" variant="secondary" onPress={next} disabled={!next || busy} />
        </View>
      </View>
    </WordSheet>
  );
}
