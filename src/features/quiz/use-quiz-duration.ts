import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';
import { AppState } from 'react-native';

export function useQuizDuration(initial: number, running: boolean) {
  const time = useRef({ elapsed: initial * 1000, since: null as number | null });
  useFocusEffect(useCallback(() => {
    if (!running) return;
    function update(active: boolean) {
      if (active && time.current.since === null) time.current.since = Date.now();
      if (!active && time.current.since !== null) {
        time.current.elapsed += Math.max(0, Date.now() - time.current.since);
        time.current.since = null;
      }
    }
    update(AppState.currentState !== 'background');
    const listener = AppState.addEventListener('change', (state) => update(state === 'active'));
    return () => { listener.remove(); update(false); };
  }, [running]));
  return useCallback(() => Math.floor((time.current.elapsed +
    (time.current.since === null ? 0 : Math.max(0, Date.now() - time.current.since))) / 1000), []);
}
