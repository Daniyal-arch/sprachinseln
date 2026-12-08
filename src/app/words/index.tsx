import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Button, Card, Chip, ChipRow } from '@/components/ui';
import { WordRow } from '@/components/word-row';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { LEVELS, WORDS, type Level } from '@/content';
import { useTheme } from '@/hooks/use-theme';
import { dayKey } from '@/lib/dates';
import {
  DAILY_GOALS,
  dayLog,
  isWordDue,
  isWordKnown,
  useProgress,
  wordProgress,
} from '@/lib/progress';
import { myWords, NEW_WORDS_PER_SESSION } from '@/lib/words';

type Scope = 'mine' | 'known' | 'all';

function normalise(text: string) {
  return text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

export default function WordsScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const progress = useProgress();
  const [scope, setScope] = useState<Scope>('mine');
  const [levels, setLevels] = useState<Level[]>([]);
  const [query, setQuery] = useState('');

  const today = dayKey();
  const mine = myWords(progress);
  const known = WORDS.filter((word) => isWordKnown(wordProgress(progress, word.key)));
  const due = WORDS.filter((word) => isWordDue(wordProgress(progress, word.key), today));
  const fresh = mine.filter((word) => !wordProgress(progress, word.key));
  const answeredToday = dayLog(progress, today).words ?? 0;

  const base = scope === 'mine' ? mine : scope === 'known' ? known : WORDS;
  const q = normalise(query.trim());
  const visible = base.filter(
    (word) =>
      (levels.length === 0 || levels.includes(word.level)) &&
      (!q || normalise(`${word.article ?? ''} ${word.de} ${word.en}`).includes(q)),
  );

  const toggleLevel = (level: Level) =>
    setLevels((selected) => (selected.includes(level) ? selected.filter((l) => l !== level) : [...selected, level]));

  const header = (
    <View style={styles.header}>
      <Card>
        <ThemedText type="smallBold">Your vocabulary</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {mine.length} words in your islands · {known.length} known · {due.length} due today
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Today: {answeredToday} of {DAILY_GOALS.words} flashcards
        </ThemedText>
        <Button
          label={
            due.length + fresh.length > 0
              ? `Practise flashcards (${due.length} due, ${Math.min(fresh.length, NEW_WORDS_PER_SESSION)} new)`
              : 'Start an island to get new words'
          }
          disabled={due.length + fresh.length === 0}
          onPress={() => router.push('/words/practice')}
        />
      </Card>

      <ChipRow>
        <Chip label={`My words (${mine.length})`} selected={scope === 'mine'} onPress={() => setScope('mine')} />
        <Chip label={`Known (${known.length})`} selected={scope === 'known'} onPress={() => setScope('known')} />
        <Chip label={`All (${WORDS.length})`} selected={scope === 'all'} onPress={() => setScope('all')} />
      </ChipRow>
      <ChipRow>
        {LEVELS.map((level) => (
          <Chip key={level} label={level} selected={levels.includes(level)} onPress={() => toggleLevel(level)} />
        ))}
      </ChipRow>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search German or English"
        placeholderTextColor={theme.textSecondary}
        autoCorrect={false}
        autoCapitalize="none"
        style={[styles.search, { color: theme.text, backgroundColor: theme.backgroundElement, borderColor: theme.border }]}
      />
      {visible.length === 0 && (
        <ThemedText themeColor="textSecondary">
          {scope === 'mine' ? 'Start an island and its words appear here.' : 'No words found.'}
        </ThemedText>
      )}
    </View>
  );

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: theme.background }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + BottomTabInset + Spacing.four }]}
      data={visible}
      keyExtractor={(word) => word.key}
      renderItem={({ item }) => <WordRow word={item} />}
      ListHeaderComponent={header}
      keyboardShouldPersistTaps="handled"
      initialNumToRender={15}
      windowSize={7}
    />
  );
}

const styles = StyleSheet.create({
  list: {
    padding: Spacing.three,
    gap: Spacing.two,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  header: {
    gap: Spacing.three,
    marginBottom: Spacing.one,
  },
  search: {
    borderWidth: 1,
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
    fontSize: 16,
  },
});
