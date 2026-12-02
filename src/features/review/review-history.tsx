import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { WordIconButton, WordSheet } from '@/features/words/word-controls';
import { getErrorMessage } from '@/shared/api/api-error';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';

import { reviewApi, reviewKey } from './review-api';
import { dateKey } from './review-model';
import { ReviewLoading, ReviewRetry, reviewSurface } from './review-setup';
import { ReviewResult } from './review-summary';

function Calendar({ selected, userId, close, select }: {
  selected: Date; userId: string; close: () => void; select: (date: Date) => void;
}) {
  const [month, setMonth] = useState(() => new Date(selected.getFullYear(), selected.getMonth(), 1));
  const monthKey = dateKey(month).slice(0, 7);
  const marks = useQuery({
    queryKey: [...reviewKey(userId), 'month', monthKey], queryFn: ({ signal }) => reviewApi.month(monthKey, signal),
  });
  const [year, monthIndex] = [month.getFullYear(), month.getMonth()];
  const last = new Date(year, monthIndex + 1, 0).getDate();
  const today = dateKey(new Date());
  const weeks = Math.ceil((month.getDay() + last) / 7);
  return (
    <WordSheet title="Select review date" onClose={close}>
      <View className="gap-2">
        <View className="flex-row items-center justify-between gap-2">
          <WordIconButton icon="left" label="Previous month" onPress={() => setMonth(new Date(year, monthIndex - 1, 1))} />
          <AppText variant="heading" className="shrink text-center">
            {month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
          </AppText>
          <WordIconButton icon="right" label="Next month" disabled={monthKey >= today.slice(0, 7)}
            onPress={() => setMonth(new Date(year, monthIndex + 1, 1))} />
        </View>
        <View className="flex-row">
          {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((label) => (
            <AppText key={label} className="flex-1 text-center text-sm font-semibold">{label}</AppText>
          ))}
        </View>
        {Array.from({ length: weeks }, (_, row) => (
          <View key={row} className="flex-row">
            {Array.from({ length: 7 }, (_, column) => {
              const day = row * 7 + column + 1 - month.getDay();
              if (day < 1 || day > last) return <View key={column} className="flex-1" />;
              const date = new Date(year, monthIndex, day);
              const key = dateKey(date);
              const current = key === dateKey(selected);
              const marked = marks.data?.includes(key);
              const disabled = key > today;
              return (
                <Pressable key={column} accessibilityRole="button" accessibilityState={{ selected: current, disabled }}
                  accessibilityLabel={`${date.toLocaleDateString()}${marked ? ', has review sessions' : ''}`}
                  disabled={disabled} onPress={() => select(date)}
                  className={`min-h-11 flex-1 items-center justify-center rounded-full
                    ${current ? 'bg-[#134686]' : marked ? 'bg-blue-100 dark:bg-blue-900' : ''} ${disabled ? 'opacity-40' : ''}`}>
                  <AppText className={`text-sm ${current ? 'font-bold text-white' : marked ? 'font-bold' : ''}`}>{day}</AppText>
                </Pressable>
              );
            })}
          </View>
        ))}
        {marks.isPending && <AppText variant="muted">Loading review dates…</AppText>}
        {marks.error && <Button label="Retry loading review dates" onPress={() => void marks.refetch()} variant="secondary" />}
      </View>
    </WordSheet>
  );
}

export function ReviewHistory({ userId, date, setDate, showIpa, sessionId, browse }: {
  userId: string; date: Date; setDate: (date: Date) => void; showIpa?: boolean; sessionId?: string; browse: () => void;
}) {
  const [calendar, setCalendar] = useState(false);
  const key = dateKey(date);
  const history = useQuery({
    queryKey: [...reviewKey(userId), 'history', sessionId ?? key],
    queryFn: ({ signal }) => reviewApi.history(key, signal, sessionId),
  });
  return (
    <View className="gap-3">
      <View className={reviewSurface}>
        <AppText variant="heading" accessibilityRole="header">Review history</AppText>
        {sessionId ? <Button label="Browse review history" variant="secondary" onPress={browse} />
          : <Button label={date.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}
            accessibilityHint="Choose which day’s review sessions to show" variant="secondary" onPress={() => setCalendar(true)} />}
      </View>
      {history.isPending && <ReviewLoading label="Loading review history…" />}
      {history.error && <ReviewRetry message={getErrorMessage(history.error)} retry={() => void history.refetch()} />}
      {history.data?.length === 0 && (
        <View className={reviewSurface}><AppText variant="muted" className="text-center">
          {sessionId ? 'Review session unavailable.' : 'No review logs found'}
        </AppText></View>
      )}
      {history.data?.slice().sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? '')).map((session) => (
        <View key={session.id} className="gap-2">
          {session.completedAt && (
            <AppText className="self-start rounded-lg bg-[#134686] px-3 py-1 text-sm font-semibold text-white">
              Completed at {new Date(session.completedAt).toLocaleString()}
            </AppText>
          )}
          <ReviewResult session={session} showIpa={showIpa} />
        </View>
      ))}
      {calendar && <Calendar selected={date} userId={userId} close={() => setCalendar(false)}
        select={(value) => { setDate(value); setCalendar(false); }} />}
    </View>
  );
}
