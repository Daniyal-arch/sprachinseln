import Storage from 'expo-sqlite/kv-store';
import { useSyncExternalStore } from 'react';

import { addDays, dayKey, daysBetween } from './dates';

export type IslandStatus = 'new' | 'learning' | 'learned' | 'mastered';

export type IslandProgress = {
  status: IslandStatus;
  /** Day you first practised the island. */
  startedAt?: string;
  /** Day you marked the island as learned. */
  learnedAt?: string;
  lastPracticedAt?: string;
  practiceCount: number;
  reviewCount: number;
  /** Index into REVIEW_INTERVALS for the next review. */
  reviewStep: number;
  nextReviewAt?: string;
};

export type DayLog = {
  practiced: number;
  reviewed: number;
  learned: number;
  listenedSec: number;
  /** Flashcards answered. */
  words?: number;
};

export type WordProgress = {
  /** Leitner box: 0 = new or forgotten, higher = known longer. */
  box: number;
  nextReviewAt: string;
  firstSeenAt: string;
  seen: number;
  correct: number;
};

export type ProgressState = {
  version: 1;
  islands: Record<string, IslandProgress>;
  days: Record<string, DayLog>;
  words?: Record<string, WordProgress>;
};

/** Days until the next review, after each successful review. */
export const REVIEW_INTERVALS = [1, 3, 7, 14, 30, 60, 120];
/** Successful reviews needed before an island counts as mastered. */
export const MASTERED_AFTER_REVIEWS = 4;
export const DAILY_GOALS = { listenMinutes: 15, newIslands: 1, words: 20 };
/** Days until a flashcard comes back, by box. */
export const WORD_INTERVALS = [0, 1, 3, 7, 14, 30, 60];
/** From this box on, a word counts as known. */
export const KNOWN_BOX = 3;

const STORAGE_KEY = 'progress-v1';

const NEW_PROGRESS: IslandProgress = {
  status: 'new',
  practiceCount: 0,
  reviewCount: 0,
  reviewStep: 0,
};

const EMPTY_DAY: DayLog = { practiced: 0, reviewed: 0, learned: 0, listenedSec: 0 };

function emptyState(): ProgressState {
  return { version: 1, islands: {}, days: {} };
}

function loadState(): ProgressState {
  try {
    const raw = Storage.getItemSync(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ProgressState;
      if (parsed?.version === 1) return parsed;
    }
  } catch (error) {
    console.warn('Could not load progress', error);
  }
  return emptyState();
}

let state: ProgressState | null = null;
const listeners = new Set<() => void>();

function getState(): ProgressState {
  if (!state) state = loadState();
  return state;
}

