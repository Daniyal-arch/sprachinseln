# Sprachinseln

A personal Android app for learning German with language islands (Sprachinseln):
short texts about your own life that you learn until you can say them freely.

## Screens

- **Today**: daily plan (reviews due, next island, listening goal) and streak.
- **Islands**: 44 islands from A1 to C1. Each island has five tabs:
  - **Learn**: the island text (15–20 lines) to listen to, shadow, and say with the German hidden.
  - **Conversations**: three short dialogues that use the island's words, spoken with two voices.
  - **Recordings**: real sentences recorded by native speakers (Tatoeba) that use the island's words.
  - **Words**: the island's vocabulary with pictures, and flashcards for just these words.
  - **Transcript**: everything in one text, to listen to again at any time.
- **Listen**: continuous listening across levels A1–C1, with island texts, conversations and recordings.
  Modes: German only, German + English, and "Speak it" (English, a pause for you, then German).
- **Words**: every word from the islands you started, with pictures, search and level filter, and
  flashcards (picture → German or German → English) with spaced repetition.
- **History**: learned islands with dates, review schedule, word stats, last 14 days, a progress backup,
  and the content sources.

Reviews come back after 1, 3, 7, 14, 30, 60 and 120 days. After 4 successful reviews an island is "mastered".
Progress is stored on the phone only (`expo-sqlite/kv-store`).

## Run on your phone (Expo Go)

1. Install **Expo Go** from the Play Store.
2. Run `npx expo start` in this folder.
3. Scan the QR code with Expo Go. Phone and PC must be on the same Wi-Fi.

Audio uses the phone's text-to-speech. If German sounds wrong or silent, install German voice data:
Settings › Text-to-speech output › Speech Recognition and Synthesis from Google › Install voice data › German.

## Build an APK

```bash
npx eas-cli@latest login
npx eas-cli@latest init
npx eas-cli@latest build --platform android --profile preview
```

Open the build link on the phone, download the APK and install it.

## Content

Each island is one JSON file in `src/content/islands/` with `id`, `level`, `topic`, `title`, `titleEn`,
`lines`, `chunks`, `words` (with article, plural, emoji) and `dialogues`. The order of islands in the app
comes from `scripts/content/order.json`.

After adding or changing islands, run:

```bash
node scripts/content/validate.mjs        # check all files, regenerate src/content/islands/index.ts
node scripts/content/pictures.mjs        # find pictograms for new words (ARASAAC)
python -I scripts/content/recordings.py <tatoeba-data-folder>   # pick and download native recordings
```

`recordings.py` explains which Tatoeba files to download. It keeps only recordings licensed CC BY 4.0 or
CC BY-NC 4.0.

## Sources and licences

- Island texts and conversations: written for this app.
- Native recordings and their English translations: [Tatoeba](https://tatoeba.org). Sentences CC BY 2.0 FR;
  each recording CC BY 4.0 or CC BY-NC 4.0 by the speaker named in the app.
- Pictograms: Sergio Palao, [ARASAAC](https://arasaac.org), Government of Aragón, CC BY-NC-SA 4.0.
  Pictures load from the internet the first time and are then cached on the phone.

This is a personal, non-commercial app. The NC licences do not allow selling it.

## Checks

```bash
npx tsc --noEmit
npx expo lint
```
