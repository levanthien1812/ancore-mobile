import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { Fragment, useState } from 'react';
import { Keyboard } from 'react-native';

import { useSessionStore } from '@/features/auth/session-store';
import { AIUsageSection } from '@/features/ai-usage/ai-usage-section';
import { dashboardKey } from '@/features/home/dashboard-api';
import { quizKey } from '@/features/quiz/quiz-api';
import { reviewKey } from '@/features/review/review-api';
import { getErrorMessage } from '@/shared/api/api-error';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';

import { accountApi, accountKeys, settingsSchema, type Settings, type SettingsData } from './account-api';
import { AccountPage, LoadingForm, SectionTitle } from './account-controls';
import { DeviceSection, draftFrom, numericFields, sectionFor, sections, SettingsActions, SettingsFields,
  type SettingErrors, type SettingsDraft, type SettingsSection } from './settings-sections';

function SettingsForm({ data, userId }: { data: SettingsData; userId: string }) {
  const client = useQueryClient();
  const [section, setSection] = useState<SettingsSection | null>('Learning Preferences');
  const [draft, setDraft] = useState(() => draftFrom(data.settings));
  const [errors, setErrors] = useState<SettingErrors>({});
  const [notice, setNotice] = useState('');
  const [failure, setFailure] = useState('');
  const dirty = JSON.stringify(draft) !== JSON.stringify(draftFrom(data.settings));

  const mutation = useMutation({
    mutationFn: accountApi.saveSettings,
    onSuccess: (settings) => {
      client.setQueryData(accountKeys.settings(userId), { ...data, settings });
      setDraft(draftFrom(settings));
      setNotice('Settings saved successfully.');
      void Promise.all([
        client.invalidateQueries({ queryKey: dashboardKey(userId) }),
        client.invalidateQueries({ queryKey: reviewKey(userId) }),
        client.invalidateQueries({ queryKey: quizKey(userId) }),
      ]);
    },
    onError: (error) => setFailure(getErrorMessage(error, 'Could not save your settings.')),
  });

  function change<K extends keyof SettingsDraft>(key: K, value: SettingsDraft[K]) {
    setDraft((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => ({ ...previous, [key]: undefined }));
    setNotice('');
    setFailure('');
  }

  function save() {
    setNotice('');
    setFailure('');
    const numbers = Object.fromEntries(numericFields.map((key) => [key, /^\d+$/.test(draft[key]) ? Number(draft[key]) : NaN]));
    const parsed = settingsSchema.safeParse({ ...draft, ...numbers });
    const issues: SettingErrors = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof Settings;
        issues[key] ??= numericFields.includes(key as typeof numericFields[number])
          ? 'Enter a whole number within the indicated range.' : issue.message;
      }
    } else {
      const value = parsed.data;
      if (Number(value.reviewReminderTime.split(':')[1]) % data.reviewReminderStep !== 0) {
        issues.reviewReminderTime = `Minutes must be a multiple of ${data.reviewReminderStep}.`;
      }
      if (value.reviewAlgorithm === 'Custom') {
        const intervals = ['forgottenInterval', 'hardInterval', 'mediumInterval', 'goodInterval', 'easyInterval'] as const;
        for (let index = 0; index < intervals.length - 1; index++) {
          if (value[intervals[index]] >= value[intervals[index + 1]]) {
            issues[intervals[index]] = 'Use a smaller interval than the next rating.';
          }
        }
      }
    }
    setErrors(issues);
    const first = Object.keys(issues)[0] as keyof Settings | undefined;
    if (first) {
      setSection(sectionFor(first));
      setFailure('Review the highlighted settings.');
    } else if (parsed.success) {
      Keyboard.dismiss();
      mutation.mutate(parsed.data);
    }
  }

  return <>
    {sections.map((title) => <Fragment key={title}>
      <SectionTitle title={title} expanded={section === title} select={() => {
        Keyboard.dismiss();
        setSection(section === title ? null : title);
      }} />
      {section === title && <SettingsFields section={title} data={data} draft={draft}
        change={change} errors={errors} busy={mutation.isPending} />}
    </Fragment>)}
    {failure && <AppText variant="error" accessibilityRole="alert">{failure}</AppText>}
    {notice && <AppText accessibilityLiveRegion="polite">{notice}</AppText>}
    <SettingsActions>
      <Button label="Cancel changes" variant="secondary" disabled={!dirty || mutation.isPending} onPress={() => {
        Keyboard.dismiss();
        setDraft(draftFrom(data.settings));
        setErrors({});
        setFailure('');
      }} />
      <Button label={mutation.isPending ? 'Saving…' : 'Save changes'} busy={mutation.isPending}
        disabled={!dirty} onPress={save} />
    </SettingsActions>
  </>;
}

function SignedInSettings({ userId, openAIUsage }: { userId: string; openAIUsage: boolean }) {
  const [showAIUsage, setShowAIUsage] = useState(openAIUsage);
  const query = useQuery({
    queryKey: accountKeys.settings(userId), queryFn: ({ signal }) => accountApi.settings(signal), refetchOnMount: 'always',
  });
  return <AccountPage>
    <SectionTitle title="AI Usage" expanded={showAIUsage} select={() => setShowAIUsage((value) => !value)} />
    {showAIUsage && <AIUsageSection />}
    {query.data && (query.isFetchedAfterMount || !query.isFetching) ? <SettingsForm data={query.data} userId={userId} /> : <>
      <LoadingForm loadingLabel="Loading Settings" error={query.isError ? getErrorMessage(query.error) : undefined}
        retry={() => void query.refetch()} />
      <DeviceSection section="Appearance" />
      <DeviceSection section="Audio" />
    </>}
  </AccountPage>;
}

export function SettingsScreen() {
  const state = useSessionStore((store) => store.state);
  const { section } = useLocalSearchParams<{ section?: string }>();
  return state.status === 'signedIn'
    ? <SignedInSettings key={`${state.user.id}:${section ?? ''}`} userId={state.user.id} openAIUsage={section === 'ai-usage'} />
    : null;
}
