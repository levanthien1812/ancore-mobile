import { SymbolView } from 'expo-symbols';
import { memo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { formatPronunciation, displayWordText } from './word-list-model';
import type { Mastery, Word } from './word-contract';
import { WordIconButton, wordIcons } from './word-controls';

const masteryColors: Record<Mastery, string> = {
  New: '#1d4ed8', Learning: '#b45309', Familiar: '#6d28d9', Mastered: '#15803d',
};

export function MasteryBadge({ value, onPress }: { value: Mastery; onPress?: () => void }) {
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={onPress ? `Mastery level, ${value}` : value}
      onPress={onPress} hitSlop={7}
      className="self-start rounded-sm px-2 py-1" style={{ backgroundColor: masteryColors[value] }}>
      <Text className="text-xs font-semibold text-white">{value}</Text>
    </Pressable>
  );
}

type CardProps = {
  word: Word; grid: boolean; selecting: boolean; selected: boolean;
  open: (word: Word) => void; toggle: (id: string) => void; pronounce: (word: string) => void;
  mastery: (word: Word) => void; actions: (word: Word) => void;
};

export const VocabularyCard = memo(function VocabularyCard({
  word, grid, selecting, selected, open, toggle, pronounce, mastery, actions,
}: CardProps) {
  const [index, setIndex] = useState(0);
  const activeIndex = index < word.meanings.length ? index : 0;
  const active = word.meanings[activeIndex];
  const pronunciation = formatPronunciation(active?.pronunciation || word.meanings[0]?.pronunciation);
  const highlight = word.highlighted && <SymbolView name={wordIcons.star} size={15} tintColor="#efa206" accessible={false} />;
  const select = () => selecting ? toggle(word.id) : open(word);
  return (
    <View className={`gap-2 rounded-lg border p-3 ${grid ? 'grow' : ''} ${grid
      ? (selected ? 'border-[#efa206] bg-[#1e579a]' : 'border-[#134686] bg-[#134686] dark:border-[#29578d] dark:bg-[#173b69]')
      : (selected ? 'border-light-primary bg-blue-50 dark:border-dark-primary dark:bg-blue-950' : 'border-light-border bg-light-surface dark:border-dark-border dark:bg-dark-surface')}`}>
      <View className="flex-row flex-wrap items-center gap-x-2">
        <Pressable onPress={select} className="min-h-11 min-w-0 flex-1 flex-row items-center gap-1.5"
          accessibilityRole={selecting ? 'checkbox' : 'button'} accessibilityState={selecting ? { checked: selected } : undefined}
          accessibilityLabel={selecting ? `Select ${word.word}` : `Open ${word.word}`}>
          {selecting && <Text className={grid ? 'font-bold text-white' : 'font-bold text-light-text dark:text-dark-text'}>{selected ? '☑' : '☐'}</Text>}
          <Text className={`shrink text-2xl font-bold ${grid ? 'text-white' : 'text-[#134686] dark:text-dark-primary'}`} numberOfLines={2}>{word.word}</Text>
        </Pressable>
        {highlight}
        <WordIconButton icon="sound" label={`Pronounce ${word.word}`} onPress={() => pronounce(word.word)} onBlue={grid} />
        {!grid && <WordIconButton icon="more" label={`Actions for ${word.word}`} onPress={() => actions(word)} />}
      </View>
      <View className="flex-row flex-wrap items-center gap-2">
        <MasteryBadge value={word.masteryLevel} onPress={() => mastery(word)} />
        {pronunciation && <Text className={grid ? 'text-sm text-white' : 'text-sm text-light-muted dark:text-dark-muted'}>{pronunciation}</Text>}
        <Text className={`text-sm font-semibold ${grid ? 'text-blue-200' : 'text-[#134686] dark:text-dark-primary'}`}>{active?.partOfSpeech || word.type}</Text>
        {active?.cefrLevel && <Text className="rounded-sm bg-[#efa206] px-1.5 text-xs font-bold text-[#132441]">{active.cefrLevel}</Text>}
      </View>
      {grid ? (
        <Text className="text-sm leading-5 text-white" numberOfLines={2}>{displayWordText(active?.definition ?? '')}</Text>
      ) : word.meanings.map((meaning) => (
        <Text key={meaning.id} className="text-sm leading-5 text-light-text dark:text-dark-text">
          • {displayWordText(meaning.definition)}
          {[formatPronunciation(meaning.pronunciation), meaning.partOfSpeech, meaning.cefrLevel]
            .filter(Boolean).length > 0 && (
            <Text className="text-light-muted dark:text-dark-muted">
              {'  '}{[formatPronunciation(meaning.pronunciation), meaning.partOfSpeech, meaning.cefrLevel].filter(Boolean).join(' · ')}
            </Text>
          )}
        </Text>
      ))}
      {grid && word.meanings.length > 1 && (
        <View className="flex-row flex-wrap">
          {word.meanings.map((meaning, position) => (
            <Pressable key={meaning.id} onPress={() => setIndex(position)} accessibilityRole="button"
              accessibilityLabel={`View meaning ${position + 1} of ${word.word}`}
              accessibilityState={{ selected: position === activeIndex }}
              className="h-9 w-9 items-center justify-center">
              <View className={`h-2 w-2 rounded-full ${position === activeIndex ? 'bg-white' : 'bg-white/40'}`} />
            </Pressable>
          ))}
        </View>
      )}
      {!grid && (
        <Text className="text-xs text-light-muted dark:text-dark-muted">
          {word.type} · {new Date(word.createdAt).toLocaleDateString('en-GB')}
        </Text>
      )}
    </View>
  );
});
