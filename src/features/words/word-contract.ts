import { z } from 'zod';

export const masteryLevels = ['New', 'Learning', 'Familiar', 'Mastered'] as const;
export const cefrLevels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export const wordTypes = ['Word', 'Phrase'] as const;
export const wordCreationMethods = ['MANUAL', 'AI_GENERATED', 'DICTIONARY_API', 'CAMBRIDGE_IMPORT'] as const;
export type WordCreationMethod = typeof wordCreationMethods[number];
export const wordCreationMethodLabels: Record<WordCreationMethod, string> = {
  MANUAL: 'Manual',
  AI_GENERATED: 'AI Autofill',
  DICTIONARY_API: 'Free Dictionary API',
  CAMBRIDGE_IMPORT: 'Cambridge Dictionary',
};
export const wordParts = ['noun', 'verb', 'adjective', 'adverb', 'preposition'] as const;
export const phraseParts = ['phrasal verb', 'idiom', 'expression', 'complex preposition', 'phrase', 'collocation'] as const;
export const pageSizes = [10, 20, 50, 100];
export const fetchSize = 100;
export const explorationLimit = 200;

const optionalText = z.string().nullish();
export const meaningInput = z.object({
  id: z.string().optional(),
  definition: z.string().trim().min(1, 'Enter a definition for every meaning.'),
  pronunciation: optionalText,
  partOfSpeech: optionalText,
  cefrLevel: z.enum(cefrLevels).nullish(),
  guideWord: optionalText,
  usageNotes: optionalText,
  examples: z.array(z.string()),
  synonyms: optionalText,
  antonyms: optionalText,
});

export const wordInput = z.object({
  id: z.string().optional(),
  word: z.string().trim().min(1, 'Enter a word or phrase.'),
  type: z.enum(wordTypes),
  creationMethod: z.enum(wordCreationMethods).optional(),
  masteryLevel: z.enum(masteryLevels),
  tags: z.string().optional(),
  highlighted: z.boolean(),
  meanings: z.array(meaningInput).min(1, 'Add at least one meaning.'),
});

export const wordSchema = wordInput.extend({
  id: z.string(),
  tags: optionalText,
  createdAt: z.iso.datetime({ offset: true }),
  meanings: z.array(meaningInput.extend({ id: z.string(), definition: z.string() })),
});

export const wordsPageSchema = z.object({ words: z.array(wordSchema), totalCount: z.number().int() });
export const reviewInfoSchema = z.object({
  nextReviewIn: z.number().nullable(),
  overdueIn: z.number().nullable(),
  lastReviewAt: z.string().nullable(),
  reviewedTimes: z.number().int(),
  reviewHistory: z.array(z.object({
    id: z.string(), completedAt: z.string().nullable(), performance: optionalText,
    wordLevelBefore: optionalText, wordLevelAfter: optionalText,
  })),
});
export const wordCollectionsSchema = z.object({
  level: z.string(),
  collections: z.array(z.object({ name: z.string(), total: z.number(), words: z.array(z.string()) })),
});
export const generatedWordSchema = z.object({
  word: z.string(), meanings: z.array(meaningInput), tags: z.string().optional(),
});

export type Word = z.infer<typeof wordSchema>;
export type WordDraft = z.infer<typeof wordInput>;
export type Meaning = z.infer<typeof meaningInput>;
export type Mastery = typeof masteryLevels[number];
export type WordPatch = { highlighted?: boolean; masteryLevel?: Mastery };
