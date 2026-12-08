export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'] as const;
export type Level = (typeof LEVELS)[number];

/** One sentence of an island: German text and its English meaning. */
export type IslandLine = {
  de: string;
  en: string;
};

/** A short useful phrase from the island to notice and reuse. */
export type Chunk = {
  de: string;
  en: string;
};

export type WordType = 'noun' | 'verb' | 'adj' | 'adv' | 'phrase' | 'other';

/** A vocabulary item from an island. */
export type Word = {
  /** Noun without article ("Apfel"), verb infinitive ("aufstehen"), or phrase. */
  de: string;
  en: string;
  type: WordType;
  article?: 'der' | 'die' | 'das';
  /** Plural form of a noun ("Äpfel"), or "–" when there is none. */
  plural?: string;
  /** Emoji used as a picture when no pictogram exists. */
  emoji?: string;
};

export type DialogueLine = {
  /** Index into the dialogue's speakers. */
  speaker: number;
  de: string;
  en: string;
};

/** A short conversation that uses the island's words. */
export type Dialogue = {
  title: string;
  titleEn: string;
  speakers: string[];
  lines: DialogueLine[];
};

/**
 * A language island: a text about one topic that you learn until you can say it freely,
 * then reuse in real conversations.
 */
export type Island = {
  id: string;
  level: Level;
  topic: string;
  title: string;
  titleEn: string;
  lines: IslandLine[];
  chunks: Chunk[];
  words: Word[];
  dialogues: Dialogue[];
};

/** A sentence recorded by a native speaker (from Tatoeba), linked to an island. */
export type Recording = {
  /** Tatoeba sentence id. */
  id: number;
  de: string;
  en: string;
  author: string;
  license: string;
  audio: number;
};
