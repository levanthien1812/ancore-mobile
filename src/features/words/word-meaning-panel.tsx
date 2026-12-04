import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { wordCreationMethodLabels, type Meaning, type WordCreationMethod } from './word-contract';
import { DetailIcon, IconCircle, type DetailIconName } from './word-detail-icons';
import { displayWordText } from './word-list-model';

function exampleParts(example: string, word: string) {
  const text = displayWordText(example);
  const target = displayWordText(word).trim().split(/\s+/)
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+');
  if (!target) return [text];
  // Keep punctuation in the phrase literal and match complete words in the sentence.
  const matches = text.matchAll(new RegExp(`(^|[^\\p{L}\\p{N}_])(${target})(?![\\p{L}\\p{N}_])`, 'giu'));
  const parts: string[] = [];
  let end = 0;
  for (const match of matches) {
    const start = match.index + match[1].length;
    parts.push(text.slice(end, start), match[2]);
    end = start + match[2].length;
  }
  return [...parts, text.slice(end)];
}

const chips = (text?: string | null) => displayWordText(text ?? '').split(',').map((item) => item.trim()).filter(Boolean);
const creationMethodIcons: Record<WordCreationMethod, DetailIconName> = {
  MANUAL: 'edit', AI_GENERATED: 'sparkle', DICTIONARY_API: 'globe', CAMBRIDGE_IMPORT: 'dictionary',
};

function MeaningSection({ name, title, color, children }: {
  name: DetailIconName; title: string; color: string; children: ReactNode;
}) {
  return <View style={styles.section}>
    <IconCircle name={name} color={color} />
    <View style={styles.sectionContent}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  </View>;
}

function Chips({ items }: { items: string[] }) {
  return <View style={styles.chips}>
    {items.map((item, index) => <View key={index} style={styles.chip}><Text style={styles.body}>{item}</Text></View>)}
  </View>;
}

export function WordMeaningPanel({ meaning, word, creationMethod, footer }: {
  meaning: Meaning; word: string; creationMethod?: WordCreationMethod; footer?: ReactNode;
}) {
  const examples = meaning.examples.map((example) => displayWordText(example).trim()).filter(Boolean);
  const synonyms = chips(meaning.synonyms);
  const antonyms = chips(meaning.antonyms);
  const notes = meaning.usageNotes?.trim();
  const part = meaning.partOfSpeech?.trim();
  const guide = meaning.guideWord?.trim();
  return <View style={styles.card}>
    {(part || guide || creationMethod) && <View style={styles.heading}>
      {!!(part || guide) && <Text style={styles.metadata}>
        {!!part && <Text style={styles.part}>{part}</Text>}
        {!!part && !!guide && <Text style={styles.dot}>{'  ·  '}</Text>}
        {!!guide && <Text style={styles.guide}>[{guide.toUpperCase()}]</Text>}
      </Text>}
      {creationMethod && <View style={[styles.chip, styles.creationMethod]}>
        <DetailIcon name={creationMethodIcons[creationMethod]} size={12} color="#dbeafe" />
        <Text style={styles.creationMethodLabel}>{wordCreationMethodLabels[creationMethod]}</Text>
      </View>}
    </View>}
    <Text style={styles.definition}>{displayWordText(meaning.definition)}</Text>
    {examples.length > 0 && <>
      <View style={styles.divider} />
      <MeaningSection name="quote" title="Examples:" color="#60a5fa">
        {examples.map((example, index) => <View key={index} style={styles.example}>
          <Text style={styles.body}>•</Text>
          <Text style={[styles.body, styles.sentence]}>
            {exampleParts(example, word).map((part, position) => position % 2
              ? <Text key={position} style={styles.highlight}>{part}</Text>
              : part)}
          </Text>
        </View>)}
      </MeaningSection>
    </>}
    {(synonyms.length > 0 || antonyms.length > 0) && <>
      <View style={styles.divider} />
      {synonyms.length > 0 && <MeaningSection name="synonym" title="Synonyms:" color="#15803d">
        <Chips items={synonyms} />
      </MeaningSection>}
      {antonyms.length > 0 && <View style={synonyms.length > 0 && styles.antonyms}>
        <MeaningSection name="antonym" title="Antonyms:" color="#b91c1c"><Chips items={antonyms} /></MeaningSection>
      </View>}
    </>}
    {notes && <>
      <View style={styles.divider} />
      <MeaningSection name="notes" title="Usage Notes:" color="#c084fc">
        <Text style={styles.body}>{displayWordText(notes)}</Text>
      </MeaningSection>
    </>}
    {footer}
  </View>;
}

const styles = StyleSheet.create({
  card: { padding: 16, borderRadius: 8, backgroundColor: '#ffffff0d', borderColor: '#ffffff66', borderWidth: 1 },
  heading: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'flex-end', gap: 8, marginBottom: 2 },
  metadata: { flex: 1, minWidth: 0, fontSize: 16 },
  creationMethod: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  creationMethodLabel: { color: '#dbeafe', flexShrink: 1, fontSize: 11, fontWeight: '600' },
  part: { color: '#93c5fd', fontWeight: '700' },
  dot: { color: '#ffffff80' },
  guide: { color: '#d8b4fe', fontSize: 14, fontWeight: '700' },
  definition: { fontSize: 20, lineHeight: 26, fontWeight: '700', color: '#fff' },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 12, backgroundColor: '#ffffff38' },
  section: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  sectionContent: { flex: 1, gap: 4 },
  sectionTitle: { color: '#fff', fontSize: 16, fontWeight: '700' },
  body: { color: '#fff', fontSize: 14, lineHeight: 20 },
  example: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  sentence: { flex: 1, fontStyle: 'italic' },
  highlight: { color: '#efa206', fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  chip: { maxWidth: '100%', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 14,
    borderWidth: 1, borderColor: '#ffffff4d', backgroundColor: '#ffffff1a' },
  antonyms: { marginTop: 8 },
});
