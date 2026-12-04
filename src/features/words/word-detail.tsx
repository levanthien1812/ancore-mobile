import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { PanResponder, Platform, Pressable, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';

import { getErrorMessage } from '@/shared/api/api-error';
import { useAppTheme } from '@/shared/theme/theme';

import { wordApi } from './word-api';
import { MasteryBadge } from './word-card';
import { masteryLevels, type Word, type WordPatch } from './word-contract';
import { WordChoices, WordSheet } from './word-controls';
import { DetailIcon, DetailIconButton, type DetailIconName } from './word-detail-icons';
import { WordReviewHistory, WordReviewStats } from './word-detail-review';
import { formatPronunciation } from './word-list-model';
import { WordMeaningPanel } from './word-meaning-panel';
import { wordQueryKey } from './use-words';

type Overlay = 'actions' | 'history' | 'mastery';

export function WordDetail({ word, userId, close, edit, remove, patch, pronounce, previous, next, busy, error }: {
  word: Word; userId: string; close: () => void; edit: () => void; remove: () => void;
  patch: (patch: WordPatch) => void; pronounce: (word: string) => void;
  previous?: () => void; next?: () => void; busy: boolean; error: string;
}) {
  const { width, fontScale } = useWindowDimensions();
  const compact = width < 400 || fontScale > 1.25;
  const [index, setIndex] = useState(0);
  const [overlay, setOverlay] = useState<Overlay>();
  const review = useQuery({
    queryKey: [...wordQueryKey(userId), 'review', word.id],
    queryFn: ({ signal }) => wordApi.review(word.id, signal),
  });
  const active = index < word.meanings.length ? index : 0;
  const current = word.meanings[active];
  const pronunciation = formatPronunciation(current?.pronunciation);
  const count = word.meanings.length;
  const canPrevious = active > 0;
  const canNext = active + 1 < count;
  const swipe = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, { dx, dy }) => count > 1 && Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.5,
    onPanResponderRelease: (_, { dx }) => {
      if (dx < -40 && canNext) setIndex(active + 1);
      if (dx > 40 && canPrevious) setIndex(active - 1);
    },
  }), [active, canNext, canPrevious, count]);
  const dismissOverlay = () => setOverlay(undefined);
  const closeSheet = () => {
    if (overlay) dismissOverlay();
    else close();
  };

  useEffect(() => {
    if (Platform.OS !== 'web' || busy || overlay || (!previous && !next)) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const change = event.key === 'ArrowLeft' ? previous : event.key === 'ArrowRight' ? next : undefined;
      if (!change) return;
      event.preventDefault();
      change();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [busy, next, overlay, previous]);

  let popover: ReactNode;
  if (overlay === 'actions') {
    popover = <DetailPopover title="Word actions" dismiss={dismissOverlay} menu>
      <MenuItem icon="star" label={word.highlighted ? 'Unfavorite' : 'Add to Favorite'} disabled={busy}
        onPress={() => { dismissOverlay(); patch({ highlighted: !word.highlighted }); }} />
      {compact && <>
        <MenuItem icon="edit" label="Edit word" disabled={busy} onPress={() => { dismissOverlay(); edit(); }} />
        <MenuItem icon="sound" label="Play audio" onPress={() => { dismissOverlay(); pronounce(word.word); }} />
      </>}
      <MenuItem icon="trash" label="Delete word" destructive disabled={busy}
        onPress={() => { dismissOverlay(); remove(); }} />
    </DetailPopover>;
  } else if (overlay === 'history') {
    popover = <DetailPopover title="Review History" dismiss={dismissOverlay} dark>
      <WordReviewHistory entries={review.data?.reviewHistory ?? []} />
    </DetailPopover>;
  } else if (overlay === 'mastery') {
    popover = <DetailPopover title="Change mastery level" dismiss={dismissOverlay}>
      <WordChoices label="Mastery level" value={word.masteryLevel} options={masteryLevels}
        onChange={(masteryLevel) => { if (!busy) { dismissOverlay(); patch({ masteryLevel }); } }} />
    </DetailPopover>;
  }

  return (
    <WordSheet title="Word details" blue onClose={closeSheet} overlay={popover}
      footer={<View style={styles.wordNavigation}>
        {previous || next ? <>
          <NavigationButton label="Previous" icon="left" onPress={previous} disabled={busy || !previous} />
          <NavigationButton label="Next" icon="right" onPress={next} disabled={busy || !next} />
        </> : <NavigationButton label="Close" onPress={close} disabled={busy} />}
      </View>}>
      <View style={styles.content}>
        <View style={styles.heading}>
          <View style={styles.headingText}>
            {current?.cefrLevel && <Text style={styles.cefr}>{current.cefrLevel}</Text>}
            <View style={styles.name}>
              <Text style={styles.word} accessibilityRole="header">{word.word}</Text>
              {word.highlighted && <DetailIcon name="star" color="#efa206" size={17} />}
            </View>
            {!!pronunciation && <Text style={styles.pronunciation}>{pronunciation}</Text>}
            <MasteryBadge value={word.masteryLevel} onPress={() => setOverlay('mastery')} />
          </View>
          <View style={styles.actions}>
            {!compact && <>
              <DetailIconButton name="sound" label={`Pronounce ${word.word}`} onPress={() => pronounce(word.word)} />
              <DetailIconButton name="edit" label="Edit word" onPress={edit} disabled={busy} />
            </>}
            <DetailIconButton name="more" label="More actions" onPress={() => setOverlay('actions')} />
          </View>
        </View>
        {current && <View {...swipe.panHandlers}>
          <WordMeaningPanel word={word.word} meaning={current} creationMethod={word.creationMethod} footer={count > 1 && (
            <View style={styles.meaningNavigation}>
              <Text style={styles.position} accessibilityLiveRegion="polite">Meaning {active + 1} of {count}</Text>
              <DetailIconButton name="previous" label="Previous meaning" onPress={() => setIndex(active - 1)} disabled={!canPrevious} />
              <DetailIconButton name="next" label="Next meaning" onPress={() => setIndex(active + 1)} disabled={!canNext} />
            </View>
          )} />
        </View>}
        {!!error && <Text style={{ color: '#fecaca' }} accessibilityRole="alert">{error}</Text>}
        {!!word.tags?.trim() && <Text style={styles.tags}>Tags · {word.tags}</Text>}
        <WordReviewStats addedAt={word.createdAt} data={review.data} loading={review.isPending}
          error={review.error ? getErrorMessage(review.error) : undefined} retry={() => void review.refetch()}
          showHistory={() => setOverlay('history')} />
      </View>
    </WordSheet>
  );

}

