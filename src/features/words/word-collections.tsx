import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { getErrorMessage } from '@/shared/api/api-error';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';

import { wordApi } from './word-api';
import { WordSheet } from './word-controls';
import { wordQueryKey } from './use-words';

const collectionStyles = [
  'border-amber-300 bg-amber-50', 'border-sky-300 bg-sky-50', 'border-emerald-300 bg-emerald-50',
  'border-indigo-300 bg-indigo-50', 'border-cyan-300 bg-cyan-50', 'border-violet-300 bg-violet-50',
  'border-rose-300 bg-rose-50', 'border-teal-300 bg-teal-50',
];

export function WordCollections({ userId, close, add }: { userId: string; close: () => void; add: (word: string) => void }) {
  const [chosen, setChosen] = useState<string>();
  const result = useQuery({
    queryKey: [...wordQueryKey(userId), 'collections'],
    queryFn: ({ signal }) => wordApi.collections(signal),
  });
  const active = result.data?.collections.find((collection) => collection.name === chosen);
  return (
    <WordSheet title="Explore word collections" onClose={close}>
      <View className="gap-3">
        {result.isPending && <AppText variant="muted">Loading collections…</AppText>}
        {result.error && (
          <>
            <AppText variant="error">{getErrorMessage(result.error)}</AppText>
            <Button label="Retry" variant="secondary" onPress={() => result.refetch()} />
          </>
        )}
        {result.data && <AppText variant="muted">Level · {result.data.level}</AppText>}
        {active ? (
          <>
            <Button label="All collections" variant="secondary" onPress={() => setChosen(undefined)} />
            <AppText variant="heading">{active.name}</AppText>
            {!active.words.length && <AppText variant="muted">You’ve added every word in this collection.</AppText>}
            <View className="flex-row flex-wrap gap-2">
              {active.words.map((word) => (
                <Pressable key={word} accessibilityRole="button" onPress={() => add(word)}
                  className="min-h-10 justify-center rounded-md border border-light-border px-3 dark:border-dark-border">
                  <Text className="text-sm text-light-text dark:text-dark-text">{word}</Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : result.data?.collections.map((collection, index) => (
          <Pressable key={collection.name} accessibilityRole="button" onPress={() => setChosen(collection.name)}
            className={`gap-1 rounded-lg border p-3 dark:border-dark-border dark:bg-dark-surface ${collectionStyles[index] ?? collectionStyles[0]}`}>
            <AppText className="font-semibold">{collection.name}</AppText>
            <AppText variant="muted">{collection.total} words</AppText>
          </Pressable>
        ))}
      </View>
    </WordSheet>
  );
}
