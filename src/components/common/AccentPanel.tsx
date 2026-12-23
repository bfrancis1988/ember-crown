// src/components/common/AccentPanel.tsx
// Release 1.3.2 — shared "dark-fantasy" panel treatment. ONE place owns the
// look so a later app-wide rollout (home / settings / profile / etc.) is a
// single-component change. Behind arbitrary children it renders:
//   - a deep, low-contrast vertical gradient fill, lightly tinted with the
//     accent toward the top (a faint "light source"), so text stays legible
//   - a richer accent border PLUS a faint inner highlight ring — double-border
//     depth instead of a thin flat stripe
//   - a soft accent-colored glow so the card lifts off the near-black backdrop
//
// Gradient uses react-native-svg (already in the dev client — NO new native
// dependency, hot-reloads). Colored glow: a true colored shadow on iOS;
// Android can't render colored shadows, so it gets an elevation lift and the
// accent border / gradient tint carry the hue there.
//
// AccentPanel invents NO colors. Callers pass `accent` from the existing source
// of truth for that surface (rarity / faction / tier).

import React, { useId } from 'react';
import {
  Platform,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { withAlpha } from '../../lib/colors';

type Props = {
  /** Accent hue — pass from FACTIONS / RARITY_CRYSTAL_COLORS / TIER_COLORS. */
  accent: string;
  /** Corner radius for the gradient clip + both borders. */
  radius?: number;
  /** Outer wrapper style — width / height / margins. NOT padding. */
  style?: StyleProp<ViewStyle>;
  /** Inner content container — put padding / minHeight / justifyContent here. */
  contentStyle?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
};

// Deep panel darks the accent tint sits over. Low-contrast so foreground text
// stays high-contrast and legible (readability is non-negotiable).
const FILL_TOP = '#1b1b22';
const FILL_BOTTOM = '#0c0c10';

export function AccentPanel({
  accent,
  radius = 14,
  style,
  contentStyle,
  children,
}: Props) {
  // useId() strings contain colons; strip them so the SVG url(#id) ref is clean.
  const uid = useId().replace(/:/g, '');
  const baseId = `acc-base-${uid}`;
  const tintId = `acc-tint-${uid}`;

  return (
    // Outer wrapper owns the glow. NO overflow:hidden here — on iOS that would
    // clip the shadow. The inner clip view does the rounded-corner clipping.
    <View
      style={[styles.glow, { borderRadius: radius, shadowColor: accent }, style]}
    >
      <View
        style={[
          styles.clip,
          { borderRadius: radius, borderColor: withAlpha(accent, 0.85) },
        ]}
      >
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id={baseId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={FILL_TOP} />
              <Stop offset="1" stopColor={FILL_BOTTOM} />
            </LinearGradient>
            <LinearGradient id={tintId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={accent} stopOpacity={0.18} />
              <Stop offset="0.55" stopColor={accent} stopOpacity={0.04} />
              <Stop offset="1" stopColor={accent} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${baseId})`} />
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${tintId})`} />
        </Svg>

        {/* Faint inner highlight ring, inset just past the accent border → the
            "double border" depth. */}
        <View
          pointerEvents="none"
          style={[styles.innerRing, { borderRadius: Math.max(0, radius - 1.5) }]}
        />

        <View style={[styles.content, contentStyle]}>{children}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  glow: {
    ...Platform.select({
      ios: {
        shadowOpacity: 0.45,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 0 },
      },
      android: {
        // Android can't tint a shadow; elevation gives the lift, the accent
        // border + gradient carry the hue.
        elevation: 8,
      },
      default: {},
    }),
  },
  clip: {
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  innerRing: {
    position: 'absolute',
    top: 1.5,
    left: 1.5,
    right: 1.5,
    bottom: 1.5,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  content: {
    flex: 1,
  },
});
