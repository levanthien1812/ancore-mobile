import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export type AppearanceMode = 'system' | 'light' | 'dark';

type DevicePreferences = {
  appearance: AppearanceMode;
  audio: boolean;
  setAppearance: (value: AppearanceMode) => void;
  setAudio: (value: boolean) => void;
};

const storage = createJSONStorage<DevicePreferences>(() => ({
  async getItem(key) {
    if (Platform.OS !== 'web') return SecureStore.getItemAsync(key);
    try { return globalThis.localStorage?.getItem(key) ?? null; } catch { return null; }
  },
  async setItem(key, value) {
    if (Platform.OS !== 'web') return SecureStore.setItemAsync(key, value).catch(() => undefined);
    try { globalThis.localStorage?.setItem(key, value); } catch { /* Applies for this session. */ }
  },
  async removeItem(key) {
    if (Platform.OS !== 'web') return SecureStore.deleteItemAsync(key);
    try { globalThis.localStorage?.removeItem(key); } catch { /* Storage may be unavailable. */ }
  },
}));

export const useDevicePreferences = create<DevicePreferences>()(persist((set) => ({
  appearance: 'system', audio: true,
  setAppearance: (appearance) => set({ appearance }),
  setAudio: (audio) => set({ audio }),
}), { name: 'ancore.device.v1', storage, skipHydration: true }));
