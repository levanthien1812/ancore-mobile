import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as Speech from 'expo-speech';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { useSessionStore } from '@/features/auth/session-store';
import { invalidateDashboard } from '@/features/home/dashboard-api';
import { getErrorMessage } from '@/shared/api/api-error';
import { useDevicePreferences } from '@/shared/preferences/device-preferences';
import { useAppTheme } from '@/shared/theme/theme';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';

import { wordApi } from './word-api';
import { VocabularyCard } from './word-card';
import { WordCollections } from './word-collections';
import { explorationLimit, masteryLevels, type Word, type WordDraft, type WordPatch } from './word-contract';
import { WordChoices, WordIconButton, WordSheet } from './word-controls';
import { WordDetail } from './word-detail';
import { newWord, WordEditor } from './word-editor';
import { WordFilterSheet, WordToolbar, type FilterPanel } from './word-filters';
import { defaultSearchFields, defaultSorting, getVisibleWords, type Filters, type Sorting } from './word-list-model';
import { useWordDebounce, useWords, wordQueryKey } from './use-words';

type Dialog =
  | { kind: 'filters'; panel: FilterPanel }
  | { kind: 'detail' | 'mastery' | 'actions'; word: Word }
  | { kind: 'editor'; draft: WordDraft }
  | { kind: 'delete'; ids: string[]; previous?: Word }
  | { kind: 'collections' | 'bulk' };

type Change =
  | { action: 'patch'; id: string; patch: WordPatch }
  | { action: 'update'; ids: string[]; patch: WordPatch }
  | { action: 'delete'; ids: string[] };

const useWordLayout = create<{ grid: boolean; setGrid: (grid: boolean) => void }>((set) => ({
  grid: true, setGrid: (grid) => set({ grid }),
}));

function PageNavigation({ count, page, size, go, changeSize }: {
  count: number; page: number; size: number; go: (page: number) => void; changeSize: () => void;
}) {
  return (
    <View className="gap-2 border-t border-light-border py-3 dark:border-dark-border">
      <View className="flex-row items-center justify-between gap-2">
        <Text className="text-xs uppercase tracking-wide text-light-muted dark:text-dark-muted">
          Page {page + 1} of {count}
        </Text>
        <Button label={`Rows per page · ${size}`} variant="secondary" onPress={changeSize} />
      </View>
      <View className="flex-row justify-end gap-1">
        <WordIconButton icon="first" label="First page" onPress={() => go(0)} disabled={!page} />
        <WordIconButton icon="left" label="Previous page" onPress={() => go(page - 1)} disabled={!page} />
        <WordIconButton icon="right" label="Next page" onPress={() => go(page + 1)} disabled={page + 1 >= count} />
        <WordIconButton icon="last" label="Last page" onPress={() => go(count - 1)} disabled={page + 1 >= count} />
      </View>
    </View>
  );
}

function ListSkeleton({ grid }: { grid: boolean }) {
  return (
    <View accessibilityLabel="Loading word list" accessibilityState={{ busy: true }} className="gap-2">
      {Array.from({ length: 5 }, (_, index) => (
        <View key={index} className={`rounded-lg bg-slate-200 dark:bg-dark-surface ${grid ? 'h-28' : 'h-16'}`} />
      ))}
    </View>
  );
}

