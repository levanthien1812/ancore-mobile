import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Link, router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';

import { useSessionStore } from '@/features/auth/session-store';
import { dashboardKey } from '@/features/home/dashboard-api';
import { levels } from '@/features/home/dashboard-contract';
import { WordSheet } from '@/features/words/word-controls';
import { ApiError, getErrorMessage } from '@/shared/api/api-error';
import { useAppTheme } from '@/shared/theme/theme';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { AppText } from '@/shared/ui/text';

import { accountApi, accountKeys, profileInput, type Profile } from './account-api';
import { AccountChoices, AccountPage, FormCard, LoadingForm, SectionTitle } from './account-controls';

const credentials = { password: '', newPassword: '', confirmNewPassword: '' };
type Draft = ReturnType<typeof toDraft>;
type Errors = Partial<Record<keyof Draft, string>>;
function toDraft(profile: Profile) {
  return {
    name: profile.name ?? '', email: profile.email, level: profile.level, topics: profile.topics ?? '',
    nativeLanguage: profile.nativeLanguage || 'English', dailyGoal: String(profile.dailyGoal ?? 10), ...credentials,
  };
}

function ProfileForm({ profile, suggestedTopics }: { profile: Profile; suggestedTopics: string[] }) {
  const signOut = useSessionStore((store) => store.signOut);
  const revalidate = useSessionStore((store) => store.revalidate);
  const client = useQueryClient();
  const { colors } = useAppTheme();
  const [draft, setDraft] = useState(() => toDraft(profile));
  const [section, setSection] = useState<'Account' | 'Learning Preferences'>('Account');
  const [passwordForm, setPasswordForm] = useState(false);
  const [expandedTopics, setExpandedTopics] = useState(false);
  const [avatar, setAvatar] = useState<string>();
  const [preview, setPreview] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState('');
  const [notice, setNotice] = useState('');
  const image = avatar ?? profile.image;
  const topics = draft.topics.split(',').map((item) => item.trim()).filter(Boolean);
  const dirty = JSON.stringify(draft) !== JSON.stringify(toDraft(profile));

  const saveProfile = useMutation({
    mutationFn: accountApi.saveProfile,
    onSuccess: async (result, input) => {
      if (result.requiresSignIn) {
        await signOut();
        if (useSessionStore.getState().state.status === 'signedOut') {
          router.replace({ pathname: '/sign-in', params: { email: input.email, status: result.emailChanged ? 'email-changed' : 'reset' } });
        }
        return;
      }
      const key = accountKeys.profile(profile.id);
      const updated = {
        ...profile, name: input.name, email: input.email, level: input.level, dailyGoal: input.dailyGoal,
        topics: input.topics ?? profile.topics, nativeLanguage: input.nativeLanguage ?? profile.nativeLanguage,
      };
      client.setQueryData(key, { profile: updated, suggestedTopics });
      setPasswordForm(false);
      setDraft(toDraft(updated));
      setNotice('Profile saved successfully.');
      void Promise.allSettled([
        revalidate(),
        client.invalidateQueries({ queryKey: key }),
        client.invalidateQueries({ queryKey: dashboardKey(profile.id) }),
      ]);
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'ACCOUNT_PASSWORD_INCORRECT') {
        setSection('Account');
        setErrors({ password: error.message });
      }
      setFailure(getErrorMessage(error, 'Could not save your profile.'));
    },
  });

  function change<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => ({ ...previous, [key]: undefined }));
    setFailure('');
    setNotice('');
  }

  function submit() {
    Keyboard.dismiss();
    setFailure('');
    setNotice('');
    const result = profileInput.safeParse({
      ...draft, email: draft.email.trim().toLowerCase(), topics: draft.topics.trim(),
      nativeLanguage: draft.nativeLanguage.trim() || undefined,
      dailyGoal: /^\d+$/.test(draft.dailyGoal) ? Number(draft.dailyGoal) : NaN,
      ...(passwordForm ? {} : credentials),
    });
    if (result.success) {
      setErrors({});
      saveProfile.mutate(result.data);
      return;
    }
    const details: Errors = {};
    for (const issue of result.error.issues) {
      const key = issue.path[0] as keyof Draft;
      details[key] ??= key === 'dailyGoal' ? 'Enter a whole number from 1 to 100.' : issue.message;
    }
    setErrors(details);
    setSection(details.dailyGoal || details.level || details.nativeLanguage ? 'Learning Preferences' : 'Account');
    setFailure('Review the highlighted fields.');
  }

  async function pickImage() {
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'] });
      if (!picked.canceled && picked.assets[0]) {
        setAvatar(picked.assets[0].uri);
        setPreview(true);
      }
    } catch {
      setFailure('Could not open your photo library.');
    }
  }

  const busy = saveProfile.isPending;
  return <>
    <View style={styles.header}>
      {profile.image ? <Image source={profile.image} style={styles.avatar} accessibilityLabel="Profile avatar" /> :
        <SymbolView accessible={false} name={{ ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' }}
          tintColor={colors.primary} size={52} />}
      <View style={styles.headerText}>
        <AppText variant="heading">{profile.name || 'Your account'}</AppText>
        <AppText variant="muted" selectable>{profile.email}</AppText>
      </View>
    </View>
    <Link href="/settings" asChild><Button label="Settings" variant="secondary" /></Link>
    <SectionTitle title="Account" expanded={section === 'Account'} select={() => setSection('Account')} />
    {section === 'Account' && <FormCard title="Account" description="Update your profile and email preferences.">
      <Field label="Name" value={draft.name} error={errors.name} editable={!busy} onChangeText={(value) => change('name', value)} />
      <Field label="Email" value={draft.email} error={errors.email} editable={!busy} keyboardType="email-address"
        autoCapitalize="none" autoComplete="email" onChangeText={(value) => change('email', value)} />
      {draft.email.trim().toLowerCase() !== profile.email.toLowerCase() && <AppText variant="muted" className="text-sm">
        You’ll need to verify your new email address when you sign in again.
      </AppText>}
      <View style={styles.group}>
        <AppText className="text-sm font-semibold">Image</AppText>
        <Button label="Choose image" variant="secondary" disabled={busy} onPress={() => void pickImage()} />
        {image && <Button label="See preview" variant="secondary" onPress={() => setPreview(true)} />}
        {avatar && <Button label="Discard preview" variant="secondary" onPress={() => setAvatar(undefined)} />}
        <AppText variant="muted" className="text-sm">Selected images can be previewed on this device.</AppText>
      </View>
      {profile.hasPassword && (passwordForm ? <View style={styles.group}>
        <Field label="Current Password" value={draft.password} error={errors.password} secureTextEntry
          autoComplete="current-password" editable={!busy} onChangeText={(value) => change('password', value)} />
        <Field label="New Password" value={draft.newPassword} error={errors.newPassword} secureTextEntry
          autoComplete="new-password" editable={!busy} onChangeText={(value) => change('newPassword', value)} />
        <Field label="Confirm New Password" value={draft.confirmNewPassword} error={errors.confirmNewPassword}
          secureTextEntry editable={!busy} onChangeText={(value) => change('confirmNewPassword', value)} />
        <AppText variant="muted" className="text-sm">Use at least eight characters with a letter and a number.</AppText>
        <Button label="Cancel password change" variant="secondary" disabled={busy} onPress={() => {
          setPasswordForm(false);
          setDraft({ ...draft, ...credentials });
          setErrors({});
          setFailure('');
        }} />
      </View> : <Button label="Change password" variant="secondary" disabled={busy} onPress={() => setPasswordForm(true)} />)}
    </FormCard>}
    <SectionTitle title="Learning Preferences" expanded={section === 'Learning Preferences'}
      select={() => setSection('Learning Preferences')} />
    {section === 'Learning Preferences' && <FormCard title="Learning Preferences" description="Customize your learning experience.">
      <Field label="Native Language" placeholder="English, Spanish, French" value={draft.nativeLanguage} editable={!busy}
        error={errors.nativeLanguage} onChangeText={(value) => change('nativeLanguage', value)} />
      <AccountChoices label="Current Level" options={levels} values={[draft.level]} select={(value) => change('level', value)} disabled={busy} />
      <Field label="Topics of interest" placeholder="Technology, Business, Travel" value={draft.topics} editable={!busy}
        onChangeText={(value) => change('topics', value)} />
      <AppText variant="muted" className="text-xs">Separate topics with commas.</AppText>
      <Button label={expandedTopics ? 'Hide suggestions' : 'Browse topic suggestions'} variant="secondary"
        onPress={() => setExpandedTopics(!expandedTopics)} />
      {expandedTopics && <AccountChoices label="Suggestions (up to 3)" multi options={suggestedTopics} values={topics} disabled={busy}
        select={(topic) => {
          if (topics.includes(topic)) change('topics', topics.filter((value) => value !== topic).join(', '));
          else if (topics.length < 3) change('topics', [...topics, topic].join(', '));
        }} />}
      <Field label="Daily Goal (Words)" value={draft.dailyGoal} error={errors.dailyGoal} inputMode="numeric" editable={!busy}
        onChangeText={(value) => change('dailyGoal', value)} />
    </FormCard>}
    {failure && <AppText variant="error" accessibilityRole="alert">{failure}</AppText>}
    {notice && <AppText accessibilityLiveRegion="polite">{notice}</AppText>}
    <View style={styles.actions}>
      <Button label="Cancel changes" variant="secondary" disabled={(!dirty && !avatar) || busy} onPress={() => {
        Keyboard.dismiss();
        setDraft(toDraft(profile));
        setPasswordForm(false);
        setAvatar(undefined);
        setErrors({});
        setFailure('');
        setNotice('');
      }} />
      <Button label={busy ? 'Saving…' : 'Save changes'} busy={busy} disabled={!dirty} onPress={submit} />
    </View>
    <Button label="Sign out" variant="secondary" disabled={busy} onPress={signOut} />
    {preview && image && <WordSheet title="Image preview" onClose={() => setPreview(false)}>
      <Image source={image} style={styles.preview} contentFit="contain" accessibilityLabel="Selected profile image" />
    </WordSheet>}
  </>;
}

function SignedInAccount({ userId }: { userId: string }) {
  const query = useQuery({
    queryKey: accountKeys.profile(userId), queryFn: ({ signal }) => accountApi.profile(signal), refetchOnMount: 'always',
  });
  const signOut = useSessionStore((store) => store.signOut);
  return <AccountPage>
    {query.data && (query.isFetchedAfterMount || !query.isFetching) ? <ProfileForm {...query.data} /> : <>
      <LoadingForm loadingLabel="Loading Account" error={query.isError ? getErrorMessage(query.error) : undefined}
        retry={() => void query.refetch()} />
      <Link href="/settings" asChild><Button label="Settings" variant="secondary" /></Link>
      <Button label="Sign out" variant="secondary" onPress={signOut} />
    </>}
  </AccountPage>;
}

export function AccountScreen() {
  const state = useSessionStore((store) => store.state);
  return state.status === 'signedIn' ? <SignedInAccount key={state.user.id} userId={state.user.id} /> : null;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  headerText: { flex: 1 },
  avatar: { width: 52, height: 52, borderRadius: 26 },
  group: { gap: 8 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8 },
  preview: { width: '100%', height: 240 },
});
