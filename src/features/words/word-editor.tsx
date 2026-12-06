import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getStringAsync, StringFormat } from 'expo-clipboard';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, Text, View } from 'react-native';

import { getErrorMessage } from '@/shared/api/api-error';
import { aiUsageApi } from '@/features/ai-usage/ai-usage-api';
import { creditLabel, useAIOperation } from '@/features/ai-usage/use-ai-usage';
import { refreshNotifications } from '@/features/notifications/notification-api';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { AppText } from '@/shared/ui/text';

import { wordApi } from './word-api';
import { applyDictionaryMeanings, dictionaryFields, dictionaryPronunciationChoice, type DictionaryResult } from './dictionary-contract';
import { DictionaryMeaningPicker, type DictionarySelection } from './dictionary-meaning-picker';
import { cefrLevels, masteryLevels, phraseParts, wordInput, wordParts, wordTypes, type Meaning, type WordDraft } from './word-contract';
import { WordChoices, WordSheet } from './word-controls';
import { useWordDebounce, wordQueryKey } from './use-words';

const newMeaning = (): Meaning => ({ definition: '', examples: [] });
type ImportedDictionaryMeaning = { result: DictionaryResult; meaning: Meaning; pronunciationId?: string };
type DictionaryPicker = {
  result: DictionaryResult;
  selection: DictionarySelection;
  imported?: ImportedDictionaryMeaning;
};

function openDictionaryPicker(result: DictionaryResult, imported?: ImportedDictionaryMeaning): DictionaryPicker {
  const [meaning] = result.meanings;
  return {
    result, imported,
    selection: {
      checked: new Set(imported ? [meaning.id] : []),
      pronunciations: imported?.pronunciationId === undefined ? {} : { [meaning.id]: imported.pronunciationId },
    },
  };
}

export const newWord = (word = ''): WordDraft => ({
  word, type: word.includes(' ') ? 'Phrase' : 'Word',
  masteryLevel: 'New', creationMethod: 'MANUAL', highlighted: false, meanings: [newMeaning()],
});

function MeaningFields({ index, meaning, count, type, change, remove, makePrimary, generate, enrich }: {
  index: number; meaning: Meaning; count: number; type: WordDraft['type'];
  change: (draft: Meaning) => void; remove: () => void; makePrimary: () => void; generate: () => void;
  enrich?: { label: string; pending: boolean; run: () => void };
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
      {!!enrich && <Button label={enrich.label} variant="secondary" disabled={enrich.pending} onPress={enrich.run} />}
      {index > 0 && <Button label="Set as primary" variant="secondary" onPress={makePrimary} />}
      {count > 1 && <Button label="Remove meaning" variant="secondary" onPress={remove} />}
    </View>
  );
}

