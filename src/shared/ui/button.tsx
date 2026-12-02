import { ActivityIndicator, Pressable, Text, type PressableProps } from 'react-native';

import { useAppTheme } from '@/shared/theme/theme';
import palette from '@/shared/theme/palette.json';

const variants = {
  primary: {
    surface: 'bg-light-primary dark:bg-dark-primary',
    text: 'text-light-onPrimary dark:text-dark-onPrimary',
  },
  secondary: {
    surface: 'border border-light-border bg-light-surface dark:border-dark-border dark:bg-dark-surface',
    text: 'text-light-text dark:text-dark-text',
  },
};

type ButtonProps = Omit<PressableProps, 'children'> & {
  label: string;
  busy?: boolean;
  variant?: keyof typeof variants;
};

export function Button({
  label,
  busy = false,
  variant = 'primary',
  disabled,
  className = '',
  ...props
}: ButtonProps) {
  const theme = useAppTheme();
  const style = variants[variant];
  const inactive = disabled || busy;
  const spinnerColor = variant === 'secondary'
    ? theme.colors.text
    : (theme.dark ? palette.dark : palette.light).onPrimary;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy }}
      disabled={inactive}
      className={`min-h-12 flex-row items-center justify-center gap-2 rounded-xl px-4 py-3 active:opacity-80 ${style.surface} ${inactive && !busy ? 'opacity-50' : ''} ${className}`}
      {...props}>
      {busy && <ActivityIndicator color={spinnerColor} />}
      <Text className={`text-base font-semibold ${style.text}`}>{label}</Text>
    </Pressable>
  );
}
