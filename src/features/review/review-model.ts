import type { Word } from '@/features/words/word-contract';

import type { Performance, ReviewSession } from './review-contract';

export const ratings = {
  Forgot: { label: 'Forgot', color: '#BDE8F5' },
  Hard: { label: 'Hard', color: '#4988C4' },
  Medium: { label: 'Medium', color: '#1C4D8D' },
  Good: { label: 'Good', color: '#2C5EAD' },
  Easy: { label: 'Easy', color: '#0F2854' },
};
export const ratingOrder = Object.keys(ratings) as Performance[];

export function hintsFor(word: Word) {
  const hints: { label: string; values: string[]; rating: Performance }[] = [];
  const first = word.meanings[0];
  if (first?.guideWord) hints.push({ label: 'Guide word', values: [first.guideWord], rating: 'Good' });
  const examples = first?.examples.filter((example) => example.trim()).slice(0, 3);
  if (examples?.length) hints.push({ label: 'Example', values: examples, rating: 'Hard' });
  if (first?.synonyms) hints.push({ label: 'Synonyms', values: [first.synonyms], rating: 'Medium' });
  if (first?.antonyms) hints.push({ label: 'Antonyms', values: [first.antonyms], rating: 'Medium' });
  return hints;
}

export function reviewQueue(ids: string[], session: ReviewSession, repeat: boolean) {
  const originals = ids.map((id) => ({ id, repeat: false }));
  if (!repeat) return originals;
  return originals.concat(session.reviews.flatMap(({ wordId, performance }) =>
    performance === 'Forgot' && ids.includes(wordId) ? [{ id: wordId, repeat: true }] : []));
}

export function reviewCounts(session: ReviewSession) {
  const counts: Record<Performance, number> = { Forgot: 0, Hard: 0, Medium: 0, Good: 0, Easy: 0 };
  for (const { performance } of session.reviews) if (performance) counts[performance]++;
  return counts;
}

export function dateKey(date: Date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((value) =>
    String(value).padStart(2, '0')).join('-');
}

export function durationLabel(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return minutes > 0 ? `${minutes}m ${remainder}s` : `${remainder}s`;
}
