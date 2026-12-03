import * as Speech from 'expo-speech';
import { colorScheme } from 'nativewind';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { useDevicePreferences } from './device-preferences';

export function AppPreferences() {
  const appearance = useDevicePreferences((state) => state.appearance);
  const audio = useDevicePreferences((state) => state.audio);

  useEffect(() => { void useDevicePreferences.persist.rehydrate(); }, []);
  useEffect(() => {
    if (Platform.OS !== 'web') {
      colorScheme.set(appearance);
      return;
    }
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const current = appearance === 'system' ? (media.matches ? 'dark' : 'light') : appearance;
      document.documentElement.classList.toggle('dark', current === 'dark');
      colorScheme.set(current);
    };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [appearance]);
  useEffect(() => {
    if (!audio) void Speech.stop().catch(() => {});
  }, [audio]);
  return null;
}
