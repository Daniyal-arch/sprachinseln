import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useSyncExternalStore } from 'react';

import { getIsland, recordingsFor } from '@/content';

import { playFile, stopFile } from './audio';
import { addListening } from './progress';
import { say, stopSpeaking } from './tts';

/**
 * de     – German only (immersion)
 * de-en  – German, then English (understanding)
 * en-de  – English, pause for you to say it in German, then German (speaking)
 */
export type ListenMode = 'de' | 'de-en' | 'en-de';

export type PlayOptions = {
  mode: ListenMode;
  /** Speech rate: 1 is normal. */
  rate: number;
  /** Start again from the beginning at the end. */
  repeat: boolean;
};

export type Part = 'island' | 'dialogue' | 'recording';

/** One sentence to play. */
export type Unit = {
  islandId: string;
  part: Part;
  /** Which conversation or recording (0 for the island text). */
  partIndex: number;
  lineIndex: number;
  de: string;
  en: string;
  speaker?: number;
  speakerName?: string;
  /** Native-speaker recording of the German sentence. */
  audio?: number;
};

export type Include = Record<Part, boolean>;

export const INCLUDE_ALL: Include = { island: true, dialogue: true, recording: true };

export function islandUnits(islandId: string, include: Include = INCLUDE_ALL): Unit[] {
  const island = getIsland(islandId);
  if (!island) return [];
  const units: Unit[] = [];
  if (include.island) {
    island.lines.forEach((line, lineIndex) =>
      units.push({ islandId, part: 'island', partIndex: 0, lineIndex, de: line.de, en: line.en }),
    );
  }
  if (include.dialogue) {
    island.dialogues.forEach((dialogue, partIndex) =>
      dialogue.lines.forEach((line, lineIndex) =>
        units.push({
          islandId,
          part: 'dialogue',
          partIndex,
          lineIndex,
          de: line.de,
          en: line.en,
          speaker: line.speaker,
          speakerName: dialogue.speakers[line.speaker],
        }),
      ),
    );
  }
  if (include.recording) {
    recordingsFor(islandId).forEach((recording, partIndex) =>
      units.push({
        islandId,
        part: 'recording',
        partIndex,
        lineIndex: 0,
        de: recording.de,
        en: recording.en,
        audio: recording.audio,
      }),
    );
  }
  return units;
}

export function dialogueUnits(islandId: string, dialogueIndex: number): Unit[] {
  return islandUnits(islandId, { island: false, dialogue: true, recording: false }).filter(
    (unit) => unit.partIndex === dialogueIndex,
  );
}

export type PlayerState = {
  playing: boolean;
  current: Unit | null;
  /** Position in the queue, from 0. */
  position: number;
  total: number;
  /** True while the app waits for you to say the German line. */
  yourTurn: boolean;
};

const IDLE: PlayerState = { playing: false, current: null, position: 0, total: 0, yourTurn: false };
const KEEP_AWAKE_TAG = 'listening';

let state: PlayerState = IDLE;
let session = 0;
let lastTick = 0;
const listeners = new Set<() => void>();

function setState(patch: Partial<PlayerState>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getState = () => state;

export function usePlayer(): PlayerState {
  return useSyncExternalStore(subscribe, getState, getState);
}

/** True when this unit is the one playing right now. */
export function isPlaying(s: PlayerState, islandId: string, part: Part, partIndex: number, lineIndex?: number) {
  const c = s.current;
  return (
    s.playing &&
    !!c &&
    c.islandId === islandId &&
    c.part === part &&
    c.partIndex === partIndex &&
    (lineIndex === undefined || c.lineIndex === lineIndex)
  );
}

function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

/** Save listening time since the last call. */
function tick() {
  const now = Date.now();
  if (lastTick) addListening((now - lastTick) / 1000);
  lastTick = now;
}

function wordCount(text: string) {
  return text.split(/\s+/).filter(Boolean).length;
}

/** Time you get to say the German sentence yourself in "Speak it" mode. */
function speakingPause(unit: Unit, rate: number) {
  const ms = 1500 + 450 * wordCount(unit.de);
  return Math.min(Math.max(ms, 2500), 9000) / rate;
}

async function sayGerman(unit: Unit, rate: number) {
  if (unit.audio) {
    await playFile(unit.audio, rate);
  } else {
    await say(unit.de, 'de', rate, unit.speaker ?? 0);
  }
}

async function playUnit(unit: Unit, options: PlayOptions, alive: () => boolean) {
  const { mode, rate } = options;
  if (mode === 'en-de') {
    await say(unit.en, 'en', rate);
    if (!alive()) return;
    setState({ yourTurn: true });
    await sleep(speakingPause(unit, rate));
    if (!alive()) return;
    setState({ yourTurn: false });
    await sayGerman(unit, rate);
    await sleep(900);
    return;
  }
  await sayGerman(unit, rate);
  if (mode === 'de-en' && alive()) {
    await sleep(350);
    if (!alive()) return;
    await say(unit.en, 'en', rate);
  }
  // Conversations flow faster than island lines.
  await sleep(unit.part === 'dialogue' && mode === 'de' ? 500 : 1000);
}

/** Play units one after another. Stops any playback that is running. */
export async function playUnits(units: Unit[], options: PlayOptions) {
  await stop();
  if (units.length === 0) return;

  const id = ++session;
  const alive = () => session === id;
  lastTick = Date.now();
  setState({ playing: true, current: null, position: 0, total: units.length, yourTurn: false });
  activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});

  try {
    do {
      for (let i = 0; i < units.length; i++) {
        if (!alive()) return;
        const unit = units[i];
        const previous = units[i - 1];
        if (previous && (previous.islandId !== unit.islandId || previous.part !== unit.part || previous.partIndex !== unit.partIndex)) {
          await sleep(1200);
          if (!alive()) return;
        }
        setState({ current: unit, position: i, yourTurn: false });
        await playUnit(unit, options, alive);
        if (!alive()) return;
        tick();
      }
      await sleep(1500);
    } while (options.repeat && alive());
  } finally {
    if (alive()) {
      tick();
      lastTick = 0;
      setState(IDLE);
      deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
    }
  }
}

/** Play whole islands (text, conversations, recordings as chosen). */
export function play(islandIds: string[], options: PlayOptions, include: Include = { island: true, dialogue: false, recording: false }) {
  return playUnits(
    islandIds.flatMap((id) => islandUnits(id, include)),
    options,
  );
}

export async function stop() {
  if (state.playing) {
    session += 1;
    tick();
    lastTick = 0;
    setState(IDLE);
    deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
  }
  stopFile();
  await stopSpeaking();
}

/** Speak one German sentence (stops other playback first). */
export async function sayLine(text: string, rate = 1, speaker = 0) {
  await stop();
  await say(text, 'de', rate, speaker);
}

/** Play one native recording (stops other playback first). */
export async function playRecording(audio: number, rate = 1) {
  await stop();
  await playFile(audio, rate);
}
