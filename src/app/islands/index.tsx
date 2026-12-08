import { useState } from 'react';

import { IslandRow } from '@/components/island-row';
import { ThemedText } from '@/components/themed-text';
import { Chip, ChipRow, Screen, SectionTitle } from '@/components/ui';
import { ISLANDS, LEVELS } from '@/content';
import { isDue, islandProgress, useProgress, type IslandProgress } from '@/lib/progress';

type Filter = 'all' | 'new' | 'learning' | 'learned' | 'due';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'new', label: 'New' },
  { value: 'learning', label: 'Learning' },
  { value: 'learned', label: 'Learned' },
  { value: 'due', label: 'Review due' },
];

function matches(filter: Filter, p: IslandProgress) {
  switch (filter) {
    case 'all':
      return true;
    case 'learned':
      return p.status === 'learned' || p.status === 'mastered';
    case 'due':
      return isDue(p);
    default:
      return p.status === filter;
  }
}

export default function IslandsScreen() {
  const progress = useProgress();
  const [filter, setFilter] = useState<Filter>('all');

  const visible = ISLANDS.filter((island) => matches(filter, islandProgress(progress, island.id)));

  return (
    <Screen topInset={false}>
      <ChipRow>
        {FILTERS.map((f) => (
          <Chip key={f.value} label={f.label} selected={filter === f.value} onPress={() => setFilter(f.value)} />
        ))}
      </ChipRow>

      {visible.length === 0 && (
        <ThemedText themeColor="textSecondary">No islands here yet.</ThemedText>
      )}

      {LEVELS.map((level) => {
        const islands = visible.filter((island) => island.level === level);
        if (islands.length === 0) return null;
        return [
          <SectionTitle key={`${level}-title`}>Level {level}</SectionTitle>,
          ...islands.map((island) => <IslandRow key={island.id} island={island} />),
        ];
      })}
    </Screen>
  );
}
