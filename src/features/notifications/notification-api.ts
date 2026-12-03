import type { QueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { authenticatedRequest } from '@/features/auth/authenticated-request';

const cursor = z.object({ id: z.string(), createdAt: z.iso.datetime({ offset: true }) });
const entry = cursor.extend({
  type: z.string(), title: z.string(), message: z.string(), isRead: z.boolean(), actionUrl: z.string().nullable(),
});
const page = z.object({ items: z.array(entry), next: cursor.nullable() });
const count = z.object({ unread: z.number().int().nonnegative() });

export type Notification = z.infer<typeof entry>;
type Cursor = z.infer<typeof cursor>;
export type NotificationPage = z.infer<typeof page>;
export type NotificationAction = { action: 'read' | 'delete'; id: string } | { action: 'read-all' };

export const notificationKeys = {
  root: (userId: string) => ['notifications', userId] as const,
  list: (userId: string) => [...notificationKeys.root(userId), 'list'] as const,
  unread: (userId: string) => [...notificationKeys.root(userId), 'unread'] as const,
};

export function refreshNotifications(client: QueryClient, userId: string) {
  return client.invalidateQueries({ queryKey: notificationKeys.root(userId) });
}

export const notificationApi = {
  count: (signal: AbortSignal) => authenticatedRequest('/notifications', count, { signal, query: { mode: 'unread' } }),
  list: (before: Cursor | null, signal: AbortSignal) => authenticatedRequest('/notifications', page, {
    signal, query: before ? { beforeId: before.id, beforeDate: before.createdAt } : undefined,
  }),
  change: (json: NotificationAction) => authenticatedRequest('/notifications', count, { method: 'POST', json }),
};
