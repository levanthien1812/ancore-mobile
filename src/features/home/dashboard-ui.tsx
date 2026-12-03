import type { PropsWithChildren, ReactNode } from 'react';
import { View } from 'react-native';
import { getErrorMessage } from '@/shared/api/api-error';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';

export function DashboardPair({ wide, left, right }: { wide: boolean; left: ReactNode; right: ReactNode }) {
  const cell = wide ? 'min-w-0 flex-1' : 'min-w-0';
  return (
    <View className={wide ? 'flex-row gap-3' : 'gap-3'}>
      <View className={cell}>{left}</View>
      {right && <View className={cell}>{right}</View>}
    </View>
  );
}

export function DashboardCard({ title, children, action, className = '' }: PropsWithChildren<{
  title: string; action?: ReactNode; className?: string;
}>) {
  return (
    <View className={`min-w-0 gap-3 rounded-2xl border border-light-border bg-light-surface p-4 dark:border-dark-border dark:bg-dark-surface ${className}`}>
      <View className="flex-row items-center justify-between gap-2">
        <AppText variant="heading" accessibilityRole="header" className="flex-1 text-[#134686] dark:text-blue-200">{title}</AppText>
        {action}
      </View>
      {children}
    </View>
  );
}

export function DashboardSkeleton({ label }: { label: string }) {
  return (
    <View accessibilityLabel={label} accessibilityState={{ busy: true }} className="gap-3">
      <View className="h-7 w-2/3 rounded-lg bg-slate-200 dark:bg-slate-700" />
      <View className="h-36 rounded-xl bg-slate-100 dark:bg-slate-800" />
      <View className="h-7 w-4/5 rounded-lg bg-slate-200 dark:bg-slate-700" />
    </View>
  );
}

export function DashboardError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <View className="gap-2">
      <AppText variant="error" accessibilityRole="alert">{getErrorMessage(error)}</AppText>
      <Button label="Try again" variant="secondary" onPress={retry} className="self-start" />
    </View>
  );
}
