// src/components/level/RankProgressBar.tsx
// Release 1.3.0 — Battle Mode rank badge + progress. Tier is derived from
// battle_rank_points via lib/rankTiers. Shown on the Battle screen.

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { tierProgress, TIER_COLORS, TIERS, WIN_POINTS } from '../../lib/rankTiers';
import { AccentPanel } from '../common/AccentPanel';
import { GameIcon } from '../common/GameIcon';
import { withAlpha } from '../../lib/colors';
import { EC, FONT } from '../../theme/ember';

type Props = {
  points: number;
};

export function RankProgressBar({ points }: Props) {
  const p = tierProgress(points);
  const color = TIER_COLORS[p.tier];
  const pct = Math.max(0, Math.min(100, Math.round(p.fraction * 100)));
  const nextTier = p.isMax ? null : TIERS[p.index + 1];
  const wins = Math.ceil(p.pointsToNext / WIN_POINTS);

  return (
    <AccentPanel accent={color} radius={14} contentStyle={styles.content}>
      <View style={[styles.emblem, { borderColor: color, backgroundColor: withAlpha(color, 0.18) }]}>
        <GameIcon name="crown" size={28} color={color} />
      </View>
      <View style={styles.info}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.label}>BATTLE RANK</Text>
            <Text style={[styles.tier, { color }]}>{p.tier}</Text>
          </View>
          <Text style={styles.points}>
            {p.isMax
              ? `${p.points.toLocaleString()} pts`
              : `${p.intoTier} / ${p.tierWidth}`}
          </Text>
        </View>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${pct}%`, backgroundColor: color }]} />
        </View>
        <Text style={styles.sub}>
          {p.isMax
            ? 'Top tier reached.'
            : `${wins} ${wins === 1 ? 'win' : 'wins'} to ${nextTier}`}
        </Text>
      </View>
    </AccentPanel>
  );
}

const styles = StyleSheet.create({
  content: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 },
  emblem: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: { flex: 1, minWidth: 0, gap: 7 },
  headerRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  label: { color: EC.inkFaint, fontSize: 10, letterSpacing: 1.6, fontWeight: '800' },
  tier: { fontFamily: FONT.displayHeavy, fontSize: 21 },
  points: { color: EC.inkSoft, fontSize: 13, fontWeight: '700' },
  track: { height: 8, borderRadius: 4, backgroundColor: EC.bar, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  sub: { color: EC.inkMuted, fontSize: 12, fontWeight: '600' },
});
