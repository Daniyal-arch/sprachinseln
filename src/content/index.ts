import type { Island, Level, Recording, Word } from './types';
import { ISLAND_FILES } from './islands';
import PICTURES from './pictures.json';
import { RECORDINGS } from './recordings.generated';

export * from './types';

/** All islands in learning order (A1 → C1). */
export const ISLANDS: Island[] = ISLAND_FILES;

const islandById = new Map(ISLANDS.map((island) => [island.id, island]));

export function getIsland(id: string): Island | undefined {
  return islandById.get(id);
}

export function islandsForLevels(levels: readonly Level[]): Island[] {
  return ISLANDS.filter((island) => levels.includes(island.level));
}

export function recordingsFor(islandId: string): Recording[] {
  return RECORDINGS[islandId] ?? [];
}

// ---------- vocabulary ----------

export type WordEntry = Word & {
  key: string;
  /** First island that teaches this word. */
  islandId: string;
  level: Level;
};

export function wordKey(word: Word): string {
  return (word.article ? `${word.article} ${word.de}` : word.de).toLowerCase();
}

/** "der Apfel", "aufstehen" */
export function wordLabel(word: Word): string {
  return word.article ? `${word.article} ${word.de}` : word.de;
}

function collectWords(): WordEntry[] {
  const seen = new Set<string>();
  const words: WordEntry[] = [];
  for (const island of ISLANDS) {
    for (const word of island.words) {
      const key = wordKey(word);
      if (seen.has(key)) continue;
      seen.add(key);
      words.push({ ...word, key, islandId: island.id, level: island.level });
    }
  }
  return words;
}

/** Every word in the app, once, in learning order. */
export const WORDS: WordEntry[] = collectWords();

const wordByKey = new Map(WORDS.map((word) => [word.key, word]));

export function getWord(key: string): WordEntry | undefined {
  return wordByKey.get(key);
}

const pictures = PICTURES as Record<string, number>;

/** Pictogram by ARASAAC (CC BY-NC-SA), if one matches the word. */
export function pictureUrl(word: Word): string | undefined {
  const id = pictures[wordKey(word)];
  return id ? `https://static.arasaac.org/pictograms/${id}/${id}_300.png` : undefined;
}
