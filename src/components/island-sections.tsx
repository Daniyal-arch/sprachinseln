import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { recordingsFor, type Island } from '@/content';
import { useTheme } from '@/hooks/use-theme';
import {
  dialogueUnits,
  isPlaying,
  islandUnits,
  play,
  playRecording,
  playUnits,
  sayLine,
  stop,
  usePlayer,
  type ListenMode,
} from '@/lib/player';
import { isDue, islandProgress, markLearned, practiceIsland, useProgress } from '@/lib/progress';

import { ThemedText } from './themed-text';
import { Button, Card, Chip, ChipRow, Row, SectionTitle } from './ui';
import { WordRow } from './word-row';

const STEPS = [
  'Listen and read along. Check that you understand every line.',
  'Shadow: play each line and say it out loud at the same time.',
  'Hide German. Read the English and say the German. Tap a line to check.',
  'Listen to the conversations and recordings: the same words in real use.',
  'Say the whole island out loud without reading. Record yourself if you can.',
  'When you can say it freely, mark it as learned. Reviews keep it fresh.',
];

/** Colours for the people in a conversation. */
const SPEAKER_COLORS = ['#1F7AE0', '#C2410C', '#7C3AED', '#0F766E'];

type SectionProps = { island: Island; slow: boolean };

function Line({
  de,
  en,
  hideGerman,
  hideEnglish,
  active,
  onPress,
  label,
  labelColor,
}: {
  de: string;
  en: string;
  hideGerman?: boolean;
  hideEnglish?: boolean;
  active: boolean;
  onPress: () => void;
  label?: string;
  labelColor?: string;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.line,
        {
          backgroundColor: theme.backgroundElement,
          borderColor: active ? theme.tint : 'transparent',
          opacity: pressed ? 0.75 : 1,
        },
      ]}>
      <View style={styles.flex}>
        {label && (
          <ThemedText type="smallBold" style={{ color: labelColor }}>
            {label}
          </ThemedText>
        )}
        {hideGerman ? (
          <ThemedText themeColor="textSecondary">Tap to check · say it first</ThemedText>
        ) : (
          <ThemedText>{de}</ThemedText>
        )}
        {!hideEnglish && (
          <ThemedText type="small" themeColor="textSecondary">
            {en}
          </ThemedText>
        )}
      </View>
      <ThemedText style={{ color: theme.tint }}>▶</ThemedText>
    </Pressable>
  );
}

// ---------- Learn ----------

export function LearnSection({ island, slow }: SectionProps) {
  const theme = useTheme();
  const progress = useProgress();
  const player = usePlayer();
  const [hideGerman, setHideGerman] = useState(false);
  const [hideEnglish, setHideEnglish] = useState(false);
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [showSteps, setShowSteps] = useState(false);

  const p = islandProgress(progress, island.id);
  const rate = slow ? 0.75 : 1;
  const playingText = isPlaying(player, island.id, 'island', 0);
  const learned = p.status === 'learned' || p.status === 'mastered';

  return (
    <>
      <Pressable onPress={() => setShowSteps(!showSteps)}>
        <ThemedText type="linkPrimary">{showSteps ? 'Hide steps' : 'How to learn an island'}</ThemedText>
      </Pressable>
      {showSteps && (
        <Card>
          {STEPS.map((step, index) => (
            <ThemedText key={step} type="small">
              {index + 1}. {step}
            </ThemedText>
          ))}
        </Card>
      )}

      <Row>
        <Button
          style={styles.flex}
          label={playingText ? 'Stop' : 'Play: German + English'}
          variant={playingText ? 'danger' : 'primary'}
          onPress={() => (playingText ? stop() : play([island.id], { mode: 'de-en', rate, repeat: false }))}
        />
        <Button
          style={styles.flex}
          label="Speaking drill"
          variant="secondary"
          onPress={() => play([island.id], { mode: 'en-de', rate, repeat: false })}
        />
      </Row>
      {playingText && player.yourTurn && (
        <ThemedText type="smallBold" style={{ color: theme.warning, textAlign: 'center' }}>
          Your turn: say it in German!
        </ThemedText>
      )}

      <ChipRow>
        <Chip
          label="Hide German"
          selected={hideGerman}
          onPress={() => {
            setHideGerman(!hideGerman);
            setRevealed(new Set());
          }}
        />
        <Chip label="Hide English" selected={hideEnglish} onPress={() => setHideEnglish(!hideEnglish)} />
      </ChipRow>

      <View style={styles.lines}>
        {island.lines.map((line, index) => {
          const germanHidden = hideGerman && !revealed.has(index);
          return (
            <Line
              key={index}
              de={line.de}
              en={line.en}
              hideGerman={germanHidden}
              hideEnglish={hideEnglish}
              active={isPlaying(player, island.id, 'island', 0, index)}
              onPress={() =>
                germanHidden ? setRevealed((current) => new Set(current).add(index)) : sayLine(line.de, rate)
              }
            />
          );
        })}
      </View>

      <SectionTitle>Phrases to reuse</SectionTitle>
      <Card>
        {island.chunks.map((chunk) => (
          <Row key={chunk.de} style={styles.top}>
            <ThemedText type="smallBold" style={styles.flex}>
              {chunk.de}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={styles.flex}>
              {chunk.en}
            </ThemedText>
          </Row>
        ))}
      </Card>

      <SectionTitle>Progress</SectionTitle>
      <Button label="I did one practice round (+1)" variant="secondary" onPress={() => practiceIsland(island.id)} />
      {!learned && (
        <Button
          label="I can say it without reading: mark as learned"
          variant="success"
          onPress={() => markLearned(island.id)}
        />
      )}
      {learned && !isDue(p) && (
        <ThemedText type="small" themeColor="textSecondary">
          Learned. Open the Transcript tab to listen to everything again whenever you like.
        </ThemedText>
      )}
    </>
  );
}

