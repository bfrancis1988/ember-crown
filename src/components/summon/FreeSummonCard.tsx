// src/components/summon/FreeSummonCard.tsx
// Release 1.4.1: one free Common Summon for a rewarded ad, every 4 hours.
// The server keeps the clock (player_wallets.last_free_summon_at); this only
// shows it. hasCredit = the ad was watched but the summon didn't go through,
// so the player can retry without watching another one.

import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Timestamp } from 'firebase/firestore';
import { freeSummonWaitMs } from '../../lib/adRewards';
import { formatCountdown } from '../../lib/quests';
import { EC, FONT } from '../../theme/ember';

type Props = {
  lastFreeSummonAt: Timestamp | null;
  hasCredit: boolean;
  isBusy: boolean;
  disabled: boolean;
  message: string | null;
  onPress: () => void;
};

export function FreeSummonCard({
  lastFreeSummonAt,
  hasCredit,
  isBusy,
  disabled,
  message,
  onPress,
}: Props) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, [lastFreeSummonAt]);

  const waitMs = freeSummonWaitMs(lastFreeSummonAt ? lastFreeSummonAt.toMillis() : null, now);
  const ready = hasCredit || waitMs === 0;
  const off = !ready || disabled || isBusy;
  const label = hasCredit
    ? 'Claim your free summon'
    : ready
      ? '▶ Watch Ad: Free Summon'
      : `Next one in ${formatCountdown(waitMs)}`;

  return (
    <View style={[styles.card, ready && styles.cardReady]}>
      <Text style={styles.name}>Free Common Summon</Text>
      <Text style={styles.description}>
        Watch a short ad for one free Common Summon. A new one is ready every 4 hours.
      </Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      <Pressable
        onPress={onPress}
        disabled={off}
        style={({ pressed }) => [
          styles.button,
          ready ? styles.buttonReady : styles.buttonOff,
          pressed && !off && styles.pressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: off, busy: isBusy }}
      >
        {isBusy ? (
          <ActivityIndicator color="#1a1206" />
        ) : (
          <Text style={[styles.buttonText, !ready && styles.buttonTextOff]}>{label}</Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 6,
    padding: 12,
    marginBottom: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(14,12,18,0.88)',
    borderWidth: 1,
    borderColor: EC.panelLine,
  },
  cardReady: { borderColor: EC.goldRim },
  name: { color: EC.ink, fontFamily: FONT.displayHeavy, fontSize: 15 },
  description: { color: EC.inkMuted, fontSize: 12, lineHeight: 17 },
  message: { color: '#e8a090', fontSize: 12, lineHeight: 17 },
  button: {
    marginTop: 4,
    height: 42,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  buttonReady: { backgroundColor: EC.gold, borderColor: '#fff0c4' },
  buttonOff: { backgroundColor: '#1a1720', borderColor: EC.panelLine },
  buttonText: { color: '#1a1206', fontFamily: FONT.displayHeavy, fontSize: 13, letterSpacing: 0.6 },
  buttonTextOff: { color: EC.inkFaint },
  pressed: { opacity: 0.85 },
});
