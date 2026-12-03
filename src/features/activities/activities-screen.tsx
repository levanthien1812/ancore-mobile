import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useSessionStore } from '@/features/auth/session-store';
import { DashboardError } from '@/features/home/dashboard-ui';
import { dateKey } from '@/features/review/review-model';
import { WordIconButton } from '@/features/words/word-controls';
import { useAppTheme } from '@/shared/theme/theme';
import palette from '@/shared/theme/palette.json';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';

import { activitiesKey, activityApi, activityTypes, type ActivityType } from './activities-api';
import { ActivityCard, appearance } from './activity-card';
import { ActivityDatePicker, dayLabel, shiftDay } from './activity-date-picker';

const surface = 'rounded-2xl border border-light-border bg-light-surface dark:border-dark-border dark:bg-dark-surface';
const calendar = { ios: 'calendar', android: 'calendar_today', web: 'calendar_today' } as const;
const noCalendar = { ios: 'calendar.badge.exclamationmark', android: 'event_busy', web: 'event_busy' } as const;
const styles = StyleSheet.create({
  listHeader: { marginBottom: 12, gap: 12 },
  listSeparator: { height: 10 },
  sections: { gap: 10 },
  panel: { borderWidth: 1, borderRadius: 16 },
  total: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 12, paddingVertical: 8 },
  row: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, minWidth: 0, gap: 6, paddingHorizontal: 10, paddingVertical: 8 },
  statValue: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  statIcon: { flexShrink: 0, borderRadius: 8, padding: 6 },
  filterPanel: { gap: 8, padding: 12 },
  filterHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 8 },
  reset: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  filter: { flex: 1, minWidth: 0, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 4, borderRadius: 12, borderWidth: 1, paddingHorizontal: 6, paddingVertical: 8 },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '600', includeFontPadding: false },
  smallLabel: { fontSize: 12, lineHeight: 16, includeFontPadding: false },
  filterLabel: { flexShrink: 1, textAlign: 'center', fontWeight: '600' },
});