function Library({ userId }: { userId: string }) {
  const theme = useAppTheme();
  const { fontScale } = useWindowDimensions();
  const client = useQueryClient();
  const listRef = useRef<FlatList<Word>>(null);
  const grid = useWordLayout((state) => state.grid);
  const setGrid = useWordLayout((state) => state.setGrid);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState(defaultSearchFields);
  const [filters, setFilters] = useState<Filters>({});
  const [sort, setSort] = useState<Sorting>(defaultSorting);
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(grid ? 20 : 10);
  const [wantsAll, setWantsAll] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [error, setError] = useState('');
  const text = useWordDebounce(query, 800);
  const { creationMethods, ...localFilters } = filters;
  const hasCriteria = !!text.trim() || Object.values(localFilters).some(Boolean) || sort.key !== 'createdAt' || !sort.descending;
  const { pages, all, hasMore, words } = useWords(userId, wantsAll || hasCriteria, creationMethods);
  const total = pages.data?.pages[0]?.totalCount;
  const waitingForAll = all.isFetching && !!hasMore;
  const results = useMemo(() => getVisibleWords(words, query, search, filters, sort), [words, query, search, filters, sort]);
  const count = Math.max(1, Math.ceil(results.length / size));
  const currentPage = Math.min(page, count - 1);
  const visible = results.slice(currentPage * size, (currentPage + 1) * size);
  const columns = grid && fontScale <= 1.25 ? 2 : 1;
  const key = wordQueryKey(userId);

  const change = useMutation({
    mutationFn: async (input: Change) => input.action === 'patch'
      ? wordApi.patch(input.id, input.patch)
      : wordApi.bulk(input),
    onMutate: () => setError(''),
    onError: (cause) => setError(getErrorMessage(cause)),
    onSuccess: async (updated, input) => {
      if (input.action === 'patch') {
        setDialog((current) => current?.kind === 'detail' && updated && current.word.id === updated.id
          ? { ...current, word: updated }
          : current?.kind === 'mastery' || current?.kind === 'actions' ? null : current);
      } else {
        setSelected([]);
        setSelecting(false);
        setDialog(null);
      }
      await Promise.all([client.invalidateQueries({ queryKey: key }), invalidateDashboard(client, userId)]);
    },
  });

  const pronounce = useCallback((word: string) => {
    if (!useDevicePreferences.getState().audio) return;
    void Speech.stop().then(() => {
      if (useDevicePreferences.getState().audio) Speech.speak(word, { language: 'en-US' });
    }).catch(() => {
      setError('Pronunciation audio is unavailable.');
    });
  }, []);
  const open = useCallback((word: Word) => {
    setError('');
    setDialog({ kind: 'detail', word });
    pronounce(word.word);
  }, [pronounce]);
  const toggle = useCallback((id: string) => setSelected((ids) =>
    ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]), []);
  const mastery = useCallback((word: Word) => {
    setError('');
    setDialog({ kind: 'mastery', word });
  }, []);
  const actions = useCallback((word: Word) => {
    setError('');
    setDialog({ kind: 'actions', word });
  }, []);

  function add(word?: string) {
    setDialog({ kind: 'editor', draft: newWord(word) });
  }
  function edit(word: Word) {
    setDialog({ kind: 'editor', draft: { ...word, tags: word.tags ?? undefined } });
  }
  function go(index: number) {
    setPage(index);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }
  function refresh() {
    void pages.refetch();
    if (all.data || ((wantsAll || hasCriteria) && pages.hasNextPage)) void all.refetch();
  }
  function close() {
    if (!change.isPending) setDialog(null);
  }

  const detail = dialog?.kind === 'detail' ? words.find((word) => word.id === dialog.word.id) ?? dialog.word : undefined;
  const detailIndex = detail ? words.findIndex((word) => word.id === detail.id) : -1;
  const next = detailIndex >= 0 ? words[detailIndex + 1] : undefined;
  const previous = detailIndex > 0 ? words[detailIndex - 1] : undefined;
  const title = dialog?.kind === 'actions' ? dialog.word.word : 'Selected words';
  const busy = change.isPending;
  const refreshIndicator = pages.isRefetching || all.isRefetching;
  const listError = pages.error ?? ((wantsAll || hasCriteria) ? all.error : null);

  return (
    <SafeAreaView edges={['left', 'right']} style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <FlatList
        ref={listRef} key={columns} data={visible} numColumns={columns}
        keyExtractor={(word) => word.id}
        style={{ width: '100%', alignSelf: 'center', maxWidth: 1240 }}
        contentContainerStyle={{ padding: 14, paddingBottom: 24 }}
        columnWrapperStyle={columns > 1 ? { alignItems: 'stretch', gap: 8 } : undefined}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshIndicator} onRefresh={refresh} tintColor={theme.colors.primary} />}
        ListHeaderComponent={
          <>
            <WordToolbar loaded={words.length} total={total} grid={grid} query={query} setQuery={(value) => { setQuery(value); setPage(0); }}
              setGrid={(value) => {
                if (value === grid) return;
                setGrid(value); setSize(value ? 20 : 10); setSort(defaultSorting); setPage(0); setSelected([]); setSelecting(false);
              }}
              selecting={selecting} select={() => { setSelecting(!selecting); setSelected([]); }}
              filters={filters} show={(panel) => setDialog({ kind: 'filters', panel })} add={() => add()} />
            {selecting && (
              <View className="mb-3 flex-row flex-wrap items-center gap-2">
                {!grid && !!visible.length && (
                  <Button label={visible.every((word) => selected.includes(word.id)) ? 'Deselect page' : 'Select page'}
                    variant="secondary" onPress={() => {
                      const ids = new Set(visible.map((word) => word.id));
                      setSelected((current) => visible.every((word) => current.includes(word.id))
                        ? current.filter((id) => !ids.has(id)) : [...new Set([...current, ...ids])]);
                    }} />
                )}
                <Button label={`Actions · ${selected.length} selected`} disabled={!selected.length}
                  onPress={() => { setError(''); setDialog({ kind: 'bulk' }); }} />
              </View>
            )}
            {listError && (
              <View className="mb-3 gap-2 rounded-lg border border-light-border bg-light-surface p-3 dark:border-dark-border dark:bg-dark-surface">
                <AppText variant="error" accessibilityRole="alert">Failed to load word list. {getErrorMessage(listError)}</AppText>
                <Button label="Retry" variant="secondary" onPress={refresh} />
              </View>
            )}
            {waitingForAll && (
              <View className="mb-3 flex-row items-center gap-2">
                <ActivityIndicator color={theme.colors.primary} />
                <AppText variant="muted" accessibilityLiveRegion="polite">Loading all words…</AppText>
              </View>
            )}
            {!!error && !dialog && <AppText variant="error" className="mb-3" accessibilityRole="alert">{error}</AppText>}
          </>
        }
        renderItem={({ item }) => (
          <View style={{ flex: columns > 1 ? 1 / columns : 1 }} className="mb-2 min-w-0">
            <VocabularyCard word={item} grid={grid} selecting={selecting} selected={selected.includes(item.id)}
              open={open} toggle={toggle} pronounce={pronounce} mastery={mastery} actions={actions} />
          </View>
        )}
        ListEmptyComponent={pages.isPending ? <ListSkeleton grid={grid} /> : !listError && !waitingForAll ? (
          <View className="min-h-36 items-center justify-center gap-2 rounded-lg border border-light-border bg-light-surface p-4 dark:border-dark-border dark:bg-dark-surface">
            <AppText variant="heading">No words found.</AppText>
            <AppText variant="muted" className="text-center">
              {total === 0 && creationMethods === undefined ? 'Add a word or explore a collection to get started.' : 'Try adjusting your search or filters.'}
            </AppText>
          </View>
        ) : undefined}
        ListFooterComponent={
          <View className="mt-2 gap-2">
            {!!results.length && !pages.isPending && (
              <PageNavigation count={count} page={currentPage} size={size} go={go} changeSize={() => setDialog({ kind: 'filters', panel: 'pageSize' })} />
            )}
            {(query || Object.values(filters).some(Boolean)) && results.length !== words.length && (
              <AppText variant="muted">{results.length} results</AppText>
            )}
            {hasMore && (
              <View className="flex-row flex-wrap gap-2">
                <Button label="Load more words" variant="secondary" busy={pages.isFetchingNextPage} disabled={waitingForAll}
                  onPress={() => pages.fetchNextPage()} />
                <Button label="Fetch all words" variant="secondary" busy={waitingForAll} disabled={pages.isFetchingNextPage}
                  onPress={() => { if (wantsAll) void all.refetch(); else setWantsAll(true); }} />
              </View>
            )}
            {total !== undefined && total <= explorationLimit && (
              <Button label="Explore words" onPress={() => setDialog({ kind: 'collections' })} />
            )}
          </View>
        }
      />
      {dialog?.kind === 'filters' && (
        <WordFilterSheet panel={dialog.panel} close={close} filters={filters}
          setFilters={(value) => { setFilters(value); setPage(0); }} search={search}
          setSearch={(value) => { setSearch(value); setPage(0); }} sort={sort}
          setSort={(value) => { setSort(value); setPage(0); }} grid={grid} size={size}
          setSize={(value) => { setSize(value); setPage(0); }} />
      )}
      {detail && (
        <WordDetail key={detail.id} word={detail} userId={userId} close={close} edit={() => edit(detail)}
          patch={(patch) => change.mutate({ action: 'patch', id: detail.id, patch })}
          remove={() => setDialog({ kind: 'delete', ids: [detail.id], previous: detail })}
          pronounce={pronounce} previous={previous ? () => open(previous) : undefined}
          next={next ? () => open(next) : undefined} busy={busy} error={error} />
      )}
      {dialog?.kind === 'editor' && (
        <WordEditor initial={dialog.draft} userId={userId} close={close}
          saved={async () => {
            setDialog(null);
            go(0);
            await Promise.all([client.invalidateQueries({ queryKey: key }), invalidateDashboard(client, userId)]);
          }} />
      )}
      {dialog?.kind === 'collections' && <WordCollections userId={userId} close={close} add={add} />}
      {dialog?.kind === 'mastery' && (
        <WordSheet title={`Mastery level · ${dialog.word.word}`} onClose={close}>
          <WordChoices label="Mastery level" options={masteryLevels} value={dialog.word.masteryLevel}
            onChange={(masteryLevel) => { if (!busy) change.mutate({ action: 'patch', id: dialog.word.id, patch: { masteryLevel } }); }} />
          {!!error && <AppText variant="error">{error}</AppText>}
        </WordSheet>
      )}
      {(dialog?.kind === 'actions' || dialog?.kind === 'bulk') && (
        <WordSheet title={title} onClose={close}>
          <View className="gap-2">
            {dialog.kind === 'actions' ? (
              <>
                <Button label="Edit word" variant="secondary" onPress={() => edit(dialog.word)} />
                <Button label={dialog.word.highlighted ? 'Remove highlight' : 'Highlight word'} variant="secondary" disabled={busy}
                  onPress={() => change.mutate({ action: 'patch', id: dialog.word.id, patch: { highlighted: !dialog.word.highlighted } })} />
                <Button label="Delete word" variant="secondary" onPress={() => setDialog({ kind: 'delete', ids: [dialog.word.id] })} />
              </>
            ) : (
              <>
                {[true, false].map((highlighted) => (
                  <Button key={String(highlighted)} label={highlighted ? 'Highlight selected' : 'Remove highlights'}
                    variant="secondary" disabled={busy} onPress={() => change.mutate({ action: 'update', ids: selected, patch: { highlighted } })} />
                ))}
                {masteryLevels.map((masteryLevel) => (
                  <Button key={masteryLevel} label={`Set to ${masteryLevel}`} variant="secondary" disabled={busy}
                    onPress={() => change.mutate({ action: 'update', ids: selected, patch: { masteryLevel } })} />
                ))}
                <Button label="Delete selected" variant="secondary" disabled={busy} onPress={() => setDialog({ kind: 'delete', ids: selected })} />
              </>
            )}
            {!!error && <AppText variant="error">{error}</AppText>}
          </View>
        </WordSheet>
      )}
      {dialog?.kind === 'delete' && (
        <WordSheet title={dialog.ids.length === 1 ? 'Delete word' : 'Delete words'} onClose={close}>
          <View className="gap-3">
            <AppText>Permanently delete {dialog.ids.length === 1 ? 'this word' : `these ${dialog.ids.length} words`} and the associated review history?</AppText>
            {!!error && <AppText variant="error">{error}</AppText>}
            <View className="flex-row justify-end gap-2">
              <Button variant="secondary" label="Cancel" disabled={busy}
                onPress={() => setDialog(dialog.previous ? { kind: 'detail', word: dialog.previous } : null)} />
              <Button label="Delete" busy={busy} onPress={() => change.mutate({ action: 'delete', ids: dialog.ids })} />
            </View>
          </View>
        </WordSheet>
      )}
    </SafeAreaView>
  );
}

export function WordListScreen() {
  const userId = useSessionStore(({ state }) => state.status === 'signedIn' ? state.user.id : null);
  return userId ? <Library key={userId} userId={userId} /> : null;
}
