import { Text, type TextProps } from 'react-native';

const variants = {
  title: 'text-4xl font-bold tracking-tight text-light-text dark:text-dark-text',
  heading: 'text-xl font-semibold text-light-text dark:text-dark-text',
  body: 'text-base leading-6 text-light-text dark:text-dark-text',
  muted: 'text-base leading-6 text-light-muted dark:text-dark-muted',
  error: 'text-sm leading-5 text-light-danger dark:text-dark-danger',
};

export function AppText({ variant = 'body', className = '', ...props }: TextProps & {
  variant?: keyof typeof variants;
}) {
  return <Text className={`${variants[variant]} ${className}`} {...props} />;
}
