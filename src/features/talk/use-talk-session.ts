import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import { activitiesKey } from '@/features/activities/activities-api';
import { useAIOperation } from '@/features/ai-usage/use-ai-usage';
import { getErrorMessage } from '@/shared/api/api-error';

import { newMessage, talkApi, talkKeys, type SessionRevision, type TalkConfig, type TalkMessage, type TalkSession } from './talk-api';

export const pick = (choices: string[]) => choices[Math.floor(Math.random() * choices.length)];

function getRevision(session?: TalkSession): SessionRevision | null {
  const revision = session?.messages.at(-1)?.id;
  return session && revision ? { id: session.id, revision } : null;
}

export function useTalkSession(userId: string, config: TalkConfig, initial?: TalkSession) {
  const client = useQueryClient();
  const ai = useAIOperation('TALK_RESPONSE');
  const [messages, setMessages] = useState<TalkMessage[]>(() =>
    initial?.messages.length ? initial.messages : [newMessage('assistant', pick(config.greetings))]);
  const [saved, setSaved] = useState(() => getRevision(initial));
  const [draftKey] = useState(() => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`);
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error: boolean }>();
  const [replyError, setReplyError] = useState('');
  const replyRequest = useRef<AbortController | null>(null);
  const saveRequest = useRef<AbortController | null>(null);

  useEffect(() => () => {
    replyRequest.current?.abort();
    saveRequest.current?.abort();
  }, []);

  const reply = useMutation({
    mutationFn: ({ thread, signal }: { thread: TalkMessage[]; signal: AbortSignal; speak: (text: string) => void }) =>
      ai.run(thread, (key) => talkApi.reply(thread.slice(-config.maxMessages), signal, key)),
    onSuccess: ({ reply: text, ...feedback }, { thread, signal, speak }) => {
      if (signal.aborted) return;
      const latest = thread.at(-1);
      if (!latest) return;
      setMessages([...thread.slice(0, -1), { ...latest, ...feedback }, newMessage('assistant', text)]);
      setDirty(true);
      speak(text);
    },
    onError: (error, { signal }) => {
      if (!signal.aborted) setReplyError(getErrorMessage(error, 'The tutor could not reply.'));
    },
  });
  const save = useMutation({
    mutationFn: (signal: AbortSignal) => talkApi.save(messages, draftKey, saved, signal),
    onSuccess: (session, signal) => {
      if (signal.aborted) return;
      setSaved(getRevision(session));
      setDirty(false);
      setNotice({ text: 'Conversation saved to your history!', error: false });
      client.setQueryData(talkKeys.session(userId, session.id), session);
      void client.invalidateQueries({ queryKey: talkKeys.history(userId) });
      void client.invalidateQueries({ queryKey: activitiesKey(userId) });
    },
    onError: (error, signal) => {
      if (!signal.aborted) setNotice({ text: getErrorMessage(error, 'Could not save this conversation.'), error: true });
    },
  });

  async function generate(thread: TalkMessage[], speak: (text: string) => void) {
    if (replyRequest.current || saveRequest.current) return;
    const controller = new AbortController();
    replyRequest.current = controller;
    setReplyError('');
    setNotice(undefined);
    try {
      await reply.mutateAsync({ thread, signal: controller.signal, speak });
    } catch {
      // The mutation exposes the error beside the conversation.
    } finally {
      replyRequest.current = null;
    }
  }

  function send(text: string, speak: (text: string) => void) {
    const clean = text.trim();
    if (!clean || clean.length > config.maxInputLength || messages.length >= config.maxMessages ||
      replyRequest.current || saveRequest.current) return false;
    const thread = [...messages, newMessage('user', clean)];
    setMessages(thread);
    setDirty(true);
    void generate(thread, speak);
    return true;
  }

  async function persist() {
    if (replyRequest.current || saveRequest.current || !dirty) return;
    const controller = new AbortController();
    saveRequest.current = controller;
    setNotice(undefined);
    try {
      await save.mutateAsync(controller.signal);
    } catch {
      // The mutation exposes the error beside the save action.
    } finally {
      saveRequest.current = null;
    }
  }

  return {
    messages, dirty, notice, replyError, send, persist, generate,
    creditCost: ai.cost, creditBalance: ai.balance, creditWarning: ai.warning,
    thinking: reply.isPending, saving: save.isPending,
    atLimit: messages.length >= config.maxMessages,
  };
}
