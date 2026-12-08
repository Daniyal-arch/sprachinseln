import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { IslandRow } from '@/components/island-row';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, Row, Screen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { getIsland, ISLANDS, type Island } from '@/content';
import { useTheme } from '@/hooks/use-theme';
import { dayKey, formatDay } from '@/lib/dates';
import { play, stop, usePlayer } from '@/lib/player';
import {
  currentStreak,
  DAILY_GOALS,
  dayLog,
  dueIslandIds,
  islandProgress,
  useProgress,
  type ProgressState,
} from '@/lib/progress';

function greeting() {
  const hour = new Date().getHours();
  if (hour < 11) return 'Guten Morgen!';
  if (hour < 18) return 'Guten Tag!';
  return 'Guten Abend!';
}

/** The island to work on next: one you started, else the first new one. */
function nextIsland(progress: ProgressState): Island | undefined {
  return (
    ISLANDS.find((island) => islandProgress(progress, island.id).status === 'learning') ??
    ISLANDS.find((island) => islandProgress(progress, island.id).status === 'new')
  );
}

function PlanItem({ done, title, detail }: { done: boolean; title: string; detail: string }) {
  const theme = useTheme();
  return (
    <Row style={styles.planItem}>
      <View
        style={[
          styles.check,
          { borderColor: done ? theme.success : theme.border, backgroundColor: done ? theme.success : 'transparent' },
        ]}>
        {done && (
          <ThemedText type="smallBold" themeColor="onTint">
            ✓
          </ThemedText>
        )}
      </View>
      <View style={styles.flex}>
        <ThemedText type="smallBold">{title}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {detail}
        </ThemedText>
      </View>
    </Row>
  );
}

export default function TodayScreen() {
  const progress = useProgress();
  const player = usePlayer();
  const today = dayKey();
  const log = dayLog(progress, today);
  const due = dueIslandIds(progress, today)
    .map(getIsland)
    .filter((island): island is Island => !!island);
  const next = nextIsland(progress);
  const streak = currentStreak(progress, today);
  const minutes = Math.floor(log.listenedSec / 60);

  const startedIds = ISLANDS.filter((island) => islandProgress(progress, island.id).status !== 'new').map(
    (island) => island.id,
  );

  const listenNow = () => {
    if (player.playing) {
      stop();
      return;
    }
    const ids = startedIds.length > 0 ? startedIds : ISLANDS.map((island) => island.id);
    play(ids, { mode: 'de-en', rate: 1, repeat: true }, { island: true, dialogue: true, recording: true });
  };

  return (
    <Screen>
      <View>
        <ThemedText type="subtitle">{greeting()}</ThemedText>
        <ThemedText themeColor="textSecondary">
          {formatDay(today)}
          {streak > 0 ? ` · ${streak}-day streak` : ''}
        </ThemedText>
      </View>

      <Card>
        <ThemedText type="smallBold">Today’s plan</ThemedText>
        <PlanItem
          done={due.length === 0}
          title="Review islands"
          detail={
            due.length > 0
              ? `${due.length} due · say each one without reading`
              : log.reviewed > 0
                ? `Done: ${log.reviewed} reviewed`
                : 'Nothing due today'
          }
        />
        <PlanItem
          done={log.learned >= DAILY_GOALS.newIslands}
          title="Learn a new island"
          detail={log.learned > 0 ? `Done: ${log.learned} learned today` : next ? next.title : 'All islands learned'}
        />
        <PlanItem
          done={minutes >= DAILY_GOALS.listenMinutes}
          title={`Listen ${DAILY_GOALS.listenMinutes} minutes`}
          detail={`${minutes} of ${DAILY_GOALS.listenMinutes} min`}
        />
      </Card>

      {due.length > 0 && (
        <>
          <ThemedText type="smallBold">Reviews due</ThemedText>
          {due.map((island) => (
            <IslandRow key={island.id} island={island} />
          ))}
        </>
      )}

      {next && (
        <>
          <ThemedText type="smallBold">
            {islandProgress(progress, next.id).status === 'learning' ? 'Continue' : 'Next island'}
          </ThemedText>
          <IslandRow island={next} />
        </>
      )}

      <Row>
        <Button
          style={styles.flex}
          label={player.playing ? 'Stop listening' : 'Listen now'}
          variant={player.playing ? 'danger' : 'primary'}
          onPress={listenNow}
        />
        <Button style={styles.flex} label="Listening options" variant="secondary" onPress={() => router.navigate('/listen')} />
      </Row>

      <ThemedText type="small" themeColor="textSecondary">
        Today: {log.practiced} practice rounds · {log.reviewed} reviews · {minutes} min listening
      </ThemedText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  planItem: {
    paddingVertical: Spacing.one,
  },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
