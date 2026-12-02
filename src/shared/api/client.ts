import { z, type ZodType } from 'zod';

import { env, MOBILE_API_PATH } from '@/shared/config/env';

import { ApiError, httpError } from './api-error';

const errorBody = z.object({ code: z.string().max(80) });
export type ApiRequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  json?: unknown;
  query?: Record<string, string | number | boolean | undefined>;
  signal?: AbortSignal;
  timeoutMs?: number;
};

export async function apiRequest<T>(
  path: `/${string}`,
  schema: ZodType<T>,
  { method = 'GET', json, query, signal, accessToken, timeoutMs = 15_000 }: ApiRequestOptions & {
    accessToken?: string;
  } = {},
): Promise<T> {
  if (!env.apiOrigin) {
    throw new ApiError('configuration', env.configurationError ?? 'The API is unavailable.');
  }

  const url = new URL(`${MOBILE_API_PATH}${path}`, env.apiOrigin);
  if (url.origin !== env.apiOrigin || !url.pathname.startsWith(`${MOBILE_API_PATH}/`)) {
    throw new ApiError('configuration', 'The API path is invalid.');
  }

  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined) url.searchParams.set(key, String(value));
  }

  const headers = new Headers({ Accept: 'application/json' });
  if (json !== undefined) headers.set('Content-Type', 'application/json');
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);

  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal?.aborted) cancel();
  signal?.addEventListener('abort', cancel, { once: true });
  const timeout = setTimeout(cancel, timeoutMs);

  try {
    const response = await fetch(url.toString(), {
      method,
      headers,
      signal: controller.signal,
      body: json === undefined ? undefined : JSON.stringify(json),
      credentials: 'omit',
      redirect: 'error',
    });
    if (!response.ok) {
      const body = errorBody.safeParse(await response.json().catch(() => null));
      throw httpError(response.status, body.data?.code);
    }

    const body = await response.text();
    const parsed = schema.safeParse(body ? JSON.parse(body) : undefined);
    if (!parsed.success) throw new ApiError('invalid-response', 'The server returned an unexpected response.');

    return parsed.data;
  } catch (error) {
    if (signal?.aborted || error instanceof ApiError) throw error;
    if (controller.signal.aborted) throw new ApiError('timeout', 'The request timed out. Try again.');
    if (error instanceof SyntaxError) throw new ApiError('invalid-response', 'The server returned an unexpected response.');
    throw new ApiError('network', 'Could not reach the server. Check your connection and try again.');
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', cancel);
  }
}
