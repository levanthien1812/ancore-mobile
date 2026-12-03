import type { ComponentProps } from 'react';
import { StyleSheet, TouchableOpacity } from 'react-native';

import { useAppTheme } from '@/shared/theme/theme';

export const headerActionIconSize = 20;

export function HeaderAction({ style, ...props }: ComponentProps<typeof TouchableOpacity>) {
  const { dark } = useAppTheme();
  return <TouchableOpacity activeOpacity={0.75} {...props}
    style={[styles.button, { backgroundColor: dark ? '#233660' : '#e7efff' }, style]} />;
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, borderRadius: 22, flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
});
