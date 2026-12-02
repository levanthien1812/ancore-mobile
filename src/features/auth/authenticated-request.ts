import type { ZodType } from 'zod';

import { ApiError } from '@/shared/api/api-error';
import { apiRequest, type ApiRequestOptions } from '@/shared/api/client';

import { useSessionStore } from './session-store';

export async function authenticatedRequest<T>(
  path: `/${string}`,
  schema: ZodType<T>,
  options?: ApiRequestOptions,
) {
  options?.signal?.throwIfAborted();
  const { getAccessToken, expireAccessToken } = useSessionStore.getState();
  const accessToken = await getAccessToken();
  options?.signal?.throwIfAborted();

  try {
    return await apiRequest(path, schema, { ...options, accessToken });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) expireAccessToken(accessToken);
    throw error;
  }
}
