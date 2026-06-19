// src/components/summon/BannerCard.tsx
// Tappable card-shaped tile for one banner. 1.3.2: dark-fantasy treatment via
// the shared <AccentPanel> (SVG gradient fill + double border + accent glow).
// Accent is keyed off RARITY using the existing RARITY_CRYSTAL_COLORS so the
// three banners read as ascending tiers — Common (silver) → Rare (blue) →
// Premium (legendary gold, the richest end of the palette).

import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { Banner, BannerId, CurrencyType, Rarity } from '../../lib/banners';
import { RARITY_CRYSTAL_COLORS } from './rarityColors';
import { AccentPanel } from '../common/AccentPanel';

type Props = {
  banner: Banner;
  canAfford: boolean;
  onPress: () => void;
  isPulling: boolean;
};

const CURRENCY_GLYPH: Record<CurrencyType, string> = {
  coins: '🪙',
  shards: '💎',
  keys: '🗝️',
  dust: '✨',
};

// Each banner accents by the rarity tier it evokes. Premium uses Epic purple:
// gold is already heavy across the app (currency, Vanguard, Solo), so purple
// makes Premium read as the distinctly "special" tier rather than blending in.
const BANNER_ACCENT_RARITY: Record<BannerId, Rarity> = {
  common: 'Common',
  rare: 'Rare',
  premium: 'Epic',
};

const CARD_RADIUS = 16;

export function BannerCard({ banner, canAfford, onPress, isPulling }: Props) {
  const accent = RARITY_CRYSTAL_COLORS[BANNER_ACCENT_RARITY[banner.id]];
  const disabled = !canAfford || isPulling;

  return (
    <Pressable
      style={({ pressed }) => [
        styles.pressable,
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
      ]}
      onPress={onPress}
      disabled={disabled}
    >
      <AccentPanel accent={accent} radius={CARD_RADIUS} style={styles.panel} contentStyle={styles.content}>
        <Text style={[styles.name, { color: accent }]}>{banner.name}</Text>
        <Text style={styles.description}>{banner.description}</Text>

        <View style={styles.costBlock}>
          <Text style={[styles.costText, !canAfford && styles.costTextInsufficient]}>
            {banner.cost} {CURRENCY_GLYPH[banner.currency]} per pull
          </Text>
        </View>
      </AccentPanel>

      {isPulling && (
        <View style={styles.pullingOverlay}>
          <ActivityIndicator color="#fff" size="large" />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: { width: '100%' },
  panel: { width: '100%' },
  content: {
    minHeight: 150,
    paddingHorizontal: 18,
    paddingVertical: 16,
    justifyContent: 'space-between',
  },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.9 },
  name: { fontSize: 22, fontWeight: '800', letterSpacing: 0.5 },
  description: { color: '#cfcfcf', fontSize: 13, lineHeight: 18 },
  costBlock: { alignSelf: 'flex-start' },
  costText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  costTextInsufficient: { color: '#e87878' },
  pullingOverlay: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: CARD_RADIUS,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
