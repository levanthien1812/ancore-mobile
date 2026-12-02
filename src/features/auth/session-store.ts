import { create } from 'zustand';

import { ApiError, getErrorMessage, httpError } from '@/shared/api/api-error';

import { authApi } from './auth-api';
import { credentialStorage } from './credential-storage';
import type { Session, SignInInput } from './session-contract';

type SessionState =
  | { status: 'restoring' | 'signedOut' | 'signingOut' }
  | { status: 'signedIn'; user: Session['user'] }
  | { status: 'restoreError' | 'cleanupError'; message: string };

type SessionStore = {
  state: SessionState;
  restore: () => Promise<void>;
  signIn: (input: SignInInput) => Promise<void>;
  signOut: () => Promise<void>;
  revalidate: () => Promise<void>;
  getAccessToken: () => Promise<string>;
  expireAccessToken: (token: string) => void;
};

export const useSessionStore = create<SessionStore>((set, get) => {
  let session: Session | null = null;
  let generation = 0;
  let operations = Promise.resolve();
  let restoreInFlight: Promise<void> | undefined;

  // A single queue serializes refresh token rotation, secure writes and sign-out.
  function run<T>(operation: () => Promise<T>) {
    const next = operations.then(operation);
    operations = next.then(() => undefined, () => undefined);
    return next;
  }

  async function activate(next: Session) {
    if (Date.parse(next.accessTokenExpiresAt) <= Date.now()) {
      throw new ApiError('invalid-response', 'The server returned an expired session.');
    }
    if (session && session.user.id !== next.user.id) {
      throw new ApiError('invalid-response', 'The server returned a different account.');
    }

    try {
      await credentialStorage.save(next.refreshToken);
    } catch {
      // The server may already have rotated the token. Revoke the replacement if saving fails.
      void authApi.signOut(next.refreshToken).catch(() => undefined);
      throw new ApiError('configuration', 'Could not save the session on this device.');
    }

    session = next;
    if (get().state.status !== 'signingOut') set({ state: { status: 'signedIn', user: next.user } });
  }

  async function clearCredential() {
    session = null;
    try {
      await credentialStorage.clear();
    } catch {
      set({
        state: { status: 'cleanupError', message: 'Could not remove the saved session from this device.' },
      });
      return;
    }
    set({ state: { status: 'signedOut' } });
  }

  return {
    state: { status: 'restoring' },

    restore: () => {
      if (restoreInFlight) return restoreInFlight;
      const { status } = get().state;
      if (status !== 'restoring' && status !== 'restoreError') return Promise.resolve();

      set({ state: { status: 'restoring' } });
      restoreInFlight = run(async () => {
        try {
          const token = await credentialStorage.read();
          if (token) await activate(await authApi.refresh(token));
          else set({ state: { status: 'signedOut' } });
        } catch (error) {
          if (error instanceof ApiError && error.status === 401) await clearCredential();
          else set({
            state: {
              status: 'restoreError',
              message: getErrorMessage(error, 'Could not read the saved session from this device.'),
            },
          });
        }
      }).finally(() => {
        restoreInFlight = undefined;
      });

      return restoreInFlight;
    },

    signIn: (input) => run(async () => {
      if (get().state.status !== 'signedOut') return;
      await activate(await authApi.signIn(input));
    }),

    signOut: () => {
      const { status } = get().state;
      if (status === 'signingOut' || status === 'signedOut' || status === 'restoring') {
        return Promise.resolve();
      }

      generation++;
      set({ state: { status: 'signingOut' } });
      return run(async () => {
        const token = session?.refreshToken ?? await credentialStorage.read().catch(() => null);
        const revocation = token ? authApi.signOut(token).catch(() => undefined) : undefined;
        await clearCredential();
        return { revocation };
      }).then(({ revocation }) => revocation);
    },

    revalidate: async () => {
      if (get().state.status !== 'signedIn') return;
      const requestGeneration = generation;
      const accessToken = await get().getAccessToken();
      try {
        const user = await authApi.me(accessToken);
        if (session?.accessToken === accessToken && generation === requestGeneration) {
          session = { ...session, user };
          set({ state: { status: 'signedIn', user } });
        }
      } catch (error) {
        if (error instanceof ApiError && error.status === 401 && generation === requestGeneration) {
          get().expireAccessToken(accessToken);
          await get().getAccessToken();
          return;
        }
        throw error;
      }
    },

    getAccessToken: () => {
      const requestGeneration = generation;
      return run(async () => {
        if (get().state.status !== 'signedIn' || !session || requestGeneration !== generation) {
          throw httpError(401);
        }

        if (Date.parse(session.accessTokenExpiresAt) - Date.now() <= 30_000) {
          try {
            await activate(await authApi.refresh(session.refreshToken));
          } catch (error) {
            if (error instanceof ApiError && error.status === 401 && requestGeneration === generation) {
              generation++;
              await clearCredential();
            }
            throw error;
          }
        }

        if (requestGeneration !== generation) throw httpError(401);
        return session.accessToken;
      });
    },

    expireAccessToken: (token) => {
      if (session?.accessToken === token) {
        session = { ...session, accessTokenExpiresAt: new Date(0).toISOString() };
      }
    },
  };
});
