import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { env } from '@/shared/config/env';

import { storedCredentialSchema } from './session-contract';

const key = 'ancore.mobile.refresh.v1';
const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

export const credentialStorage = {
  async read() {
    if (Platform.OS === 'web' || !env.apiOrigin) return null;

    const value = await SecureStore.getItemAsync(key, options);
    if (!value) return null;

    let decoded: unknown;
    try {
      decoded = JSON.parse(value);
    } catch {
      await SecureStore.deleteItemAsync(key, options);
      return null;
    }

    const result = storedCredentialSchema.safeParse(decoded);
    if (result.success && result.data.origin === env.apiOrigin) return result.data.refreshToken;

    await SecureStore.deleteItemAsync(key, options);
    return null;
  },

  async save(refreshToken: string) {
    // The browser preview keeps credentials in memory for the current page.
    if (Platform.OS === 'web') return;

    await SecureStore.setItemAsync(
      key,
      JSON.stringify({ origin: env.apiOrigin, refreshToken }),
      options,
    );
  },

  async clear() {
    if (Platform.OS !== 'web') await SecureStore.deleteItemAsync(key, options);
  },
};
