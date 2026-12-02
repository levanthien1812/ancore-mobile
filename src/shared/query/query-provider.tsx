import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { type PropsWithChildren, useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { useSessionStore } from '@/features/auth/session-store';
import { ApiError } from '@/shared/api/api-error';

export function QueryProvider({ children }: PropsWithChildren) {
  const [client] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: (attempt, error) => attempt < 1 && error instanceof ApiError &&
          (error.kind === 'network' || error.kind === 'timeout' || (error.status ?? 0) >= 500),
      },
      mutations: { retry: false },
    },
  }));

  useEffect(() => useSessionStore.subscribe(({ state }, { state: previous }) => {
    if (previous.status === 'signedIn' && (state.status !== 'signedIn' || state.user.id !== previous.user.id)) {
      client.clear();
    }
  }), [client]);

  useEffect(() => {
    if (Platform.OS === 'web') return;

    const subscription = AppState.addEventListener('change', (status) => {
      focusManager.setFocused(status === 'active');
    });

    return () => {
      subscription.remove();
      focusManager.setFocused(undefined);
    };
  }, []);

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
