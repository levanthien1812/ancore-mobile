import { useIsFocused } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { AppSymbol } from '@/features/navigation/destinations';
import { aiUsageApi } from '@/features/ai-usage/ai-usage-api';
import { creditLabel, useAIOperation } from '@/features/ai-usage/use-ai-usage';
import { getErrorMessage } from '@/shared/api/api-error';
import { MasteryBadge } from '@/features/words/word-card';
import type { Word } from '@/features/words/word-contract';
import { WordIconButton, WordSheet } from '@/features/words/word-controls';
import { displayWordText, formatPronunciation } from '@/features/words/word-list-model';
import { WordMeaningPanel } from '@/features/words/word-meaning-panel';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';

import { pronounce } from './review-audio';
import { useReviewAnimation } from './use-review-animation';
import type { useReviewSession } from './use-review-session';

const icons = {
  hint: { ios: 'lightbulb', android: 'lightbulb', web: 'lightbulb' },
  practice: { ios: 'clock', android: 'schedule', web: 'schedule' },
  familiar: { ios: 'checkmark.circle', android: 'check_circle', web: 'check_circle' },
  forgot: { ios: 'xmark.circle', android: 'cancel', web: 'cancel' },
  reveal: { ios: 'rectangle.on.rectangle', android: 'flip', web: 'flip' },
  previous: { ios: 'chevron.left.2', android: 'keyboard_double_arrow_left', web: 'keyboard_double_arrow_left' },
  next: { ios: 'chevron.right.2', android: 'keyboard_double_arrow_right', web: 'keyboard_double_arrow_right' },
} as const satisfies Record<string, AppSymbol>;

const styles = StyleSheet.create({
  card: { minHeight: 360, justifyContent: 'space-between', gap: 20, borderRadius: 16, backgroundColor: '#134686', padding: 16 },
  wide: { padding: 24 },
});

function BlueButton({ label, onPress, icon, disabled, color = '#ffd675', plain = false }: {
  label: string; onPress: () => void; icon?: keyof typeof icons; disabled?: boolean; color?: string; plain?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      className={`min-h-11 flex-row items-center justify-center gap-2 rounded-lg px-3 py-2 active:bg-white/15
        ${plain ? 'self-center' : 'flex-1 border border-white/70'} ${disabled ? 'opacity-50' : ''}`}>
      {icon && <SymbolView name={icons[icon]} tintColor={color} size={18} accessible={false} />}
      <Text className="shrink text-center font-semibold text-white">{label}</Text>
    </Pressable>
  );
}

const distinct = (values: (string | null | undefined)[]) => [...new Set(values.filter((value) => !!value))];

function WordHeading({ word, showIpa }: { word: Word; showIpa: boolean }) {
  const cefrs = distinct(word.meanings.map(({ cefrLevel }) => cefrLevel));
  const parts = distinct(word.meanings.map(({ partOfSpeech }) => partOfSpeech));
  const sounds = distinct(word.meanings.map(({ pronunciation }) => formatPronunciation(pronunciation)));
  return (
    <View className="items-center gap-2">
      <View className="flex-row flex-wrap justify-center gap-2">
        {cefrs.map((level) => (
          <Text key={level} className="rounded-full bg-[#efa206] px-2 py-0.5 text-xs font-bold text-[#132441]">{level}</Text>
        ))}
      </View>
      <Text accessibilityRole="header" className="text-center text-[40px] font-bold leading-[48px] text-white">{word.word}</Text>
      {parts.length > 0 && (
        <View className="flex-row flex-wrap justify-center gap-2">
          {parts.map((part) => <Text key={part} className="rounded-md bg-white/10 px-2 py-0.5 text-sm font-semibold text-blue-100">{part}</Text>)}
        </View>
      )}
      <View className="flex-row items-center gap-2">
        {showIpa && sounds.length > 0 && <Text className="shrink text-center text-sm text-blue-100">{sounds.join(', ')}</Text>}
        <WordIconButton icon="sound" label={`Pronounce ${word.word}`} onPress={() => pronounce(word.word)} onBlue />
      </View>
    </View>
  );
}