function MenuItem({ icon, label, destructive, disabled, onPress }: {
  icon: DetailIconName; label: string; destructive?: boolean; disabled?: boolean; onPress: () => void;
}) {
  const { colors } = useAppTheme();
  const color = destructive ? colors.notification : colors.text;
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}
    style={[styles.menuItem, { borderTopColor: colors.border }, disabled && styles.disabled]}>
    <DetailIcon name={icon} color={color} />
    <Text style={[styles.menuLabel, { color }]}>{label}</Text>
  </TouchableOpacity>;
}

function DetailPopover({ title, dismiss, children, dark = false, menu = false }: {
  title: string; dismiss: () => void; children: ReactNode; dark?: boolean; menu?: boolean;
}) {
  const { colors } = useAppTheme();
  const text = dark ? '#fff' : colors.text;
  return <View style={[styles.overlay, menu && styles.menuOverlay]} accessibilityViewIsModal>
    <Pressable onPress={dismiss} accessible={false} style={StyleSheet.absoluteFill} />
    <View style={[styles.popover, menu && styles.menu, {
      backgroundColor: dark ? '#172554' : colors.card, borderColor: dark ? '#1e40af' : colors.border,
    }]}>
      {!menu && <View style={styles.popoverHeader}>
        <Text accessibilityRole="header" style={[styles.popoverTitle, { color: text }]}>{title}</Text>
        <TouchableOpacity onPress={dismiss} accessibilityRole="button" accessibilityLabel={`Close ${title}`} style={styles.popoverClose}>
          <DetailIcon name="close" color={text} size={18} />
        </TouchableOpacity>
      </View>}
      {children}
    </View>
  </View>;
}

function NavigationButton({ label, icon, onPress, disabled }: {
  label: 'Previous' | 'Next' | 'Close'; icon?: 'left' | 'right'; onPress?: () => void; disabled: boolean;
}) {
  const theme = useAppTheme();
  const color = theme.colors.text;
  return <TouchableOpacity accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
    accessibilityLabel={icon ? `${label} word` : 'Close word details'} onPress={onPress}
    style={[styles.navigationButton, { backgroundColor: theme.colors.card, borderColor: theme.colors.border },
      disabled && styles.disabled]}>
    {icon === 'left' && <DetailIcon name={icon} color={color} size={18} />}
    <Text style={[styles.navigationLabel, { color }]}>{label}</Text>
    {icon === 'right' && <DetailIcon name={icon} color={color} size={18} />}
  </TouchableOpacity>;
}

const styles = StyleSheet.create({
  content: { gap: 10 },
  heading: { flexDirection: 'row', gap: 6 },
  headingText: { flex: 1, minWidth: 0, alignItems: 'flex-start', gap: 4 },
  name: { flexDirection: 'row', alignItems: 'center', gap: 8, width: '100%' },
  word: { color: '#fff', flexShrink: 1, fontSize: 36, lineHeight: 42, fontWeight: '700' },
  cefr: { color: '#134686', backgroundColor: '#efa206', borderRadius: 5, fontSize: 12, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 2 },
  pronunciation: { color: '#fff', fontSize: 14 },
  actions: { flexDirection: 'row', alignItems: 'flex-start' },
  meaningNavigation: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', marginTop: 8, marginRight: -6, marginBottom: -6 },
  position: { flexShrink: 1, fontSize: 12, color: '#bfdbfe', marginRight: 5 },
  tags: { color: '#dbeafe', fontSize: 12 },
  wordNavigation: { flexDirection: 'row', paddingHorizontal: 16, paddingTop: 6, paddingBottom: 12, gap: 8 },
  navigationButton: { flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', minHeight: 44,
    gap: 4, borderWidth: 1, borderRadius: 7, paddingHorizontal: 8, paddingVertical: 5 },
  navigationLabel: { fontSize: 14, fontWeight: '600', flexShrink: 1 },
  disabled: { opacity: 0.5 },
  overlay: { ...StyleSheet.absoluteFill, padding: 16, justifyContent: 'flex-end', backgroundColor: '#0005', zIndex: 2 },
  menuOverlay: { justifyContent: 'flex-start', alignItems: 'flex-end', paddingTop: 92, backgroundColor: 'transparent' },
  popover: { borderWidth: 1, borderRadius: 10, padding: 12, flexShrink: 1, width: '100%' },
  menu: { width: 190, maxWidth: '100%', padding: 0, overflow: 'hidden', elevation: 5 },
  popoverHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 4 },
  popoverTitle: { flex: 1, fontSize: 15, fontWeight: '700' },
  popoverClose: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12, paddingVertical: 8 },
  menuLabel: { flexShrink: 1, fontSize: 14 },
});
