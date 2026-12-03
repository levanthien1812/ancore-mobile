import { useAudioPlayer } from 'expo-audio';
import { useCallback, useEffect } from 'react';
import { useDevicePreferences } from '@/shared/preferences/device-preferences';

function play(player: ReturnType<typeof useAudioPlayer>, loop = false) {
  if (!useDevicePreferences.getState().audio) return;
  player.loop = loop;
  void player.seekTo(0).then(() => { if (useDevicePreferences.getState().audio) player.play(); }).catch(() => {});
}

export function useQuizLoading(loading: boolean) {
  const player = useAudioPlayer(require('@/assets/quiz/loading.mp3'));
  const audio = useDevicePreferences((state) => state.audio);
  useEffect(() => {
    if (!loading || !audio) return;
    play(player, true);
    return () => player.pause();
  }, [audio, loading, player]);
}

export function useQuizFeedback() {
  const correct = useAudioPlayer(require('@/assets/quiz/correct-answer-sound.mp3'));
  const wrong = useAudioPlayer(require('@/assets/review/wrong-answer-sound.mp3'));
  const selection = useAudioPlayer(require('@/assets/quiz/button-press.mp3'));
  const key = useAudioPlayer(require('@/assets/quiz/key-press.mp3'));
  const complete = useAudioPlayer(require('@/assets/review/victory-fanfare.mp3'));

  return useCallback((sound: 'correct' | 'wrong' | 'selection' | 'key' | 'complete') => {
    play({ correct, wrong, selection, key, complete }[sound]);
  }, [correct, wrong, selection, key, complete]);
}
