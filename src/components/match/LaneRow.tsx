// src/components/match/LaneRow.tsx
// One horizontal row representing a single lane on one side of the board.
// Used 6 times by the match screen (3 opponent + 3 player).
//
// The parent computes laneTotal, isDebuffed, isCommanderActive, and isTappable
// from the live session — this component is purely presentational.

import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Reanimated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { MatchCard } from './MatchCard';
import { useMatchOverlay } from './overlay/MatchOverlay';
import type { CardLibraryEntry } from '../../types/card';
import type { LiveBoardState } from '../../types/board';
import type { Side } from '../../types/match';
import type { Lane } from '../../lib/matchConstants';

type Props = {
  lane: Lane;
  owner: Side;
  viewerSide: Side;
  cards: LiveBoardState[];
  cardLibraryMap: Map<string, CardLibraryEntry>;
  factionColorMap: Map<string, string>;
  laneTotal: number;
  isDebuffed: boolean;
  isCommanderActive: boolean;
  isTappable: boolean;
  // Update 1: true when a Unit is selected in hand and this lane is its
  // optimal_lane on the viewer's side. Adds an additive green glow so
  // the tappable gold border still reads when both are true.
  isOptimalForSelected: boolean;
  // Release 1.1.0: lane cards mid-flight from a hand-to-lane animation. Their
  // slot is skipped until the overlay ghost lands.
  suppressedIds: ReadonlySet<string>;
  // Release 1.1.0: per-instance powerDeltas seq, forwarded to each MatchCard
  // to trigger its power-change scale pulse.
  powerSeq: ReadonlyMap<string, number>;
  onTapLane: () => void;
  /** Dec 2026 redesign: 'strip' = cards only, inside a LanePairRow that draws
   *  the lane frame, totals and badges. 'row' = the original full row. */
  variant?: 'row' | 'strip';
};

const FALLBACK_FACTION_COLOR = '#555';

