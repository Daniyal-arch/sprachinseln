import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, Card, Chip, ChipRow, Row, Screen } from '@/components/ui';
import { articleColor, WordPicture } from '@/components/word-picture';
import { Spacing } from '@/constants/theme';
import { getIsland, getWord, wordLabel } from '@/content';
import { useTheme } from '@/hooks/use-theme';
import { sayLine } from '@/lib/player';
import { getProgressSnapshot, reviewWord } from '@/lib/progress';
import { practiceQueue } from '@/lib/words';

/** de→en: see German, recall English. en→de: see picture + English, say German. */
type Direction = 'en-de' | 'de-en';

export default function PracticeScreen() {
  const theme = useTheme();
  const { island: islandId } = useLocalSearchParams<{ island?: string }>();
  const island = islandId ? getIsland(islandId) : undefined;
  const [queue, setQueue] = useState<string[]>(() => practiceQueue(getProgressSnapshot(), islandId));
  const [total] = useState(queue.length);
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(false);
  const [right, setRight] = useState(0);
  const [direction, setDirection] = useState<Direction>('en-de');

  const word = queue[index] ? getWord(queue[index]) : undefined;

  const reveal = () => {
    setShown(true);
    if (word) sayLine(wordLabel(word));
  };

  const answer = (knew: boolean) => {
    if (!word) return;
    reviewWord(word.key, knew);
    if (knew) {
      setRight((r) => r + 1);
    } else {
      // Show the card again at the end of this session.
      setQueue((q) => [...q, word.key]);
    }
    setShown(false);
    setIndex((i) => i + 1);
  };

  if (!word) {
    return (
      <Screen topInset={false}>
        <Card>
          <ThemedText type="subtitle">{total === 0 ? 'Nothing to practise' : 'Gut gemacht!'}</ThemedText>
          <ThemedText themeColor="textSecondary">
            {total === 0
              ? 'No words are due. Start a new island to get new words.'
              : `${right} of ${index} answers right. Words you missed come back sooner.`}
          </ThemedText>
        </Card>
        <Button label="Done" onPress={() => router.back()} />
      </Screen>
    );
  }

  const german = (
    <ThemedText style={styles.german}>
      {word.article && <ThemedText style={[styles.german, { color: articleColor(word, theme.text) }]}>{word.article} </ThemedText>}
      {word.de}
    </ThemedText>
  );

  return (
    <Screen topInset={false}>
      <ThemedText type="small" themeColor="textSecondary">
        {island ? `${island.title} · ` : ''}Card {Math.min(index + 1, queue.length)} of {queue.length}
      </ThemedText>
      <ChipRow>
        <Chip label="Picture → German" selected={direction === 'en-de'} onPress={() => setDirection('en-de')} />
        <Chip label="German → English" selected={direction === 'de-en'} onPress={() => setDirection('de-en')} />
      </ChipRow>

      <Card style={styles.card}>
        <WordPicture key={word.key} word={word} size={140} />
        {direction === 'en-de' ? (
          <ThemedText type="subtitle" style={styles.center}>
            {word.en}
          </ThemedText>
        ) : (
          german
        )}

        {shown ? (
          <View style={styles.answer}>
            {direction === 'en-de' ? german : <ThemedText type="subtitle" style={styles.center}>{word.en}</ThemedText>}
            {word.plural && word.plural !== '–' ? (
              <ThemedText themeColor="textSecondary">Plural: die {word.plural}</ThemedText>
            ) : null}
            <Button label="▶ Hear it again" variant="secondary" onPress={() => sayLine(wordLabel(word))} />
          </View>
        ) : (
          <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
            {direction === 'en-de'
              ? word.type === 'noun'
                ? 'Say the German word with der, die or das.'
                : 'Say it in German.'
              : 'What does it mean?'}
          </ThemedText>
        )}
      </Card>

      {shown ? (
        <Row>
          <Button style={styles.flex} label="Again" variant="danger" onPress={() => answer(false)} />
          <Button style={styles.flex} label="Knew it" variant="success" onPress={() => answer(true)} />
        </Row>
      ) : (
        <Button label="Show answer" onPress={reveal} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  card: {
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.five,
  },
  center: {
    textAlign: 'center',
  },
  german: {
    fontSize: 30,
    lineHeight: 40,
    fontWeight: 700,
    textAlign: 'center',
  },
  answer: {
    alignItems: 'center',
    gap: Spacing.two,
    alignSelf: 'stretch',
  },
});