function setState(next: ProgressState) {
  state = next;
  try {
    Storage.setItemSync(STORAGE_KEY, JSON.stringify(next));
  } catch (error) {
    console.warn('Could not save progress', error);
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Current progress outside React (for one-off reads like building a flashcard session). */
export function getProgressSnapshot(): ProgressState {
  return getState();
}

export function useProgress(): ProgressState {
  return useSyncExternalStore(subscribe, getState, getState);
}

// ---------- read helpers ----------

export function islandProgress(s: ProgressState, id: string): IslandProgress {
  return s.islands[id] ?? NEW_PROGRESS;
}

export function dayLog(s: ProgressState, key: string = dayKey()): DayLog {
  return s.days[key] ?? EMPTY_DAY;
}

export function isDue(p: IslandProgress, today: string = dayKey()): boolean {
  return (
    (p.status === 'learned' || p.status === 'mastered') &&
    !!p.nextReviewAt &&
    p.nextReviewAt <= today
  );
}

export function dueIslandIds(s: ProgressState, today: string = dayKey()): string[] {
  return Object.entries(s.islands)
    .filter(([, p]) => isDue(p, today))
    .sort(([, a], [, b]) => (a.nextReviewAt ?? '').localeCompare(b.nextReviewAt ?? ''))
    .map(([id]) => id);
}

export function wordProgress(s: ProgressState, key: string): WordProgress | undefined {
  return s.words?.[key];
}

export function isWordDue(p: WordProgress | undefined, today: string = dayKey()): boolean {
  return !!p && p.nextReviewAt <= today;
}

export function isWordKnown(p: WordProgress | undefined): boolean {
  return !!p && p.box >= KNOWN_BOX;
}

function hasActivity(log: DayLog | undefined): boolean {
  return (
    !!log &&
    (log.practiced > 0 || log.reviewed > 0 || log.learned > 0 || (log.words ?? 0) > 0 || log.listenedSec >= 60)
  );
}

/** Days in a row with activity, ending today (or yesterday, if today has none yet). */
export function currentStreak(s: ProgressState, today: string = dayKey()): number {
  let key = hasActivity(s.days[today]) ? today : addDays(today, -1);
  let streak = 0;
  while (hasActivity(s.days[key])) {
    streak += 1;
    key = addDays(key, -1);
  }
  return streak;
}

export function bestStreak(s: ProgressState): number {
  const active = Object.keys(s.days)
    .filter((key) => hasActivity(s.days[key]))
    .sort();
  let best = 0;
  let run = 0;
  let previous: string | null = null;
  for (const key of active) {
    run = previous && daysBetween(previous, key) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    previous = key;
  }
  return best;
}

// ---------- actions ----------

function update(
  id: string | null,
  changeIsland: ((p: IslandProgress, today: string) => IslandProgress) | null,
  changeDay: (d: DayLog) => DayLog,
) {
  const s = getState();
  const today = dayKey();
  const islands =
    id && changeIsland ? { ...s.islands, [id]: changeIsland(islandProgress(s, id), today) } : s.islands;
  setState({
    ...s,
    islands,
    days: { ...s.days, [today]: changeDay(dayLog(s, today)) },
  });
}

/** One full practice round of an island (listen, shadow, say it). */
export function practiceIsland(id: string) {
  update(
    id,
    (p, today) => ({
      ...p,
      status: p.status === 'new' ? 'learning' : p.status,
      startedAt: p.startedAt ?? today,
      lastPracticedAt: today,
      practiceCount: p.practiceCount + 1,
    }),
    (d) => ({ ...d, practiced: d.practiced + 1 }),
  );
}

/** You can say the whole island without reading. Reviews start tomorrow. */
export function markLearned(id: string) {
  update(
    id,
    (p, today) => ({
      ...p,
      status: 'learned',
      startedAt: p.startedAt ?? today,
      learnedAt: today,
      lastPracticedAt: today,
      reviewStep: 0,
      nextReviewAt: addDays(today, REVIEW_INTERVALS[0]),
    }),
    (d) => ({ ...d, learned: d.learned + 1 }),
  );
}

/** Result of a review: remembered moves to a longer interval, forgot starts again at 1 day. */
export function reviewIsland(id: string, remembered: boolean) {
  update(
    id,
    (p, today) => {
      const reviewCount = p.reviewCount + 1;
      if (!remembered) {
        return {
          ...p,
          status: 'learned',
          reviewCount,
          lastPracticedAt: today,
          reviewStep: 0,
          nextReviewAt: addDays(today, REVIEW_INTERVALS[0]),
        };
      }
      const reviewStep = Math.min(p.reviewStep + 1, REVIEW_INTERVALS.length - 1);
      return {
        ...p,
        status: reviewStep >= MASTERED_AFTER_REVIEWS ? 'mastered' : 'learned',
        reviewCount,
        lastPracticedAt: today,
        reviewStep,
        nextReviewAt: addDays(today, REVIEW_INTERVALS[reviewStep]),
      };
    },
    (d) => ({ ...d, reviewed: d.reviewed + 1 }),
  );
}

/** Set an island back to "new". Its history counts stay in the day logs. */
export function resetIsland(id: string) {
  const s = getState();
  const islands = { ...s.islands };
  delete islands[id];
  setState({ ...s, islands });
}

/** Flashcard answer: "knew it" moves the word to a longer interval, "again" starts over. */
export function reviewWord(key: string, knew: boolean) {
  const s = getState();
  const today = dayKey();
  const old = s.words?.[key];
  const box = knew ? Math.min((old?.box ?? 0) + 1, WORD_INTERVALS.length - 1) : 0;
  const next: WordProgress = {
    box,
    nextReviewAt: addDays(today, WORD_INTERVALS[box]),
    firstSeenAt: old?.firstSeenAt ?? today,
    seen: (old?.seen ?? 0) + 1,
    correct: (old?.correct ?? 0) + (knew ? 1 : 0),
  };
  const log = dayLog(s, today);
  setState({
    ...s,
    words: { ...s.words, [key]: next },
    days: { ...s.days, [today]: { ...log, words: (log.words ?? 0) + 1 } },
  });
}

export function addListening(seconds: number) {
  if (seconds <= 0) return;
  update(null, null, (d) => ({ ...d, listenedSec: d.listenedSec + Math.round(seconds) }));
}

export function exportProgress(): string {
  return JSON.stringify(getState(), null, 2);
}
