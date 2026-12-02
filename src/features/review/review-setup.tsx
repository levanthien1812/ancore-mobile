import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { WordChoices, WordSheet } from '@/features/words/word-controls';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { AppText } from '@/shared/ui/text';

import type { Overview } from './review-contract';
import type { useReviewSession } from './use-review-session';

export const reviewSurface = 'gap-4 rounded-3xl border border-light-border bg-light-surface p-4 dark:border-dark-border dark:bg-dark-surface sm:p-6';
const sessionSizePresets = [5, 10, 15, 20];

export function ReviewLoading({ label }: { label: string }) {
  return (
    <View className={reviewSurface} accessibilityLabel={label} accessibilityState={{ busy: true }}>
      <View className="h-8 w-3/5 self-center rounded-lg bg-slate-200 dark:bg-slate-700" />
      <View className="h-36 rounded-xl bg-slate-100 dark:bg-slate-800" />
      <View className="h-12 rounded-xl bg-slate-200 dark:bg-slate-700" />
      <AppText variant="muted" className="text-center">{label}</AppText>
    </View>
  );
}

export function ReviewRetry({ message, retry }: { message: string; retry: () => void }) {
  return (
    <View className={reviewSurface}>
      <AppText variant="error" accessibilityRole="alert">{message}</AppText>
      <Button label="Try again" variant="secondary" onPress={retry} />
    </View>
  );
}

function SessionSize({ min, max, size, close, save }: {
  min: number; max: number; size: number; close: () => void; save: (size: number) => void;
}) {
  const [value, setValue] = useState(String(size));
  const [error, setError] = useState('');
  const presets = sessionSizePresets.filter((count) => count >= min && count <= max).map(String);

  function changeValue(text: string) {
    setValue(text);
    setError('');
  }

  function submit() {
    const number = Number(value);
    if (!/^\d+$/.test(value.trim()) || !Number.isInteger(number) || number < min || number > max) {
      setError(`Enter a whole number from ${min} to ${max}.`);
      return;
    }
    save(number);
  }
  return (
    <WordSheet title="Change session size" onClose={close}>
      <View className="gap-3">
        {presets.length > 0 && (
          <WordChoices label="Quick pick" options={presets} value={value} onChange={changeValue} />
        )}
        <Field label="Number of words to review" keyboardType="number-pad" maxLength={3}
          value={value} onChangeText={changeValue}
          error={error} onSubmitEditing={submit} />
        <AppText variant="muted">For this session only</AppText>
        <View className="flex-row flex-wrap justify-end gap-2">
          <Button label="Cancel" variant="secondary" onPress={close} />
          <Button label="Save" onPress={submit} />
        </View>
      </View>
    </WordSheet>
  );
}

export function ReviewSetup({ overview, flow, openWords }: {
  overview: Overview; flow: ReturnType<typeof useReviewSession>; openWords: () => void;
}) {
  const { preferences, dueToday, dueInPast } = overview;
  const [size, setSize] = useState<number>();
  const [editing, setEditing] = useState(false);
  const { height } = useWindowDimensions();
  const limit = size ?? Math.min(preferences.maxSize, Math.max(preferences.minSize, preferences.defaultSize));
  const total = dueToday + dueInPast;
  const resume = flow.saved.data;
  return (
    <View className={`${reviewSurface} items-center gap-3 py-5`}>
      <AppText variant="heading" accessibilityRole="header" className="text-center text-2xl font-bold">
        {resume ? 'Ready to Resume?' : total ? 'Ready to Review?' : 'No words to review!'}
      </AppText>
      <AppText variant="muted" className="text-center">
        {resume ? 'Pick up where you left off.' : total ? 'Keep your streak alive and strengthen your memory.'
          : 'Add some new words to start your review session.'}
      </AppText>
      {(total > 0 || resume) && (
        <Image source={require('@/assets/review/review-illustration.png')} contentFit="contain"
          accessibilityElementsHidden style={{ width: '100%', maxWidth: 360, height: Math.min(200, Math.max(136, height * 0.20)) }} />
      )}
      {total > 0 && (
        <View className="flex-row flex-wrap justify-center gap-3">
          <View className="items-center rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 dark:border-blue-700 dark:bg-blue-950">
            <AppText className="text-sm font-medium text-blue-800 dark:text-blue-200">Due today</AppText>
            <AppText className="text-lg font-bold text-blue-950 dark:text-blue-100">{dueToday}</AppText>
          </View>
          <View className="items-center rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 dark:border-amber-700 dark:bg-amber-950">
            <AppText className="text-sm font-medium text-amber-800 dark:text-amber-200">Due in past</AppText>
            <AppText className="text-lg font-bold text-amber-950 dark:text-amber-100">{dueInPast}</AppText>
          </View>
        </View>
      )}
      {total > 0 && !resume && (
        <>
          <AppText variant="muted" className="text-center">{total > limit
            ? `You have ${total} words due. This session will review up to ${limit} of them.`
            : `You have ${total} ${total === 1 ? 'word' : 'words'} ready for review.`}</AppText>
          <Pressable accessibilityRole="button" onPress={() => setEditing(true)} disabled={!!flow.running}
            className="min-h-11 justify-center px-3 active:opacity-70">
            <AppText className="text-center font-semibold text-light-primary dark:text-dark-primary">Change session size</AppText>
          </Pressable>
        </>
      )}
      {flow.error && <AppText variant="error" accessibilityRole="alert" className="text-center">{flow.error}</AppText>}
      {flow.storageError && <AppText variant="error" className="text-center">This device could not save your place.</AppText>}
      {resume ? <Button label="Resume Review" busy={flow.running === 'resume'} onPress={() => flow.resume(resume)} />
        : total ? <Button label="Start Review" busy={flow.running === 'start'} onPress={() => flow.start(limit)} />
          : <Button label="Go to Word List" onPress={openWords} />}
      {editing && <SessionSize min={preferences.minSize} max={preferences.maxSize} size={limit}
        close={() => setEditing(false)} save={(value) => { setSize(value); setEditing(false); }} />}
    </View>
  );
}
