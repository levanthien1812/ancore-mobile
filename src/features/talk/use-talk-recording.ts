import { useMutation } from '@tanstack/react-query';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from 'expo-audio';
import * as Speech from 'expo-speech';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { ApiError, getErrorMessage } from '@/shared/api/api-error';
import { useAIOperation } from '@/features/ai-usage/use-ai-usage';

import { talkApi } from './talk-api';
import { finishedRecordingUri, prepareRecordingUpload } from './talk-recording-upload';

type Phase = 'idle' | 'starting' | 'recording' | 'finishing' | 'uploading';

function releaseRecording(uri: string | null) {
  if (uri?.startsWith('blob:')) URL.revokeObjectURL(uri);
}

export function useTalkRecording(maxSeconds: number, onText: (text: string) => void) {
  const ai = useAIOperation('TALK_TRANSCRIPTION');
  const [phase, setPhase] = useState<Phase>('idle');
  const [seconds, setSeconds] = useState(0);
  const [clip, setClip] = useState<string | null>(null);
  const [error, setError] = useState('');
  const operation = useRef<AbortController | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const current = useRef<Phase>('idle');
  const file = useRef<string | null>(null);
  const mounted = useRef(true);
  const onTranscript = useRef(onText);
  useEffect(() => { onTranscript.current = onText; }, [onText]);

  function changePhase(next: Phase) {
    current.current = next;
    if (mounted.current) setPhase(next);
  }
  const clearTimer = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  }, []);
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1 }, (status) => {
    if (!status.hasError || current.current !== 'recording') return;
    clearTimer();
    operation.current?.abort();
    operation.current = null;
    changePhase('idle');
    void setAudioModeAsync({ allowsRecording: false }).catch(() => {});
    if (mounted.current) setError('Recording was interrupted. Try again or switch to text.');
  });

  const cancel = useCallback(() => {
    operation.current?.abort();
    clearTimer();
    if (current.current === 'recording') {
      current.current = 'finishing';
      if (mounted.current) setPhase('finishing');
      void recorder.stop().then(() => releaseRecording(recorder.uri)).catch(() => {}).finally(async () => {
        await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
        operation.current = null;
        current.current = 'idle';
        if (mounted.current) setPhase('idle');
      });
    }
  }, [clearTimer, recorder]);

  useEffect(() => {
    mounted.current = true;
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'background' && current.current === 'recording') {
        cancel();
        setError('Recording stopped when Talk went to the background. Start a new recording to continue.');
      }
    });
    return () => {
      mounted.current = false;
      listener.remove();
      cancel();
      releaseRecording(file.current);
    };
  }, [cancel]);

  const upload = useMutation({
    mutationFn: ({ uri, payload, signal }: { uri: string; payload: Parameters<typeof talkApi.transcribe>[0]; signal: AbortSignal }) =>
      ai.run(uri, (key) => talkApi.transcribe(payload, signal, key)),
  });

  function discard() {
    releaseRecording(file.current);
    file.current = null;
    setClip(null);
    setError('');
  }

  async function transcribe(uri: string, controller: AbortController) {
    changePhase('uploading');
    setError('');
    try {
      const prepared = await prepareRecordingUpload(uri, controller.signal).catch(() => ({
        error: 'The app could not read the saved recording on this device. Record a new message.',
      }));
      if (controller.signal.aborted) return;
      if ('error' in prepared) {
        discard();
        setError(prepared.error);
        return;
      }
      const { text } = await upload.mutateAsync({ uri, payload: prepared.upload, signal: controller.signal });
      if (controller.signal.aborted) return;
      discard();
      onTranscript.current(text);
    } catch (cause) {
      if (!controller.signal.aborted) {
        if (cause instanceof ApiError && ['TALK_INVALID_AUDIO', 'AI_NO_SPEECH', 'AI_AUDIO_TOO_LONG', 'TALK_AUDIO_TOO_LARGE'].includes(cause.code ?? '')) {
          discard();
        }
        setError(getErrorMessage(cause, 'Transcription failed. Try again.'));
      }
    } finally {
      operation.current = null;
      changePhase('idle');
    }
  }

  async function finish() {
    const controller = operation.current;
    if (current.current !== 'recording' || !controller) return;
    changePhase('finishing');
    clearTimer();
    let uri: string | null = null;
    try {
      const status: unknown = await recorder.stop();
      uri = finishedRecordingUri(status, recorder.uri);
    } catch {
      // A failed stop must never upload the path from a previous recording.
    } finally {
      await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
    }
    if (!uri || controller.signal.aborted) {
      if (!controller.signal.aborted) setError('The phone could not finish saving the recording. Record a new message.');
      releaseRecording(uri);
      operation.current = null;
      changePhase('idle');
      return;
    }
    file.current = uri;
    setClip(uri);
    await transcribe(uri, controller);
  }

  async function start() {
    if (current.current !== 'idle') return;
    const controller = new AbortController();
    operation.current = controller;
    changePhase('starting');
    setError('');
    let startedRecording = false;
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        if (!controller.signal.aborted) setError(permission.canAskAgain
          ? 'Microphone access is needed for voice practice. You can also switch to text.'
          : 'Allow microphone access in device settings, or switch to text.');
        return;
      }
      if (controller.signal.aborted) return;
      await Speech.stop();
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      if (controller.signal.aborted) return;
      await recorder.prepareToRecordAsync();
      if (controller.signal.aborted) {
        // The browser recorder must start before stop can release the prepared microphone stream.
        if (Platform.OS === 'web') recorder.record();
        await recorder.stop().then(() => releaseRecording(recorder.uri)).catch(() => {});
        return;
      }
      discard();
      recorder.record();
      startedRecording = true;
      setSeconds(0);
      changePhase('recording');
      const started = Date.now();
      timer.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - started) / 1000);
        setSeconds(Math.min(elapsed, maxSeconds));
        if (elapsed >= maxSeconds) void finish();
      }, 200);
    } catch {
      if (!controller.signal.aborted) setError('Could not start recording. Try again or switch to text.');
    } finally {
      if (!startedRecording) {
        await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
        operation.current = null;
        changePhase('idle');
      }
    }
  }

  function retry() {
    if (!file.current || current.current !== 'idle') return;
    const controller = new AbortController();
    operation.current = controller;
    void transcribe(file.current, controller);
  }

  return { phase, seconds, clip, error, start, finish, retry, discard, cancel };
}