function ActivityFilters({ selected, count, total, toggle, reset }: {
  selected: readonly ActivityType[]; count: (type: ActivityType) => number | undefined; total?: number;
  toggle: (type: ActivityType) => void; reset: () => void;
}) {
  const theme = useAppTheme();
  const colors = theme.dark ? palette.dark : palette.light;
  const panel = { backgroundColor: colors.surface, borderColor: colors.border };
  const { width, fontScale } = useWindowDimensions();
  const rows = width >= 380 && fontScale <= 1.2 ? [activityTypes] : [activityTypes.slice(0, 2), activityTypes.slice(2)];
  return (
    <View style={styles.sections}>
      <View style={[styles.panel, styles.total, panel]}>
        <Text style={[styles.label, { color: colors.text }]}>Total activities</Text>
        <AppText variant="heading">{total ?? '?'}</AppText>
      </View>
      {rows.map((row) => (
        <View key={row[0]} style={styles.row}>
          {row.map((type) => {
            const active = selected.includes(type);
            const locked = active && selected.length === 1;
            const { label, icon, color, darkColor } = appearance[type];
            const tint = theme.dark ? darkColor : color;
            return (
              <Pressable key={type} accessibilityRole="checkbox" aria-checked={active} accessibilityState={{ checked: active, disabled: locked }}
                accessibilityLabel={`${label}, ${count(type) ?? 'loading'}`} onPress={() => toggle(type)} disabled={locked}
                style={[styles.panel, styles.stat, panel, active ? { borderColor: tint } : { opacity: 0.65 }]}>
                <Text style={[styles.smallLabel, { color: colors.muted }]}>{label}</Text>
                <View style={styles.statValue}>
                  <AppText variant="heading">{count(type) ?? '?'}</AppText>
                  <View style={[styles.statIcon, { backgroundColor: `${tint}1f` }]}>
                    <SymbolView name={icon} size={15} tintColor={tint} accessible={false} />
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
      <View style={[styles.panel, styles.filterPanel, panel]}>
        <View style={styles.filterHeader}>
          <Text style={[styles.label, { color: colors.text }]}>Filter</Text>
          {selected.length < activityTypes.length && (
            <Pressable accessibilityRole="button" accessibilityLabel="Show all types" onPress={reset}
              style={({ pressed }) => [styles.reset, pressed && { opacity: 0.75 }]}>
              <Text style={[styles.label, { color: colors.primary }]}>Show all types</Text>
            </Pressable>
          )}
        </View>
        {rows.map((row) => (
          <View key={row[0]} style={styles.row}>
            {row.map((type) => {
              const active = selected.includes(type);
              const locked = active && selected.length === 1;
              const { label, icon, color, darkColor } = appearance[type];
              return (
                <Pressable key={type} accessibilityRole="checkbox" accessibilityLabel={`Filter ${label}`} aria-checked={active}
                  accessibilityState={{ checked: active, disabled: locked }} onPress={() => toggle(type)} disabled={locked}
                  style={({ pressed }) => [styles.filter, active ? { backgroundColor: color, borderColor: color } : panel,
                    pressed && { opacity: 0.8 }]}>
                  <SymbolView name={icon} size={14} tintColor={active ? '#fff' : theme.dark ? darkColor : color} accessible={false} />
                  <Text style={[styles.smallLabel, styles.filterLabel, { color: active ? '#fff' : colors.text }]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

function ActivityList({ userId }: { userId: string }) {
  const theme = useAppTheme();
  const client = useQueryClient();
  const today = dateKey(new Date());
  const [date, setDate] = useState(today);
  const [selected, setSelected] = useState<readonly ActivityType[]>(activityTypes);
  const [picker, setPicker] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const activities = useQuery({
    queryKey: [...activitiesKey(userId), 'day', date], queryFn: ({ signal }) => activityApi.day(date, signal),
  });
  const range = useQuery({
    queryKey: [...activitiesKey(userId), 'range'], queryFn: ({ signal }) => activityApi.range(signal),
  });
  const label = dayLabel(date, today);
  const list = activities.data?.filter((item) => selected.includes(item.type)) ?? [];
  const hidden = !!activities.data?.length && list.length === 0;
  const reset = () => setSelected(activityTypes);
  const count = (type: ActivityType) => activities.data?.filter((item) => item.type === type).length;

  useFocusEffect(useCallback(() => {
    void client.invalidateQueries({ queryKey: activitiesKey(userId) });
  }, [client, userId]));

  function toggle(type: ActivityType) {
    setSelected((current) => current.includes(type)
      ? current.length > 1 ? current.filter((item) => item !== type) : current
      : [...current, type]);
  }

  async function refresh() {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await Promise.all([activities.refetch(), range.refetch()]);
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <FlatList data={list} keyExtractor={(item) => `${item.type}:${item.id}`}
        style={{ width: '100%', maxWidth: 896, alignSelf: 'center' }}
        contentContainerStyle={{ padding: 16, paddingBottom: 24 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={theme.colors.primary} />}
        ListHeaderComponent={
          <View style={styles.listHeader}>
            <View className={`${surface} flex-row flex-wrap items-center justify-center gap-1 p-1.5`}>
              <WordIconButton icon="left" label="Previous day" onPress={() => setDate(shiftDay(date, -1))} />
              <Pressable accessibilityRole="button" accessibilityLabel={`Jump to date, ${label}`} onPress={() => setPicker(true)}
                className="min-h-11 flex-1 flex-row items-center justify-center gap-2 rounded-xl px-1 active:opacity-75">
                <SymbolView name={calendar} size={17} tintColor={theme.colors.primary} accessible={false} />
                <AppText className="shrink text-center text-sm font-semibold">{label}</AppText>
              </Pressable>
              <WordIconButton icon="right" label="Next day" disabled={date >= today} onPress={() => setDate(shiftDay(date, 1))} />
              {date !== today && <Button label="Today" variant="secondary" onPress={() => setDate(today)} />}
            </View>
            <ActivityFilters selected={selected} count={count} total={activities.data?.length} toggle={toggle} reset={reset} />
            {activities.error && <DashboardError error={activities.error} retry={() => void activities.refetch()} />}
          </View>
        }
        renderItem={({ item }) => <ActivityCard item={item} />}
        ItemSeparatorComponent={() => <View style={styles.listSeparator} />}
        ListEmptyComponent={activities.isPending ? (
          <View accessibilityLabel="Loading activities" accessibilityState={{ busy: true }} className="gap-2">
            {Array.from({ length: 4 }, (_, index) => <View key={index} className="h-20 rounded-2xl bg-slate-200 dark:bg-slate-800" />)}
          </View>
        ) : activities.error ? undefined : (
          <View className={`${surface} items-center gap-2 p-6`}>
            <View className="rounded-full bg-blue-100 p-3 dark:bg-blue-950">
              <SymbolView name={noCalendar} size={26} tintColor={theme.colors.primary} accessible={false} />
            </View>
            <AppText variant="heading">No activities found</AppText>
            <AppText variant="muted" className="text-center text-sm">
              {hidden ? 'Activities are hidden by your filters.' : `No activity was recorded on ${label}.`}
            </AppText>
            {hidden && <Button label="Reset filters" variant="secondary" onPress={reset} />}
          </View>
        )}
      />
      {picker && <ActivityDatePicker date={date} today={today} earliest={range.data?.firstDate ?? undefined}
        select={(value) => { setDate(value); setPicker(false); }} close={() => setPicker(false)} />}
    </SafeAreaView>
  );
}

export function ActivitiesScreen() {
  const session = useSessionStore((state) => state.state);
  return session.status === 'signedIn' ? <ActivityList key={session.user.id} userId={session.user.id} /> : null;
}
