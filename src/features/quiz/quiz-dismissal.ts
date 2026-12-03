import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { env } from '@/shared/config/env';

function storageKey(userId: string, quizId: string) {
  return `ancore.quiz.dismissed.${userId}.${quizId}`.replace(/[^a-zA-Z0-9_.-]/g, '_');
}

export async function isIncompleteQuizDismissed(userId: string, quizId: string) {
  try {
    const key = storageKey(userId, quizId);
    const origin = Platform.OS === 'web' ? globalThis.localStorage?.getItem(key) : await SecureStore.getItemAsync(key);
    return !!origin && origin === env.apiOrigin;
  } catch {
    return false;
  }
}

export async function dismissIncompleteQuiz(userId: string, quizId: string) {
  if (!env.apiOrigin) return;
  try {
    const key = storageKey(userId, quizId);
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(key, env.apiOrigin);
    else await SecureStore.setItemAsync(key, env.apiOrigin);
  } catch {
    // The query cache still holds the dismissal if device storage is unavailable.
  }
}
