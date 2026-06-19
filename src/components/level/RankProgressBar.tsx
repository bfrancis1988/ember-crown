// src/components/level/RankProgressBar.tsx
// Release 1.3.0 — Battle Mode rank badge + progress. Tier is derived from
// battle_rank_points via lib/rankTiers. Shown on the Battle screen.

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { tierProgress, TIER_COLORS, TIERS } from '../../lib/rankTiers';
import { AccentPanel } from '../common/AccentPanel';

type Props = {
  points: number;
};

export function RankProgressBar({ points }: Props) {
  const p = tierProgress(points);
  const color = TIER_COLORS[p.tier];
  const pct = Math.max(0, Math.min(100, Math.round(p.fraction * 100)));
  const nextTier = p.isMax ? null : TIERS[p.index + 1];

  return (
    <AccentPanel accent={color} radius={12} style={styles.card} contentStyle={styles.content}>
      <View style={styles.headerRow}>
        <View style={styles.left}>
          <Text style={styles.label}>BATTLE RANK</Text>
          <Text style={[styles.tier, { color }]}>{p.tier}</Text>
        </View>
        <Text style={styles.points}>
          {p.isMax
            ? `${p.points.toLocaleString()} pts`
            : `${p.intoTier} / ${p.tierWidth} pts`}
        </Text>
      </View>

      <View style={styles.track}>
        <View style={[styles.fill, { width: `${pct}%`, backgroundColor: color }]} />
      </View>

      <Text style={styles.sub}>
        {p.isMax
          ? 'Top tier reached.'
          : `${p.pointsToNext} points to ${nextTier}`}
      </Text>
    </AccentPanel>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 14,
  },
  content: {
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  left: { flexDirection: 'column' },
  label: {
    color: '#888',
    fontSize: 10,
    letterSpacing: 1.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  tier: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  points: {
    color: '#bbb',
    fontSize: 13,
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
  },
  sub: {
    color: '#888',
    fontSize: 12,
    fontWeight: '500',
    marginTop: 8,
  },
});
