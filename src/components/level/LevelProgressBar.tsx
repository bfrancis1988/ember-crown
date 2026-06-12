// src/components/level/LevelProgressBar.tsx
// Release 1.3.0 — player level + XP progress bar. Level is derived from
// total_xp via lib/leveling (never stored). Used full-size on the Record
// screen and compact on Home.

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { levelProgress } from '../../lib/leveling';

type Props = {
  totalXp: number;
  compact?: boolean;
};

export function LevelProgressBar({ totalXp, compact = false }: Props) {
  const p = levelProgress(totalXp);
  const pct = Math.max(0, Math.min(100, Math.round(p.fraction * 100)));

  return (
    <View style={[styles.card, compact ? styles.cardCompact : styles.cardFull]}>
      <View style={styles.headerRow}>
        <View style={styles.levelChip}>
          <Text style={styles.levelChipLabel}>LV</Text>
          <Text style={styles.levelChipValue}>{p.level}</Text>
        </View>
        <Text style={styles.xpText}>
          {p.xpIntoLevel.toLocaleString()} / {p.xpForLevel.toLocaleString()} XP
        </Text>
      </View>

      <View style={styles.track}>
        <View style={[styles.fill, { width: `${pct}%` }]} />
      </View>

      {!compact && (
        <Text style={styles.subText}>
          {p.xpToNextLevel.toLocaleString()} XP to Level {p.level + 1}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(20, 20, 26, 0.85)',
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#222',
  },
  cardFull: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  cardCompact: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 18,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  levelChip: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  levelChipLabel: {
    color: '#d4a04a',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginRight: 5,
  },
  levelChipValue: {
    color: '#f5e7c2',
    fontSize: 20,
    fontWeight: '900',
  },
  xpText: {
    color: '#bbb',
    fontSize: 12,
    fontWeight: '600',
  },
  track: {
    height: 8,
    borderRadius: 4,
    backgroundColor: '#1f1f24',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: '#d4a04a',
  },
  subText: {
    color: '#888',
    fontSize: 12,
    fontWeight: '500',
    marginTop: 8,
  },
});
