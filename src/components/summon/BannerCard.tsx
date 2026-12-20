// src/components/summon/BannerCard.tsx
// One summon banner. Dec 2026 screen redesign (design canvas, "Forge"):
// the summon door art, the description, the drop rates as a bar plus
// percentages, how many pulls you can afford, and a Summon button.
// Drop rates come straight from BANNERS weights (src/lib/banners.ts), which
// mirror the server's functions/src/lib/banners.ts.

import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { BANNER_DOOR, DOORS } from './summonArt';
import type { Banner, BannerId, CurrencyType, Rarity } from '../../lib/banners';
import { RARITY_CRYSTAL_COLORS } from './rarityColors';
import { GameIcon } from '../common/GameIcon';
import { EC, FONT } from '../../theme/ember';

type Props = {
  banner: Banner;
  canAfford: boolean;
  onPress: () => void;
  isPulling: boolean;
  /** How many pulls the wallet covers; omitted = don't show. */
  affordCount?: number;
};

const CURRENCY_ICON: Record<CurrencyType, 'coin' | 'shard' | 'key' | 'dust'> = {
  coins: 'coin',
  shards: 'shard',
  keys: 'key',
  dust: 'dust',
};
const CURRENCY_NAME: Record<CurrencyType, [string, string]> = {
  coins: ['Coin', 'Coins'],
  shards: ['Shard', 'Shards'],
  keys: ['Key', 'Keys'],
  dust: ['Dust', 'Dust'],
};

const BANNER_CRYSTAL: Record<BannerId, Rarity> = {
  common: 'Common',
  rare: 'Rare',
  premium: 'Legendary',
};

const RARITY_ORDER: Rarity[] = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];

export function oddsOf(banner: Banner): { rarity: Rarity; pct: number }[] {
  const total = RARITY_ORDER.reduce((sum, r) => sum + (banner.weights[r] ?? 0), 0) || 1;
  return RARITY_ORDER.filter((r) => (banner.weights[r] ?? 0) > 0).map((r) => ({
    rarity: r,
    pct: Math.round(((banner.weights[r] ?? 0) / total) * 1000) / 10,
  }));
}

export function BannerCard({ banner, canAfford, onPress, isPulling, affordCount }: Props) {
  const crystal = RARITY_CRYSTAL_COLORS[BANNER_CRYSTAL[banner.id]];
  const disabled = !canAfford || isPulling;
  const odds = oddsOf(banner);
  const [one, many] = CURRENCY_NAME[banner.currency];
  const costLabel = `${banner.cost.toLocaleString()} ${banner.cost === 1 ? one : many}`;

  return (
    <View style={[styles.card, canAfford ? styles.cardReady : styles.cardDim]}>
      <View style={styles.doorWell}>
        <ExpoImage
          source={DOORS[BANNER_DOOR[banner.id]]}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          contentPosition="center"
          accessibilityIgnoresInvertColors
        />
        <View style={[styles.doorGlow, { backgroundColor: crystal }]} />
      </View>

      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={styles.name}>{banner.name}</Text>
          {affordCount !== undefined && (
            <Text style={[styles.afford, affordCount > 0 ? styles.affordYes : styles.affordNo]}>
              {affordCount > 0 ? `You can afford ${affordCount}` : `Need ${costLabel}`}
            </Text>
          )}
        </View>
        <Text style={styles.description}>{banner.description}</Text>

        <View
          style={styles.oddsBar}
          accessibilityLabel={`Drop rates: ${odds.map((o) => `${o.rarity} ${o.pct}%`).join(', ')}`}
        >
          {odds.map((o) => (
            <View key={o.rarity} style={{ flex: o.pct, backgroundColor: RARITY_CRYSTAL_COLORS[o.rarity] }} />
          ))}
        </View>
        <Text style={styles.oddsText}>{odds.map((o) => `${o.rarity} ${o.pct}%`).join(' · ')}</Text>

        <Pressable
          onPress={onPress}
          disabled={disabled}
          style={({ pressed }) => [
            styles.button,
            canAfford ? styles.buttonReady : styles.buttonOff,
            pressed && !disabled && styles.pressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel={`Summon for ${costLabel}`}
          accessibilityState={{ disabled }}
        >
          {isPulling ? (
            <ActivityIndicator color="#1a1206" />
          ) : (
            <>
              <Text style={[styles.buttonText, !canAfford && styles.buttonTextOff]}>Summon ·</Text>
              <GameIcon name={CURRENCY_ICON[banner.currency]} size={15} />
              <Text style={[styles.buttonText, !canAfford && styles.buttonTextOff]}>
                {banner.cost.toLocaleString()}
              </Text>
            </>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(14,12,18,0.88)',
    borderWidth: 1,
  },
  cardReady: { borderColor: EC.goldRim },
  cardDim: { borderColor: EC.panelLine },
  // Brad's summon door art fills the left panel (Dec 2026).
  doorWell: {
    width: 96,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#0f0d12',
    borderWidth: 1,
    borderColor: '#2a2430',
  },
  doorGlow: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 3,
    opacity: 0.9,
  },
  body: { flex: 1, minWidth: 0, gap: 6 },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 },
  name: { color: EC.ink, fontFamily: FONT.displayHeavy, fontSize: 15, flexShrink: 1 },
  afford: { fontSize: 11, fontWeight: '600' },
  affordYes: { color: '#bfeac6' },
  affordNo: { color: '#e8a090' },
  description: { color: EC.inkMuted, fontSize: 12, lineHeight: 17 },
  oddsBar: { flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden', gap: 1 },
  oddsText: { color: '#a39e94', fontSize: 10.5 },
  button: {
    marginTop: 4,
    height: 42,
    borderRadius: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
  },
  buttonReady: { backgroundColor: EC.gold, borderColor: '#fff0c4' },
  buttonOff: { backgroundColor: '#1a1720', borderColor: EC.panelLine },
  buttonText: { color: '#1a1206', fontFamily: FONT.displayHeavy, fontSize: 13, letterSpacing: 0.6 },
  buttonTextOff: { color: '#6a6458' },
  pressed: { opacity: 0.85 },
});
