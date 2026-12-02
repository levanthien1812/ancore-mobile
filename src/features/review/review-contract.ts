import { z } from 'zod';

import { masteryLevels, wordSchema } from '@/features/words/word-contract';

const performances = ['Forgot', 'Hard', 'Medium', 'Good', 'Easy'] as const;
const performance = z.enum(performances);
const mastery = z.enum(masteryLevels);
export const periods = ['7_days', '1_month', 'all_time'] as const;

export const preferencesSchema = z.object({
  defaultSize: z.number().int(), minSize: z.number().int(), maxSize: z.number().int(),
  repeatForgotten: z.boolean(), revealFamiliar: z.boolean(), autoPlay: z.boolean(), showIpa: z.boolean(),
});
export const overviewSchema = z.object({
  dueToday: z.number().int(), dueInPast: z.number().int(), currentStreak: z.number().int(),
  preferences: preferencesSchema,
});
export const sessionSchema = z.object({
  id: z.string(),
  completedAt: z.string().nullable(),
  durationSeconds: z.number().int(),
  wordsReviewedCount: z.number().int().nullable(),
  reviews: z.array(z.object({
    id: z.string(), wordId: z.string(),
    performance: performance.nullable(), wordLevelBefore: mastery.nullable(), wordLevelAfter: mastery.nullable(),
    word: wordSchema,
  })),
}).transform((session) => ({
  ...session, wordsReviewedCount: new Set(session.reviews.filter(({ performance }) => performance).map(({ wordId }) => wordId)).size,
}));
export const resumeSchema = z.object({ session: sessionSchema, words: z.array(wordSchema) });
export const startSchema = resumeSchema.extend({
  session: sessionSchema.nullable(),
  preferences: preferencesSchema,
});
export const datesSchema = z.array(z.string());
export const historySchema = z.array(sessionSchema);
export const statisticsSchema = z.object({
  totalWordsReviewed: z.number(), totalStudyTimeSeconds: z.number(), accuracyPercentage: z.number(),
  wordsPerDay: z.number(), currentReviewStreak: z.number(), bestReviewStreak: z.number(),
  periodComparison: z.object({
    previousTotalWordsReviewed: z.number(), previousTotalStudyTimeSeconds: z.number(),
    previousAccuracyPercentage: z.number(), wordsReviewedChangePercentage: z.number(),
    studyTimeChangeAmount: z.number(), accuracyChangePercentage: z.number(),
  }).nullable(),
  dailyPerformanceTrend: z.array(z.object({
    date: z.string(), totalWords: z.number(), goodEasyPercentage: z.number(),
  })),
  performanceCounts: z.record(performance, z.number()),
});

export type Performance = typeof performances[number];
export type Period = typeof periods[number];
export type ReviewSession = z.infer<typeof sessionSchema>;
export type ReviewPreferences = z.infer<typeof preferencesSchema>;
export type Overview = z.infer<typeof overviewSchema>;
