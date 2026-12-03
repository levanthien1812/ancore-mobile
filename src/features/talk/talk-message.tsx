import { Animated, StyleSheet, Text, View } from 'react-native';

import { useReviewAnimation } from '@/features/review/use-review-animation';

import type { TalkMessage } from './talk-api';
import { TalkAction, TalkIcon, useTalkColors } from './talk-ui';

const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });

function Feedback({ title, values, tone, icon }: {
  title: string; values: string[]; tone: 'green' | 'blue' | 'yellow' | 'purple';
  icon: 'sparkle' | 'trophy' | 'info';
}) {
  const colors = useTalkColors();
  const opacity = useReviewAnimation(title, 200);
  const color = colors[tone];
  return (
    <Animated.View style={[styles.feedback, { opacity, borderColor: `${color}55`, backgroundColor: `${color}12` }]}>
      <View style={[styles.badge, { backgroundColor: `${color}1c` }]}><TalkIcon icon={icon} color={color} size={15} /></View>
      <View style={styles.feedbackText}>
        <Text style={[styles.heading, { color }]}>{title}</Text>
        {values.map((value, index) => <Text selectable key={index} style={{ color: colors.text, fontSize: 13 }}>{value}</Text>)}
      </View>
    </Animated.View>
  );
}

export function TalkMessageBubble({ message, compact, playing, audioDisabled, onAudio }: {
  message: TalkMessage; compact?: boolean; playing?: boolean; audioDisabled?: boolean; onAudio?: () => void;
}) {
  const colors = useTalkColors();
  const user = message.role === 'user';
  return (
    <View style={[styles.message, user ? styles.right : styles.left]}>
      {!compact && <Text style={[styles.meta, { color: colors.muted }]}>{user ? 'You' : 'AI'}</Text>}
      <View style={[styles.bubbleRow, user && styles.userRow]}>
        <View style={[
          styles.bubble, user ? styles.userBubble : styles.tutorBubble,
          { borderColor: user ? colors.primary : colors.border, backgroundColor: user ? colors.primary : colors.background },
        ]}>
          <Text selectable style={{ color: user ? colors.onPrimary : colors.text, fontSize: compact ? 13 : 15 }}>
            {message.content}
          </Text>
        </View>
        {onAudio && <TalkAction icon={playing ? 'stop' : 'speaker'} label={playing ? 'Stop playback' : 'Play message audio'}
          disabled={audioDisabled} onPress={onAudio} />}
      </View>
      {!compact && <Text style={[styles.meta, { color: colors.muted }]}>{clock.format(new Date(message.createdAt))}</Text>}
      {message.refinement && <Feedback title="Better" values={[message.refinement]} tone="green" icon="sparkle" />}
      {!compact && message.explanation && <Feedback title="Explanation" values={[message.explanation]} tone="blue" icon="info" />}
      {!compact && message.evaluation && <Feedback title="Evaluation" values={[message.evaluation]} tone="yellow" icon="trophy" />}
      {!compact && Boolean(message.speakingSuggestions.length) &&
        <Feedback title="Speaking Suggestions" values={message.speakingSuggestions} tone="purple" icon="sparkle" />}
    </View>
  );
}

export function TutorHint({ hint }: { hint: string }) {
  const colors = useTalkColors();
  const opacity = useReviewAnimation(hint, 300);
  return (
    <Animated.View style={[styles.hint, { opacity, borderColor: colors.primary, backgroundColor: colors.background }]}>
      <View style={styles.hintLabel}>
        <TalkIcon icon="sparkle" color={colors.primary} size={14} />
        <Text style={[styles.heading, { color: colors.primary }]}>Tutor Hint</Text>
      </View>
      <Text style={{ color: colors.text, fontSize: 14 }}>{hint}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  message: { maxWidth: '91%', gap: 4 },
  left: { alignSelf: 'flex-start', alignItems: 'flex-start' },
  right: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  bubbleRow: { flexDirection: 'row', alignItems: 'center' },
  userRow: { flexDirection: 'row-reverse' },
  bubble: { paddingHorizontal: 12, paddingVertical: 8, flexShrink: 1, borderWidth: 1, borderRadius: 16 },
  tutorBubble: { borderTopLeftRadius: 3 },
  userBubble: { borderTopRightRadius: 3 },
  meta: { fontSize: 11 },
  feedback: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, alignSelf: 'stretch',
    borderWidth: 1, borderRadius: 9, padding: 8 },
  feedbackText: { flex: 1, gap: 3 },
  heading: { fontSize: 13, fontWeight: '700' },
  badge: { padding: 5, borderRadius: 12 },
  hint: { alignSelf: 'flex-start', maxWidth: '91%', borderWidth: 1, borderStyle: 'dashed',
    borderRadius: 12, padding: 10, gap: 5 },
  hintLabel: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
