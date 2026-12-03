import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { displayWordText } from '@/features/words/word-list-model';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { AppText } from '@/shared/ui/text';

import type { Question } from './quiz-contract';
import { editSpelling, spellingPrefix } from './quiz-spelling';

type Common = { question: Question; choose: (value: string | null) => void; disabled: boolean; sound: () => void };

function Option({ label, selected, onPress, disabled, hint }: {
  label: string; selected: boolean; disabled: boolean; onPress: () => void; hint?: string;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected, disabled }} accessibilityHint={hint}
      onPress={onPress} disabled={disabled}
      className={`min-h-11 justify-center rounded-xl border px-3 py-2 active:opacity-75 ${selected
        ? 'border-blue-600 bg-blue-100 dark:border-blue-400 dark:bg-blue-950'
        : 'border-light-border bg-light-background dark:border-dark-border dark:bg-dark-background'}`}>
      <AppText className={selected ? 'font-semibold' : ''}>{displayWordText(label)}</AppText>
    </Pressable>
  );
}

export function ChoiceAnswer({ question, value, choose, disabled, sound }: Common & { value: string | null }) {
  return (
    <View className="gap-2">
      {question.options.map((option, index) => (
        <Option key={index} label={option} selected={option === value} disabled={disabled}
          onPress={() => { sound(); choose(option); }} />
      ))}
    </View>
  );
}

export function TypingAnswer({ question, choose, disabled, sound }: Common) {
  const [text, setText] = useState('');
  const [caret, setCaret] = useState<number>();
  const pattern = question.gapHint ?? '';
  const hint = pattern.split('');
  const count = hint.filter((character) => character === '_').length;
  let position = 0;
  const slots = hint.map((character) => character === '_' ? text[position++] ?? '' : character);
  const displayed = count ? spellingPrefix(pattern, text) : text;

  useEffect(() => {
    if (caret === undefined) return;
    const frame = requestAnimationFrame(() => setCaret(undefined));
    return () => cancelAnimationFrame(frame);
  }, [caret]);

  function enter(value: string) {
    sound();
    if (!count) {
      setText(value);
      choose(value.trim() ? value : null);
      return;
    }
    const edited = editSpelling(pattern, text, value);
    const answer = spellingPrefix(pattern, edited.letters);
    setText(edited.letters);
    if (answer !== value) setCaret(edited.caret);
    choose(edited.letters.length === count ? answer : null);
  }

  return (
    <View className="gap-3">
      {hint.length > 0 && count > 0 && (
        <View accessibilityLabel={`Spelling hint: ${hint.map((letter) => letter === '_' ? 'blank' : letter).join(', ')}`}
          className="flex-row flex-wrap justify-center gap-1">
          {slots.map((character, index) => (
            <View key={index} className={`min-h-10 min-w-8 items-center justify-center rounded-md border px-1 ${hint[index] === '_'
              ? 'border-light-border dark:border-dark-border'
              : 'border-blue-200 bg-blue-100 dark:border-blue-700 dark:bg-blue-950'}`}>
              <AppText className="font-bold">{character || '_'}</AppText>
            </View>
          ))}
        </View>
      )}
      <Field label="Your answer" value={displayed} onChangeText={enter}
        maxLength={count ? undefined : 255} editable={!disabled} autoCapitalize="none" autoCorrect={false}
        selection={caret === undefined ? undefined : { start: caret, end: caret }}
        accessibilityHint={count ? 'Type the missing letters. Given letters are filled in automatically.' : undefined} />
    </View>
  );
}

export function MatchingAnswer({ question, choose, disabled, sound }: Common) {
  const [selected, select] = useState<number>();
  const [pairs, setPairs] = useState<Record<number, number>>({});
  const used = new Set(Object.values(pairs));
  function update(next: Record<number, number>) {
    setPairs(next);
    select(undefined);
    sound();
    choose(Object.keys(next).length === question.leftItems.length ? JSON.stringify(Object.fromEntries(
      Object.entries(next).map(([left, right]) => [question.leftItems[Number(left)], question.rightItems[right]]),
    )) : null);
  }
  function unpair(left: number) {
    const next = { ...pairs };
    delete next[left];
    update(next);
  }
  return (
    <View className="gap-3">
      <AppText variant="muted">Tap a word, then its definition.</AppText>
      {Object.entries(pairs).map(([left, right]) => (
        <Option key={left} label={`${question.leftItems[Number(left)]} → ${question.rightItems[right]}`} selected
          disabled={disabled} hint="Remove this match" onPress={() => unpair(Number(left))} />
      ))}
      {Object.keys(pairs).length > 0 && <Button label="Reset matches" variant="secondary" onPress={() => update({})} disabled={disabled} />}
      {used.size < question.leftItems.length && (
        <View className="flex-row gap-2">
          <View className="min-w-0 flex-1 gap-2">
            {question.leftItems.map((word, index) => pairs[index] === undefined && (
              <Option key={index} label={word} selected={selected === index} disabled={disabled}
                onPress={() => { sound(); select(index); }} />
            ))}
          </View>
          <View className="min-w-0 flex-[1.5] gap-2">
            {question.rightItems.map((definition, index) => !used.has(index) && (
              <Option key={index} label={definition} selected={false} disabled={disabled || selected === undefined}
                onPress={() => { if (selected !== undefined) update({ ...pairs, [selected]: index }); }} />
            ))}
          </View>
        </View>
      )}
    </View>
  );
}
