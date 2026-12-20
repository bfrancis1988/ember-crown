// src/components/match/LanePairRow.tsx
// Dec 2026 battle screen redesign (design canvas, "Option B: stacked rows"):
// one framed row per lane holding BOTH sides — the opponent's cards on top,
// a front-line divider, your cards below — with a score shield on the left
// (lane icon, opponent total, lane name, your total) and a Winning / Tied /
// Losing tag. Replaces the old six separate rows (3 opponent + 3 yours).
//
// The two card strips are LaneRow in variant="strip", so the hand-to-lane
// animation targets (`lane:<owner>:<lane>`) and tap handling are unchanged.

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { Lane } from '../../lib/matchConstants';
import { GameIcon } from '../common/GameIcon';
import { EC, FONT } from '../../theme/ember';

type Props = {
  lane: Lane;
  foeTotal: number;
  myTotal: number;
  foeDebuffed: boolean;
  myDebuffed: boolean;
  foeCommander: boolean;
  myCommander: boolean;
  /** A selected card can be played on your side of this lane. */
  highlight: boolean;
  /** Your selected unit's best lane (optimal-lane bonus). */
  optimal: boolean;
  foeStrip: React.ReactNode;
  myStrip: React.ReactNode;
};

const LANE_ICON: Record<Lane, 'melee' | 'ranged' | 'siege'> = {
  Melee: 'melee',
  Ranged: 'ranged',
  Siege: 'siege',
};

function Corner({ style }: { style: object }) {
  return <View pointerEvents="none" style={[styles.corner, style]} />;
}

export function LanePairRow({
  lane,
  foeTotal,
  myTotal,
  foeDebuffed,
  myDebuffed,
  foeCommander,
  myCommander,
  highlight,
  optimal,
  foeStrip,
  myStrip,
}: Props) {
  const status =
    myTotal > foeTotal ? 'WINNING' : myTotal < foeTotal ? 'LOSING' : 'TIED';
  const chipColor =
    status === 'WINNING' ? EC.green : status === 'LOSING' ? EC.emberSoft : '#b8b1a6';

  return (
    <View
      style={[styles.frame, highlight && styles.frameHighlight, optimal && styles.frameOptimal]}
      accessibilityLabel={`${lane} lane. Opponent ${foeTotal}, you ${myTotal}. ${status.toLowerCase()}.`}
    >
      <Corner style={styles.tl} />
      <Corner style={styles.tr} />
      <Corner style={styles.bl} />
      <Corner style={styles.br} />
      <View style={[styles.chip, { backgroundColor: chipColor }]} pointerEvents="none">
        <Text style={styles.chipText}>{status}</Text>
      </View>

      {/* Score shield */}
      <View style={styles.shield}>
        <Svg style={StyleSheet.absoluteFill} viewBox="0 0 60 100" preserveAspectRatio="none">
          <Path d="M0 0H60V80L30 100L0 80Z" fill="#2a2116" />
          <Path d="M2 2H58V79L30 97.5L2 79Z" fill="#120f0b" />
        </Svg>
        <GameIcon name={LANE_ICON[lane]} size={17} color={EC.goldDeep} />
        <Text style={[styles.total, { color: EC.emberSoft }]}>{foeTotal}</Text>
        <Text style={styles.laneName}>{lane.toUpperCase()}</Text>
        <Text style={[styles.total, { color: EC.gold }]}>{myTotal}</Text>
        <View style={styles.badgeRow}>
          {(foeDebuffed || myDebuffed) && (
            <Text style={styles.badge} accessibilityLabel="Lane cursed">
              ❄
            </Text>
          )}
          {(foeCommander || myCommander) && (
            <GameIcon name="crown" size={11} color={myCommander ? EC.gold : EC.emberSoft} />
          )}
        </View>
      </View>

      <View style={styles.strips}>
        {foeStrip}
        <View style={styles.frontLine} pointerEvents="none">
          <View style={styles.frontBar} />
          <View style={styles.diamond} />
          <View style={styles.frontBar} />
        </View>
        {myStrip}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    flexDirection: 'row',
    gap: 8,
    marginHorizontal: 8,
    marginVertical: 4,
    padding: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: EC.panelLine,
    backgroundColor: 'rgba(14,12,18,0.82)',
  },
  frameHighlight: {
    borderColor: EC.gold,
  },
  frameOptimal: {
    shadowColor: EC.gold,
    shadowOpacity: 0.55,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
    elevation: 6,
  },
  corner: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderColor: EC.goldTrim,
  },
  tl: { left: 3, top: 3, borderLeftWidth: 1.5, borderTopWidth: 1.5 },
  tr: { right: 3, top: 3, borderRightWidth: 1.5, borderTopWidth: 1.5 },
  bl: { left: 3, bottom: 3, borderLeftWidth: 1.5, borderBottomWidth: 1.5 },
  br: { right: 3, bottom: 3, borderRightWidth: 1.5, borderBottomWidth: 1.5 },
  chip: {
    position: 'absolute',
    right: 14,
    top: -1,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
    zIndex: 2,
  },
  chipText: { color: '#0c0a08', fontSize: 9.5, fontWeight: '700', letterSpacing: 0.8 },
  shield: {
    width: 60,
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 18,
    gap: 1,
  },
  total: { fontFamily: FONT.displayHeavy, fontSize: 18, lineHeight: 22 },
  laneName: {
    color: '#a89c84',
    fontFamily: FONT.display,
    fontSize: 8.5,
    letterSpacing: 1.2,
  },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2, minHeight: 12 },
  badge: { fontSize: 10, color: '#9ad0ff' },
  strips: { flex: 1, minWidth: 0 },
  frontLine: { height: 9, flexDirection: 'row', alignItems: 'center', gap: 6 },
  frontBar: { flex: 1, height: 1, backgroundColor: '#4a3d2a' },
  diamond: { width: 6, height: 6, transform: [{ rotate: '45deg' }], backgroundColor: EC.goldTrim },
});
