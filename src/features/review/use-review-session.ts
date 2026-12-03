import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { invalidateDashboard } from '@/features/home/dashboard-api';
import type { Word } from '@/features/words/word-contract';
import { wordQueryKey } from '@/features/words/use-words';
import { ApiError, getErrorMessage } from '@/shared/api/api-error';

import { reviewApi, reviewKey } from './review-api';
import type { Performance, ReviewSession } from './review-contract';
import { hintsFor, reviewQueue } from './review-model';
import { reviewStorage, type Checkpoint } from './review-storage';

type ActiveReview = { checkpoint: Checkpoint; session: ReviewSession; words: Word[] };
export type ReviewFeedback = 'start' | 'remembered' | 'forgotten' | 'finished';
type Work = 'start' | 'resume' | 'rate' | 'finish' | 'move' | 'pause';

export function useReviewSession(userId: string, feedback: (value: ReviewFeedback) => void) {
  const client = useQueryClient();
  const checkpointKey = ['review-checkpoint', userId] as const;
  const saved = useQuery({
    queryKey: checkpointKey, queryFn: () => reviewStorage.read(userId), staleTime: Infinity,
  });
  const [active, setActive] = useState<ActiveReview | null>(null);
  const [summary, setSummary] = useState<ReviewSession | null>(null);
  const [running, setRunning] = useState<Work | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [storageError, setStorageError] = useState(false);
  const current = useRef<ActiveReview | null>(null);
  const elapsedSince = useRef<number | null>(null);
  const focused = useRef(false);
  const working = useRef(false);
  const writes = useRef(Promise.resolve());

  const persist = useCallback((checkpoint: Checkpoint | null) => {
    client.setQueryData(['review-checkpoint', userId], checkpoint);
    const write = writes.current.then(() => reviewStorage.write(userId, checkpoint));
    writes.current = write.then(() => setStorageError(false), () => setStorageError(true));
    return writes.current;
  }, [client, userId]);

  const commit = useCallback((next: ActiveReview | null) => {
    current.current = next;
    setActive(next);
    if (next) return persist(next.checkpoint);
  }, [persist]);

  const elapsedSeconds = useCallback((checkpoint: Checkpoint) => checkpoint.seconds + (
    elapsedSince.current === null ? 0 : Math.max(0, Math.floor((Date.now() - elapsedSince.current) / 1000))
  ), []);

  const stopClock = useCallback(() => {
    const value = current.current;
    if (value && elapsedSince.current !== null) {
      void commit({ ...value, checkpoint: { ...value.checkpoint, seconds: elapsedSeconds(value.checkpoint) } });
    }
    elapsedSince.current = null;
  }, [commit, elapsedSeconds]);

  useFocusEffect(useCallback(() => {
    focused.current = true;
    if (current.current && elapsedSince.current === null) elapsedSince.current = Date.now();
    const listener = AppState.addEventListener('change', (state) => {
      if (state !== 'active') stopClock();
      else if (focused.current && current.current && elapsedSince.current === null) elapsedSince.current = Date.now();
    });
    return () => {
      focused.current = false;
      listener.remove();
      stopClock();
    };
  }, [stopClock]));

  const startRequest = useMutation({ mutationFn: reviewApi.start });
  const resumeRequest = useMutation({ mutationFn: (checkpoint: Checkpoint) =>
    reviewApi.resume(checkpoint.sessionId, checkpoint.ids) });
  const rateRequest = useMutation({ mutationFn: ({ sessionId, wordId, performance, seconds }: {
    sessionId: string; wordId: string; performance: Performance; seconds: number;
  }) => reviewApi.rate(sessionId, wordId, performance, seconds) });
  const finishRequest = useMutation({ mutationFn: ({ sessionId, seconds }: { sessionId: string; seconds: number }) =>
    reviewApi.finish(sessionId, seconds) });

  function invalidate(words = false) {
    void invalidateDashboard(client, userId);
    void client.invalidateQueries({ queryKey: reviewKey(userId) });
    if (words) void client.invalidateQueries({ queryKey: wordQueryKey(userId) });
  }

  async function run(kind: Work, work: () => Promise<void>) {
    if (working.current) return;
    working.current = true;
    setRunning(kind);
    setFailure(null);
    try {
      await work();
    } catch (error) {
      setFailure(error);
    } finally {
      working.current = false;
      setRunning(null);
    }
  }

  function activate(value: ActiveReview) {
    if (focused.current && AppState.currentState !== 'background') elapsedSince.current = Date.now();
    setSummary(null);
    return commit(value);
  }

  function start(limit: number) {
    return run('start', async () => {
      const result = await startRequest.mutateAsync(limit);
      if (!result.session) {
        invalidate();
        throw new Error('No words match your current review settings.');
      }
      await activate({
        session: result.session, words: result.words,
        checkpoint: {
          sessionId: result.session.id, ids: result.words.map((word) => word.id), position: 0,
          revealedRepeats: [], hints: 0, seconds: 0, preferences: result.preferences,
        },
      });
      feedback('start');
    });
  }

  function resume(checkpoint: Checkpoint) {
    return run('resume', async () => {
      try {
        const result = await resumeRequest.mutateAsync(checkpoint);
        await activate({ ...result, checkpoint: {
          ...checkpoint, seconds: Math.max(checkpoint.seconds, result.session.durationSeconds),
        } });
      } catch (error) {
        if (error instanceof ApiError && error.code === 'REVIEW_SESSION_NOT_FOUND') await persist(null);
        throw error;
      }
    });
  }

  const queue = active ? reviewQueue(active.checkpoint.ids, active.session, active.checkpoint.preferences.repeatForgotten) : [];
  const entry = active ? queue[active.checkpoint.position] : undefined;
  const word = active?.words.find(({ id }) => id === entry?.id);
  const recorded = !!entry && !entry.repeat && !!active?.session.reviews.find(({ wordId, performance }) =>
    wordId === entry.id && performance !== null);
  const revealed = recorded || (active?.checkpoint.revealedRepeats.includes(active.checkpoint.position) ?? false);
  const hints = word ? hintsFor(word) : [];

  async function finish(value: ActiveReview) {
    const seconds = elapsedSeconds(value.checkpoint);
    const done = await finishRequest.mutateAsync({ sessionId: value.session.id, seconds });
    elapsedSince.current = null;
    await commit(null);
    await persist(null);
    setSummary(done);
    invalidate();
    if (done.wordsReviewedCount) feedback('finished');
  }

  async function move(value: ActiveReview, position: number) {
    const { checkpoint, session } = value;
    if (position >= reviewQueue(checkpoint.ids, session, checkpoint.preferences.repeatForgotten).length) {
      await finish(value);
      return;
    }
    await commit({ ...value, checkpoint: { ...checkpoint, position, hints: 0 } });
  }

  function rate(performance: Performance, autoAdvance = false) {
    if (!active || !entry || entry.repeat || recorded) return;
    return run('rate', async () => {
      const session = await rateRequest.mutateAsync({
        sessionId: active.session.id, wordId: entry.id, performance, seconds: elapsedSeconds(active.checkpoint),
      });
      const value = { ...(current.current ?? active), session };
      invalidate(true);
      const savedRating = session.reviews.find(({ wordId }) => wordId === entry.id)?.performance;
      if (savedRating === 'Forgot') feedback('forgotten');
      else if (savedRating) feedback('remembered');
      if (autoAdvance && savedRating === 'Easy' && !value.checkpoint.preferences.revealFamiliar) {
        try {
          await move(value, value.checkpoint.position + 1);
        } catch (error) {
          const checkpoint = current.current?.checkpoint ?? value.checkpoint;
          await commit({ ...value, checkpoint });
          throw error;
        }
      } else await commit(value);
    });
  }

  function advance(step: number) {
    if (!active || active.checkpoint.position + step < 0) return;
    return run('move', () => move(active, active.checkpoint.position + step));
  }

  function finishEarly() {
    if (!active || !active.session.wordsReviewedCount) return;
    return run('finish', () => finish(active));
  }

  function reveal() {
    if (!active || !entry?.repeat || revealed || working.current) return;
    const checkpoint = active.checkpoint;
    void commit({ ...active, checkpoint: { ...checkpoint, revealedRepeats: [...checkpoint.revealedRepeats, checkpoint.position] } });
  }

  function showHint() {
    if (!active || working.current || active.checkpoint.hints >= hints.length) return;
    void commit({ ...active, checkpoint: { ...active.checkpoint, hints: active.checkpoint.hints + 1 } });
  }

  function pause() {
    if (!active) return;
    return run('pause', async () => {
      stopClock();
      await writes.current;
      await commit(null);
      invalidate();
    });
  }

  return {
    active, summary, saved, running, storageError, failure,
    error: failure ? getErrorMessage(failure, failure instanceof Error ? failure.message : undefined) : null,
    unavailable: failure instanceof ApiError && failure.code === 'REVIEW_WORD_UNAVAILABLE',
    showSetup: () => { setSummary(null); setFailure(null); },
    queue, entry, word, revealed, hints, start, resume, rate, advance, finishEarly, reveal, showHint, pause,
  };
}
