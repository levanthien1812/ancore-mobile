import { z } from 'zod';
import { authenticatedRequest } from '@/features/auth/authenticated-request';
import { masteryLevels } from '@/features/words/word-contract';

export const activityTypes = ['word_added', 'review_session', 'quiz', 'conversation'] as const;
export type ActivityType = typeof activityTypes[number];
const integer = z.number().int();
const activitySchema = z.object({
  id: z.string(), type: z.enum(activityTypes), title: z.string(), description: z.string(),
  descriptionWords: z.array(z.string()).optional(),
  createdAt: z.iso.datetime({ offset: true }),
  metadata: z.object({
    masteryLevel: z.enum(masteryLevels).nullish(),
    type: z.string().nullish(), partOfSpeech: z.string().nullish(),
    durationSeconds: integer.nullish(), wordsReviewedCount: integer.nullish(),
    correctAnswers: integer.nullish(), totalQuestions: integer.nullish(),
    status: z.string().nullish(), isNew: z.boolean().nullish(),
  }),
});
export type Activity = z.infer<typeof activitySchema>;

const timezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
export const activitiesKey = (userId: string) => ['activities', userId] as const;
export const activityApi = {
  day: (date: string, signal: AbortSignal) =>
    authenticatedRequest('/activities', z.array(activitySchema), { query: { mode: 'day', date, timezone: timezone() }, signal }),
  range: (signal: AbortSignal) =>
    authenticatedRequest('/activities', z.object({ firstDate: z.iso.date().nullable() }), {
      query: { mode: 'range', timezone: timezone() }, signal,
    }),
};
