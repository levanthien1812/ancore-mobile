import { authenticatedRequest } from '@/features/auth/authenticated-request';

import {
  datesSchema, historySchema, overviewSchema, resumeSchema, sessionSchema, startSchema,
  statisticsSchema, type Performance, type Period,
} from './review-contract';

const path = '/reviews';
const timezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
export const reviewKey = (userId: string) => ['reviews', userId] as const;
export const reviewApi = {
  overview: (signal: AbortSignal) =>
    authenticatedRequest(path, overviewSchema, { query: { mode: 'overview' }, signal }),
  start: (limit: number) =>
    authenticatedRequest(path, startSchema, { method: 'POST', json: { action: 'start', limit } }),
  resume: (sessionId: string, ids: string[]) =>
    authenticatedRequest(path, resumeSchema, { query: { mode: 'session', sessionId, ids: ids.join(',') } }),
  rate: (sessionId: string, wordId: string, performance: Performance, durationSeconds: number) =>
    authenticatedRequest(path, sessionSchema, {
      method: 'POST', json: { action: 'rate', sessionId, wordId, performance, durationSeconds },
    }),
  finish: (sessionId: string, durationSeconds: number) =>
    authenticatedRequest(path, sessionSchema, { method: 'POST', json: { action: 'finish', sessionId, durationSeconds } }),
  history: (date: string, signal: AbortSignal, sessionId?: string) =>
    authenticatedRequest(path, historySchema, { query: { mode: 'history', date, timezone: timezone(), sessionId }, signal }),
  month: (month: string, signal: AbortSignal) =>
    authenticatedRequest(path, datesSchema, { query: { mode: 'month', month, timezone: timezone() }, signal }),
  stats: (period: Period, signal: AbortSignal) =>
    authenticatedRequest(path, statisticsSchema, { query: { mode: 'stats', period }, signal }),
};
