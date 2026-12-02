import type { ComponentRef, PropsWithChildren, Ref } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { useAppTheme } from '@/shared/theme/theme';

export function Screen({ children, edges = ['top', 'left', 'right', 'bottom'], wide = false, scrollRef }: PropsWithChildren<{
  edges?: Edge[];
  wide?: boolean;
  scrollRef?: Ref<ComponentRef<typeof ScrollView>>;
}>) {
  const theme = useAppTheme();

  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={scrollRef} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
          <View className={wide
            ? 'mx-auto w-full max-w-4xl flex-1 px-5 py-6'
            : 'mx-auto w-full max-w-lg flex-1 px-6 py-8'}>
            {children}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
