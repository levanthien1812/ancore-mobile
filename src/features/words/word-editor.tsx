import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getStringAsync, StringFormat } from 'expo-clipboard';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { getErrorMessage } from '@/shared/api/api-error';
import { refreshNotifications } from '@/features/notifications/notification-api';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { AppText } from '@/shared/ui/text';

import { wordApi } from './word-api';
import { cefrLevels, masteryLevels, phraseParts, wordInput, wordParts, wordTypes, type Meaning, type WordDraft } from './word-contract';
import { WordChoices, WordSheet } from './word-controls';
import { useWordDebounce, wordQueryKey } from './use-words';

const newMeaning = (): Meaning => ({ definition: '', examples: [] });
export const newWord = (word = ''): WordDraft => ({
  word, type: word.includes(' ') ? 'Phrase' : 'Word',
  masteryLevel: 'New', highlighted: false, meanings: [newMeaning()],
});

function MeaningFields({ index, meaning, count, type, change, remove, makePrimary, generate }: {
  index: number; meaning: Meaning; count: number; type: WordDraft['type'];
  change: (draft: Meaning) => void; remove: () => void; makePrimary: () => void; generate: () => void;
}) {
  const [examples, setExamples] = useState(meaning.examples.join('\n'));
  return (
    <View className="gap-3 rounded-lg border border-light-border p-3 dark:border-dark-border">
      <AppText variant="heading">{index === 0 ? 'Primary meaning' : `Meaning ${index + 1}`}</AppText>
      <WordChoices label="Part of speech" options={[{value: '', label: 'None'}, ...new Set([
        ...(type === 'Phrase' ? phraseParts : wordParts), ...(meaning.partOfSpeech ? [meaning.partOfSpeech] : []),
      ])]} value={meaning.partOfSpeech ?? ''} onChange={(partOfSpeech) => change({ ...meaning, partOfSpeech: partOfSpeech || null })} />
      <Field label="Definition" value={meaning.definition} multiline onChangeText={(definition) => change({ ...meaning, definition })} />
      <View className="flex-row flex-wrap gap-3">
        <View className="min-w-32 flex-1">
          <Field label="Pronunciation" value={meaning.pronunciation ?? ''} onChangeText={(pronunciation) => change({ ...meaning, pronunciation })} />
        </View>
        <View className="min-w-32 flex-1">
          <Field label="Guide word" value={meaning.guideWord ?? ''} onChangeText={(guideWord) => change({ ...meaning, guideWord })} />
        </View>
      </View>
      <WordChoices label="CEFR level" options={[{value: '', label: 'None'}, ...cefrLevels]} value={meaning.cefrLevel ?? ''}
        onChange={(cefrLevel) => change({ ...meaning, cefrLevel: cefrLevel || null })} />
      <Field label="Examples" placeholder="One example per line" multiline value={examples}
        onChangeText={(value) => {
          setExamples(value);
          change({ ...meaning, examples: value.split(/\r?\n/) });
        }} />
      <Field label="Synonyms" value={meaning.synonyms ?? ''} onChangeText={(synonyms) => change({ ...meaning, synonyms })} />
      <Field label="Antonyms" value={meaning.antonyms ?? ''} onChangeText={(antonyms) => change({ ...meaning, antonyms })} />
      <Field label="Usage notes" multiline value={meaning.usageNotes ?? ''} onChangeText={(usageNotes) => change({ ...meaning, usageNotes })} />
      <Button label="Suggest meanings with AI" variant="secondary" onPress={generate} />
      {index > 0 && <Button label="Set as primary" variant="secondary" onPress={makePrimary} />}
      {count > 1 && <Button label="Remove meaning" variant="secondary" onPress={remove} />}
    </View>
  );
}