// ---------- Conversations ----------

export function ConversationsSection({ island, slow }: SectionProps) {
  const player = usePlayer();
  const [showEnglish, setShowEnglish] = useState(true);
  const rate = slow ? 0.75 : 1;

  if (island.dialogues.length === 0) {
    return <ThemedText themeColor="textSecondary">No conversations for this island yet.</ThemedText>;
  }

  return (
    <>
      <ThemedText type="small" themeColor="textSecondary">
        Short conversations that use this island&apos;s words. Each person has a different voice.
      </ThemedText>
      <ChipRow>
        <Chip label="Show English" selected={showEnglish} onPress={() => setShowEnglish(!showEnglish)} />
      </ChipRow>
      {island.dialogues.map((dialogue, dialogueIndex) => {
        const playingThis = isPlaying(player, island.id, 'dialogue', dialogueIndex);
        return (
          <View key={dialogue.title} style={styles.lines}>
            <SectionTitle>
              {dialogueIndex + 1}. {dialogue.title}
            </SectionTitle>
            <ThemedText type="small" themeColor="textSecondary">
              {dialogue.titleEn} · {dialogue.speakers.join(' & ')}
            </ThemedText>
            <Row>
              <Button
                style={styles.flex}
                label={playingThis ? 'Stop' : 'Play'}
                variant={playingThis ? 'danger' : 'primary'}
                onPress={() =>
                  playingThis
                    ? stop()
                    : playUnits(dialogueUnits(island.id, dialogueIndex), { mode: 'de', rate, repeat: false })
                }
              />
              <Button
                style={styles.flex}
                label="With English"
                variant="secondary"
                onPress={() =>
                  playUnits(dialogueUnits(island.id, dialogueIndex), { mode: 'de-en', rate, repeat: false })
                }
              />
            </Row>
            {dialogue.lines.map((line, lineIndex) => (
              <Line
                key={lineIndex}
                de={line.de}
                en={line.en}
                hideEnglish={!showEnglish}
                label={dialogue.speakers[line.speaker]}
                labelColor={SPEAKER_COLORS[line.speaker % SPEAKER_COLORS.length]}
                active={isPlaying(player, island.id, 'dialogue', dialogueIndex, lineIndex)}
                onPress={() => sayLine(line.de, rate, line.speaker)}
              />
            ))}
          </View>
        );
      })}
    </>
  );
}

// ---------- Recordings ----------

