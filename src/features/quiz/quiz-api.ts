import { z } from 'zod';

import { authenticatedRequest } from '@/features/auth/authenticated-request';

import { historySchema, overviewSchema, quizIdSchema, quizSchema } from './quiz-contract';

const path = '/quizzes';
export const quizKey = (user: string) => ['quizzes', user] as const;

export const quizApi = {
  overview: (words: string[] | undefined, signal: AbortSignal) =>
    authenticatedRequest(path, overviewSchema, { query: { mode: 'overview', words: words && JSON.stringify(words) }, signal }),
  history: (quizId: string | undefined, signal: AbortSignal) =>
    authenticatedRequest(path, historySchema, { query: { mode: 'history', quizId }, signal }),
  session: (quizId: string, signal: AbortSignal) =>
    authenticatedRequest(path, quizSchema, { query: { mode: 'session', quizId }, signal }),
  start: (words?: string[], idempotencyKey?: string) =>
    authenticatedRequest(path, quizIdSchema, {
      method: 'POST', json: { action: 'start', words, enhanced: !!idempotencyKey }, idempotencyKey,
      timeoutMs: idempotencyKey ? 45_000 : undefined,
    }),
  retry: (quizId: string) =>
    authenticatedRequest(path, quizIdSchema, { method: 'POST', json: { action: 'retry', quizId } }),
  remove: (quizId: string) =>
    authenticatedRequest(path, z.undefined(), { method: 'POST', json: { action: 'delete', quizId } }),
  answer: (quizId: string, answerId: string, value: string | null, duration: number, retry: boolean) =>
    authenticatedRequest(path, quizSchema, { method: 'POST', json: { action: 'answer', quizId, answerId, value, duration, retry } }),
  progress: (quizId: string, duration: number, finish: boolean) =>
    authenticatedRequest(path, quizSchema, { method: 'POST', json: { action: finish ? 'finish' : 'pause', quizId, duration } }),
};
