import type { Mastery, Word, WordCreationMethod } from './word-contract';

export const defaultSearchFields = { word: true, definitions: true, usageNotes: false, examples: false };
export type SearchFields = typeof defaultSearchFields;
export type Filters = {
  masteryLevel?: Mastery; cefr?: string; partOfSpeech?: string; type?: string; highlighted?: boolean;
  creationMethods?: WordCreationMethod[];
};
export type WordSort = 'createdAt' | 'word' | 'type' | 'highlighted' | 'masteryLevel' | 'cefrLevel';
export type Sorting = { key: WordSort; descending: boolean };
export const defaultSorting: Sorting = { key: 'createdAt', descending: true };

export function getVisibleWords(words: Word[], text: string, search: SearchFields, filters: Filters, sort: Sorting) {
  const query = text.toLowerCase();
  const matches = (value?: string | null) => value?.toLowerCase().includes(query) ?? false;
  const filtered = words.filter((word) => {
    if (filters.type && word.type !== filters.type) return false;
    if (filters.masteryLevel && word.masteryLevel !== filters.masteryLevel) return false;
    if (filters.highlighted && !word.highlighted) return false;
    if (filters.partOfSpeech && !word.meanings.some((meaning) => meaning.partOfSpeech === filters.partOfSpeech)) return false;
    if (filters.cefr === 'none' && word.meanings.length && word.meanings.every((meaning) => meaning.cefrLevel)) return false;
    if (filters.cefr && filters.cefr !== 'none' && !word.meanings.some((meaning) => meaning.cefrLevel === filters.cefr)) return false;
    return !query || (search.word && matches(word.word)) || word.meanings.some((meaning) =>
      (search.definitions && matches(meaning.definition)) ||
      (search.usageNotes && matches(meaning.usageNotes)) ||
      (search.examples && meaning.examples.some(matches)),
    );
  });
  const key = (word: Word) => sort.key === 'cefrLevel'
    ? (word.meanings[0]?.cefrLevel ?? '')
    : String(word[sort.key]);
  const direction = sort.descending ? -1 : 1;
  return filtered.sort((first, second) => direction * key(first).localeCompare(key(second), 'en', { numeric: true }));
}

export function formatPronunciation(value?: string | null) {
  return value && !value.includes('/') ? `/${value}/` : value ?? '';
}

export function displayWordText(value: string) {
  return value.replace(/&nbsp;|\u00a0/g, ' ');
}
