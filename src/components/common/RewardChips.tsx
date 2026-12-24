// src/components/common/RewardChips.tsx
// Release 1.4.1: a row of drawn currency icons with amounts, for event goals
// and campaign stages. Zero amounts are left out.

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GameIcon, type GameIconName } from './GameIcon';
import { EC } from '../../theme/ember';

type Props = { coins?: number; shards?: number; keys?: number; marks?: number; size?: number };

export function RewardChips({ coins = 0, shards = 0, keys = 0, marks = 0, size = 14 }: Props) {
  const all: { icon: GameIconName; amount: number; label: string }[] = [
    { icon: 'coin', amount: coins, label: 'coins' },
    { icon: 'shard', amount: shards, label: 'shards' },
    { icon: 'key', amount: keys, label: 'keys' },
    { icon: 'mark', amount: marks, label: 'Season Marks' },
  ];
  const shown = all.filter((x) => x.amount > 0);
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={`Reward: ${shown.map((x) => `${x.amount} ${x.label}`).join(', ')}`}
    >
      {shown.map((x) => (
        <View key={x.icon} style={styles.chip}>
          <GameIcon name={x.icon} size={size} />
          <Text style={[styles.text, { fontSize: size - 1 }]}>{x.amount.toLocaleString()}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  text: { color: EC.inkSoft, fontWeight: '700' },
});
