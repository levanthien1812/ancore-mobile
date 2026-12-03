import { z } from 'zod';
import type { QueryClient } from '@tanstack/react-query';
import { authenticatedRequest } from '@/features/auth/authenticated-request';

import {
  activitySchema, dailyWordSchema, overviewSchema, periodSchema, progressSchema, wordsSchema, type Onboarding,
} from './dashboard-contract';

export type Period = 'day' | 'week' | 'month';
export const dashboardKey = (userId: string) => ['dashboard', userId] as const;
export function invalidateDashboard(client: QueryClient, userId: string, refetchType: 'none' | 'active' = 'none') {
  return client.invalidateQueries({ queryKey: dashboardKey(userId), refetchType,
    predicate: (query) => query.queryKey[2] !== 'daily-word' });
}
const path = '/dashboard';

export const dashboardApi = {
  overview: (signal: AbortSignal) => authenticatedRequest(path, overviewSchema, { query: { mode: 'overview' }, signal }),
  words: (mode: 'recent' | 'notable', signal: AbortSignal) =>
    authenticatedRequest(path, wordsSchema, { query: { mode }, signal }),
  period: (period: Period, quantity: number, signal: AbortSignal) =>
    authenticatedRequest(path, periodSchema, { query: { mode: 'period', period, quantity }, signal }),
  progress: (signal: AbortSignal) => authenticatedRequest(path, progressSchema, { query: { mode: 'progress' }, signal }),
  activity: (year: number, month: number, signal: AbortSignal) =>
    authenticatedRequest(path, activitySchema, { query: { mode: 'activity', year, month }, signal }),
  dailyWord: (signal: AbortSignal) => authenticatedRequest(path, dailyWordSchema.nullable(), {
    query: { mode: 'daily-word' }, timeoutMs: 45000, signal,
  }),
  toggleDailyWord: (enabled: boolean) => authenticatedRequest(path, z.undefined(), {
    method: 'POST', json: { action: 'daily-word', enabled },
  }),
  onboard: (input: Onboarding) => authenticatedRequest(path, z.undefined(), {
    method: 'POST', json: { action: 'onboard', ...input },
  }),
};
