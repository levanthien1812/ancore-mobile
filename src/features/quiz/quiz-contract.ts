import { z } from 'zod';

import { masteryLevels, wordSchema } from '@/features/words/word-contract';

const types = ['DefinitionToWord_Typing', 'WordToSynonym', 'FillInTheBlank', 'Matching'] as const;
export const statuses = ['InProgress', 'Perfect', 'Excellent', 'NeedsReview'] as const;
const integer = z.number().int();
export const quizIdSchema = z.object({ id: z.string() });
export const summarySchema = quizIdSchema.extend({
  status: z.enum(statuses),
  createdAt: z.string(),
  completedAt: z.string().nullable(),
  durationSeconds: integer,
  totalWords: integer,
  totalQuestions: integer,
  completedQuestions: integer,
  correctAnswers: integer,
  wrongAnswers: integer,
  skippedQuestions: integer,
  unreachedQuestions: integer,
});
export const overviewSchema = z.object({
  count: integer, estimatedMinutes: integer,
  incomplete: quizIdSchema.extend({ createdAt: z.string(), answeredCount: integer, totalQuestions: integer }).nullable(),
});
const wordChange = z.object({ id: z.string(), word: z.string(), before: z.enum(masteryLevels), after: z.enum(masteryLevels) });
const snapshots = z.object({ recordedAt: z.string(), results: z.array(wordChange) });
const answerSchema = quizIdSchema.extend({
  userAnswer: z.string().nullable(),
  isCorrect: z.boolean().nullable(),
  isWrong: z.boolean().nullable(),
  isSkipped: z.boolean().nullable(),
  isUnreached: z.boolean().nullable(),
  retried: z.boolean(),
  userAnswerRetry: z.string().nullable(),
  isCorrectAfterRetry: z.boolean().nullable(),
  proficiencyResults: z.unknown().transform((value) => snapshots.safeParse(value).data ?? null),
  quizQuestion: quizIdSchema.extend({
    direction: z.string(), question: z.string(), type: z.enum(types),
    options: z.array(z.string()), leftItems: z.array(z.string()), rightItems: z.array(z.string()),
    gapHint: z.string().nullable(), answer: z.string().nullable(), words: z.array(wordSchema),
  }),
});
export const quizSchema = summarySchema.extend({
  complete: z.boolean(),
  preferences: z.object({
    timeLimit: integer, showFeedback: z.boolean(), allowRetry: z.boolean(), showIpa: z.boolean(),
    includeAudioQuestions: z.boolean().default(true),
  }),
  quizAnswers: z.array(answerSchema),
});
export const historySchema = z.array(summarySchema);

export type Quiz = z.infer<typeof quizSchema>;
export type QuizSummary = z.infer<typeof summarySchema>;
export type QuizAnswer = z.infer<typeof answerSchema>;
export type Question = QuizAnswer['quizQuestion'];
export type WordChange = z.infer<typeof wordChange>;
