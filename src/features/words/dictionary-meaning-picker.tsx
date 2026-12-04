import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { useDevicePreferences } from '@/shared/preferences/device-preferences';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';

import { dictionaryPronunciationChoice, type DictionaryResult } from './dictionary-contract';

export type DictionarySelection = {
  checked: ReadonlySet<string>;
  pronunciations: Readonly<Record<string, string>>;
};

export function DictionaryMeaningPicker({ result, selection, onChange, pronunciationOnly }: {
  result: DictionaryResult;
  selection: DictionarySelection;
  onChange: (selection: DictionarySelection) => void;
  pronunciationOnly: boolean;
}) {
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const audioEnabled = useDevicePreferences((state) => state.audio);
  const [preview, setPreview] = useState<string>();
  const [playbackError, setPlaybackError] = useState('');
  const [linkError, setLinkError] = useState(false);
  const { checked, pronunciations } = selection;
  const all = checked.size === result.meanings.length;
  const selectAll = all ? true : checked.size ? 'mixed' : false;
  const groups = new Map<string, DictionaryResult['meanings']>();
  const credits = new Map<string, string>();
  const licenses = new Set<string>();

  for (const meaning of result.meanings) {
    const part = meaning.fields.partOfSpeech || 'Part of speech unavailable';
    const group = groups.get(part) ?? [];
    group.push(meaning);
    groups.set(part, group);
    for (const source of meaning.sources) {
      for (const url of source.urls) credits.set(url, url);
      if (source.license?.url) credits.set(source.license.url, source.license.name || source.license.url);
      else if (source.license?.name) licenses.add(source.license.name);
    }
    for (const option of meaning.pronunciations) {
      if (option.sourceUrl) credits.set(option.sourceUrl, option.sourceUrl);
      if (option.license?.url) credits.set(option.license.url, option.license.name || option.license.url);
      else if (option.license?.name) licenses.add(option.license.name);
    }
  }

  function play(url: string) {
    if (!audioEnabled) {
      setPreview(url);
      setPlaybackError('Turn on sound in Settings to preview recordings.');
      return;
    }
    setPlaybackError('');
    try {
      const stop = preview === url && status.playing;
      player.pause();
      setPreview(stop ? undefined : url);
      if (stop) return;
      player.replace({ uri: url });
      player.play();
    } catch {
      setPlaybackError('This pronunciation recording could not be played.');
    }
  }

  function toggleMeaning(id: string) {
    const next = new Set(checked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange({ ...selection, checked: next });
  }

  return (
    <View className="gap-4">
      {pronunciationOnly ? (
        <AppText variant="muted">Imported from Free Dictionary API.</AppText>
      ) : (
        <>
          <AppText variant="muted">{result.meanings.length} meanings available from Free Dictionary API.</AppText>
          <View className="flex-row flex-wrap items-center justify-between gap-2">
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: selectAll }}
              className="min-h-11 flex-row items-center gap-2"
              onPress={() => onChange({ ...selection, checked: new Set(all ? [] : result.meanings.map(({ id }) => id)) })}>
              <AppText>{all ? '☑' : selectAll === 'mixed' ? '⊟' : '☐'}</AppText>
              <AppText className="font-semibold">Select all</AppText>
            </Pressable>
            <AppText variant="muted" accessibilityLiveRegion="polite">{checked.size} selected</AppText>
          </View>
        </>
      )}
      {Array.from(groups, ([part, meanings]) => (
        <View key={part} className="gap-2">
          <AppText variant="heading" accessibilityRole="header" className="capitalize">{part}</AppText>
          {meanings.map((meaning) => {
            const selected = checked.has(meaning.id);
            const choice = dictionaryPronunciationChoice(meaning, pronunciations[meaning.id], selected && !pronunciationOnly)
              ?? (pronunciationOnly ? meaning.preferredPronunciationId : undefined);
            const canChoose = pronunciationOnly || meaning.pronunciations.length > 1;
            return (
              <View key={meaning.id} className="gap-2 rounded-lg border border-light-border p-3 dark:border-dark-border">
                {pronunciationOnly ? <AppText className="font-semibold">{meaning.fields.definition}</AppText> : (
                  <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: selected }}
                    className="min-h-11 flex-row items-center gap-2" onPress={() => toggleMeaning(meaning.id)}>
                    <AppText>{selected ? '☑' : '☐'}</AppText>
                    <AppText className="flex-1 font-semibold">{meaning.fields.definition}</AppText>
                  </Pressable>
                )}
                {meaning.fields.examples.filter(Boolean).map((example) => (
                  <AppText key={example} variant="muted" className="italic">{example}</AppText>
                ))}
                {canChoose && !meaning.preferredPronunciationId &&
                  <AppText variant="muted">{choice && choice === meaning.suggestedPronunciationId
                    ? 'Suggested pronunciation · preview to verify' : 'Choose a pronunciation (optional)'}</AppText>}
                {meaning.pronunciations.map((option, index) => {
                  const label = [option.text || `Recording ${index + 1}`, option.region].filter(Boolean).join(' · ');
                  const playing = preview === option.audio && status.playing;
                  const error = preview === option.audio && (playbackError || status.error);
                  return (
                    <View key={option.id} className="flex-row flex-wrap items-center gap-2">
                      {canChoose ? (
                        <Pressable accessibilityRole="radio" accessibilityState={{ checked: choice === option.id }}
                          className="min-h-11 flex-row items-center gap-2 pr-2"
                          onPress={() => onChange({
                            ...selection, pronunciations: {
                              ...pronunciations, [meaning.id]: choice === option.id ? '' : option.id,
                            },
                          })}>
                          <AppText>{choice === option.id ? '◉' : '○'}</AppText>
                          <AppText>{label}</AppText>
                        </Pressable>
                      ) : <AppText>{label}</AppText>}
                      {!!option.audio && (
                        <Button label={playing ? 'Stop' : 'Preview'} variant="secondary"
                          accessibilityLabel={`${playing ? 'Stop' : 'Preview'} ${label}`}
                          onPress={() => play(option.audio)} />
                      )}
                      {!!error && (
                        <AppText variant="error" accessibilityRole="alert" className="w-full">
                          {playbackError || 'This pronunciation recording could not be played.'}
                        </AppText>
                      )}
                    </View>
                  );
                })}
              </View>
            );
          })}
        </View>
      ))}
      {(credits.size > 0 || licenses.size > 0) && (
        <View className="gap-1">
          <AppText className="font-semibold">Sources and licenses</AppText>
          {Array.from(licenses, (name) => <AppText key={name} variant="muted">{name}</AppText>)}
          {Array.from(credits, ([url, label]) => (
            <AppText key={url} accessibilityRole="link" variant="muted" className="underline"
              onPress={() => { setLinkError(false); void Linking.openURL(url).catch(() => setLinkError(true)); }}>
              {label}
            </AppText>
          ))}
          {linkError && <AppText variant="error" accessibilityRole="alert">Could not open the source link.</AppText>}
        </View>
      )}
    </View>
  );
}