export function WordEditor({ initial, userId, close, saved }: {
  initial: WordDraft; userId: string; close: () => void; saved: () => Promise<void>;
}) {
  const client = useQueryClient();
  const [draft, setDraft] = useState(initial);
  const [wordInputFocused, setWordInputFocused] = useState(false);
  const [error, setError] = useState('');
  const [meaningRevision, setMeaningRevision] = useState(0);
  const [meaningAi, setMeaningAi] = useState<number | null>(null);
  const [replaceMeanings, setReplaceMeanings] = useState(false);
  const text = draft.word.trim();
  const lookup = useWordDebounce(text, 450);
  const key = wordQueryKey(userId);
  const existing = useQuery({
    queryKey: [...key, 'exists', lookup],
    queryFn: ({ signal }) => wordApi.exists(lookup, signal),
    enabled: !initial.id && lookup.length > 0,
  });
  const suggestions = useQuery({
    queryKey: [...key, 'suggest', lookup],
    queryFn: ({ signal }) => wordApi.suggest(lookup, signal),
    enabled: !initial.id && wordInputFocused && lookup.length > 1 && !existing.data,
  });
  const duplicate = lookup === text && existing.data?.id !== draft.id ? existing.data : null;
  const save = useMutation({
    mutationFn: wordApi.save,
    onSuccess: () => {
      if (!initial.id) void refreshNotifications(client, userId);
      return saved();
    },
    onError: (cause) => setError(getErrorMessage(cause)),
  });
  const populate = useMutation({
    mutationFn: async (input: { kind: 'paste' } | { kind: 'ai'; index?: number }) => {
      if (input.kind === 'ai') {
        const index = input.index;
        const result = await wordApi.autofill(text, index === undefined ? undefined : draft.meanings[index]?.partOfSpeech ?? undefined,
          index === undefined ? undefined : draft.meanings.map((meaning) => meaning.definition).filter(Boolean));
        return { ...result, append: index !== undefined && !replaceMeanings };
      }
      const html = await getStringAsync({ preferredFormat: StringFormat.HTML });
      if (!/\b(?:headword|phrase-title|dsense_hw|ddef_d)\b/i.test(html)) {
        throw new Error('Copy a Cambridge Dictionary entry that includes the word and its definition.');
      }
      return { ...await wordApi.import(html), append: false };
    },
    onSuccess: ({ append, meanings, tags, word }) => {
      setDraft((current) => ({
        ...current, word: current.id ? current.word : word, tags: tags ?? current.tags,
        type: current.id ? current.type : word.includes(' ') ? 'Phrase' : 'Word',
        meanings: append ? [...current.meanings, ...meanings] : meanings,
      }));
      setMeaningRevision((version) => version + 1);
      setMeaningAi(null);
    },
    onError: (cause) => setError(getErrorMessage(cause, cause instanceof Error ? cause.message : undefined)),
  });
  const busy = save.isPending || populate.isPending;

  function changeWord(word: string) {
    setDraft((current) => ({ ...current, word, type: word.trim().includes(' ') ? 'Phrase' : 'Word' }));
  }
  function submit() {
    setError('');
    const parsed = wordInput.safeParse({
      ...draft, meanings: draft.meanings.map((meaning) => ({
        ...meaning, examples: meaning.examples.map((example) => example.trim()).filter(Boolean),
      })),
    });
    if (!parsed.success) setError(parsed.error.issues[0].message);
    else save.mutate(parsed.data);
  }
  function fill(input: Parameters<typeof populate.mutate>[0]) {
    setError('');
    populate.mutate(input);
  }

  return (
    <WordSheet title={draft.id ? 'Edit word' : 'Add word'} onClose={() => { if (!busy) close(); }}>
      <View className="gap-4">
        <WordChoices label="Entry type" options={wordTypes} value={draft.type}
          onChange={(type) => setDraft({ ...draft, type })} />
        <Field label={draft.type} value={draft.word} onChangeText={changeWord}
          onFocus={() => setWordInputFocused(true)}
          autoCapitalize="none" autoCorrect={false} maxLength={255} editable={!busy} />
        {duplicate && (
          <View className="gap-2">
            <AppText variant="error">This word is already in your list.</AppText>
            <Button label="Edit existing word" variant="secondary" onPress={() => {
              setDraft({ ...duplicate, tags: duplicate.tags ?? undefined });
              setMeaningRevision((version) => version + 1);
            }} />
          </View>
        )}
        {wordInputFocused && lookup === text && !!suggestions.data?.length && (
          <View className="flex-row flex-wrap gap-2">
            {suggestions.data.filter((word) => word.toLowerCase() !== text.toLowerCase()).map((word) => (
              <Pressable key={word} accessibilityRole="button" className="rounded-md bg-blue-100 p-2 dark:bg-blue-950"
                onPress={() => { changeWord(word); setWordInputFocused(false); }}>
                <Text className="text-light-text dark:text-dark-text">{word}</Text>
              </Pressable>
            ))}
          </View>
        )}
        <View className="flex-row flex-wrap gap-2">
          <Button label="Paste Cambridge entry" variant="secondary" disabled={busy} onPress={() => fill({ kind: 'paste' })} />
          <Button label="Fill with AI" variant="secondary" disabled={busy || !text} onPress={() => fill({ kind: 'ai' })} />
        </View>
        <WordChoices label="Mastery level" options={masteryLevels} value={draft.masteryLevel}
          onChange={(masteryLevel) => setDraft({ ...draft, masteryLevel })} />
        <Field label="Tags" placeholder="Comma-separated tags" value={draft.tags ?? ''}
          onChangeText={(tags) => setDraft({ ...draft, tags })} />
        {draft.meanings.map((meaning, index) => (
          <MeaningFields key={`${meaningRevision}-${index}`} index={index} meaning={meaning} count={draft.meanings.length} type={draft.type}
            change={(next) => setDraft((current) => ({ ...current, meanings: current.meanings.map((item, i) => i === index ? next : item) }))}
            remove={() => {
              setDraft({ ...draft, meanings: draft.meanings.filter((_, i) => i !== index) });
              setMeaningRevision((version) => version + 1);
            }}
            makePrimary={() => {
              setDraft({ ...draft, meanings: [meaning, ...draft.meanings.filter((_, i) => i !== index)] });
              setMeaningRevision((version) => version + 1);
            }}
            generate={() => { setMeaningAi(index); setReplaceMeanings(false); }} />
        ))}
        {meaningAi !== null && (
          <View className="gap-2 rounded-lg border border-light-border p-3 dark:border-dark-border">
            <WordChoices label="AI meaning method" options={['Append to existing', 'Replace existing']}
              value={replaceMeanings ? 'Replace existing' : 'Append to existing'}
              onChange={(value) => setReplaceMeanings(value === 'Replace existing')} />
            <Button label="Generate meanings" disabled={!text || busy} onPress={() => fill({ kind: 'ai', index: meaningAi })} />
          </View>
        )}
        <Button label="Add meaning" variant="secondary" disabled={busy}
          onPress={() => setDraft({ ...draft, meanings: [...draft.meanings, newMeaning()] })} />
        {populate.isPending && <AppText variant="muted" accessibilityLiveRegion="polite">Loading meanings…</AppText>}
        {!!error && <AppText variant="error" accessibilityRole="alert">{error}</AppText>}
        <Button label="Save word" onPress={submit} busy={save.isPending} disabled={populate.isPending || !!duplicate} />
      </View>
    </WordSheet>
  );
}
