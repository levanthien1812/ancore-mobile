import { View } from 'react-native';
import type { ReactNode } from 'react';

import { masteryLevels } from '@/features/words/word-contract';
import { useDevicePreferences } from '@/shared/preferences/device-preferences';
import { Field } from '@/shared/ui/field';
import { AppText } from '@/shared/ui/text';

import { algorithms, days, questionTypes, resultModes, reviewFrequencies, type Settings, type SettingsData } from './account-api';
import { AccountChoices, AccountToggle, FormCard, ZonePicker } from './account-controls';

export const sections = ['Learning Preferences', 'Review Settings', 'Quiz Settings', 'Spaced Repetition', 'Notifications',
  'Appearance', 'Audio'] as const;
export type SettingsSection = typeof sections[number];

export const numericFields = ['wordsPerReview', 'questionsPerQuiz', 'timeLimitPerQuestion', 'dailyNewWordsGoal',
  'forgottenInterval', 'hardInterval', 'mediumInterval', 'goodInterval', 'easyInterval'] as const;
type NumberField = typeof numericFields[number];
export type SettingsDraft = Omit<Settings, NumberField> & Record<NumberField, string>;
export type SettingErrors = Partial<Record<keyof Settings, string>>;
type Change = <K extends keyof SettingsDraft>(key: K, value: SettingsDraft[K]) => void;

export function draftFrom(settings: Settings): SettingsDraft {
  const numbers = Object.fromEntries(numericFields.map((field) => [field, String(settings[field])])) as Record<NumberField, string>;
  return { ...settings, ...numbers };
}

const intervalFields = [
  ['forgottenInterval', 'Forgotten interval'], ['hardInterval', 'Hard interval'], ['mediumInterval', 'Medium interval'],
  ['goodInterval', 'Good interval'], ['easyInterval', 'Easy interval'],
] as const;
const questionLabels = ['Definition', 'Synonym/Antonym', 'Matching', 'Fill in the blank'];

export function sectionFor(key: keyof Settings): SettingsSection {
  if (key.startsWith('review') || ['wordsPerReview', 'includeWordLevels', 'showDetailsForFamiliarWords',
    'autoRepeatForgottenWords'].includes(key)) return key === 'reviewAlgorithm' ? 'Spaced Repetition' : 'Review Settings';
  if (key.endsWith('Interval')) return 'Spaced Repetition';
  if (['dailyReminderEnabled', 'notificationTime', 'missedReviewReminderEnabled', 'streakReminderEnabled',
    'wordOfTheDayEnabled', 'timezone'].includes(key)) return 'Notifications';
  if (['showIpaPronunciation', 'autoPlayPronunciation', 'dailyNewWordsGoal'].includes(key)) return 'Learning Preferences';
  return 'Quiz Settings';
}

