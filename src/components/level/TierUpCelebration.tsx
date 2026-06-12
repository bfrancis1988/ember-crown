// src/components/level/TierUpCelebration.tsx
// Release 1.3.0 — full-screen celebration when the player reaches a new Battle
// Mode tier, showing the tier and the boss-legendary reward granted. Mirrors the
// other celebration overlays. Driven by the useTierUp watcher.

import React, { useEffect, useRef } from 'react';
import {
  Animated,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { useCardLibrary } from '../../hooks/useCardLibrary';
import { TIER_COLORS, TIERS, type Tier } from '../../lib/rankTiers';

type Props = {
  tier: Tier;
  bossId: string;
  onContinue: () => void;
};

const FADE_MS = 200;

export function TierUpCelebration({ tier, bossId, onContinue }: Props) {
  const { cards } = useCardLibrary();
  const boss = cards.find((c) => c.card_id === bossId);
  const color = TIER_COLORS[tier];
  const isFirst = TIERS.indexOf(tier) === 0;

  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const popScale = useRef(new Animated.Value(0.6)).current;
  const cardOpacity = useRef(new Animated.Value(0)).current;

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
      Animated.timing(cardOpacity, {
        toValue: 1,
        duration: FADE_MS,
        useNativeDriver: true,
      }),
    ]).start();
  }, [backdropOpacity, popScale, cardOpacity]);

  return (
    <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]}>
      <Text style={styles.header}>{isFirst ? '★ FIRST VICTORY ★' : '★ RANK UP ★'}</Text>

      <Animated.View
        style={[styles.tierBadge, { borderColor: color, transform: [{ scale: popScale }] }]}
      >
        <Text style={styles.tierLabel}>TIER</Text>
        <Text style={[styles.tierName, { color }]}>{tier}</Text>
      </Animated.View>

      <Animated.View style={[styles.rewardCard, { opacity: cardOpacity }]}>
        <Text style={styles.rewardLabel}>Tier reward unlocked</Text>
        <View style={styles.rewardRow}>
          <View style={[styles.art, { borderColor: color }]}>
            {boss?.image_url ? (
              <ExpoImage
                source={{ uri: boss.image_url }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
              />
            ) : null}
          </View>
          <View style={styles.rewardInfo}>
            <Text style={styles.rewardName}>{boss?.card_name ?? 'Boss Legendary'}</Text>
            <Text style={styles.rewardSub}>Legendary · Ascended Boss</Text>
          </View>
        </View>
      </Animated.View>

      <Animated.View style={[styles.ctaWrap, { opacity: cardOpacity }]}>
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
    marginBottom: 24,
    textTransform: 'uppercase',
  },
  tierBadge: {
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 3,
    backgroundColor: 'rgba(255,255,255,0.05)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  tierLabel: {
    color: '#aaa',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 3,
    marginBottom: 2,
  },
  tierName: {
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: 1,
  },
  rewardCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: 'rgba(20,20,26,0.95)',
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#333',
    padding: 14,
  },
  rewardLabel: {
    color: '#888',
    fontSize: 11,
    letterSpacing: 1,
    textTransform: 'uppercase',
    fontWeight: '700',
    marginBottom: 10,
  },
  rewardRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  art: {
    width: 60,
    height: 84,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 2,
    backgroundColor: '#1a1a1a',
    marginRight: 14,
  },
  rewardInfo: { flex: 1 },
  rewardName: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '800',
  },
  rewardSub: {
    color: '#bbb',
    fontSize: 12,
    marginTop: 3,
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
    marginTop: 28,
  },
  continueButtonText: {
    color: '#111',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 1,
  },
});
