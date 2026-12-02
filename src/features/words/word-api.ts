import { z } from 'zod';

import { authenticatedRequest } from '@/features/auth/authenticated-request';

import {
  generatedWordSchema, reviewInfoSchema, wordCollectionsSchema, wordSchema, wordsPageSchema,
  type WordDraft, type WordPatch,
} from './word-contract';

const route = '/words';
const tools = '/words/tools';

export const wordApi = {
  list: (page: number, signal?: AbortSignal) =>
    authenticatedRequest(route, wordsPageSchema, { query: { page }, signal }),
  save: (json: WordDraft) => authenticatedRequest(route, wordSchema, { method: 'POST', json }),
  patch: (id: string, json: WordPatch) =>
    authenticatedRequest(`/words/${encodeURIComponent(id)}`, wordSchema, { method: 'PATCH', json }),
  review: (id: string, signal?: AbortSignal) =>
    authenticatedRequest(`/words/${encodeURIComponent(id)}/review`, reviewInfoSchema, { signal }),
  exists: (word: string, signal: AbortSignal) =>
    authenticatedRequest(tools, wordSchema.nullable(), { query: { mode: 'exists', word }, signal }),
  suggest: (word: string, signal: AbortSignal) =>
    authenticatedRequest(tools, z.array(z.string()), { query: { mode: 'suggest', word }, signal }),
  collections: (signal: AbortSignal) =>
    authenticatedRequest(tools, wordCollectionsSchema, { query: { mode: 'collections' }, signal }),
  bulk: (json: { action: 'delete'; ids: string[] } | { action: 'update'; ids: string[]; patch: WordPatch }) =>
    authenticatedRequest(tools, z.undefined(), { method: 'POST', json }),
  autofill: (word: string, pos?: string, avoidMeanings?: string[]) =>
    authenticatedRequest(tools, generatedWordSchema, {
      method: 'POST', json: { action: 'autofill', word, pos, avoidMeanings }, timeoutMs: 45_000,
    }),
  import: (html: string) => authenticatedRequest(tools, generatedWordSchema, {
    method: 'POST', json: { action: 'cambridge', html },
  }),
};
