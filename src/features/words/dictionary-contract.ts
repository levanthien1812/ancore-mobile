import { z } from 'zod';

import { meaningInput, type Meaning, type WordDraft } from './word-contract';

const webUrl = z.url({ protocol: /^https?$/ });
const optionalUrl = z.union([webUrl, z.literal('')]);
const license = z.object({ name: z.string(), url: optionalUrl }).optional();

export const dictionaryResultSchema = z.object({
  word: z.string(),
  meanings: z.array(z.object({
    id: z.string(),
    fields: meaningInput,
    sources: z.array(z.object({ urls: z.array(webUrl), license })),
    pronunciations: z.array(z.object({
      id: z.string(),
      text: z.string(),
      audio: optionalUrl,
      region: z.string(),
      sourceUrl: optionalUrl,
      license,
    })),
    preferredPronunciationId: z.string().optional(),
    suggestedPronunciationId: z.string().optional(),
  })),
});

export type DictionaryResult = z.infer<typeof dictionaryResultSchema>;
export type DictionaryMeaning = DictionaryResult['meanings'][number];

export function dictionaryPronunciationChoice(meaning: DictionaryMeaning, override: string | undefined, selected: boolean) {
  return override ?? (selected ? meaning.preferredPronunciationId ?? meaning.suggestedPronunciationId : undefined);
}

export function dictionaryFields(meaning: DictionaryMeaning, pronunciationId?: string): Meaning {
  if (pronunciationId === undefined) return meaning.fields;
  const option = meaning.pronunciations.find(({ id }) => id === pronunciationId);
  return { ...meaning.fields, pronunciation: option?.text || null };
}

export function applyDictionaryMeanings(draft: WordDraft, word: string, imported: Meaning[]): WordDraft {
  if (draft.id || draft.word.trim().toLowerCase() !== word.toLowerCase()) return draft;

  const meaningKey = ({ partOfSpeech, definition }: Meaning) => JSON.stringify([
    partOfSpeech?.trim().toLowerCase() ?? '',
    definition.trim().toLowerCase().replace(/\s+/g, ' ').replace(/\.$/, ''),
  ]);
  const existing = new Set(draft.meanings.map(meaningKey));
  const additions = imported.filter((meaning) => !existing.has(meaningKey(meaning)));
  if (!additions.length) return draft;

  const [first] = draft.meanings;
  const blank = draft.meanings.length === 1 && Object.values(first).every((value) =>
    Array.isArray(value) ? value.every((item) => !item.trim()) : !value?.trim(),
  );
  return {
    ...draft, creationMethod: 'DICTIONARY_API',
    meanings: blank ? additions : [...draft.meanings, ...additions],
  };
}
