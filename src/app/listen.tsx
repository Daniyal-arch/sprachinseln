import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, Card, Chip, ChipRow, Screen, SectionTitle } from '@/components/ui';
import { getIsland, ISLANDS, LEVELS, type Level } from '@/content';
import { useTheme } from '@/hooks/use-theme';
import { play, stop, usePlayer, type Include, type ListenMode, type Part } from '@/lib/player';
import { DAILY_GOALS, dayLog, isDue, islandProgress, useProgress, type ProgressState } from '@/lib/progress';

type Source = 'all' | 'started' | 'learned' | 'due';

const PART_LABEL: Record<Part, string> = {
  island: 'island',
  dialogue: 'conversation',
  recording: 'recording',
};

const SOURCES: { value: Source; label: string }[] = [
  { value: 'all', label: 'All islands' },
  { value: 'started', label: 'Started' },
  { value: 'learned', label: 'Learned' },
  { value: 'due', label: 'Review due' },
];

const MODES: { value: ListenMode; label: string; hint: string }[] = [
  { value: 'de', label: 'German only', hint: 'Immersion. Good for walks and chores.' },
  { value: 'de-en', label: 'German + English', hint: 'Understand every line.' },
  { value: 'en-de', label: 'Speak it', hint: 'English, a pause for you to say it in German, then German.' },
];

function pickIslands(progress: ProgressState, levels: Level[], source: Source): string[] {
  return ISLANDS.filter((island) => {
    if (!levels.includes(island.level)) return false;
    const p = islandProgress(progress, island.id);
    switch (source) {
      case 'started':
        return p.status !== 'new';
      case 'learned':
        return p.status === 'learned' || p.status === 'mastered';
      case 'due':
        return isDue(p);
      default:
        return true;
    }
  }).map((island) => island.id);
}

function shuffled<T>(items: T[]): T[] {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function ListenScreen() {
  const theme = useTheme();
  const progress = useProgress();
  const player = usePlayer();
  const [levels, setLevels] = useState<Level[]>(['A1']);
  const [source, setSource] = useState<Source>('all');
  const [mode, setMode] = useState<ListenMode>('de-en');
  const [slow, setSlow] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(true);
  const [include, setInclude] = useState<Include>({ island: true, dialogue: true, recording: true });

  const islandIds = pickIslands(progress, levels, source);
  const minutesToday = Math.floor(dayLog(progress).listenedSec / 60);
  const unit = player.current;
  const current = unit ? getIsland(unit.islandId) : undefined;
  const nothingIncluded = !include.island && !include.dialogue && !include.recording;

  const toggleInclude = (part: Part) => setInclude((inc) => ({ ...inc, [part]: !inc[part] }));

  const toggleLevel = (level: Level) => {
    setLevels((selected) =>
      selected.includes(level) ? selected.filter((l) => l !== level) : [...selected, level],
    );
  };

  const start = () => {
    play(shuffle ? shuffled(islandIds) : islandIds, { mode, rate: slow ? 0.75 : 1, repeat }, include);
  };

  return (
    <Screen>
      <ThemedText type="subtitle">Listen</ThemedText>
      <ThemedText themeColor="textSecondary">
        Today: {minutesToday} of {DAILY_GOALS.listenMinutes} min
      </ThemedText>

      {player.playing && (
        <Card style={{ borderColor: theme.tint, borderWidth: 2 }}>
          <ThemedText type="small" themeColor="textSecondary">
            {current && unit
              ? `${current.level} · ${current.title} · ${PART_LABEL[unit.part]} · ${player.position + 1}/${player.total}`
              : 'Starting…'}
          </ThemedText>
          {unit?.speakerName && (
            <ThemedText type="smallBold" style={{ color: theme.tint }}>
              {unit.speakerName}
            </ThemedText>
          )}
          {player.yourTurn ? (
            <>
              <ThemedText type="smallBold" style={{ color: theme.warning }}>
                Your turn: say it in German!
              </ThemedText>
              <ThemedText>{unit?.en}</ThemedText>
            </>
          ) : (
            unit && (
              <>
                <ThemedText style={styles.german}>{unit.de}</ThemedText>
                <ThemedText themeColor="textSecondary">{unit.en}</ThemedText>
              </>
            )
          )}
        </Card>
      )}

      <Button
        label={player.playing ? 'Stop' : `Play ${islandIds.length} ${islandIds.length === 1 ? 'island' : 'islands'}`}
        variant={player.playing ? 'danger' : 'primary'}
        disabled={!player.playing && (islandIds.length === 0 || nothingIncluded)}
        onPress={() => (player.playing ? stop() : start())}
      />

      <SectionTitle>Levels</SectionTitle>
      <ChipRow>
        {LEVELS.map((level) => (
          <Chip key={level} label={level} selected={levels.includes(level)} onPress={() => toggleLevel(level)} />
        ))}
      </ChipRow>

      <SectionTitle>Which islands</SectionTitle>
      <ChipRow>
        {SOURCES.map((s) => (
          <Chip key={s.value} label={s.label} selected={source === s.value} onPress={() => setSource(s.value)} />
        ))}
      </ChipRow>

      <SectionTitle>Play</SectionTitle>
      <ChipRow>
        <Chip label="Island text" selected={include.island} onPress={() => toggleInclude('island')} />
        <Chip label="Conversations" selected={include.dialogue} onPress={() => toggleInclude('dialogue')} />
        <Chip label="Native recordings" selected={include.recording} onPress={() => toggleInclude('recording')} />
      </ChipRow>

      <SectionTitle>Mode</SectionTitle>
      <ChipRow>
        {MODES.map((m) => (
          <Chip key={m.value} label={m.label} selected={mode === m.value} onPress={() => setMode(m.value)} />
        ))}
      </ChipRow>
      <ThemedText type="small" themeColor="textSecondary">
        {MODES.find((m) => m.value === mode)?.hint}
      </ThemedText>

      <SectionTitle>Options</SectionTitle>
      <ChipRow>
        <Chip label="Slow" selected={slow} onPress={() => setSlow(!slow)} />
        <Chip label="Shuffle" selected={shuffle} onPress={() => setShuffle(!shuffle)} />
        <Chip label="Repeat" selected={repeat} onPress={() => setRepeat(!repeat)} />
      </ChipRow>
      <ThemedText type="small" themeColor="textSecondary">
        Settings apply the next time you press Play. The screen stays on while playing.
      </ThemedText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  german: {
    fontSize: 20,
    lineHeight: 28,
    fontWeight: 600,
  },
});
