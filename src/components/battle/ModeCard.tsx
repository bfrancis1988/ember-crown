// src/components/battle/ModeCard.tsx
// Release 1.4.1: one game mode on the Battle tab. Art fills the right side and
// fades into a dark panel on the left, where the title, details and button sit.
// The whole card is tappable; the button is the visual cue.

import React, { useId } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { GameIcon, type GameIconName } from '../common/GameIcon';
import { withAlpha } from '../../lib/colors';
import { EC, FONT } from '../../theme/ember';
import { BATTLE_ART, type BattleArtKey } from './battleArt';

type Props = {
  art: BattleArtKey;
  icon: GameIconName;
  accent: string;
  /** Small line above the title, e.g. "VANGUARD KINGDOMS". */
  kicker?: string;
  title: string;
  subtitle: string;
  /** Optional progress bar, 0 to 1. */
  progress?: number;
  cta?: string;
  /** ember = the main fight button, gold = everything else. */
  tone?: 'ember' | 'gold';
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  /** Dimmed art, a lock, and no button. The subtitle says how to unlock. */
  locked?: boolean;
};

const BASE = '#0e0c12';

export function ModeCard({
  art,
  icon,
  accent,
  kicker,
  title,
  subtitle,
  progress,
  cta,
  tone = 'gold',
  onPress,
  disabled = false,
  loading = false,
  locked = false,
}: Props) {
  // useId() strings contain colons; strip them so the SVG url(#id) ref is clean.
  const uid = useId().replace(/:/g, '');
  const ember = tone === 'ember';
  const ctaColor = ember ? '#fff3ec' : '#1a1206';
  const off = disabled || loading || locked;

  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      style={({ pressed }) => [
        styles.card,
        { borderColor: withAlpha(accent, locked ? 0.35 : 0.8), shadowColor: accent },
        pressed && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${locked ? 'Locked. ' : ''}${subtitle}${cta ? ` ${cta}` : ''}`}
      accessibilityState={{ disabled: off, busy: loading }}
    >
      <View style={styles.clip}>
        <ExpoImage
          source={BATTLE_ART[art]}
          style={[styles.art, locked && styles.artLocked]}
          contentFit="cover"
          contentPosition="center"
          accessibilityIgnoresInvertColors
        />
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <LinearGradient id={`side-${uid}`} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={BASE} stopOpacity={1} />
              <Stop offset="0.36" stopColor={BASE} stopOpacity={1} />
              <Stop offset="0.62" stopColor={BASE} stopOpacity={0.5} />
              <Stop offset="1" stopColor={BASE} stopOpacity={0} />
            </LinearGradient>
            <LinearGradient id={`foot-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0.55" stopColor={BASE} stopOpacity={0} />
              <Stop offset="1" stopColor={BASE} stopOpacity={0.75} />
            </LinearGradient>
            <LinearGradient id={`tint-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={accent} stopOpacity={0.3} />
              <Stop offset="0.5" stopColor={accent} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#side-${uid})`} />
          <Rect width="100%" height="100%" fill={`url(#foot-${uid})`} />
          <Rect width="100%" height="100%" fill={`url(#tint-${uid})`} />
        </Svg>
        <View style={styles.innerRing} pointerEvents="none" />

        <View style={styles.body}>
          {kicker ? (
            <Text style={styles.kicker} numberOfLines={1}>
              {kicker.toUpperCase()}
            </Text>
          ) : null}
          <View style={styles.titleRow}>
            <GameIcon
              name={locked ? 'lock' : icon}
              size={20}
              color={locked ? EC.inkFaint : EC.gold}
              strokeWidth={2}
            />
            <Text style={[styles.title, locked && styles.titleLocked]} numberOfLines={1} adjustsFontSizeToFit>
              {title}
            </Text>
          </View>
          <Text style={styles.subtitle} numberOfLines={3}>
            {subtitle}
          </Text>
          {progress !== undefined && (
            <View style={styles.track}>
              <View
                style={[styles.fill, { width: `${Math.min(1, Math.max(0, progress)) * 100}%` }]}
              />
            </View>
          )}
          {cta && !locked ? (
          <View style={[styles.cta, ember ? styles.ctaEmber : styles.ctaGold]}>
            {loading ? (
              <ActivityIndicator color={ctaColor} size="small" />
            ) : (
              <Text style={[styles.ctaText, { color: ctaColor }]} numberOfLines={1}>
                {cta}
              </Text>
            )}
          </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: 1.5,
    backgroundColor: BASE,
    shadowOpacity: 0.45,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
    elevation: 8,
  },
  pressed: { opacity: 0.88, transform: [{ scale: 0.99 }] },
  clip: { borderRadius: 12, overflow: 'hidden' },
  art: { position: 'absolute', top: 0, bottom: 0, right: 0, width: '68%' },
  artLocked: { opacity: 0.38 },
  titleLocked: { color: EC.inkMuted },
  innerRing: {
    position: 'absolute',
    top: 3,
    left: 3,
    right: 3,
    bottom: 3,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(240,196,106,0.22)',
  },
  body: { minHeight: 172, padding: 16, justifyContent: 'flex-end', gap: 6 },
  kicker: { color: EC.goldDeep, fontSize: 10.5, fontWeight: '800', letterSpacing: 1.5 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: {
    flexShrink: 1,
    color: EC.ink,
    fontFamily: FONT.displayHeavy,
    fontSize: 22,
    textShadowColor: 'rgba(0,0,0,0.9)',
    textShadowRadius: 6,
    textShadowOffset: { width: 0, height: 1 },
  },
  subtitle: {
    maxWidth: '62%',
    color: EC.inkSoft,
    fontSize: 13,
    lineHeight: 18,
    textShadowColor: 'rgba(0,0,0,0.9)',
    textShadowRadius: 4,
    textShadowOffset: { width: 0, height: 1 },
  },
  track: {
    width: '58%',
    height: 7,
    borderRadius: 4,
    backgroundColor: EC.bar,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: 4, backgroundColor: EC.gold },
  cta: {
    marginTop: 6,
    alignSelf: 'flex-start',
    minWidth: 156,
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaEmber: { backgroundColor: EC.emberDeep, borderColor: EC.emberRim },
  ctaGold: { backgroundColor: EC.gold, borderColor: '#fff0c4' },
  ctaText: { fontFamily: FONT.displayHeavy, fontSize: 14, letterSpacing: 0.8 },
});
