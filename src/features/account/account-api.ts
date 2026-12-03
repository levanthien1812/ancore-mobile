import { z } from 'zod';

import { authenticatedRequest } from '@/features/auth/authenticated-request';
import { levels } from '@/features/home/dashboard-contract';
import { masteryLevels } from '@/features/words/word-contract';

export const reviewFrequencies = ['Daily', 'Every2Days', 'Custom'] as const;
export const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export const questionTypes = ['DefinitionToWord_Typing', 'WordToSynonym', 'Matching', 'FillInTheBlank'] as const;
export const resultModes = ['AfterEachQuestion', 'AtTheEnd'] as const;
export const algorithms = ['Default', 'Custom'] as const;
const clock = z.string().regex(/^(?:[01]?\d|2[0-3]):[0-5]\d$/, 'Use a 24-hour time such as 19:30.');
const interval = z.number().int().min(1).max(365);
const bool = z.boolean();
const intervals = z.object({
  forgottenInterval: interval, hardInterval: interval, mediumInterval: interval, goodInterval: interval, easyInterval: interval,
});
export const settingsSchema = intervals.extend({
  wordsPerReview: z.number().int().min(3).max(20),
  reviewFrequency: z.enum(reviewFrequencies), reviewReminderTime: clock,
  reviewDays: z.array(z.enum(days)), includeWordLevels: z.array(z.enum(masteryLevels)),
  showDetailsForFamiliarWords: bool, autoRepeatForgottenWords: bool,
  questionsPerQuiz: z.number().int().min(3).max(20),
  quizTypes: z.array(z.enum(questionTypes)), quizWordLevels: z.array(z.enum(masteryLevels)),
  timeLimitPerQuestion: z.number().int().min(0).max(300), showResultsMode: z.enum(resultModes),
  allowRetry: bool, includeAudioQuestions: bool, includeFirstLetterInHint: bool,
  showIpaPronunciation: bool, autoPlayPronunciation: bool, dailyNewWordsGoal: z.number().int().min(1).max(100),
  reviewAlgorithm: z.enum(algorithms), dailyReminderEnabled: bool, notificationTime: clock,
  missedReviewReminderEnabled: bool, streakReminderEnabled: bool, wordOfTheDayEnabled: bool, timezone: z.string().min(1),
});
const settingsResponse = z.object({
  settings: settingsSchema, defaultIntervals: intervals, timezones: z.array(z.string()),
  reviewReminderStep: z.number().positive(),
});
const profile = z.object({
  id: z.string(), name: z.string().nullable(), email: z.string(), image: z.string().nullable(),
  level: z.enum(levels), topics: z.string().nullable(), nativeLanguage: z.string(),
  dailyGoal: z.number().nullable(), hasPassword: bool,
});
const profileResponse = z.object({ profile, suggestedTopics: z.array(z.string()) });

export const profileInput = z.object({
  name: z.string().trim().min(1, 'Enter your name.'), email: z.email('Enter a valid email address.'),
  level: z.enum(levels), topics: z.string().optional(), nativeLanguage: z.string().optional(),
  dailyGoal: z.number().int().min(1).max(100),
  password: z.string().optional(), newPassword: z.string().optional(), confirmNewPassword: z.string().optional(),
}).superRefine((value, ctx) => {
  if (!value.newPassword && !value.confirmNewPassword && !value.password) return;
  if (!value.password) ctx.addIssue({ code: 'custom', path: ['password'], message: 'Enter your current password.' });
  if (!value.newPassword || value.newPassword.length < 8 || value.newPassword.length > 100 ||
    !/[A-Za-z]/.test(value.newPassword) || !/\d/.test(value.newPassword)) {
    ctx.addIssue({ code: 'custom', path: ['newPassword'], message: 'Use 8 to 100 characters with a letter and a number.' });
  }
  if ((value.newPassword ?? '') !== (value.confirmNewPassword ?? '')) {
    ctx.addIssue({ code: 'custom', path: ['confirmNewPassword'], message: 'Passwords do not match.' });
  }
});

export type Profile = z.infer<typeof profile>;
export type Settings = z.infer<typeof settingsSchema>;
export type SettingsData = z.infer<typeof settingsResponse>;
export const accountKeys = {
  profile: (userId: string) => ['account', userId, 'profile'] as const,
  settings: (userId: string) => ['account', userId, 'settings'] as const,
};

export const accountApi = {
  profile: (signal: AbortSignal) => authenticatedRequest('/me/profile', profileResponse, { signal }),
  saveProfile: (json: z.infer<typeof profileInput>) => authenticatedRequest('/me/profile',
    z.object({ requiresSignIn: bool, emailChanged: bool }), { method: 'PATCH', json }),
  settings: (signal: AbortSignal) => authenticatedRequest('/me/settings', settingsResponse, { signal }),
  saveSettings: (json: Settings) => authenticatedRequest('/me/settings', settingsSchema, { method: 'PATCH', json }),
};
