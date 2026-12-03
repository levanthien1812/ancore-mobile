import { z } from 'zod';

import { cefrLevels, masteryLevels, wordSchema } from '@/features/words/word-contract';

const count = z.number().int().nonnegative();
const mastery = z.record(z.enum(masteryLevels), count);
const day = z.iso.date();
const instant = z.iso.datetime({ offset: true });
export const levels = ['Beginner', 'Intermediate', 'Advanced'] as const;
export const overviewSchema = z.object({
  name: z.string().nullable(), onboarded: z.boolean(), topics: z.array(z.string()),
  streak: count, learned: count, addedToday: count, dailyNewWordsGoal: count,
  mastery, wordOfTheDayEnabled: z.boolean(), showIpa: z.boolean(),
  week: z.object({ thisWeek: count, lastWeek: count, difference: z.number(), percentageChange: z.number() }),
  best: z.object({ date: instant, count }).nullable(),
});
export const dashboardWordSchema = wordSchema.extend({ updatedAt: instant });
export const wordsSchema = z.array(dashboardWordSchema);
export const periodSchema = z.array(z.object({ periodStart: instant, New: count, Mastered: count }));
export const progressSchema = z.array(z.object({ date: day, addedDaily: count, masteredDaily: count, addedTotal: count, masteredTotal: count }));
export const activitySchema = z.array(z.object({ date: day, wordsAdded: count, reviewSessions: count, quizzesTaken: count, totalTasks: count }));
export const dailyWordSchema = z.object({
  word: z.string(), pronunciation: z.string(), cefrLevel: z.enum(cefrLevels),
  meanings: z.array(z.object({ definition: z.string(), partOfSpeech: z.string(), examples: z.array(z.string()) })).min(1),
});
export const onboardingSchema = z.object({
  level: z.enum(levels, { error: 'Select your English level.' }),
  topics: z.string().refine((value) => value.split(',').filter((topic) => topic.trim()).length <= 3, 'Enter up to three topics.'),
  dailyGoal: z.number().int().min(5),
});
export type Dashboard = z.infer<typeof overviewSchema>;
export type DashboardWord = z.infer<typeof dashboardWordSchema>;
export type PeriodPoint = z.infer<typeof periodSchema>[number];
export type ProgressPoint = z.infer<typeof progressSchema>[number];
export type ActivityDay = z.infer<typeof activitySchema>[number];
export type Onboarding = z.infer<typeof onboardingSchema>;