export function SettingsFields({ section, data, draft, change, errors, busy }: {
  section: SettingsSection; data: SettingsData; draft: SettingsDraft; change: Change;
  errors: SettingErrors; busy: boolean;
}) {
  function number(key: NumberField, label: string, editable = true) {
    return <Field key={key} label={label} inputMode="numeric" keyboardType="number-pad" value={draft[key]}
      error={errors[key]} editable={editable && !busy} onChangeText={(value) => change(key, value)} />;
  }
  function time(key: 'reviewReminderTime' | 'notificationTime', label: string) {
    return <Field label={label} value={draft[key]} error={errors[key]} placeholder="HH:MM"
      autoCorrect={false} maxLength={5} editable={!busy} onChangeText={(value) => change(key, value)} />;
  }
  function toggle<K extends keyof SettingsDraft>(key: K, label: string, description?: string) {
    return <AccountToggle label={label} description={description} value={Boolean(draft[key])}
      disabled={busy} change={(value) => change(key, value as SettingsDraft[K])} />;
  }
  function multi<T extends string>(label: string, choices: readonly T[], selected: T[], select: (values: T[]) => void,
    labels?: string[], disabled?: boolean) {
    return <AccountChoices label={label} multi options={choices.map((value, index) => ({ value, label: labels?.[index] ?? value }))}
      values={selected} disabled={disabled || busy} select={(value) => select(selected.includes(value) ?
        selected.filter((item) => item !== value) : [...selected, value])} />;
  }

  let fields: ReactNode;
  switch (section) {
    case 'Learning Preferences':
      fields = <>
        {toggle('showIpaPronunciation', 'Show IPA pronunciation')}
        {toggle('autoPlayPronunciation', 'Auto-play pronunciation')}
        {number('dailyNewWordsGoal', 'Daily New Words Goal (1–100)')}
      </>;
      break;
    case 'Review Settings':
      fields = <>
        {number('wordsPerReview', 'Words Per Review Session (3–20)')}
        <AccountChoices label="Review Frequency" values={[draft.reviewFrequency]}
          options={reviewFrequencies.map((value, i) => ({ value, label: ['Daily', 'Every 2 days', 'Custom'][i] }))}
          disabled={busy} select={(value) => change('reviewFrequency', value)} />
        {time('reviewReminderTime', 'Review Reminder Time (24-hour)')}
        <AppText variant="muted" className="text-xs">Minutes must be a multiple of {data.reviewReminderStep}.</AppText>
        {multi('Active Review Days', days, draft.reviewDays, (value) => change('reviewDays', value),
          undefined, draft.reviewFrequency !== 'Custom')}
        {multi('Include Mastery Levels', masteryLevels, draft.includeWordLevels, (value) => change('includeWordLevels', value))}
        {toggle('showDetailsForFamiliarWords', 'Show details for familiar words')}
        {toggle('autoRepeatForgottenWords', 'Auto-repeat forgotten words')}
      </>;
      break;
    case 'Quiz Settings':
      fields = <>
        {number('questionsPerQuiz', 'Questions Per Quiz (3–20)')}
        {multi('Question Types to Include', questionTypes, draft.quizTypes, (value) => change('quizTypes', value), questionLabels)}
        {multi('Include Mastery Levels', masteryLevels, draft.quizWordLevels, (value) => change('quizWordLevels', value))}
        {number('timeLimitPerQuestion', 'Time Limit Per Question (seconds)')}
        <AppText variant="muted" className="text-xs">0 means no time limit. Maximum 300 seconds.</AppText>
        <AccountChoices label="Show Results Mode" options={resultModes.map((value, i) =>
          ({ value, label: ['After each question', 'At the end'][i] }))} values={[draft.showResultsMode]}
          disabled={busy} select={(value) => change('showResultsMode', value)} />
        {toggle('allowRetry', 'Allow retry')}
        {toggle('includeAudioQuestions', 'Include audio questions')}
        {toggle('includeFirstLetterInHint', 'Include the first letter in spelling hints')}
      </>;
      break;
    case 'Spaced Repetition':
      fields = <>
        <AccountChoices label="Review Algorithm" values={[draft.reviewAlgorithm]} options={algorithms}
          disabled={busy} select={(value) => {
            change('reviewAlgorithm', value);
            if (value === 'Default') for (const [key] of intervalFields) change(key, String(data.defaultIntervals[key]));
          }} />
        {intervalFields.map(([key, title]) => number(key, `${title} (days)`, draft.reviewAlgorithm === 'Custom'))}
      </>;
      break;
    case 'Notifications':
      fields = <>
        <AppText variant="muted" className="text-sm">These account preferences are shared with Ancore on the web. Scheduled review reminders are sent by email.</AppText>
        {toggle('dailyReminderEnabled', 'Daily Reminder', 'Receive reminders to review your words.')}
        {time('notificationTime', 'Notification Time (24-hour)')}
        {toggle('missedReviewReminderEnabled', 'Missed Review Reminder')}
        {toggle('streakReminderEnabled', 'Streak Reminder')}
        {toggle('wordOfTheDayEnabled', 'Word of the Day')}
        <ZonePicker zones={[...new Set([Intl.DateTimeFormat().resolvedOptions().timeZone, ...data.timezones].filter(Boolean))]}
          value={draft.timezone} change={(value) => change('timezone', value)} disabled={busy} />
      </>;
      break;
    default:
      return <DeviceSection section={section} />;
  }
  return <FormCard title={section}>{fields}</FormCard>;
}

export function DeviceSection({ section }: { section: 'Appearance' | 'Audio' }) {
  const { appearance, audio, setAppearance, setAudio } = useDevicePreferences();
  return <FormCard title={section} description="Applies on this device.">
    {section === 'Appearance' ? (
      <AccountChoices label="Theme" values={[appearance]} options={[
        { value: 'system', label: 'System' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' },
      ]} select={setAppearance} />
    ) : <AccountToggle label="Audio" description="Pronunciation, tutor playback, and feedback sounds."
      value={audio} change={setAudio} />}
  </FormCard>;
}

export function SettingsActions({ children }: { children: ReactNode }) {
  return <View className="flex-row flex-wrap justify-end gap-2">{children}</View>;
}
