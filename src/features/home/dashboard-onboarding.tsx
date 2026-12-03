import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { WordChoices, WordSheet } from '@/features/words/word-controls';
import { getErrorMessage } from '@/shared/api/api-error';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { AppText } from '@/shared/ui/text';

import { dashboardApi } from './dashboard-api';
import { levels, onboardingSchema } from './dashboard-contract';

export function DashboardOnboarding({ topics, done }: { topics: string[]; done: () => void }) {
  const [level, setLevel] = useState('');
  const [goal, setGoal] = useState('15');
  const [text, setText] = useState('');
  const [errors, setErrors] = useState<{ level?: string[]; topics?: string[] }>({});
  const save = useMutation({ mutationFn: dashboardApi.onboard, onSuccess: done });
  const selected = text.split(',').map((topic) => topic.trim()).filter(Boolean);

  function submit() {
    const parsed = onboardingSchema.safeParse({ level, topics: selected.join(', '), dailyGoal: Number(goal) });
    if (!parsed.success) return setErrors(parsed.error.flatten().fieldErrors);
    setErrors({});
    save.mutate(parsed.data);
  }

  return (
    <WordSheet title="Welcome to Ancore!" dismissible={false} onClose={() => {}}>
      <View className="gap-4">
        <AppText variant="muted">Set your level, interests, and daily learning goal.</AppText>
        <View className="gap-1">
          <WordChoices label="Your current English level" options={levels} value={level} onChange={setLevel} />
          {errors.level?.[0] && <AppText variant="error">{errors.level[0]}</AppText>}
        </View>
        <Field label="Topics you are interested in" value={text} onChangeText={setText} maxLength={500}
          placeholder="Separate up to three topics with commas" error={errors.topics?.[0]} />
        <View className="flex-row flex-wrap gap-2">
          {topics.map((topic) => {
            const active = selected.includes(topic);
            return (
              <Pressable key={topic} accessibilityRole="button" accessibilityState={{ selected: active }}
                disabled={!active && selected.length >= 3}
                onPress={() => setText((active ? selected.filter((value) => value !== topic) : [...selected, topic]).join(', '))}
                className={`min-h-10 justify-center rounded-full border px-3 py-1 ${active
                  ? 'border-blue-500 bg-blue-100 dark:bg-blue-950' : 'border-light-border dark:border-dark-border'}`}>
                <AppText className="text-xs">{topic}</AppText>
              </Pressable>
            );
          })}
        </View>
        <WordChoices label="Daily learning goal" value={goal} onChange={setGoal}
          options={['10', '15', '20', '30'].map((value) => ({ value, label: `${value} minutes` }))} />
        {save.error && <AppText variant="error" accessibilityRole="alert">{getErrorMessage(save.error)}</AppText>}
        <Button label="Get Started" busy={save.isPending} onPress={submit} />
      </View>
    </WordSheet>
  );
}
