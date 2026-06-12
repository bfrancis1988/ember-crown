// src/components/level/LevelUpCelebration.tsx
// Release 1.3.0 — full-screen "Level Up" celebration. Mirrors the entrance/
// dismiss pattern of campaign/FactionUnlockCelebration. Driven by the
// useLevelUp watcher (fires once per level gained, gated via AsyncStorage).

import React, { useEffect, useRef } from 'react';
import {
  Animated,
  StyleSheet,
  Text,
  TouchableOpacity,
} from 'react-native';

type Props = {
  fromLevel: number;
  toLevel: number;
  onContinue: () => void;
};

const FADE_MS = 200;

export function LevelUpCelebration({ fromLevel, toLevel, onContinue }: Props) {
  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const popScale = useRef(new Animated.Value(0.6)).current;
  const ctaOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: FADE_MS,
        useNativeDriver: true,
      }),
      Animated.spring(popScale, {
        toValue: 1,
        friction: 5,
        tension: 90,
        useNativeDriver: true,
      }),
      Animated.timing(ctaOpacity, {
        toValue: 1,
        duration: FADE_MS,
        useNativeDriver: true,
      }),
    ]).start();
  }, [backdropOpacity, popScale, ctaOpacity]);

  return (
    <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]}>
      <Text style={styles.header}>★ LEVEL UP ★</Text>

      <Animated.View
        style={[styles.levelCircle, { transform: [{ scale: popScale }] }]}
      >
        <Text style={styles.levelLabel}>LEVEL</Text>
        <Text style={styles.levelValue}>{toLevel}</Text>
      </Animated.View>

      <Text style={styles.delta}>
        Level {fromLevel} → {toLevel}
      </Text>

      <Animated.View style={[styles.ctaWrap, { opacity: ctaOpacity }]}>
        <TouchableOpacity style={styles.continueButton} onPress={onContinue}>
          <Text style={styles.continueButtonText}>Continue</Text>
        </TouchableOpacity>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.92)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 300,
    paddingHorizontal: 20,
  },
  header: {
    color: '#f5e7c2',
    fontSize: 16,
    letterSpacing: 4,
    fontWeight: '900',
    textAlign: 'center',
    marginBottom: 28,
    textTransform: 'uppercase',
  },
  levelCircle: {
    width: 160,
    height: 160,
    borderRadius: 80,
    borderWidth: 3,
    borderColor: '#d4a04a',
    backgroundColor: 'rgba(212, 160, 74, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  levelLabel: {
    color: '#d4a04a',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 3,
    marginBottom: 2,
  },
  levelValue: {
    color: '#fff',
    fontSize: 64,
    fontWeight: '900',
    lineHeight: 70,
    textShadowColor: 'rgba(212, 160, 74, 0.6)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  delta: {
    color: '#bbb',
    fontSize: 15,
    fontWeight: '600',
    marginTop: 20,
    letterSpacing: 0.5,
  },
  ctaWrap: {
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
  },
  continueButton: {
    width: '100%',
    height: 50,
    borderRadius: 8,
    backgroundColor: '#d4a04a',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 36,
  },
  continueButtonText: {
    color: '#111',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 1,
  },
});
