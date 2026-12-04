import { SymbolView } from 'expo-symbols';
import { Pressable, Text, TextInput, View } from 'react-native';

import { useAppTheme } from '@/shared/theme/theme';
import palette from '@/shared/theme/palette.json';
import { Button } from '@/shared/ui/button';

import {
  cefrLevels, masteryLevels, pageSizes, phraseParts, wordCreationMethodLabels, wordCreationMethods, wordParts, wordTypes,
  type Mastery,
} from './word-contract';
import { WordChoices, WordIconButton, WordSheet, wordIcons } from './word-controls';
import type { Filters, SearchFields, Sorting } from './word-list-model';

export type FilterPanel = 'filters' | 'search' | 'sort' | 'pageSize';

const scopes: { key: keyof SearchFields; label: string }[] = [
  { key: 'word', label: 'Word' }, { key: 'definitions', label: 'Definitions' },
  { key: 'usageNotes', label: 'Usage notes' }, { key: 'examples', label: 'Examples' },
];

const sortOptions = [
  { value: 'createdAt', label: 'Added at' }, { value: 'word', label: 'Word' },
  { value: 'type', label: 'Type' }, { value: 'highlighted', label: 'Highlighted' },
  { value: 'masteryLevel', label: 'Mastery level' }, { value: 'cefrLevel', label: 'CEFR level' },
] as const;

export function WordToolbar({ loaded, total, grid, setGrid, query, setQuery, selecting, select,
  filters, show, add }: {
  loaded: number; total?: number; grid: boolean; setGrid: (grid: boolean) => void;
  query: string; setQuery: (query: string) => void; selecting: boolean; select: () => void;
  filters: Filters; show: (panel: FilterPanel) => void; add: () => void;
}) {
  const { dark } = useAppTheme();
  const muted = (dark ? palette.dark : palette.light).muted;
  return (
    <View className="gap-3 pb-3">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <Text accessibilityRole="header" className="text-3xl tracking-tight text-light-text dark:text-dark-text">Word list</Text>
        <Button label="Add word" onPress={add} />
      </View>
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-row flex-wrap gap-x-4">
          <Text className="text-sm text-light-muted dark:text-dark-muted">
            Loaded <Text className="text-lg font-bold text-[#9b5700] dark:text-[#efa206]">{loaded}</Text>
          </Text>
          <Text className="text-sm text-light-muted dark:text-dark-muted">
            Total <Text className="text-lg font-bold text-[#9b5700] dark:text-[#efa206]">{total ?? '–'}</Text>
          </Text>
        </View>
        <View className="flex-row rounded-md bg-gray-100 dark:bg-dark-surface">
          <WordIconButton icon="list" label="List view" selected={!grid} onPress={() => setGrid(false)} />
          <WordIconButton icon="grid" label="Grid view" selected={grid} onPress={() => setGrid(true)} />
        </View>
      </View>
      <View className="flex-row items-center gap-2">
        <View className="min-w-0 flex-1 flex-row items-center rounded-md border border-light-border bg-light-surface pl-2 dark:border-dark-border dark:bg-dark-surface">
          <SymbolView name={wordIcons.search} size={16} tintColor={muted} accessible={false} />
          <TextInput className="min-h-11 min-w-0 flex-1 px-2 text-sm text-light-text dark:text-dark-text"
            accessibilityLabel="Search for words" placeholder="Search for words..."
            placeholderTextColor={muted} value={query} onChangeText={setQuery}
            autoCapitalize="none" autoCorrect={false} returnKeyType="search" />
          {query && <WordIconButton icon="close" label="Clear search" onPress={() => setQuery('')} />}
          <WordIconButton icon="fields" label="Search fields" onPress={() => show('search')} />
        </View>
        <View className="flex-row rounded-md bg-gray-100 dark:bg-dark-surface">
          <WordIconButton icon="select" label={selecting ? 'Exit select mode' : 'Select words'} selected={selecting} onPress={select} />
          <WordIconButton icon="sort" label="Sort words" onPress={() => show('sort')} />
          <WordIconButton icon="filter" label="Filter words" selected={Object.values(filters).some(Boolean)} onPress={() => show('filters')} />
        </View>
      </View>
    </View>
  );
}

