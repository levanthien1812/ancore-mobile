import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { useSessionStore } from '@/features/auth/session-store';
import { dashboardKey } from '@/features/home/dashboard-api';
import { ApiError } from '@/shared/api/api-error';
import { aiUsageApi, features, type AIFeature, type AIUsageRange } from './ai-usage-api';

const statisticsKey = (userId: string) => [...dashboardKey(userId), 'ai-usage'] as const;
export const aiUsageKey = (userId?: string) => ['ai-usage', userId] as const;

export function untilNextUtcDay() {
  const now = new Date();
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1) - now.getTime() + 500;
}

export function quizCreditUnits(wordCount: number) {
  return Math.max(1, Math.ceil(Math.min(wordCount, 20) / 10));
}

export function useAIUsage() {
  const userId = useSessionStore(({ state }) => state.status === 'signedIn' ? state.user.id : undefined);
  const key = aiUsageKey(userId);
  const query = useQuery({
    queryKey: key, queryFn: ({ signal }) => aiUsageApi.read(signal), enabled: !!userId,
    refetchOnWindowFocus: 'always',
    refetchInterval: ({ state }) => state.data
      ? Math.max(1000, new Date(state.data.resetAt).getTime() - Date.now() + 500)
      : untilNextUtcDay(),
  });
  const client = useQueryClient();
  return { ...query, refresh: async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: key }),
      userId && client.invalidateQueries({ queryKey: statisticsKey(userId) }),
    ]);
  } };
}

export function useAIUsageStatistics(userId: string, range: AIUsageRange) {
  return useQuery({
    queryKey: [...statisticsKey(userId), range],
    queryFn: ({ signal }) => aiUsageApi.statistics(range, signal),
    staleTime: 30_000,
    refetchOnWindowFocus: 'always',
    refetchInterval: ({ state }) => state.data
      ? Math.max(1000, new Date(state.data.resetAt).getTime() - Date.now() + 500)
      : untilNextUtcDay(),
  });
}

export function useAIOperation(feature: AIFeature) {
  const usage = useAIUsage();
  const active = useRef<{ input: string; key: string } | null>(null);

  async function run<T>(input: unknown, action: (key: string) => Promise<T>) {
    const serialized = JSON.stringify(input);
    const key = active.current?.input === serialized ? active.current.key
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
    active.current = { input: serialized, key };
    try {
      const result = await action(key);
      if (active.current?.key === key) active.current = null;
      return result;
    } catch (error) {
      if (error instanceof ApiError && error.kind === 'http' && error.code !== 'AI_BUSY') {
        const completed = (error.status ?? 0) < 500 || error.code === 'AI_GENERATION_FAILED';
        if (completed && active.current?.key === key) active.current = null;
        if (error.creditDetails) {
          const { required, remaining, resetAt } = error.creditDetails;
          throw new ApiError(error.kind,
            `This action requires ${required} credits. You have ${remaining} remaining. Resets ${new Date(resetAt).toLocaleString()}. ${features[feature][1]}`,
            error.status, error.code, error.creditDetails);
        }
      }
      throw error;
    } finally {
      void usage.refresh();
    }
  }

  const cost = usage.data?.costs[feature];
  const balance = usage.data ? `${usage.data.remaining} credits left` : undefined;
  return { run, cost, balance, warning: usage.data?.warning };
}

export function creditLabel(label: string, cost?: number) {
  return cost === undefined ? label : `${label} · ${cost} ${cost === 1 ? 'credit' : 'credits'}`;
}
