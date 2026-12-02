import { TextInput, View, type TextInputProps } from 'react-native';

import { useAppTheme } from '@/shared/theme/theme';
import palette from '@/shared/theme/palette.json';

import { AppText } from './text';

export function Field({ label, error, ...props }: TextInputProps & { label: string; error?: string }) {
  const theme = useAppTheme();
  const colors = theme.dark ? palette.dark : palette.light;

  return (
    <View className="gap-2">
      <AppText className="text-sm font-semibold">{label}</AppText>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={error}
        placeholderTextColor={colors.muted}
        className={`min-h-12 rounded-xl border bg-light-surface px-4 py-3 text-base text-light-text dark:bg-dark-surface dark:text-dark-text ${error ? 'border-light-danger dark:border-dark-danger' : 'border-light-border dark:border-dark-border'}`}
        {...props}
      />
      {error && <AppText variant="error" accessibilityLiveRegion="polite">{error}</AppText>}
    </View>
  );
}