export function RecordingsSection({ island, slow }: SectionProps) {
  const player = usePlayer();
  const recordings = recordingsFor(island.id);
  const rate = slow ? 0.75 : 1;
  const playingAll =
    player.playing && player.current?.islandId === island.id && player.current.part === 'recording';

  if (recordings.length === 0) {
    return <ThemedText themeColor="textSecondary">No recordings for this island yet.</ThemedText>;
  }

  return (
    <>
      <ThemedText type="small" themeColor="textSecondary">
        Real sentences spoken by native speakers, with this island&apos;s words. From Tatoeba.org.
      </ThemedText>
      <Row>
        <Button
          style={styles.flex}
          label={playingAll ? 'Stop' : 'Play all'}
          variant={playingAll ? 'danger' : 'primary'}
          onPress={() =>
            playingAll
              ? stop()
              : playUnits(islandUnits(island.id, { island: false, dialogue: false, recording: true }), {
                  mode: 'de',
                  rate,
                  repeat: false,
                })
          }
        />
        <Button
          style={styles.flex}
          label="Speak it"
          variant="secondary"
          onPress={() =>
            playUnits(islandUnits(island.id, { island: false, dialogue: false, recording: true }), {
              mode: 'en-de',
              rate,
              repeat: false,
            })
          }
        />
      </Row>
      <View style={styles.lines}>
        {recordings.map((recording, index) => (
          <Line
            key={recording.id}
            de={recording.de}
            en={recording.en}
            label={`🎙 ${recording.author}`}
            active={isPlaying(player, island.id, 'recording', index)}
            onPress={() => playRecording(recording.audio, rate)}
          />
        ))}
      </View>
    </>
  );
}

// ---------- Words ----------

export function WordsSection({ island }: SectionProps) {
  return (
    <>
      <Button
        label={`Practise these ${island.words.length} words`}
        onPress={() => router.push({ pathname: '/words/practice', params: { island: island.id } })}
      />
      <View style={styles.lines}>
        {island.words.map((word) => (
          <WordRow key={`${word.article ?? ''}${word.de}`} word={word} />
        ))}
      </View>
    </>
  );
}

// ---------- Transcript ----------

export function TranscriptSection({ island, slow }: SectionProps) {
  const theme = useTheme();
  const player = usePlayer();
  const [mode, setMode] = useState<ListenMode>('de');
  const rate = slow ? 0.75 : 1;
  const playingThis = player.playing && player.current?.islandId === island.id;

  return (
    <>
      <ThemedText type="small" themeColor="textSecondary">
        The whole island, its conversations and recordings in one text. Listen whenever you like.
      </ThemedText>
      <ChipRow>
        <Chip label="German only" selected={mode === 'de'} onPress={() => setMode('de')} />
        <Chip label="German + English" selected={mode === 'de-en'} onPress={() => setMode('de-en')} />
      </ChipRow>
      <Button
        label={playingThis ? 'Stop' : 'Play full transcript'}
        variant={playingThis ? 'danger' : 'primary'}
        onPress={() =>
          playingThis ? stop() : playUnits(islandUnits(island.id), { mode, rate, repeat: false })
        }
      />

      <Card>
        <ThemedText type="smallBold">{island.title}</ThemedText>
        <ThemedText style={styles.paragraph}>
          {island.lines.map((line, index) => (
            <ThemedText
              key={index}
              onPress={() => sayLine(line.de, rate)}
              style={isPlaying(player, island.id, 'island', 0, index) ? { color: theme.tint } : undefined}>
              {line.de}{' '}
            </ThemedText>
          ))}
        </ThemedText>
      </Card>

      {island.dialogues.map((dialogue, dialogueIndex) => (
        <Card key={dialogue.title}>
          <ThemedText type="smallBold">{dialogue.title}</ThemedText>
          {dialogue.lines.map((line, lineIndex) => (
            <ThemedText
              key={lineIndex}
              onPress={() => sayLine(line.de, rate, line.speaker)}
              style={isPlaying(player, island.id, 'dialogue', dialogueIndex, lineIndex) ? { color: theme.tint } : undefined}>
              <ThemedText style={{ color: SPEAKER_COLORS[line.speaker % SPEAKER_COLORS.length], fontWeight: 700 }}>
                {dialogue.speakers[line.speaker]}:{' '}
              </ThemedText>
              {line.de}
            </ThemedText>
          ))}
        </Card>
      ))}

      {recordingsFor(island.id).length > 0 && (
        <Card>
          <ThemedText type="smallBold">Recordings</ThemedText>
          {recordingsFor(island.id).map((recording, index) => (
            <ThemedText
              key={recording.id}
              onPress={() => playRecording(recording.audio, rate)}
              style={isPlaying(player, island.id, 'recording', index) ? { color: theme.tint } : undefined}>
              🎙 {recording.de}
            </ThemedText>
          ))}
        </Card>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  top: {
    alignItems: 'flex-start',
  },
  lines: {
    gap: Spacing.two,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Spacing.three,
    borderWidth: 2,
  },
  paragraph: {
    lineHeight: 28,
  },
});