// Lane badges with self-managed entry/exit. PulsingDebuffBadge layers a
// continuous pulse on the entrance opacity (Animated.multiply); CommanderBadge
// is fade-only — informational, intentionally calmer than the debuff badge.
// Both stay mounted during exit fade so they don't pop out of existence.
//
// CommanderBadge was ported to react-native-reanimated (useSharedValue +
// withTiming) as the Release 1.1.0 Phase A smoke test. PulsingDebuffBadge
// still uses the RN Animated API — behaviour of both is identical.
function PulsingDebuffBadge({ visible }: { visible: boolean }) {
  const [shouldRender, setShouldRender] = useState(visible);
  const opacity = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (visible) {
      setShouldRender(true);
      opacity.setValue(0);
      Animated.timing(opacity, { toValue: 1, duration: 200, useNativeDriver: true }).start();
    } else if (shouldRender) {
      Animated.timing(opacity, { toValue: 0, duration: 150, useNativeDriver: true }).start(
        ({ finished }) => {
          if (finished) setShouldRender(false);
        }
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  useEffect(() => {
    if (!shouldRender) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.6, duration: 750, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1.0, duration: 750, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [shouldRender, pulse]);

  if (!shouldRender) return null;

  return (
    <Animated.Text style={[styles.badge, { opacity: Animated.multiply(opacity, pulse) }]}>
      ❄
    </Animated.Text>
  );
}

function CommanderBadge({ visible }: { visible: boolean }) {
  const [shouldRender, setShouldRender] = useState(visible);
  const opacity = useSharedValue(visible ? 1 : 0);

  useEffect(() => {
    if (visible) {
      setShouldRender(true);
      opacity.value = 0;
      opacity.value = withTiming(1, { duration: 200 });
    } else if (shouldRender) {
      opacity.value = withTiming(0, { duration: 150 }, (finished) => {
        if (finished) runOnJS(setShouldRender)(false);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  if (!shouldRender) return null;

  return <Reanimated.Text style={[styles.badge, animatedStyle]}>🛡</Reanimated.Text>;
}

export function LaneRow({
  lane,
  owner,
  viewerSide,
  cards,
  cardLibraryMap,
  factionColorMap,
  laneTotal,
  isDebuffed,
  isCommanderActive,
  isTappable,
  isOptimalForSelected,
  suppressedIds,
  powerSeq,
  onTapLane,
  variant = 'row',
}: Props) {
  const isStrip = variant === 'strip';
  const { registerNode } = useMatchOverlay();
  // Registry key for the hand-to-lane ghost target — the lane's row container.
  const laneKey = `lane:${owner}:${lane}`;
  const isOpponent = owner !== viewerSide;
  const totalColor = isCommanderActive
    ? '#5cd35c'
    : isDebuffed
      ? '#e05a5a'
      : '#f5e7c2';

  const containerStyle = isStrip
    ? [styles.strip, isTappable && styles.stripTappable]
    : [
        styles.row,
        isOpponent ? styles.rowOpponent : styles.rowPlayer,
        isTappable && styles.rowTappable,
        // rowOptimal uses shadow only — additive, so it stacks with rowTappable's
        // gold border instead of overriding it.
        isOptimalForSelected && styles.rowOptimal,
      ];

  const Inner = (
    <>
      {!isStrip && (
      <View style={styles.labelCol}>
        <Text style={styles.laneLabel}>{lane.toUpperCase()}</Text>
        <Text style={[styles.laneTotal, { color: totalColor }]}>{laneTotal}</Text>
        <View style={styles.badges}>
          <CommanderBadge visible={isCommanderActive} />
          <PulsingDebuffBadge visible={isDebuffed} />
        </View>
      </View>
      )}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.cardsRow}
      >
        {cards.length === 0 ? (
          <Text style={[styles.empty, isStrip && styles.emptyStrip]}>
            {isTappable ? 'Tap to play here' : isStrip ? '' : 'Empty'}
          </Text>
        ) : (
          cards.map((c) => {
            const entry = cardLibraryMap.get(c.card_id);
            if (!entry) return null;
            // Mid-flight: the overlay ghost stands in until it lands.
            if (suppressedIds.has(c.instance_id)) return null;
            const color = factionColorMap.get(entry.faction) ?? FALLBACK_FACTION_COLOR;
            return (
              <View
                key={c.instance_id}
                ref={(node) => registerNode(`card:${c.instance_id}`, node)}
                style={isStrip ? styles.cardWrapStrip : styles.cardWrap}
              >
                <MatchCard
                  card={c}
                  cardLibraryEntry={entry}
                  factionColor={color}
                  tone={isOpponent ? 'foe' : 'mine'}
                  powerChangeSeq={powerSeq.get(c.instance_id)}
                />
              </View>
            );
          })
        )}
      </ScrollView>
    </>
  );

  if (isTappable) {
    return (
      <Pressable
        ref={(node) => registerNode(laneKey, node)}
        onPress={onTapLane}
        style={({ pressed }) => [...containerStyle, pressed && styles.rowPressed]}
      >
        {Inner}
      </Pressable>
    );
  }
  return (
    <View ref={(node) => registerNode(laneKey, node)} style={containerStyle}>
      {Inner}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 8,
    marginVertical: 3,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    minHeight: 86,
  },
  rowOpponent: {
    backgroundColor: '#161616',
    borderColor: '#1f1f1f',
  },
  rowPlayer: {
    backgroundColor: '#1c1c1c',
    borderColor: '#262626',
  },
  rowTappable: {
    borderColor: '#f5c84a',
    backgroundColor: '#241d0d',
  },
  // Subtle green glow that signals "this is the selected card's optimal lane".
  // Shadow-only (no border change) so it coexists with rowTappable's gold
  // border when both are true — and doesn't shift layout when toggled.
  rowOptimal: {
    shadowColor: '#5cd35c',
    shadowOpacity: 0.55,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 0 },
    elevation: 3,
  },
  rowPressed: {
    opacity: 0.7,
  },
  labelCol: {
    width: 64,
    alignItems: 'flex-start',
  },
  laneLabel: {
    color: '#777',
    fontSize: 10,
    letterSpacing: 1,
    fontWeight: '700',
  },
  laneTotal: {
    fontSize: 22,
    fontWeight: '800',
    marginTop: 2,
  },
  badges: {
    flexDirection: 'row',
    marginTop: 2,
  },
  badge: {
    fontSize: 12,
    marginRight: 4,
  },
  cardsRow: {
    paddingRight: 8,
    alignItems: 'center',
    gap: 6,
  },
  cardWrap: {
    width: 56,
  },
  // Strip variant (inside LanePairRow).
  strip: {
    flex: 1,
    minHeight: 72,
    justifyContent: 'center',
    borderRadius: 6,
    paddingVertical: 2,
  },
  stripTappable: {
    backgroundColor: 'rgba(240,196,106,0.10)',
  },
  cardWrapStrip: {
    width: 50,
  },
  emptyStrip: {
    color: '#c9b48a',
    fontStyle: 'normal',
    fontWeight: '600',
  },
  empty: {
    color: '#444',
    fontSize: 11,
    fontStyle: 'italic',
    paddingHorizontal: 8,
  },
});