export function WordEditor({ initial, userId, close, saved }: {
  initial: WordDraft; userId: string; close: () => void; saved: () => Promise<void>;
}) {
  const client = useQueryClient();
  const autofill = useAIOperation('WORD_AUTOFILL');
  const enrichment = useAIOperation('WORD_ENRICHMENT');
  const [draft, setDraft] = useState(initial);
  const [wordInputFocused, setWordInputFocused] = useState(false);
  const [error, setError] = useState('');
  const [meaningRevision, setMeaningRevision] = useState(0);
  const [meaningAi, setMeaningAi] = useState<number | null>(null);
  const [replaceMeanings, setReplaceMeanings] = useState(false);
  const dictionaryRequest = useRef<AbortController | null>(null);
  const [dictionaryLoading, setDictionaryLoading] = useState(false);
  const [dictionaryNotice, setDictionaryNotice] = useState('');
  const [dictionaryPicker, setDictionaryPicker] = useState<DictionaryPicker>();
  const [importedDictionaryMeaning, setImportedDictionaryMeaning] = useState<ImportedDictionaryMeaning>();
  const text = draft.word.trim();
  const lookup = useWordDebounce(text, 450);
  const key = wordQueryKey(userId);
  useEffect(() => () => dictionaryRequest.current?.abort(), []);
  const existing = useQuery({
    queryKey: [...key, 'exists', lookup],
    queryFn: ({ signal }) => wordApi.exists(lookup, signal),
    enabled: !initial.id && lookup.length > 0,
  });
  const suggestions = useQuery({
    queryKey: [...key, 'suggest', lookup],
    queryFn: ({ signal }) => wordApi.suggest(lookup, signal),
    enabled: !draft.id && wordInputFocused && lookup.length > 1 && !existing.data,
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
        const part = index === undefined ? undefined : draft.meanings[index]?.partOfSpeech ?? undefined;
        const definitions = index === undefined ? undefined : draft.meanings.map((meaning) => meaning.definition).filter(Boolean);
        const result = await autofill.run([text, part, definitions],
          (key) => wordApi.autofill(text, part, definitions, key));
        return { ...result, append: index !== undefined && !replaceMeanings };
      }
      const html = await getStringAsync({ preferredFormat: StringFormat.HTML });
      if (!/\b(?:headword|phrase-title|dsense_hw|ddef_d)\b/i.test(html)) {
        throw new Error('Copy a Cambridge Dictionary entry that includes the word and its definition.');
      }
      return { ...await wordApi.import(html), append: false };
    },
    onSuccess: ({ append, meanings, tags, word }, input) => {
      if (!meanings.length) {
        setError('No meanings were found.');
        return;
      }
      setDraft((current) => ({
        ...current, word: current.id ? current.word : word, tags: tags ?? current.tags,
        type: current.id ? current.type : word.includes(' ') ? 'Phrase' : 'Word',
        creationMethod: current.id ? current.creationMethod : input.kind === 'ai' ? 'AI_GENERATED' : 'CAMBRIDGE_IMPORT',
        meanings: append ? [...current.meanings, ...meanings] : meanings,
      }));
      setMeaningRevision((version) => version + 1);
      setMeaningAi(null);
    },
    onError: (cause) => setError(getErrorMessage(cause, cause instanceof Error ? cause.message : undefined)),
  });
  const enrich = useMutation({
    mutationFn: (meaningId: string) => enrichment.run([initial.id, meaningId], (key) => aiUsageApi.enrich(initial.id!, meaningId, key)),
    onSuccess: ({ data }, meaningId) => {
      setDraft((current) => ({
        ...current,
        meanings: current.meanings.map((meaning) => {
          if (meaning.id !== meaningId || meaning.definition !== data.definition ||
            (meaning.partOfSpeech || null) !== (data.partOfSpeech || null)) return meaning;
          const fields = data.fields;
          return {
            ...meaning, cefrLevel: meaning.cefrLevel || fields.cefrLevel,
            examples: meaning.examples.some((example) => example.trim()) ? meaning.examples : fields.examples ?? meaning.examples,
            synonyms: meaning.synonyms?.trim() ? meaning.synonyms : fields.synonyms,
          };
        }),
      }));
      setMeaningRevision((version) => version + 1);
    },
    onError: (cause) => setError(getErrorMessage(cause)),
  });
  const busy = save.isPending || populate.isPending || enrich.isPending;

  function dismissDictionary() {
    dictionaryRequest.current?.abort();
    setDictionaryLoading(false);
    setDictionaryNotice('');
    setDictionaryPicker(undefined);
    setImportedDictionaryMeaning(undefined);
  }

  function changeWord(word: string) {
    dismissDictionary();
    setDraft((current) => ({ ...current, word, type: word.trim().includes(' ') ? 'Phrase' : 'Word' }));
  }

  function applyDictionary(word: string, meanings: Meaning[]) {
    setDraft((current) => applyDictionaryMeanings(current, word, meanings));
    setMeaningRevision((version) => version + 1);
    setMeaningAi(null);
  }

  async function selectSuggestedWord(suggestion: string) {
    changeWord(suggestion);
    setWordInputFocused(false);
    Keyboard.dismiss();

    const word = suggestion.trim().toLowerCase();
    const request = new AbortController();
    dictionaryRequest.current = request;
    setDictionaryLoading(true);
    try {
      const result = await client.fetchQuery({
        queryKey: ['free-dictionary', userId, word],
        queryFn: ({ signal }) => wordApi.dictionary(word, signal),
        staleTime: 30 * 60_000,
        gcTime: 60 * 60_000,
        retry: false,
      });
      if (request.signal.aborted) return;
      const [first] = result.meanings;
      if (!first) {
        setDictionaryNotice('No dictionary meanings found. You can still add the word manually.');
      } else if (result.meanings.length === 1) {
        const meaning = dictionaryFields(first);
        const imported = { result, meaning };
        applyDictionary(word, [meaning]);
        if (first.sources.length || first.pronunciations.length) {
          setImportedDictionaryMeaning(imported);
          if (!first.preferredPronunciationId && first.pronunciations.length > 1) {
            setDictionaryPicker(openDictionaryPicker(result, imported));
          }
        }
      } else {
        setDictionaryPicker(openDictionaryPicker(result));
      }
    } catch {
      if (!request.signal.aborted) {
        setDictionaryNotice('Dictionary lookup failed. You can still add the word manually or use another autofill option.');
      }
    } finally {
      if (!request.signal.aborted) setDictionaryLoading(false);
    }
  }

  function confirmDictionary() {
    if (!dictionaryPicker) return;
    const { result, selection, imported } = dictionaryPicker;
    if (imported) {
      const [first] = result.meanings;
      const pronunciationId = selection.pronunciations[first.id];
      const meaning = dictionaryFields(first, pronunciationId);
      setDraft((current) => ({
        ...current,
        meanings: current.meanings.map((entry) => entry === imported.meaning ? meaning : entry),
      }));
      setImportedDictionaryMeaning({ result, meaning, pronunciationId });
    } else {
      applyDictionary(result.word, result.meanings
        .filter(({ id }) => selection.checked.has(id))
        .map((meaning) => dictionaryFields(
          meaning, dictionaryPronunciationChoice(meaning, selection.pronunciations[meaning.id], true),
        )));
    }
    setDictionaryPicker(undefined);
  }
  function submit() {
    setError('');
    const parsed = wordInput.safeParse({
      ...draft, meanings: draft.meanings.map((meaning) => ({
        ...meaning, examples: meaning.examples.map((example) => example.trim()).filter(Boolean),
      })),
    });
    if (!parsed.success) setError(parsed.error.issues[0].message);
    else {
      dismissDictionary();
      save.mutate(parsed.data);
    }
  }
  function fill(input: Parameters<typeof populate.mutate>[0]) {
    dismissDictionary();
    setError('');
    populate.mutate(input);
  }

  return (
    <WordSheet
      title={dictionaryPicker ? `Dictionary · ${dictionaryPicker.result.word}` : draft.id ? 'Edit word' : 'Add word'}
      scrollKey={dictionaryPicker ? 'dictionary' : 'editor'}
      onClose={() => {
        if (dictionaryPicker) setDictionaryPicker(undefined);
        else if (!busy) {
          dismissDictionary();
          close();
        }
      }}
      footer={dictionaryPicker && (
        <View className="flex-row flex-wrap justify-end gap-2 border-t border-light-border px-4 py-2 dark:border-dark-border">
          <Button label="Cancel" variant="secondary" onPress={() => setDictionaryPicker(undefined)} />
          {(!dictionaryPicker.imported || !!dictionaryPicker.result.meanings[0].pronunciations.length) && <Button
            label={dictionaryPicker.imported ? 'Use pronunciation' : 'Add selected meanings'}
            disabled={dictionaryPicker.imported
              ? !Object.keys(dictionaryPicker.selection.pronunciations).length
              : !dictionaryPicker.selection.checked.size}
            onPress={confirmDictionary}
          />}
        </View>
      )}
    >
      {dictionaryPicker ? (
        <DictionaryMeaningPicker
          result={dictionaryPicker.result}
          selection={dictionaryPicker.selection}
          pronunciationOnly={!!dictionaryPicker.imported}
          onChange={(selection) => setDictionaryPicker((current) => current && { ...current, selection })}
        />
      ) : <View className="gap-4">
        <WordChoices label="Entry type" options={wordTypes} value={draft.type}
          onChange={(type) => setDraft((current) => ({ ...current, type }))} />
        <Field label={draft.type} value={draft.word} onChangeText={changeWord}
          onFocus={() => setWordInputFocused(true)}
          autoCapitalize="none" autoCorrect={false} maxLength={255} editable={!busy} />
        {duplicate && (
          <View className="gap-2">
            <AppText variant="error">This word is already in your list.</AppText>
            <Button label="Edit existing word" variant="secondary" onPress={() => {
              dismissDictionary();
              setDraft({ ...duplicate, tags: duplicate.tags ?? undefined });
              setMeaningRevision((version) => version + 1);
            }} />
          </View>
        )}
        {wordInputFocused && lookup === text && !!suggestions.data?.length && (
          <View className="flex-row flex-wrap gap-2">
            {suggestions.data.filter((word) => word.toLowerCase() !== text.toLowerCase()).map((word) => (
              <Pressable key={word} accessibilityRole="button" className="rounded-md bg-blue-100 p-2 dark:bg-blue-950"
                disabled={busy} onPress={() => void selectSuggestedWord(word)}>
                <Text className="text-light-text dark:text-dark-text">{word}</Text>
              </Pressable>
            ))}
          </View>
        )}
        {dictionaryLoading && <AppText variant="muted" accessibilityLiveRegion="polite">Looking up dictionary meanings…</AppText>}
        {!!dictionaryNotice && <AppText variant="muted" accessibilityLiveRegion="polite">{dictionaryNotice}</AppText>}
        {importedDictionaryMeaning && draft.meanings.includes(importedDictionaryMeaning.meaning) && (
          <Button label={importedDictionaryMeaning.result.meanings[0].pronunciations.some(({ audio }) => audio)
            ? 'Preview dictionary pronunciation' : 'Dictionary details'} variant="secondary" disabled={busy}
            onPress={() => setDictionaryPicker(openDictionaryPicker(importedDictionaryMeaning.result, importedDictionaryMeaning))} />
        )}
        <View className="flex-row flex-wrap gap-2">
          <Button label="Paste Cambridge entry" variant="secondary" disabled={busy} onPress={() => fill({ kind: 'paste' })} />
          <Button label={creditLabel('Autofill with AI', autofill.cost)} variant="secondary" disabled={busy || !text} onPress={() => fill({ kind: 'ai' })} />
        </View>
        {!!autofill.balance && <AppText variant="muted">{autofill.balance}{autofill.warning ? ' · Daily allowance reached' : ''}</AppText>}
        <WordChoices label="Mastery level" options={masteryLevels} value={draft.masteryLevel}
          onChange={(masteryLevel) => setDraft((current) => ({ ...current, masteryLevel }))} />
        <Field label="Tags" placeholder="Comma-separated tags" value={draft.tags ?? ''}
          onChangeText={(tags) => setDraft((current) => ({ ...current, tags }))} />
        {draft.meanings.map((meaning, index) => (
          <MeaningFields key={`${meaningRevision}-${index}`} index={index} meaning={meaning} count={draft.meanings.length} type={draft.type}
            change={(next) => setDraft((current) => ({ ...current, meanings: current.meanings.map((item, i) => i === index ? next : item) }))}
            remove={() => {
              setDraft((current) => ({ ...current, meanings: current.meanings.filter((_, i) => i !== index) }));
              setMeaningRevision((version) => version + 1);
            }}
            makePrimary={() => {
              setDraft((current) => ({ ...current, meanings: [current.meanings[index], ...current.meanings.filter((_, i) => i !== index)] }));
              setMeaningRevision((version) => version + 1);
            }}
            enrich={initial.id && meaning.id && initial.meanings.some((item) => item.id === meaning.id &&
              item.definition === meaning.definition && (item.partOfSpeech || null) === (meaning.partOfSpeech || null)) &&
              ((!meaning.cefrLevel && draft.type === 'Word') || !meaning.examples.some((item) => item.trim()) || !meaning.synonyms?.trim()) ? {
                label: creditLabel('Fill missing details with AI', enrichment.cost), pending: busy,
                run: () => { setError(''); enrich.mutate(meaning.id!); },
              } : undefined}
            generate={() => { setMeaningAi(index); setReplaceMeanings(false); }} />
        ))}
        {meaningAi !== null && (
          <View className="gap-2 rounded-lg border border-light-border p-3 dark:border-dark-border">
            <WordChoices label="AI meaning method" options={['Append to existing', 'Replace existing']}
              value={replaceMeanings ? 'Replace existing' : 'Append to existing'}
              onChange={(value) => setReplaceMeanings(value === 'Replace existing')} />
            <Button label={creditLabel('Generate meanings', autofill.cost)} disabled={!text || busy} onPress={() => fill({ kind: 'ai', index: meaningAi })} />
          </View>
        )}
        <Button label="Add meaning" variant="secondary" disabled={busy}
          onPress={() => setDraft((current) => ({ ...current, meanings: [...current.meanings, newMeaning()] }))} />
        {populate.isPending && <AppText variant="muted" accessibilityLiveRegion="polite">Loading meanings…</AppText>}
        {!!error && <AppText variant="error" accessibilityRole="alert">{error}</AppText>}
        <Button label="Save word" onPress={submit} busy={save.isPending} disabled={populate.isPending || enrich.isPending || !!duplicate} />
      </View>}
    </WordSheet>
  );
}
