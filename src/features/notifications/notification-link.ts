import type { Href } from 'expo-router';

import { env } from '@/shared/config/env';

type Destination = { href: Href } | { webUrl: string };
const nativePaths = ['/', '/words', '/review', '/quizzes', '/talk', '/activities', '/account', '/settings'] as const;
const validId = /^[a-zA-Z0-9_-]{1,100}$/;

export function notificationDestination(value: string | null): Destination | undefined {
  if (!value || !env.apiOrigin) return;
  let url: URL;
  try {
    url = new URL(value, env.apiOrigin);
  } catch {
    return;
  }
  if (url.origin !== env.apiOrigin || url.username || url.password) return;

  const path = url.pathname.replace(/\/$/, '') || '/';
  const tab = url.searchParams.get('tab');
  const sessionId = url.searchParams.get('sessionId');
  const quizId = url.searchParams.get('quizId');
  if (path === '/review' && (tab === 'history' || tab === 'stats' || (sessionId && validId.test(sessionId)))) {
    return { href: { pathname: '/review', params: { tab: tab ?? 'history', ...(sessionId && validId.test(sessionId) && { sessionId }) } } };
  }
  if (path === '/talk' && (tab === 'history' || (sessionId && validId.test(sessionId)))) {
    return { href: { pathname: '/talk', params: { tab: 'history', ...(sessionId && validId.test(sessionId) && { sessionId }) } } };
  }
  if (path === '/quizzes' && tab === 'history') {
    return { href: { pathname: '/quizzes', params: { tab, ...(quizId && validId.test(quizId) && { quizId }) } } };
  }
  const quizMatch = /^\/quizzes\/([a-zA-Z0-9_-]{1,100})$/.exec(path);
  if (quizMatch) return { href: { pathname: '/quizzes/[quizId]', params: { quizId: quizMatch[1] } } };
  const native = nativePaths.find((candidate) => candidate === path);
  if (native) return { href: native };

  // Older and web-only links stay on the configured Ancore site.
  if (url.protocol === 'https:') return { webUrl: url.toString() };
}
