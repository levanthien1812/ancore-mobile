import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';

import type { TalkConfig } from './talk-api';
import { TalkAction, TalkNotice, useTalkColors } from './talk-ui';
import type { useTalkRecording } from './use-talk-recording';

export function TalkComposer({ config, draft, onDraft, onSend, busy, atLimit, recording, mode, onMode }: {
  config: TalkConfig; draft: string; onDraft: (draft: string) => void; onSend: (text: string) => boolean;
  busy: boolean; atLimit: boolean; recording: ReturnType<typeof useTalkRecording>;
  mode: 'voice' | 'text'; onMode: (mode: 'voice' | 'text') => void;
}) {
  const colors = useTalkColors();
  const voiceActive = recording.phase !== 'idle';
  const blocked = busy || atLimit;
  const isRecording = recording.phase === 'recording';
  const status = {
    idle: 'Say anything in English with AI',
    starting: 'Opening microphone…',
    recording: 'Recording…',
    finishing: 'Finishing recording…',
    uploading: 'Transcribing audio…',
  };
  const formatSeconds = (seconds: number) => `00:${String(seconds).padStart(2, '0')}`;

  return (
    <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {mode === 'text' && (
        <View style={styles.row}>
          <TextInput placeholder="Type your message…" accessibilityLabel="Your message" autoCapitalize="sentences"
            autoFocus editable={!atLimit} value={draft} onChangeText={onDraft} multiline maxLength={config.maxInputLength}
            placeholderTextColor={colors.muted}
            style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]} />
          <TalkAction icon="send" label="Send message" fill={colors.primary} color={colors.onPrimary}
            disabled={blocked || !draft.trim()} onPress={() => { if (onSend(draft)) onDraft(''); }} />
        </View>
      )}
      {isRecording && <Text style={[styles.timer, { color: colors.danger }]}>
        {formatSeconds(recording.seconds)} / {formatSeconds(config.maxRecordingSeconds)}
      </Text>}
      <View style={styles.recordActions}>
        <TalkAction icon="trash" label="Discard recording" disabled={voiceActive || (!recording.clip && !recording.error)}
          onPress={recording.discard} color={colors.danger} fill={`${colors.danger}19`} />
        <TalkAction icon={isRecording ? 'stop' : 'mic'}
          label={mode === 'text' ? 'Voice mode' : isRecording ? 'Stop recording' : 'Start recording'}
          disabled={mode === 'voice' && !isRecording && (blocked || voiceActive)} large
          color="#ffffff" fill={isRecording ? '#b91c1c' : '#15803d'}
          onPress={() => {
            if (mode === 'text') onMode('voice');
            else if (isRecording) void recording.finish();
            else void recording.start();
          }} />
        <TalkAction icon="keyboard" label="Text mode" disabled={voiceActive || atLimit} selected={mode === 'text'}
          fill={`${colors.primary}${mode === 'text' ? '26' : '12'}`} onPress={() => onMode('text')} />
      </View>
      {mode === 'voice' && (
        <>
          {voiceActive && !isRecording && <ActivityIndicator color={colors.primary} />}
          {recording.error && <TalkNotice error>{recording.error}</TalkNotice>}
          {recording.clip && recording.phase === 'idle' && <View style={styles.retry}>
            <TalkAction icon="retry" label="Retry transcription" showLabel disabled={blocked} onPress={recording.retry} />
          </View>}
          {!atLimit && !recording.error && <TalkNotice>{status[recording.phase]}</TalkNotice>}
        </>
      )}
      {atLimit && <TalkNotice>Message limit reached. Save this session to start a new one!</TalkNotice>}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  recordActions: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 14 },
  retry: { alignItems: 'center' },
  timer: { fontSize: 20, fontVariant: ['tabular-nums'], fontWeight: '700', textAlign: 'center' },
  input: { flex: 1, minHeight: 44, maxHeight: 100, paddingHorizontal: 10, paddingVertical: 8,
    textAlignVertical: 'top', borderWidth: 1, borderRadius: 8, fontSize: 15 },
});
