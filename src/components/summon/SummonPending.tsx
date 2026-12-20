// src/components/summon/SummonPending.tsx
// Dec 2026 screen review: shown the moment the player taps Summon, while the
// server picks the card. A neutral crystal glows and breathes; when the result
// arrives, SummonCrystalAnimation takes over in the rarity's colour. Before
// this there was no feedback at all apart from a spinner on the banner.

import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

const SIZE = 200; // matches SummonCrystalAnimation's crystal width

export function SummonPending() {
  const reduceMotion = useReducedMotion();
  const appear = useSharedValue(0);
  const breathe = useSharedValue(0);

  useEffect(() => {
    appear.value = withTiming(1, { duration: 220, easing: Easing.out(Easing.quad) });
    if (!reduceMotion) {
      breathe.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 650, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: 650, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
      );
    }
    return () => {
      cancelAnimation(appear);
      cancelAnimation(breathe);
    };
  }, [appear, breathe, reduceMotion]);

  const crystalStyle = useAnimatedStyle(() => ({
    opacity: appear.value,
    transform: [{ scale: 0.85 + 0.15 * appear.value + 0.03 * breathe.value }],
  }));
  const glowStyle = useAnimatedStyle(() => ({
    opacity: appear.value * (0.35 + 0.35 * breathe.value),
  }));

  return (
    <View style={styles.center} accessibilityLabel="Summoning" accessibilityLiveRegion="polite">
      <View style={styles.box}>
        <Animated.View style={[styles.glow, glowStyle]} />
        <Animated.View style={crystalStyle}>
          <Svg width={SIZE} height={SIZE * 1.5} viewBox="0 0 100 150">
            <Path d="M50 6l38 50-38 88-38-88z" fill="#dcdce8" opacity={0.92} />
            <Path d="M50 6l-16 50 16 88 16-88zM12 56h76" stroke="#0b0a10" strokeWidth={1.6} opacity={0.4} fill="none" />
            <Path d="M50 6l16 50H34z" fill="#ffffff" opacity={0.25} />
          </Svg>
        </Animated.View>
      </View>
      <Text style={styles.label}>Summoning…</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  box: { width: SIZE, height: SIZE * 1.5, alignItems: 'center', justifyContent: 'center' },
  glow: {
    position: 'absolute',
    width: SIZE * 1.1,
    height: SIZE * 1.1,
    borderRadius: SIZE,
    backgroundColor: 'rgba(220,220,232,0.18)',
  },
  label: { marginTop: 24, color: '#8f887d', fontSize: 14, letterSpacing: 0.5 },
});
