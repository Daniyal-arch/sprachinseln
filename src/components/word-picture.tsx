import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { pictureUrl, type Word } from '@/content';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from './themed-text';

/** Classic colours for German genders: der blue, die red, das green. */
export const ARTICLE_COLOR = { der: '#2F7DE1', die: '#D9445A', das: '#2E9B5F' } as const;

export function articleColor(word: Word, fallback: string): string {
  return word.article ? ARTICLE_COLOR[word.article] : fallback;
}

/** Picture for a word: a pictogram, else an emoji, else the first letter. */
export function WordPicture({ word, size = 64 }: { word: Word; size?: number }) {
  const theme = useTheme();
  const url = pictureUrl(word);
  // Offline before the picture was ever loaded: fall back to emoji or letter.
  const [failed, setFailed] = useState(false);
  const box = { width: size, height: size, borderRadius: size / 5 };

  if (url && !failed) {
    return (
      <View style={[styles.box, box, { backgroundColor: '#ffffff' }]}>
        <Image
          source={{ uri: url }}
          style={{ width: size * 0.9, height: size * 0.9 }}
          contentFit="contain"
          cachePolicy="disk"
          onError={() => setFailed(true)}
          accessibilityLabel={word.en}
        />
      </View>
    );
  }

  return (
    <View style={[styles.box, box, { backgroundColor: theme.backgroundSelected }]}>
      {word.emoji ? (
        <ThemedText style={{ fontSize: size * 0.55, lineHeight: size * 0.7 }}>{word.emoji}</ThemedText>
      ) : (
        <ThemedText
          type="smallBold"
          style={{ fontSize: size * 0.4, lineHeight: size * 0.5, color: articleColor(word, theme.textSecondary) }}>
          {word.de.charAt(0).toUpperCase()}
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
