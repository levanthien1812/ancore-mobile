import { useIsFocused } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, FlatList, Keyboard, KeyboardAvoidingView, Platform, StyleSheet, Text, View,
} from 'react-native';

import type { TalkConfig, TalkMessage, TalkSession } from './talk-api';
import { TalkComposer } from './talk-composer';
import { TalkMessageBubble, TutorHint } from './talk-message';
import { TalkAction, TalkNotice, useTalkColors } from './talk-ui';
import { useTalkPlayback } from './use-talk-playback';
import { useTalkRecording } from './use-talk-recording';
import { pick, useTalkSession } from './use-talk-session';

export function TalkChat({ userId, config, initial, visible, onNew, onUnsaved }: {
  userId: string; config: TalkConfig; initial?: TalkSession; visible: boolean;
  onNew: () => void; onUnsaved: (value: boolean) => void;
}) {
  const focused = useIsFocused() && visible;
  const headerHeight = useHeaderHeight();
  const colors = useTalkColors();
  const [draft, setDraft] = useState('');
  const [mode, setMode] = useState<'voice' | 'text'>('voice');
  const [nudge, setNudge] = useState<{ message: TalkMessage; text: string }>();
  const [autoGreeting] = useState(() => !initial?.messages.length);
  const greeted = useRef(false);
  const list = useRef<FlatList<TalkMessage>>(null);
  const nearEnd = useRef(true);
  const followReply = useRef(true);
  const contentHeight = useRef(0);
  const scrollFrame = useRef<number | null>(null);
  const thread = useTalkSession(userId, config, initial);
  const { messages, thinking, saving } = thread;
  const last = messages.at(-1);
  const playback = useTalkPlayback(focused);
  const { play, stop } = playback;

  function send(text: string) {
    if (!focused) return false;
    const sent = thread.send(text, (reply) => play(reply, String(messages.length + 1)));
    if (sent) {
      stop();
      setNudge(undefined);
      nearEnd.current = true;
      followReply.current = true;
    }
    return sent;
  }

  const recording = useTalkRecording(config.maxRecordingSeconds, (text) => {
    if (send(text)) return;
    if (focused) {
      setDraft(text);
      setMode('text');
    }
  });
  const voiceActive = recording.phase !== 'idle';
  const { cancel } = recording;

  useEffect(() => { onUnsaved(thread.dirty || Boolean(draft.trim())); }, [draft, onUnsaved, thread.dirty]);
  useEffect(() => () => {
    if (scrollFrame.current !== null) cancelAnimationFrame(scrollFrame.current);
  }, []);
  useEffect(() => {
    if (!focused) cancel();
  }, [cancel, focused]);
  useEffect(() => {
    if (!focused || !autoGreeting || greeted.current || !last) return;
    const timer = setTimeout(() => {
      greeted.current = true;
      play(last.content, '0');
    }, 150);
    return () => clearTimeout(timer);
  }, [autoGreeting, focused, last, play]);
  useEffect(() => {
    if (!focused || thinking || voiceActive || draft.trim() || thread.atLimit || last?.role !== 'assistant') return;
    const timer = setTimeout(() => setNudge({ message: last, text: pick(config.nudges) }), config.nudgeAfterMs);
    return () => clearTimeout(timer);
  }, [config, draft, focused, last, thinking, thread.atLimit, voiceActive]);

  function scrollToLatest() {
    if ((!nearEnd.current && !followReply.current) || scrollFrame.current !== null) return;
    scrollFrame.current = requestAnimationFrame(() => {
      scrollFrame.current = null;
      if (nearEnd.current || followReply.current) {
        list.current?.scrollToOffset({ offset: contentHeight.current, animated: false });
      }
    });
  }

  const hint = last && nudge?.message === last && !draft.trim() && !voiceActive ? nudge.text : undefined;
  const busy = thinking || saving;
  return (
    <KeyboardAvoidingView style={visible ? styles.chat : styles.hidden}
      behavior={Platform.OS === 'web' ? undefined : 'padding'} keyboardVerticalOffset={headerHeight}>
      <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <FlatList ref={list} data={messages} keyExtractor={(_, index) => String(index)}
          initialNumToRender={config.maxMessages + 1}
          contentContainerStyle={styles.messages} keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          onScrollBeginDrag={() => { followReply.current = false; }}
          onScroll={({ nativeEvent }) => {
            if (scrollFrame.current !== null) return;
            const { contentOffset, contentSize, layoutMeasurement } = nativeEvent;
            nearEnd.current = contentSize.height - layoutMeasurement.height - contentOffset.y < 80;
          }}
          scrollEventThrottle={32}
          onContentSizeChange={(_, height) => {
            contentHeight.current = height;
            scrollToLatest();
          }}
          onLayout={scrollToLatest}
          renderItem={({ item, index }) => (
            <TalkMessageBubble message={item} playing={playback.playing === String(index)} audioDisabled={voiceActive}
              onAudio={() => playback.playing === String(index) ? stop() : play(item.content, String(index))} />
          )}
          ListFooterComponent={<View style={styles.live}>
            {!!thread.creditBalance && <Text style={{ color: colors.muted }}>
              {thread.creditCost} credits per AI response · {thread.creditBalance}{thread.creditWarning ? ' · Daily allowance reached' : ''}
            </Text>}
            {hint && <TutorHint hint={hint} />}
            {thinking && <View style={styles.thinking} accessibilityLiveRegion="polite">
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={{ color: colors.muted, fontStyle: 'italic' }}>AI is thinking…</Text>
            </View>}
            {thread.replyError && <TalkNotice error>{thread.replyError}</TalkNotice>}
            {last?.role === 'user' && !thinking && <View style={styles.center}>
              <TalkAction icon="retry" label="Regenerate Response" showLabel disabled={saving || voiceActive}
                onPress={() => {
                  nearEnd.current = true;
                  followReply.current = true;
                  void thread.generate(messages, (reply) => play(reply, String(messages.length)));
                }} />
            </View>}
          </View>}
        />
        <View style={[styles.actions, { borderTopColor: colors.border }]}>
          <Text style={[styles.session, { color: colors.muted }]}>Practice Session</Text>
          <View style={styles.buttons}>
            <TalkAction icon="plus" label="New Session" showLabel disabled={busy || voiceActive} onPress={onNew} />
            <TalkAction icon="save" label={saving ? 'Saving…' : 'Save Session'} showLabel
              disabled={busy || voiceActive || !thread.dirty}
              onPress={() => { Keyboard.dismiss(); void thread.persist(); }} />
          </View>
        </View>
        {thread.notice && <TalkNotice error={thread.notice.error}>{thread.notice.text}</TalkNotice>}
        {playback.error && <TalkNotice error>{playback.error}</TalkNotice>}
      </View>
      <TalkComposer config={config} draft={draft} onDraft={setDraft} mode={mode} onMode={(next) => {
        if (next === 'voice') Keyboard.dismiss();
        setMode(next);
      }} onSend={send} busy={busy} atLimit={thread.atLimit} recording={recording} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  chat: { flex: 1, gap: 8 },
  hidden: { display: 'none' },
  panel: { flex: 1, borderWidth: 1, borderRadius: 8, overflow: 'hidden' },
  messages: { padding: 12, gap: 12 },
  live: { gap: 8 },
  center: { alignItems: 'center' },
  thinking: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 8, paddingVertical: 4, borderTopWidth: 1, gap: 4 },
  session: { fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.9 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
});
