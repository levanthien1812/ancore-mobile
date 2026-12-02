import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { z } from 'zod';

import { env } from '@/shared/config/env';

import { preferencesSchema } from './review-contract';

const checkpointSchema = z.object({
  sessionId: z.string(), ids: z.array(z.string()).max(20), position: z.number().int().nonnegative(),
  revealedRepeats: z.array(z.number().int().nonnegative()).max(20).default([]),
  hints: z.number().int().nonnegative(), seconds: z.number().int().nonnegative(),
  preferences: preferencesSchema,
});
export type Checkpoint = z.infer<typeof checkpointSchema>;
const entrySchema = z.object({ origin: z.string().nullish(), checkpoint: checkpointSchema });
const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
const webCheckpoints = new Map<string, string>();
const storageKey = (userId: string) => `ancore.review.v1.${userId.replace(/[^a-zA-Z0-9_.-]/g, '_')}`;

export const reviewStorage = {
  async read(userId: string) {
    const key = storageKey(userId);
    const value = Platform.OS === 'web' ? webCheckpoints.get(key) : await SecureStore.getItemAsync(key, options);
    if (!value) return null;
    let decoded: unknown;
    try { decoded = JSON.parse(value); } catch { return null; }
    const entry = entrySchema.safeParse(decoded);
    return entry.success && entry.data.origin === env.apiOrigin ? entry.data.checkpoint : null;
  },
  async write(userId: string, checkpoint: Checkpoint | null) {
    const key = storageKey(userId);
    if (!checkpoint) {
      if (Platform.OS === 'web') webCheckpoints.delete(key);
      else await SecureStore.deleteItemAsync(key, options);
      return;
    }
    const value = JSON.stringify({ origin: env.apiOrigin, checkpoint });
    if (Platform.OS === 'web') webCheckpoints.set(key, value);
    else await SecureStore.setItemAsync(key, value, options);
  },
};
