import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet } from 'react-native';

import {
  ConversationsSection,
  LearnSection,
  RecordingsSection,
  TranscriptSection,
  WordsSection,
} from '@/components/island-sections';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, Chip, ChipRow, Row, Screen, StatusPill } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { getIsland, recordingsFor } from '@/content';
import { useTheme } from '@/hooks/use-theme';
import { formatDay, relativeDay } from '@/lib/dates';
import { isDue, islandProgress, resetIsland, reviewIsland, useProgress } from '@/lib/progress';
import { hasGermanVoice } from '@/lib/tts';

type Tab = 'learn' | 'conversations' | 'recordings' | 'words' | 'transcript';

export default function IslandScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const island = getIsland(id);
  const theme = useTheme();
  const progress = useProgress();
  const p = islandProgress(progress, id);
  const learned = p.status === 'learned' || p.status === 'mastered';
  const [tab, setTab] = useState<Tab>(learned ? 'transcript' : 'learn');
  const [slow, setSlow] = useState(false);

  if (!island) {
    return (
      <Screen topInset={false}>
        <ThemedText>Island not found.</ThemedText>
      </Screen>
    );
  }

  const due = isDue(p);
  const tabs: { value: Tab; label: string }[] = [
    { value: 'learn', label: 'Learn' },
    { value: 'conversations', label: `Conversations (${island.dialogues.length})` },
    { value: 'recordings', label: `Recordings (${recordingsFor(island.id).length})` },
    { value: 'words', label: `Words (${island.words.length})` },
    { value: 'transcript', label: 'Transcript' },
  ];

  const confirmReset = () => {
    Alert.alert('Reset island?', 'The island goes back to "New". Your daily history stays.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset', style: 'destructive', onPress: () => resetIsland(island.id) },
    ]);
  };

  const sectionProps = { island, slow };

  return (
    <Screen topInset={false}>
      <Stack.Screen options={{ title: island.title }} />

      <Card>
        <Row style={styles.spaceBetween}>
          <ThemedText type="smallBold" themeColor="textSecondary">
            {island.level} · {island.topic}
          </ThemedText>
          <StatusPill status={p.status} due={due} />
        </Row>
        <ThemedText type="subtitle">{island.title}</ThemedText>
        <ThemedText themeColor="textSecondary">{island.titleEn}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {island.lines.length} lines · practised {p.practiceCount} {p.practiceCount === 1 ? 'time' : 'times'}
          {p.learnedAt ? ` · learned ${formatDay(p.learnedAt)}` : ''}
          {learned && p.nextReviewAt ? ` · next review ${relativeDay(p.nextReviewAt)}` : ''}
        </ThemedText>
      </Card>

      {!hasGermanVoice() && (
        <Card style={{ borderColor: theme.warning, borderWidth: 1 }}>
          <ThemedText type="small">
            No German voice found on this phone. Open Settings › Text-to-speech › Speech Recognition and
            Synthesis from Google › Install voice data › German.
          </ThemedText>
        </Card>
      )}

      {due && (
        <Card style={{ borderColor: theme.danger, borderWidth: 1 }}>
          <ThemedText>Review: say the whole island without reading. How did it go?</ThemedText>
          <Row>
            <Button style={styles.flex} label="Forgot parts" variant="danger" onPress={() => reviewIsland(island.id, false)} />
            <Button style={styles.flex} label="Remembered" variant="success" onPress={() => reviewIsland(island.id, true)} />
          </Row>
        </Card>
      )}

      <ChipRow>
        {tabs.map((t) => (
          <Chip key={t.value} label={t.label} selected={tab === t.value} onPress={() => setTab(t.value)} />
        ))}
      </ChipRow>
      <ChipRow>
        <Chip label="Slow speech" selected={slow} onPress={() => setSlow(!slow)} />
      </ChipRow>

      {tab === 'learn' && <LearnSection {...sectionProps} />}
      {tab === 'conversations' && <ConversationsSection {...sectionProps} />}
      {tab === 'recordings' && <RecordingsSection {...sectionProps} />}
      {tab === 'words' && <WordsSection {...sectionProps} />}
      {tab === 'transcript' && <TranscriptSection {...sectionProps} />}

      {p.status !== 'new' && (
        <Pressable onPress={confirmReset} style={styles.reset}>
          <ThemedText type="small" themeColor="textSecondary">
            Reset this island
          </ThemedText>
        </Pressable>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  spaceBetween: {
    justifyContent: 'space-between',
  },
  reset: {
    alignSelf: 'center',
    padding: Spacing.two,
  },
});
