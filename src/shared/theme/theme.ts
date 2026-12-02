import { DarkTheme, DefaultTheme } from 'expo-router';
import { useColorScheme } from 'react-native';

import palette from './palette.json';

const light = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, ...navigationColors(palette.light) },
};

const dark = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, ...navigationColors(palette.dark) },
};

function navigationColors(colors: typeof palette.light) {
  return {
    primary: colors.primary,
    background: colors.background,
    card: colors.surface,
    border: colors.border,
    text: colors.text,
    notification: colors.danger,
  };
}

export function useAppTheme() {
  return useColorScheme() === 'dark' ? dark : light;
}
