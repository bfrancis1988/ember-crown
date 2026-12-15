// Release 1.4.0 — Thin progress bar for an event goal.

import React from 'react';
import { StyleSheet, View } from 'react-native';

type Props = { progress: number; target: number; done: boolean };

export function EventProgressBar({ progress, target, done }: Props) {
  const pct = target > 0 ? Math.min(1, Math.max(0, progress / target)) : 0;
  return (
    <View style={styles.track}>
      <View
        style={[
          styles.fill,
          { width: `${Math.round(pct * 100)}%` },
          done && styles.fillDone,
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#2a2a32',
    overflow: 'hidden',
    marginTop: 4,
  },
  fill: { height: 6, backgroundColor: '#d4a04a' },
  fillDone: { backgroundColor: '#5cd35c' },
});
