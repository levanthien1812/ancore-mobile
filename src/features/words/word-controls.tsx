import { SymbolView } from 'expo-symbols';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { AppSymbol } from '@/features/navigation/destinations';
import { useAppTheme } from '@/shared/theme/theme';
import { AppText } from '@/shared/ui/text';

export const wordIcons = {
  plus: { ios: 'plus', android: 'add', web: 'add' },
  grid: { ios: 'square.grid.2x2', android: 'grid_view', web: 'grid_view' },
  list: { ios: 'list.bullet', android: 'view_list', web: 'view_list' },
  select: { ios: 'checkmark.circle', android: 'check_circle', web: 'check_circle' },
  filter: { ios: 'line.3.horizontal.decrease', android: 'filter_list', web: 'filter_list' },
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  fields: { ios: 'slider.horizontal.3', android: 'tune', web: 'tune' },
  sort: { ios: 'arrow.up.arrow.down', android: 'swap_vert', web: 'swap_vert' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  sound: { ios: 'speaker.wave.2', android: 'volume_up', web: 'volume_up' },
  refresh: { ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' },
  left: { ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' },
  right: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  first: { ios: 'chevron.left.2', android: 'first_page', web: 'first_page' },
  last: { ios: 'chevron.right.2', android: 'last_page', web: 'last_page' },
  more: { ios: 'ellipsis', android: 'more_horiz', web: 'more_horiz' },
  star: { ios: 'star.fill', android: 'star', web: 'star' },
} as const satisfies Record<string, AppSymbol>;

export function WordIconButton({ icon, label, onPress, disabled, selected, onBlue = false }: {
  icon: keyof typeof wordIcons; label: string; onPress: () => void;
  disabled?: boolean; selected?: boolean; onBlue?: boolean;
}) {
  const theme = useAppTheme();
  const tintColor = onBlue ? '#ffffff' : selected ? theme.colors.primary : theme.colors.text;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{ disabled, selected }}
      disabled={disabled} onPress={onPress}
      className={`min-h-11 min-w-11 items-center justify-center rounded-md active:opacity-70 ${disabled ? 'opacity-35' : ''}
        ${onBlue ? 'bg-white/10' : selected ? 'bg-blue-100 dark:bg-blue-950' : ''}`}>
      <SymbolView name={wordIcons[icon]} tintColor={tintColor} size={19} accessible={false} />
    </Pressable>
  );
}

export function WordSheet({ title, children, onClose, open = true, modal = true, dismissible = true, blue = false, footer, overlay, scrollKey }: {
  title: string; children: ReactNode; onClose: () => void; open?: boolean; modal?: boolean; dismissible?: boolean;
  blue?: boolean; footer?: ReactNode; overlay?: ReactNode; scrollKey?: string;
}) {
  const theme = useAppTheme();
  const backgroundAccessibility = overlay ? { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const } : {};
  const content = (
    <SafeAreaView
      edges={['bottom', 'left', 'right']}
      style={{
        width: '100%', maxWidth: 576, alignSelf: 'center', flexShrink: 1,
        borderTopLeftRadius: 16, borderTopRightRadius: 16,
        backgroundColor: blue ? (theme.dark ? '#173b69' : '#134686') : theme.colors.card,
      }}>
      <View {...backgroundAccessibility} style={blue ? sheetStyles.blueHeader : undefined}
        className={blue ? undefined : 'flex-row items-center justify-between gap-2 border-b border-light-border px-4 py-1 dark:border-dark-border'}>
        {blue
          ? <Text accessibilityRole="header" style={sheetStyles.blueTitle}>{title}</Text>
          : <AppText variant="heading" accessibilityRole="header" className="flex-1">{title}</AppText>}
        {dismissible && (blue
          ? <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={sheetStyles.close}>
            <SymbolView name={wordIcons.close} tintColor="#fff" size={18} accessible={false} />
          </TouchableOpacity>
          : <WordIconButton icon="close" label="Close" onPress={onClose} />)}
      </View>
      <ScrollView key={scrollKey} {...backgroundAccessibility} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16 }}>
        {children}
      </ScrollView>
      {footer && <View {...backgroundAccessibility}>{footer}</View>}
      {overlay}
    </SafeAreaView>
  );
  if (!modal) return content;
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={() => { if (dismissible) onClose(); }}>
      <KeyboardAvoidingView
        style={{ flex: 1, justifyContent: 'flex-end', paddingTop: 56, backgroundColor: '#0006' }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {content}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const sheetStyles = StyleSheet.create({
  blueHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 6 },
  blueTitle: { flex: 1, color: '#fff', fontSize: 18, fontWeight: '600' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});

type Option<T> = T | { value: T; label: string };

export function WordChoices<T extends string>({ label, options, value, onChange }: {
  label: string; options: readonly Option<T>[]; value: T; onChange: (value: T) => void;
}) {
  return (
    <View className="gap-2">
      <AppText className="font-semibold">{label}</AppText>
      <View className="flex-row flex-wrap gap-2">
        {options.map((option) => {
          const item = typeof option === 'string' ? { value: option, label: option } : option;
          const active = item.value === value;
          return (
            <Pressable key={item.value}
              accessibilityRole="radio" accessibilityState={{ selected: active, checked: active }}
              onPress={() => onChange(item.value)}
              className={`min-h-10 justify-center rounded-md border px-3 ${active
                ? 'border-light-primary bg-blue-100 dark:border-dark-primary dark:bg-blue-950'
                : 'border-light-border dark:border-dark-border'}`}>
              <Text className="text-sm text-light-text dark:text-dark-text">{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
