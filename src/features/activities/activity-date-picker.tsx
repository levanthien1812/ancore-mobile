import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { z } from 'zod';
import { dateKey } from '@/features/review/review-model';
import { WordIconButton, WordSheet } from '@/features/words/word-controls';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { AppText } from '@/shared/ui/text';

function localDate(value: string) {
  return new Date(`${value}T12:00:00`);
}

export function shiftDay(date: string, amount: number) {
  const shifted = localDate(date);
  shifted.setDate(shifted.getDate() + amount);
  return dateKey(shifted);
}

export function dayLabel(date: string, today: string) {
  if (date === today) return 'Today';
  if (date === shiftDay(today, -1)) return 'Yesterday';
  return localDate(date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

export function ActivityDatePicker({ date, earliest, today, select, close }: {
  date: string; earliest?: string; today: string; select: (date: string) => void; close: () => void;
}) {
  const current = localDate(earliest && date < earliest ? earliest : date);
  const [month, setMonth] = useState(() => new Date(current.getFullYear(), current.getMonth(), 1));
  const [input, setInput] = useState(date);
  const [error, setError] = useState('');
  const monthKey = dateKey(month).slice(0, 7);
  const [year, monthIndex] = [month.getFullYear(), month.getMonth()];
  const days = new Date(year, monthIndex + 1, 0).getDate();
  const inRange = (value: string) => value <= today && (!earliest || value >= earliest);
  const submit = () => {
    const value = input.trim();
    if (!z.iso.date().safeParse(value).success) return setError('Enter a valid date in YYYY-MM-DD format.');
    if (!inRange(value)) return setError(earliest ? `Choose a date from ${earliest} through today.` : 'Choose today or an earlier date.');
    select(value);
  };
  return (
    <WordSheet title="Jump to date" onClose={close}>
      <View className="gap-3">
        <View className="flex-row items-center justify-between gap-2">
          <WordIconButton icon="left" label="Previous calendar month" disabled={!!earliest && monthKey <= earliest.slice(0, 7)}
            onPress={() => setMonth(new Date(year, monthIndex - 1, 1))} />
          <AppText variant="heading" className="shrink text-center">
            {month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
          </AppText>
          <WordIconButton icon="right" label="Next calendar month" disabled={monthKey >= today.slice(0, 7)}
            onPress={() => setMonth(new Date(year, monthIndex + 1, 1))} />
        </View>
        <View className="flex-row">
          {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((name) => (
            <AppText key={name} variant="muted" className="flex-1 text-center text-sm">{name}</AppText>
          ))}
        </View>
        {Array.from({ length: Math.ceil((month.getDay() + days) / 7) }, (_, row) => (
          <View key={row} className="flex-row">
            {Array.from({ length: 7 }, (_, column) => {
              const day = row * 7 + column + 1 - month.getDay();
              if (day < 1 || day > days) return <View key={column} className="flex-1" />;
              const value = dateKey(new Date(year, monthIndex, day));
              const disabled = !inRange(value);
              const selected = value === date;
              return (
                <Pressable key={column} accessibilityRole="button" accessibilityLabel={dayLabel(value, today)}
                  accessibilityState={{ selected, disabled }} disabled={disabled}
                  className={`min-h-11 flex-1 items-center justify-center rounded-full ${selected ? 'bg-[#134686]' : ''} ${disabled ? 'opacity-40' : ''}`}
                  onPress={() => select(value)}>
                  <AppText className={`text-sm ${selected ? 'font-semibold text-white' : ''}`}>{day}</AppText>
                </Pressable>
              );
            })}
          </View>
        ))}
        <Field label="Date" value={input} onChangeText={(value) => { setInput(value); setError(''); }}
          error={error} placeholder="YYYY-MM-DD" autoCapitalize="none" autoCorrect={false} onSubmitEditing={submit} />
        <Button label="Go to date" onPress={submit} />
      </View>
    </WordSheet>
  );
}
