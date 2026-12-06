import { z } from 'zod';
import { authenticatedRequest } from '@/features/auth/authenticated-request';
import { cefrLevels, wordCreationMethods } from '@/features/words/word-contract';

export const features = {
  WORD_AUTOFILL: ['Word autofill', 'Enter the word manually or use Cambridge or Free Dictionary.'],
  WORD_ENRICHMENT: ['Word enrichment', 'Add the missing fields manually.'],
  REVIEW_HINT: ['Review hint', 'Use saved hints or continue reviewing.'],
  QUIZ_GENERATION: ['AI-enhanced quiz', 'Start a free standard quiz.'],
  TALK_RESPONSE: ['Talk response', 'Save this conversation or continue later.'],
  TALK_TRANSCRIPTION: ['Talk transcription', 'Type your message instead.'],
  DISTRACTOR_GENERATION: ['Standalone distractors', 'Use options from your saved vocabulary.'],
  WORD_OF_THE_DAY: ['Word of the Day', 'Browse the word list for something to learn.'],
} as const;

export type AIFeature = keyof typeof features;
const feature = z.enum(Object.keys(features) as AIFeature[]);
const credit = z.number().int().nonnegative();
const summary = z.object({
  allowance: credit, used: credit, reserved: credit, remaining: credit, resetAt: z.iso.datetime(),
  mode: z.enum(['MONITOR_ONLY', 'SOFT_LIMIT', 'ENFORCED']),
  warning: z.boolean(), costs: z.record(feature, credit), breakdown: z.partialRecord(feature, credit),
});

const usageFeature = z.enum([
  'WORD_AUTOFILL', 'WORD_ENRICHMENT', 'REVIEW_HINT', 'QUIZ_GENERATION', 'TALK_RESPONSE', 'DISTRACTOR_GENERATION',
]);
const chartLabel = { label: z.string(), color: z.string().regex(/^#[0-9a-f]{6}$/i) };
const usageDay = z.object({ date: z.iso.date(), used: credit, allowance: credit.nullable(), generations: credit });
const statistics = z.object({
  resetAt: z.iso.datetime(),
  today: z.array(z.object({ feature: usageFeature, ...chartLabel, credits: credit, generations: credit })),
  days: z.array(usageDay),
  history: z.object({
    used: credit, average: z.number().nonnegative(), peak: credit, generations: credit,
    topFeature: usageFeature.nullable(), limitDays: credit, unknownAllowanceDays: credit,
  }),
  efficiency: z.object({
    cacheHits: credit, creditsSaved: credit.nullable(), unpricedCacheHits: credit,
    nonAIWordPercent: z.number().min(0).max(100).nullable(),
    words: z.array(z.object({ method: z.enum(wordCreationMethods), ...chartLabel, count: credit, percent: z.number().min(0).max(100) })),
  }),
});
export type AIUsageRange = 7 | 30;
export type AIUsageStatistics = z.infer<typeof statistics>;
export type AIUsageDay = z.infer<typeof usageDay>;

const hint = z.object({ guideWord: z.string(), synonyms: z.string(), examples: z.array(z.string()) });
const enrichment = z.object({
  definition: z.string(), partOfSpeech: z.string().nullable(),
  fields: z.object({ cefrLevel: z.enum(cefrLevels).optional(), examples: z.array(z.string()).optional(), synonyms: z.string().optional() }),
});

const path = '/ai-usage';
export const aiUsageApi = {
  read: (signal: AbortSignal) => authenticatedRequest(path, summary, { signal }),
  statistics: (range: AIUsageRange, signal: AbortSignal) => authenticatedRequest(path, statistics, { query: { days: range }, signal }),
  hint: (wordId: string, idempotencyKey: string) => authenticatedRequest(path, z.object({ data: hint }), {
    json: { action: 'hint', wordId }, method: 'POST', timeoutMs: 45_000, idempotencyKey,
  }),
  enrich: (wordId: string, meaningId: string, idempotencyKey: string) => authenticatedRequest(path, z.object({ data: enrichment }), {
    json: { action: 'enrich', wordId, meaningId }, method: 'POST', timeoutMs: 45_000, idempotencyKey,
  }),
};
