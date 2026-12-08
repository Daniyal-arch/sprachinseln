import { Share, StyleSheet, View } from 'react-native';

import { IslandRow } from '@/components/island-row';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, Row, Screen, SectionTitle } from '@/components/ui';
import { ISLANDS } from '@/content';
import { addDays, dayKey, formatDay, relativeDay } from '@/lib/dates';
import {
  bestStreak,
  currentStreak,
  dayLog,
  exportProgress,
  islandProgress,
  isWordKnown,
  useProgress,
} from '@/lib/progress';

function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <View style={styles.stat}>
      <ThemedText type="subtitle">{value}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
    </View>
  );
}

export default function HistoryScreen() {
  const progress = useProgress();
  const today = dayKey();

  const started = ISLANDS.map((island) => ({ island, p: islandProgress(progress, island.id) })).filter(
    ({ p }) => p.status !== 'new',
  );
  const learned = started
    .filter(({ p }) => p.learnedAt)
    .sort((a, b) => (b.p.learnedAt ?? '').localeCompare(a.p.learnedAt ?? ''));
  const learning = started.filter(({ p }) => p.status === 'learning');
  const mastered = started.filter(({ p }) => p.status === 'mastered').length;

  const allDays = Object.values(progress.days);
  const totalMinutes = Math.floor(allDays.reduce((sum, d) => sum + d.listenedSec, 0) / 60);
  const totalPractice = allDays.reduce((sum, d) => sum + d.practiced + d.reviewed, 0);

  const knownWords = Object.values(progress.words ?? {}).filter(isWordKnown).length;
  const practisedWords = Object.keys(progress.words ?? {}).length;

  const lastDays = Array.from({ length: 14 }, (_, i) => addDays(today, -i));

  const backup = () => {
    Share.share({ title: 'Sprachinseln backup', message: exportProgress() });
  };

  return (
    <Screen>
      <ThemedText type="subtitle">History</ThemedText>

      <Card>
        <Row style={styles.stats}>
          <Stat value={learned.length} label="learned" />
          <Stat value={mastered} label="mastered" />
          <Stat value={`${currentStreak(progress, today)}d`} label="streak" />
        </Row>
        <Row style={styles.stats}>
          <Stat value={totalPractice} label="practice rounds" />
          <Stat value={totalMinutes} label="min listened" />
          <Stat value={`${bestStreak(progress)}d`} label="best streak" />
        </Row>
        <Row style={styles.stats}>
          <Stat value={knownWords} label="words known" />
          <Stat value={practisedWords} label="words practised" />
          <Stat value={allDays.reduce((sum, d) => sum + (d.words ?? 0), 0)} label="flashcards" />
        </Row>
      </Card>

      <SectionTitle>Learned islands</SectionTitle>
      {learned.length === 0 && (
        <ThemedText themeColor="textSecondary">No learned islands yet. Your first one is waiting!</ThemedText>
      )}
      {learned.map(({ island, p }) => (
        <IslandRow
          key={island.id}
          island={island}
          note={`Learned ${formatDay(p.learnedAt!)} · review ${p.nextReviewAt ? relativeDay(p.nextReviewAt, today) : '–'} · ${p.practiceCount + p.reviewCount}× practised`}
        />
      ))}

      {learning.length > 0 && (
        <>
          <SectionTitle>In progress</SectionTitle>
          {learning.map(({ island, p }) => (
            <IslandRow
              key={island.id}
              island={island}
              note={`Started ${formatDay(p.startedAt ?? today)} · ${p.practiceCount}× practised`}
            />
          ))}
        </>
      )}

      <SectionTitle>Last 14 days</SectionTitle>
      <Card>
        {lastDays.map((key) => {
          const d = dayLog(progress, key);
          const active = d.practiced + d.reviewed + d.learned + (d.words ?? 0) > 0 || d.listenedSec >= 60;
          return (
            <Row key={key} style={styles.dayRow}>
              <ThemedText type="small" style={styles.dayLabel}>
                {key === today ? 'Today' : formatDay(key)}
              </ThemedText>
              <ThemedText type="small" themeColor={active ? 'text' : 'textSecondary'} style={styles.flex}>
                {active
                  ? `${d.practiced} practice · ${d.reviewed} review · ${d.learned} learned · ${d.words ?? 0} cards · ${Math.floor(d.listenedSec / 60)} min`
                  : '–'}
              </ThemedText>
            </Row>
          );
        })}
      </Card>

      <Button label="Back up my progress" variant="secondary" onPress={backup} />
      <ThemedText type="small" themeColor="textSecondary">
        Your progress is saved only on this phone. Send the backup to yourself (for example by email) now and then.
      </ThemedText>

      <SectionTitle>Sources</SectionTitle>
      <Card>
        <ThemedText type="small" themeColor="textSecondary">
          Island texts and conversations were written for this app.
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Native recordings and their translations: Tatoeba (tatoeba.org). Sentences CC BY 2.0 FR; each recording
          is CC BY 4.0 or CC BY-NC 4.0 by the speaker named next to it.
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Pictograms: Sergio Palao, ARASAAC (arasaac.org), Government of Aragón (Spain), CC BY-NC-SA 4.0.
        </ThemedText>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  stats: {
    justifyContent: 'space-around',
  },
  stat: {
    alignItems: 'center',
    flex: 1,
  },
  dayRow: {
    paddingVertical: 2,
    alignItems: 'flex-start',
  },
  dayLabel: {
    width: 96,
  },
});
