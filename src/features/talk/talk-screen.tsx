import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Keyboard, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useSessionStore } from '@/features/auth/session-store';
import { getErrorMessage } from '@/shared/api/api-error';

import { talkApi, talkKeys, type TalkSession } from './talk-api';
import { TalkChat } from './talk-chat';
import { TalkHistory } from './talk-history';
import { TalkAction, TalkNotice, useTalkColors } from './talk-ui';

type Tab = 'chat' | 'history';
const tabs = [
  { key: 'chat', title: 'Tutor Chat' },
  { key: 'history', title: 'Talk History' },
] as const;

function TalkWorkspace({ userId, active, selectedId }: { userId: string; active: Tab; selectedId?: string }) {
  const colors = useTalkColors();
  const [tab, setTab] = useState<Tab>(active);
  const [startedChat, setStartedChat] = useState(active === 'chat');
  const [conversation, setConversation] = useState<{ key: number; session?: TalkSession }>({ key: 0 });
  const [historyId, setHistoryId] = useState(selectedId);
  const unsaved = useRef(false);
  const onUnsaved = useCallback((value: boolean) => { unsaved.current = value; }, []);
  const config = useQuery({
    queryKey: talkKeys.config(userId), queryFn: ({ signal }) => talkApi.config(signal),
    staleTime: Infinity,
  });

  function openConversation(session?: TalkSession) {
    const open = () => {
      unsaved.current = false;
      Keyboard.dismiss();
      setConversation((previous) => ({ key: previous.key + 1, session }));
      setStartedChat(true);
      setTab('chat');
    };
    if (!unsaved.current) {
      open();
      return;
    }
    const message = 'The current conversation has unsaved changes. Discard them and continue?';
    if (Platform.OS === 'web') {
      if (globalThis.confirm(message)) open();
      return;
    }
    Alert.alert('Discard unsaved changes?', message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: open },
    ]);
  }

  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.content}>
        <View accessibilityRole="tablist" style={[styles.tabs, { backgroundColor: colors.border }]}>
          {tabs.map(({ key, title }) => (
            <Pressable accessibilityRole="tab" accessibilityState={{ selected: tab === key }} key={key}
              onPress={() => {
                if (key === 'history') Keyboard.dismiss();
                else setStartedChat(true);
                setTab(key);
              }}
              style={[
                styles.tab,
                { backgroundColor: tab === key ? colors.surface : 'transparent' },
              ]}>
              <Text style={[styles.tabText, { color: tab === key ? colors.text : colors.muted }]}>{title}</Text>
            </Pressable>
          ))}
        </View>
        {config.data && startedChat && (
          <TalkChat key={conversation.key} userId={userId} config={config.data} initial={conversation.session}
            visible={tab === 'chat'} onNew={() => openConversation()} onUnsaved={onUnsaved} />
        )}
        {tab === 'chat' && !config.data && (config.isPending
          ? <ActivityIndicator color={colors.primary} accessibilityLabel="Loading Tutor Chat" />
          : <View style={styles.retry}>
            <TalkNotice error>{getErrorMessage(config.error, 'Tutor Chat is unavailable.')}</TalkNotice>
            <TalkAction icon="retry" label="Retry" showLabel onPress={() => void config.refetch()} />
          </View>
        )}
        {tab === 'history' && <TalkHistory key={historyId ?? 'all'} userId={userId} selectedId={historyId}
          onBrowse={() => {
            setHistoryId(undefined);
            if (selectedId) router.setParams({ sessionId: '' });
          }}
          onContinue={openConversation} />}
      </View>
    </SafeAreaView>
  );
}

export function TalkScreen() {
  const { tab, sessionId } = useLocalSearchParams<{ tab?: string; sessionId?: string }>();
  const userId = useSessionStore(({ state }) => state.status === 'signedIn' ? state.user.id : undefined);
  if (!userId) return null;
  return <TalkWorkspace key={userId} userId={userId} active={tab === 'history' ? 'history' : 'chat'}
    selectedId={tab === 'history' && sessionId ? sessionId : undefined} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flex: 1, width: '100%', maxWidth: 576, alignSelf: 'center', padding: 10, gap: 10 },
  tabs: { flexDirection: 'row', alignSelf: 'center', borderRadius: 10, padding: 3, gap: 3 },
  tab: { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center', borderRadius: 7, flexShrink: 1 },
  tabText: { fontWeight: '600', fontSize: 14, textAlign: 'center' },
  retry: { alignItems: 'center', gap: 8 },
});
