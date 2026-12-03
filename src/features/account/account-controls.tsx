import { SymbolView } from 'expo-symbols';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { WordSheet } from '@/features/words/word-controls';
import palette from '@/shared/theme/palette.json';
import { useAppTheme } from '@/shared/theme/theme';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { Screen } from '@/shared/ui/screen';
import { AppText } from '@/shared/ui/text';

export function AccountPage({ children }: { children: ReactNode }) {
  const offset = useHeaderHeight();
  return <Screen wide edges={['left', 'right', 'bottom']} keyboardVerticalOffset={offset}>
    <View style={styles.page}>{children}</View>
  </Screen>;
}

export function FormCard({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  const { colors } = useAppTheme();
  return <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
    <View style={styles.heading}>
      <AppText variant="heading" accessibilityRole="header">{title}</AppText>
      {description && <AppText variant="muted" className="text-sm">{description}</AppText>}
    </View>
    {children}
  </View>;
}

export function LoadingForm({ error, retry, loadingLabel }: { error?: string; retry: () => void; loadingLabel: string }) {
  const { colors } = useAppTheme();
  return <FormCard title={error ? 'Unable to load' : loadingLabel}>
    {error ? <>
      <AppText variant="error" accessibilityRole="alert">{error}</AppText>
      <Button label="Retry" variant="secondary" onPress={retry} />
    </> : <>
      <View pointerEvents="none" accessible={false} style={styles.skeleton}>
        <View style={[styles.skeletonLine, { backgroundColor: colors.background }]} />
        <View style={[styles.skeletonLine, { backgroundColor: colors.background, width: '70%' }]} />
      </View>
      <ActivityIndicator color={colors.primary} accessibilityLabel={loadingLabel} />
    </>}
  </FormCard>;
}

export function AccountToggle({ label, description, value, change, disabled }: {
  label: string; description?: string; value: boolean; change: (value: boolean) => void; disabled?: boolean;
}) {
  const { colors } = useAppTheme();
  return <View style={[styles.toggle, { borderColor: colors.border }]}>
    <View style={styles.toggleText}>
      <AppText className="text-sm font-semibold">{label}</AppText>
      {description && <AppText variant="muted" className="text-xs">{description}</AppText>}
    </View>
    <Switch accessibilityLabel={label} accessibilityHint={description} value={value}
      disabled={disabled} onValueChange={change} trackColor={{ true: colors.primary }} />
  </View>;
}

export type Choice<T extends string> = T | { value: T; label: string };
function asChoice<T extends string>(item: Choice<T>) {
  return typeof item === 'string' ? { value: item, label: item } : item;
}

export function AccountChoices<T extends string>({ label, values, options, select, disabled, multi = false }: {
  label?: string; values: readonly T[]; options: readonly Choice<T>[]; select: (value: T) => void; disabled?: boolean;
  multi?: boolean;
}) {
  const theme = useAppTheme();
  const colors = theme.dark ? palette.dark : palette.light;
  return <View style={styles.heading}>
    {label && <AppText className="text-sm font-semibold">{label}</AppText>}
    <View style={styles.chips}>
      {options.map(asChoice).map(({ value, label: title }) => {
        const checked = values.includes(value);
        return <Pressable key={value} accessibilityRole={multi ? 'checkbox' : 'button'}
          accessibilityState={multi ? { checked, disabled } : { selected: checked, disabled }}
          disabled={disabled} onPress={() => select(value)}
          style={[styles.chip, {
            backgroundColor: checked ? colors.primary : colors.surface,
            borderColor: checked ? colors.primary : colors.border, opacity: disabled ? 0.55 : 1,
          }]}>
          <Text style={{ color: checked ? colors.onPrimary : colors.text, fontSize: 13 }}>{title}</Text>
        </Pressable>;
      })}
    </View>
  </View>;
}

export function ZonePicker({ zones, value, change, disabled }: {
  zones: string[]; value: string; change: (value: string) => void; disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const term = search.trim().toLowerCase().replaceAll(' ', '_');
  const matching = zones.filter((zone) => zone.toLowerCase().includes(term));
  return <View style={styles.heading}>
    <AppText className="text-sm font-semibold">Timezone</AppText>
    <Button label={value.replaceAll('_', ' ')} accessibilityLabel={`Timezone, ${value.replaceAll('_', ' ')}`}
      variant="secondary" disabled={disabled} onPress={() => { setSearch(''); setOpen(true); }} />
    {open && <WordSheet title="Select timezone" onClose={() => setOpen(false)}>
      <View style={styles.heading}>
        <Field label="Search timezones" value={search} onChangeText={setSearch} autoCapitalize="none" />
        <AccountChoices values={[value]} options={matching.slice(0, 40).map((zone) =>
          ({ value: zone, label: zone.replaceAll('_', ' ') }))} select={(zone) => { change(zone); setOpen(false); }} />
        {matching.length === 0 && <AppText variant="muted">No matching timezones.</AppText>}
        {matching.length > 40 && <AppText variant="muted">Search by city or region to narrow the list.</AppText>}
      </View>
    </WordSheet>}
  </View>;
}

export function SectionTitle({ title, expanded, select }: { title: string; expanded: boolean; select: () => void }) {
  const { colors } = useAppTheme();
  return <Pressable onPress={select} accessibilityRole="button" accessibilityLabel={title}
    accessibilityState={{ expanded }}
    style={[styles.section, { backgroundColor: colors.card, borderColor: expanded ? colors.primary : colors.border }]}>
    <AppText className="flex-1 text-base font-semibold">{title}</AppText>
    <SymbolView name={expanded ? { ios: 'chevron.up', android: 'expand_less', web: 'expand_less' } :
      { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }} size={18} tintColor={colors.primary} accessible={false} />
  </Pressable>;
}

const styles = StyleSheet.create({
  page: { gap: 12, width: '100%', maxWidth: 640, alignSelf: 'center' },
  card: { borderWidth: 1, borderRadius: 14, padding: 16, gap: 16 },
  heading: { gap: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, paddingHorizontal: 12, paddingVertical: 8, justifyContent: 'center', borderRadius: 10, borderWidth: 1 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 10, padding: 12 },
  toggleText: { flex: 1, gap: 2 },
  section: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 10, borderWidth: 1, minHeight: 48 },
  skeleton: { gap: 8 },
  skeletonLine: { height: 38, borderRadius: 8 },
});