export function ReviewWordAnswer({ word, showIpa = true }: { word: Word; showIpa?: boolean }) {
  const [meaningIndex, setMeaningIndex] = useState(0);
  const current = word.meanings[meaningIndex];
  return (
    <View className="gap-3">
      <WordHeading word={word} showIpa={showIpa} />
      <View className="items-center"><MasteryBadge value={word.masteryLevel} /></View>
      {current && <WordMeaningPanel meaning={current} word={word.word} />}
      {word.meanings.length > 1 && (
        <View className="flex-row items-center justify-between gap-2">
          <WordIconButton icon="left" label="Previous meaning" onPress={() => setMeaningIndex(meaningIndex - 1)}
            disabled={meaningIndex === 0} onBlue />
          <Text className="shrink text-center text-white">Meaning {meaningIndex + 1} of {word.meanings.length}</Text>
          <WordIconButton icon="right" label="Next meaning" onPress={() => setMeaningIndex(meaningIndex + 1)}
            disabled={meaningIndex + 1 === word.meanings.length} onBlue />
        </View>
      )}
    </View>
  );
}

export function ReviewCard({ flow }: { flow: ReturnType<typeof useReviewSession> }) {
  const { active, entry, error, hints, queue, revealed, running, unavailable } = flow;
  const savedWord = active?.session.reviews.find(({ wordId }) => wordId === entry?.id)?.word;
  const word = revealed ? savedWord ?? flow.word : flow.word;
  const position = active?.checkpoint.position ?? 0;
  const ai = useAIOperation('REVIEW_HINT');
  const [hintIndex, setHintIndex] = useState(0);
  const generated = useMutation({
    mutationFn: ({ wordId }: { wordId: string; position: number }) => ai.run(wordId, (key) => aiUsageApi.hint(wordId, key)),
    onSuccess: () => setHintIndex(0),
  });
  const sameCard = generated.variables?.wordId === word?.id && generated.variables?.position === position;
  const result = sameCard ? generated.data?.data : undefined;
  const aiHints = result ? [
    { label: 'Guide word', values: [result.guideWord], rating: 'Good' as const },
    { label: 'Example', values: result.examples, rating: 'Hard' as const },
    { label: 'Synonyms', values: [result.synonyms], rating: 'Medium' as const },
  ].filter(({ values }) => values.some(Boolean)) : [];
  const hint = hints[(active?.checkpoint.hints ?? 0) - 1] ?? aiHints[hintIndex];
  const { width, fontScale } = useWindowDimensions();
  const sideBySide = width >= 390 && fontScale <= 1.2;
  const isFocused = useIsFocused();
  const face = useReviewAnimation(`${position}:${revealed}`, revealed ? 230 : 140);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const wordText = word?.word;
  const autoPlay = active?.checkpoint.preferences.autoPlay;
  const showIpa = active?.checkpoint.preferences.showIpa ?? true;

  useEffect(() => {
    if (wordText && autoPlay && isFocused) pronounce(wordText);
  }, [wordText, position, autoPlay, isFocused]);

  const next = position + 1 >= queue.length ? 'Finish review' : 'Next word';
  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <AppText variant="muted" accessibilityLiveRegion="polite">Word {Math.min(position + 1, queue.length)} of {queue.length}</AppText>
        <Button label="Pause review" variant="secondary" onPress={flow.pause} disabled={!!running} />
      </View>
      <View accessibilityRole="progressbar" accessibilityLabel="Review progress"
        accessibilityValue={{ min: 0, now: Math.min(position + 1, queue.length), max: queue.length }}
        className="flex-row gap-1">
        {queue.map(({ id, repeat }, index) =>
          <View key={`${id}:${repeat}`} className={`h-1.5 flex-1 rounded-full ${index < position
            ? 'bg-[#4988c4]' : index === position ? 'bg-[#efa206]' : 'bg-slate-200 dark:bg-slate-700'}`} />)}
      </View>
      {error && <AppText variant="error" accessibilityRole="alert">{error}</AppText>}
      {flow.storageError && <AppText variant="error" accessibilityRole="alert">This device could not save your place. Ratings are saved to your account.</AppText>}
      {word && !unavailable ? (
        <Animated.View
          style={[styles.card, width >= 600 && styles.wide, { opacity: face, transform: [{ perspective: 900 }, {
            rotateY: face.interpolate({ inputRange: [0, 1], outputRange: [revealed ? '25deg' : '0deg', '0deg'] }),
          }] }]}>
          {revealed ? <ReviewWordAnswer key={position} word={word} showIpa={showIpa} />
            : <View className="flex-1 justify-center py-4"><WordHeading word={word} showIpa={showIpa} /></View>}
          {entry?.repeat && !revealed && <Text className="text-center font-semibold text-blue-100">Practice again</Text>}
          {!revealed && !entry?.repeat && (
            <View className="gap-2">
              {!hint && hints.length > 0 && <BlueButton label="Need a hint?" icon="hint" onPress={flow.showHint} disabled={!!running} plain />}
              {!hint && !hints.length && <BlueButton
                label={sameCard && generated.isPending ? 'Getting hints…' : creditLabel('Generate AI Hint', ai.cost)}
                icon="hint" disabled={!!running || generated.isPending} plain
                onPress={() => generated.mutate({ wordId: word.id, position })} />}
              {!hint && !hints.length && !!ai.balance && <Text className="text-center text-xs text-white">{ai.balance}</Text>}
              {sameCard && generated.error && <Text accessibilityRole="alert" className="text-center text-red-100">
                {getErrorMessage(generated.error)}
              </Text>}
              <View className={sideBySide ? 'flex-row gap-2' : 'gap-2'}>
                <BlueButton label="Needs more practice" icon="practice" onPress={() => flow.rate('Medium')} disabled={!!running} />
                <BlueButton label="Mark as familiar" icon="familiar" color="#90efac"
                  onPress={() => flow.rate(hint?.rating ?? 'Easy', !hint)} disabled={!!running} />
              </View>
              {hint && (
                <View className="gap-2 rounded-xl border border-white/60 p-3">
                  <Text accessibilityRole="header" className="font-bold text-white">Hint · {hint.label}</Text>
                  {hint.values.map((value, index) => <Text key={index} className="text-[#ffd675]">{displayWordText(value)}</Text>)}
                  {hints.length > (active?.checkpoint.hints ?? 0) && <BlueButton label="More hints" icon="hint" onPress={flow.showHint} disabled={!!running} plain />}
                  {aiHints.length > hintIndex + 1 && <BlueButton label="More hints" icon="hint"
                    onPress={() => setHintIndex((index) => index + 1)} disabled={!!running} plain />}
                </View>
              )}
              <BlueButton label="I forgot this word" icon="forgot" color="#ffc6be" onPress={() => flow.rate('Forgot')} disabled={!!running} plain />
            </View>
          )}
          {(revealed || entry?.repeat) && (
            <View className="flex-row flex-wrap gap-2">
              {revealed && position > 0 && <BlueButton label="Prev word" icon="previous" onPress={() => flow.advance(-1)} disabled={!!running} />}
              {!revealed && <BlueButton label="Flip" icon="reveal" onPress={flow.reveal} disabled={!!running} />}
              <BlueButton label={next} icon="next" onPress={() => flow.advance(1)} disabled={!!running} />
            </View>
          )}
          {!!running && <Text accessibilityLiveRegion="polite" className="text-center text-blue-100">
            {running === 'rate' ? 'Saving rating…' : 'Saving your place…'}
          </Text>}
        </Animated.View>
      ) : (
        <View className="gap-3 rounded-2xl bg-light-surface p-5 dark:bg-dark-surface">
          <AppText>{entry ? 'This word is no longer available for review.' : 'You’ve reached the end of the session.'}</AppText>
          <Button label={entry && position + 1 < queue.length ? 'Skip word' : 'Finish review'} onPress={() => flow.advance(1)} busy={!!running} />
        </View>
      )}
      {!!active?.session.wordsReviewedCount && (position + 1 < queue.length || (!entry?.repeat && !revealed)) && (
        <Button label="Finish early" variant="secondary" onPress={() => setConfirmFinish(true)} disabled={!!running} />
      )}
      {confirmFinish && (
        <WordSheet title="Finish review early?" onClose={() => setConfirmFinish(false)}>
          <View className="gap-3">
            <AppText>Your ratings are saved. Any remaining words stay due for review.</AppText>
            <View className="flex-row flex-wrap justify-end gap-2">
              <Button label="Keep reviewing" variant="secondary" onPress={() => setConfirmFinish(false)} />
              <Button label="Finish review" onPress={() => { setConfirmFinish(false); void flow.finishEarly(); }} />
            </View>
          </View>
        </WordSheet>
      )}
    </View>
  );
}
