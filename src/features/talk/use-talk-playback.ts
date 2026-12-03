import * as Speech from 'expo-speech';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useDevicePreferences } from '@/shared/preferences/device-preferences';

export function useTalkPlayback(active: boolean) {
  const audio = useDevicePreferences((state) => state.audio);
  const [playing, setPlaying] = useState<string | null>(null);
  const [error, setError] = useState('');
  const generation = useRef(0);
  const enabled = useRef(active && audio);

  const silence = useCallback(() => {
    generation.current++;
    void Speech.stop().catch(() => {});
  }, []);
  const stop = useCallback(() => {
    silence();
    setPlaying(null);
  }, [silence]);

  useEffect(() => {
    enabled.current = active && audio;
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'background') stop();
    });
    return () => {
      enabled.current = false;
      listener.remove();
      stop();
    };
  }, [active, audio, stop]);

  const play = useCallback((text: string, key: string) => {
    if (!enabled.current || AppState.currentState === 'background') return;
    const request = ++generation.current;
    setPlaying(key);
    setError('');
    function finish() {
      if (request === generation.current) setPlaying(null);
    }
    function fail() {
      if (request !== generation.current) return;
      setError('Speech playback is unavailable on this device.');
      finish();
    }
    void Speech.stop().then(() => {
      if (request === generation.current && useDevicePreferences.getState().audio) {
        Speech.speak(text, { language: 'en-US', onDone: finish, onStopped: finish, onError: fail });
      }
    }).catch(fail);
  }, []);

  return { play, stop, playing: active ? playing : null, error };
}
