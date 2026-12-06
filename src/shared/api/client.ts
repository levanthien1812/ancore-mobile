import { fetch as expoFetch } from 'expo/fetch';
import { z, type ZodType } from 'zod';

import { env, MOBILE_API_PATH } from '@/shared/config/env';

import { ApiError, httpError } from './api-error';

const errorBody = z.object({
  code: z.string().max(80),
  message: z.string().max(300).optional(),
  details: z.object({ required: z.number(), remaining: z.number(), resetAt: z.iso.datetime() }).optional(),
});
export type ApiRequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  json?: unknown;
  upload?: FormData | { bytes: ArrayBuffer; contentType: string };
  query?: Record<string, string | number | boolean | undefined>;
  signal?: AbortSignal;
  timeoutMs?: number;
  idempotencyKey?: string;
};

export async function apiRequest<T>(
  path: `/${string}`,
  schema: ZodType<T>,
  { method = 'GET', json, upload, query, signal, accessToken, timeoutMs = 15_000, idempotencyKey }: ApiRequestOptions & {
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
  let body: BodyInit | undefined;
  if (upload instanceof FormData) {
    body = upload;
  } else if (upload) {
    headers.set('Content-Type', upload.contentType);
    body = upload.bytes;
  } else if (json !== undefined) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(json);
  }
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  if (idempotencyKey) headers.set('Idempotency-Key', idempotencyKey);

  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal?.aborted) cancel();
  signal?.addEventListener('abort', cancel, { once: true });
  const timeout = setTimeout(cancel, timeoutMs);

  try {
    const request = upload ? expoFetch : fetch;
    const response = await request(url.toString(), {
      method,
      headers,
      signal: controller.signal,
      body,
      credentials: 'omit',
      redirect: 'error',
    });
    if (!response.ok) {
      const body = errorBody.safeParse(await response.json().catch(() => null));
      throw httpError(response.status, body.data?.code, body.data?.message, body.data?.details);
    }

    const responseBody = await response.text();
    const parsed = schema.safeParse(responseBody ? JSON.parse(responseBody) : undefined);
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
