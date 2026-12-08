import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { wordKey, wordLabel, type Word } from '@/content';
import { useTheme } from '@/hooks/use-theme';
import { sayLine } from '@/lib/player';
import { isWordKnown, useProgress, wordProgress } from '@/lib/progress';

import { ThemedText } from './themed-text';
import { articleColor, WordPicture } from './word-picture';

const TYPE_LABEL: Record<Word['type'], string> = {
  noun: 'noun',
  verb: 'verb',
  adj: 'adjective',
  adv: 'adverb',
  phrase: 'phrase',
  other: 'word',
};

/** A vocabulary item. Tap to hear it. */
export function WordRow({ word }: { word: Word }) {
  const theme = useTheme();
  const progress = useProgress();
  const p = wordProgress(progress, wordKey(word));
  const known = isWordKnown(p);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => sayLine(wordLabel(word))}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: theme.backgroundElement, opacity: pressed ? 0.75 : 1 },
      ]}>
      <WordPicture key={wordKey(word)} word={word} size={56} />
      <View style={styles.text}>
        <ThemedText>
          {word.article && (
            <ThemedText style={{ color: articleColor(word, theme.text), fontWeight: 700 }}>{word.article} </ThemedText>
          )}
          <ThemedText style={{ fontWeight: 700 }}>{word.de}</ThemedText>
          {word.plural ? (
            <ThemedText type="small" themeColor="textSecondary">
              {'  '}pl. {word.plural}
            </ThemedText>
          ) : null}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {word.en} · {TYPE_LABEL[word.type]}
        </ThemedText>
      </View>
      {p && (
        <ThemedText type="small" style={{ color: known ? theme.success : theme.warning }}>
          {known ? 'Known' : 'Learning'}
        </ThemedText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.two,
    paddingRight: Spacing.three,
    borderRadius: Spacing.three,
  },
  text: {
    flex: 1,
    gap: 2,
  },
});
