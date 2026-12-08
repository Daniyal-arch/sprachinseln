import * as Speech from 'expo-speech';

export type Lang = 'de' | 'en';

const LANGUAGE: Record<Lang, string> = { de: 'de-DE', en: 'en-US' };

/** German voices, best first. Two different voices make conversations easier to follow. */
let germanVoices: string[] = [];
let englishVoice: string | undefined;
let voicesLoaded: Promise<void> | null = null;
let germanVoiceFound = true;

function normalise(language: string) {
  return language.toLowerCase().replace('_', '-');
}

function rankVoices(all: Speech.Voice[], lang: Lang): Speech.Voice[] {
  const score = (voice: Speech.Voice) => {
    const id = voice.identifier.toLowerCase();
    let points = 0;
    if (normalise(voice.language) === LANGUAGE[lang].toLowerCase()) points += 4;
    if (voice.quality === 'Enhanced') points += 2;
    // Android: "-local" voices work offline; "-network" voices need internet.
    if (id.includes('local')) points += 1;
    return points;
  };
  return all
    .filter((voice) => normalise(voice.language).startsWith(lang))
    .sort((a, b) => score(b) - score(a));
}

/** Find the best German and English voices on this phone once. */
export function loadVoices(): Promise<void> {
  if (!voicesLoaded) {
    voicesLoaded = Speech.getAvailableVoicesAsync()
      .then((all) => {
        // "de-de-x-deb-local" and "de-de-x-deb-network" are the same voice: keep one of each.
        const seen = new Set<string>();
        germanVoices = rankVoices(all, 'de')
          .map((voice) => voice.identifier)
          .filter((id) => {
            const base = id.replace(/-(local|network)$/i, '');
            if (seen.has(base)) return false;
            seen.add(base);
            return true;
          });
        englishVoice = rankVoices(all, 'en')[0]?.identifier;
        germanVoiceFound = all.length === 0 || germanVoices.length > 0;
      })
      .catch(() => {
        // No voice list: speak with the language code only.
      });
  }
  return voicesLoaded;
}

/** False when the phone has no German text-to-speech voice installed. */
export function hasGermanVoice(): boolean {
  return germanVoiceFound;
}

/**
 * Speak a text. Resolves when the speech is done, stopped, or fails.
 * `speaker` picks a different German voice (or pitch) for each person in a conversation.
 */
export async function say(text: string, lang: Lang, rate = 1, speaker = 0): Promise<void> {
  await loadVoices();
  let voice = englishVoice;
  let pitch = 1;
  if (lang === 'de') {
    voice = germanVoices[speaker % Math.max(germanVoices.length, 1)];
    // Only one German voice: make the second speaker sound different.
    if (speaker % 2 === 1 && germanVoices.length < 2) pitch = 0.8;
  }
  return new Promise((resolve) => {
    Speech.speak(text, {
      language: LANGUAGE[lang],
      voice,
      rate,
      pitch,
      onDone: () => resolve(),
      onStopped: () => resolve(),
      onError: () => resolve(),
    });
  });
}

export function stopSpeaking(): Promise<void> {
  return Speech.stop();
}