export function WordFilterSheet({ panel, close, filters, setFilters, search, setSearch, sort, setSort, grid, size, setSize }: {
  panel: FilterPanel; close: () => void; filters: Filters; setFilters: (filters: Filters) => void;
  search: SearchFields; setSearch: (search: SearchFields) => void;
  sort: Sorting; setSort: (sort: Sorting) => void; grid: boolean;
  size: number; setSize: (size: number) => void;
}) {
  const title = { filters: 'Filter words', search: 'Search fields', sort: 'Sort words', pageSize: 'Rows per page' }[panel];
  const all = { value: '', label: 'Any' };
  const selectedCreationMethods = filters.creationMethods ?? wordCreationMethods;
  return (
    <WordSheet title={title} onClose={close}>
      <View className="gap-4">
        {panel === 'filters' && (
          <>
            <WordChoices label="CEFR level" value={filters.cefr ?? ''} options={[all, { value: 'none', label: 'No CEFR level' }, ...cefrLevels]}
              onChange={(cefr) => setFilters({ ...filters, cefr })} />
            <WordChoices label="Part of speech" value={filters.partOfSpeech ?? ''} options={[all, ...wordParts, ...phraseParts]}
              onChange={(partOfSpeech) => setFilters({ ...filters, partOfSpeech })} />
            <WordChoices label="Mastery level" value={filters.masteryLevel ?? ''} options={[all, ...masteryLevels]}
              onChange={(masteryLevel) => setFilters({ ...filters, masteryLevel: (masteryLevel || undefined) as Mastery | undefined })} />
            <WordChoices label="Type" value={filters.type ?? ''} options={[all, ...wordTypes]} onChange={(type) => setFilters({ ...filters, type })} />
            <WordChoices label="Highlighted" value={filters.highlighted ? 'yes' : ''} options={[all, { value: 'yes', label: 'Highlighted only' }]}
              onChange={(value) => setFilters({ ...filters, highlighted: value === 'yes' })} />
            <View>
              <Text className="text-sm font-semibold text-light-text dark:text-dark-text">Creation method</Text>
              {wordCreationMethods.map((method) => {
                const checked = selectedCreationMethods.includes(method);
                return (
                  <Pressable key={method} accessibilityRole="checkbox" accessibilityState={{ checked }}
                    className="min-h-11 flex-row items-center gap-3" onPress={() => {
                      const next = wordCreationMethods.filter((value) =>
                        value === method ? !checked : selectedCreationMethods.includes(value));
                      setFilters({ ...filters, creationMethods: next.length === wordCreationMethods.length ? undefined : next });
                    }}>
                    <Text className="text-base font-semibold text-[#134686] dark:text-dark-primary">{checked ? '☑' : '☐'}</Text>
                    <Text className="text-base text-light-text dark:text-dark-text">{wordCreationMethodLabels[method]}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Button label="Clear filters" variant="secondary" onPress={() => setFilters({})} />
          </>
        )}
        {panel === 'search' && scopes.map(({ key, label }) => (
          <Pressable key={key} accessibilityRole="checkbox" accessibilityState={{ checked: search[key] }}
            onPress={() => setSearch({ ...search, [key]: !search[key] })}
            className="min-h-11 flex-row items-center gap-3">
            <Text className="text-base font-semibold text-[#134686] dark:text-dark-primary">{search[key] ? '☑' : '☐'}</Text>
            <Text className="text-base text-light-text dark:text-dark-text">{label}</Text>
          </Pressable>
        ))}
        {panel === 'sort' && (
          <>
            <WordChoices label="Sort by" options={grid ? sortOptions.slice(0, 2) : sortOptions} value={sort.key}
              onChange={(key) => setSort({ key, descending: key === 'createdAt' })} />
            <WordChoices label="Direction" options={['Ascending', 'Descending']} value={sort.descending ? 'Descending' : 'Ascending'}
              onChange={(value) => setSort({ ...sort, descending: value === 'Descending' })} />
          </>
        )}
        {panel === 'pageSize' && (
          <WordChoices label="Rows per page" options={pageSizes.map(String)} value={String(size)}
            onChange={(value) => { setSize(Number(value)); close(); }} />
        )}
        {panel !== 'pageSize' && <Button label="Done" onPress={close} />}
      </View>
    </WordSheet>
  );
}
