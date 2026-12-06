import { z } from 'zod';

import { authenticatedRequest } from '@/features/auth/authenticated-request';
import type { ApiRequestOptions } from '@/shared/api/client';

const date = z.iso.datetime({ offset: true });
const turn = z.object({ role: z.enum(['assistant', 'user']), content: z.string() });
const feedback = z.object({
  refinement: z.string().nullable(),
  explanation: z.string().nullable(),
  evaluation: z.string().nullable(),
  speakingSuggestions: z.array(z.string()),
});
const message = turn.extend({ ...feedback.shape, createdAt: date, id: z.string().optional() });
const summary = z.object({ id: z.string(), title: z.string().nullable(), createdAt: date });
const session = summary.extend({ messages: z.array(message) });
const page = z.object({
  sessions: z.array(summary.extend({ messageCount: z.number().int().nonnegative() })),
  next: z.object({ id: z.string(), createdAt: date }).nullable(),
});
const config = z.object({
  greetings: z.array(z.string()).min(1),
  nudges: z.array(z.string()).min(1),
  nudgeAfterMs: z.number().positive(),
  maxMessages: z.number().int().positive(),
  maxRecordingSeconds: z.number().int().positive(),
  maxInputLength: z.number().int().positive(),
});

export type TalkConfig = z.infer<typeof config>;
export type TalkMessage = z.infer<typeof message>;
export type TalkSession = z.infer<typeof session>;
export type TalkSummary = z.infer<typeof page>['sessions'][number];
type Cursor = z.infer<typeof page>['next'];
export type SessionRevision = { id: string; revision: string };

export function newMessage(role: TalkMessage['role'], content: string): TalkMessage {
  return {
    role, content, createdAt: new Date().toISOString(),
    refinement: null, explanation: null, evaluation: null, speakingSuggestions: [],
  };
}

export const talkKeys = {
  config: (userId: string) => ['talk', userId, 'config'] as const,
  history: (userId: string) => ['talk', userId, 'history'] as const,
  session: (userId: string, id: string) => ['talk', userId, 'session', id] as const,
};

export const talkApi = {
  config: (signal: AbortSignal) => authenticatedRequest('/talk/responses', config, { signal }),
  reply: (messages: TalkMessage[], signal: AbortSignal, idempotencyKey: string) =>
    authenticatedRequest('/talk/responses', feedback.extend({ reply: z.string().min(1) }), {
      method: 'POST', signal, timeoutMs: 60_000, idempotencyKey,
      json: { messages: messages.map(({ role, content }) => ({ role, content })) },
    }),
  transcribe: (upload: NonNullable<ApiRequestOptions['upload']>, signal: AbortSignal, idempotencyKey: string) =>
    authenticatedRequest('/talk/transcriptions', z.object({ text: z.string().min(1) }), {
      method: 'POST', signal, timeoutMs: 60_000, upload, idempotencyKey,
    }),
  history: (before: Cursor, signal: AbortSignal) =>
    authenticatedRequest('/talk/sessions', page, { signal,
      query: before ? { beforeId: before.id, beforeDate: before.createdAt } : undefined,
    }),
  session: (id: string, signal: AbortSignal) =>
    authenticatedRequest('/talk/sessions', session, { query: { id }, signal }),
  save: (messages: TalkMessage[], draftKey: string, saved: SessionRevision | null, signal: AbortSignal) =>
    authenticatedRequest('/talk/sessions', session, {
      method: saved ? 'PATCH' : 'POST', signal,
      json: { ...(saved ?? { draftKey }), messages },
    }),
};
