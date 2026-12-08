import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import type { Island } from '@/content';
import { useTheme } from '@/hooks/use-theme';
import { isDue, islandProgress, useProgress } from '@/lib/progress';

import { ThemedText } from './themed-text';
import { StatusPill } from './ui';

type Props = {
  island: Island;
  /** Extra text under the title, for example a date. */
  note?: string;
};

export function openIsland(id: string) {
  router.push({ pathname: '/islands/[id]', params: { id } });
}

export function IslandRow({ island, note }: Props) {
  const theme = useTheme();
  const progress = useProgress();
  const p = islandProgress(progress, island.id);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => openIsland(island.id)}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: theme.backgroundElement, opacity: pressed ? 0.75 : 1 },
      ]}>
      <View style={[styles.level, { backgroundColor: theme.backgroundSelected }]}>
        <ThemedText type="smallBold">{island.level}</ThemedText>
      </View>
      <View style={styles.text}>
        <ThemedText type="default" numberOfLines={1}>
          {island.title}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
          {note ?? `${island.titleEn} · ${island.topic}`}
        </ThemedText>
      </View>
      <StatusPill status={p.status} due={isDue(p)} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  level: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    gap: 2,
  },
});
