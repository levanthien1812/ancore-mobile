import { useAudioPlayer } from 'expo-audio';
import { useFocusEffect } from 'expo-router';
import * as Speech from 'expo-speech';
import { useCallback } from 'react';
import { useDevicePreferences } from '@/shared/preferences/device-preferences';

import type { ReviewFeedback } from './use-review-session';

export function pronounce(word: string) {
  if (!useDevicePreferences.getState().audio) return;
  void Speech.stop().then(() => {
    if (useDevicePreferences.getState().audio) Speech.speak(word, { language: 'en-US' });
  }).catch(() => {});
}

export function useReviewAudio() {
  const start = useAudioPlayer(require('@/assets/review/magic-spell.mp3'));
  const remembered = useAudioPlayer(require('@/assets/review/level-up.mp3'));
  const forgotten = useAudioPlayer(require('@/assets/review/wrong-answer-sound.mp3'));
  const finished = useAudioPlayer(require('@/assets/review/victory-fanfare.mp3'));

  useFocusEffect(useCallback(() => () => {
    void Speech.stop().catch(() => {});
  }, []));

  return useCallback((value: ReviewFeedback) => {
    if (!useDevicePreferences.getState().audio) return;
    const player = { start, remembered, forgotten, finished }[value];
    void player.seekTo(0).then(() => { if (useDevicePreferences.getState().audio) player.play(); }).catch(() => {});
  }, [start, remembered, forgotten, finished]);
}
