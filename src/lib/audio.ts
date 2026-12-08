import { createAudioPlayer, type AudioPlayer } from 'expo-audio';

let player: AudioPlayer | null = null;
let finishCurrent: (() => void) | null = null;

/** Longest time to wait for one recording before moving on. */
const MAX_CLIP_MS = 30_000;

/** Play a bundled audio file. Resolves when it ends or is stopped. */
export function playFile(source: number, rate = 1): Promise<void> {
  finishCurrent?.();
  if (!player) player = createAudioPlayer(null);
  const audio = player;

  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      subscription.remove();
      clearTimeout(timer);
      if (finishCurrent === finish) finishCurrent = null;
      resolve();
    };
    const subscription = audio.addListener('playbackStatusUpdate', (status) => {
      if (status.didJustFinish) finish();
    });
    const timer = setTimeout(finish, MAX_CLIP_MS / rate);
    finishCurrent = finish;

    audio.replace(source);
    audio.setPlaybackRate(rate);
    audio.play();
  });
}

export function stopFile() {
  player?.pause();
  finishCurrent?.();
}
