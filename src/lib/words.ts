import { getIsland, WORDS, wordKey, type WordEntry } from '@/content';

import { dayKey } from './dates';
import { isWordDue, islandProgress, wordProgress, type ProgressState } from './progress';

/** New words added to one flashcard session at most. */
export const NEW_WORDS_PER_SESSION = 10;
/** Cards in one session at most. */
export const SESSION_SIZE = 25;

/** Words from islands you have started or learned. */
export function myWords(progress: ProgressState): WordEntry[] {
  return WORDS.filter((word) => islandProgress(progress, word.islandId).status !== 'new');
}

/**
 * Cards for a flashcard session: due words first, then new words from your islands.
 * With an island id: all words of that island (due or not).
 */
export function practiceQueue(progress: ProgressState, islandId?: string): string[] {
  if (islandId) {
    const island = getIsland(islandId);
    return island ? island.words.map(wordKey) : [];
  }
  const today = dayKey();
  const due = WORDS.filter((word) => isWordDue(wordProgress(progress, word.key), today))
    .sort((a, b) => (wordProgress(progress, a.key)?.box ?? 0) - (wordProgress(progress, b.key)?.box ?? 0))
    .map((word) => word.key);
  const fresh = myWords(progress)
    .filter((word) => !wordProgress(progress, word.key))
    .slice(0, NEW_WORDS_PER_SESSION)
    .map((word) => word.key);
  return [...due, ...fresh].slice(0, SESSION_SIZE);
}
