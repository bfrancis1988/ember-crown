// Release 1.4.0 — Events screen. Bonuses pay automatically; there is nothing
// to claim.
//
// Release 1.4.1 (Brad, Dec 23, 2026): four daily goals with a new set every 6
// hours and one ad reset a day, all four weekly events at once, and a Season
// Marks reward track. Restyled to match the Battle tab.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../../src/lib/firebase';
import { AD_OUTCOME_COPY, showRewardedAd } from '../../src/lib/admob';
import { Analytics } from '../../src/lib/analytics';
import { formatCountdown } from '../../src/lib/quests';
import { SEASON_TRACK, SEASON_WEEKS } from '../../src/lib/seasonTrack';
import { useEventProgress } from '../../src/hooks/useEventProgress';
import { EventProgressBar } from '../../src/components/events/EventProgressBar';
import { BATTLE_ART } from '../../src/components/battle/battleArt';
import { ScreenHeader } from '../../src/components/common/ScreenHeader';
import { RewardChips } from '../../src/components/common/RewardChips';
import { GameIcon, type GameIconName } from '../../src/components/common/GameIcon';
import { EC, FONT } from '../../src/theme/ember';
import type { EventMetric, EventProgress, EventSlot } from '../../src/types/events';
import type { InitializeNewMatchResult } from '../../src/types/matchActions';

const METRIC_ICON: Record<EventMetric, GameIconName> = {
  wins: 'battle',
  wins_featured_faction: 'guild',
  lane_melee: 'melee',
  lane_ranged: 'ranged',
  lane_siege: 'siege',
  lane_each: 'campaign',
  spells: 'spell',
  commander_uses: 'crown',
  summons: 'forge',
  boss_wins: 'skull',
};

export default function EventsScreen() {
  const router = useRouter();
  const { progress, eventsOn, isLoading, error, refresh } = useEventProgress();
  const [isStartingBoss, setIsStartingBoss] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  // The ad was watched but the reset failed, so the next try skips the ad.
  const [resetCredit, setResetCredit] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);

  // When a set runs out with the screen open, fetch the next one. Once per set.
  const resetsAt = progress?.daily_resets_at_ms ?? 0;
  const syncedFor = useRef(0);
  useEffect(() => {
    if (resetsAt > 0 && now > resetsAt && syncedFor.current !== resetsAt) {
      syncedFor.current = resetsAt;
      void refresh();
    }
  }, [now, resetsAt, refresh]);

  async function handleFightBoss() {
    if (isStartingBoss) return;
    setIsStartingBoss(true);
    try {
      const fn = httpsCallable<{ mode: 'event_boss' }, InitializeNewMatchResult>(
        functions,
        'initializeNewMatch',
      );
      const result = await fn({ mode: 'event_boss' });
      router.push(`/match/${result.data.match_id}`);
    } catch (err) {
      Alert.alert('Could not start the boss fight', err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsStartingBoss(false);
    }
  }

  const runReset = useCallback(async () => {
    setIsResetting(true);
    try {
      if (!resetCredit) {
        const outcome = await showRewardedAd('event_reset');
        if (outcome !== 'earned') {
          Alert.alert('Goals not reset', AD_OUTCOME_COPY[outcome]);
          return;
        }
        setResetCredit(true);
      }
      await httpsCallable<Record<string, never>, { success: true }>(functions, 'resetDailyEvents')({});
      setResetCredit(false);
      void Analytics.adReward('event_reset');
    } catch {
      Alert.alert("The reset didn't go through", 'Your ad still counts. Please try again in a moment.');
    } finally {
      setIsResetting(false);
    }
  }, [resetCredit]);

  function handleReset(openGoals: number) {
    if (isResetting) return;
    if (resetCredit || openGoals === 0) {
      void runReset();
      return;
    }
    Alert.alert(
      'Reset your daily goals?',
      `Watch a short ad for four new goals now. You lose progress on the ${openGoals} you haven't finished.`,
      [
        { text: 'Keep them', style: 'cancel' },
        { text: 'Watch ad', onPress: () => void runReset() },
      ],
    );
  }

  if ((isLoading && !progress) || !progress || !eventsOn) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScreenHeader title="Events" onBack={() => router.back()} />
        <View style={styles.center}>
          {isLoading ? (
            <ActivityIndicator color={EC.gold} />
          ) : (
            <>
              <Text style={styles.emptyTitle}>No events running right now</Text>
              {error && <Text style={styles.emptyBody}>{error}</Text>}
              <Pressable
                style={({ pressed }) => [styles.goldButton, pressed && styles.pressed]}
                onPress={refresh}
                accessibilityRole="button"
              >
                <Text style={styles.goldButtonText}>Check again</Text>
              </Pressable>
            </>
          )}
        </View>
      </SafeAreaView>
    );
  }

  const special = progress.special_event;
  const multiplier = special?.daily_bonus_multiplier ?? 1;
  const openGoals = progress.dailies.filter((d) => !d.done).length;
  const today = progress.daily_key.split('/')[0];
  const resetUsed = today !== '' && progress.daily_ad_reset_day === today;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader title="Events" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {special && (
          <View style={styles.hero}>
            <ExpoImage
              source={BATTLE_ART.events}
              style={styles.heroArt}
              contentFit="cover"
              accessibilityIgnoresInvertColors
            />
            <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
              <Defs>
                <LinearGradient id="event-hero" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor="#1c0c08" stopOpacity={1} />
                  <Stop offset="0.4" stopColor="#1c0c08" stopOpacity={0.92} />
                  <Stop offset="1" stopColor="#1c0c08" stopOpacity={0} />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill="url(#event-hero)" />
            </Svg>
            <Text style={styles.heroKicker}>LIVE NOW</Text>
            <Text style={styles.heroTitle}>{special.name}</Text>
            <Text style={styles.heroBlurb}>{special.blurb}</Text>
          </View>
        )}

        <SeasonPanel progress={progress} />

        {progress.dailies.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Daily goals</Text>
              {resetsAt > 0 && (
                <Text style={styles.sectionNote}>
                  {resetsAt > now ? `New set in ${formatCountdown(resetsAt - now)}` : 'New set arriving…'}
                </Text>
              )}
            </View>
            {progress.dailies.map((slot) => (
              <GoalRow key={slot.event_id} slot={slot} multiplier={multiplier} />
            ))}
            <Pressable
              onPress={() => handleReset(openGoals)}
              disabled={resetUsed || isResetting}
              style={({ pressed }) => [
                styles.outlineButton,
                resetUsed && styles.outlineOff,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityState={{ disabled: resetUsed || isResetting, busy: isResetting }}
            >
              {isResetting ? (
                <ActivityIndicator color={EC.gold} size="small" />
              ) : (
                <Text style={[styles.outlineText, resetUsed && styles.outlineTextOff]}>
                  {resetUsed
                    ? "Today's ad reset is used"
                    : resetCredit
                      ? 'Get your new goals'
                      : '▶ Watch Ad: 4 New Goals'}
                </Text>
              )}
            </Pressable>
            {!resetUsed && <Text style={styles.hint}>One ad reset a day.</Text>}
          </View>
        )}

        {progress.weeklies.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Weekly events</Text>
              <Text style={styles.sectionNote}>Ends Sunday night</Text>
            </View>
            {progress.weeklies.map((slot) => (
              <GoalRow key={slot.event_id} slot={slot} multiplier={1}>
                {slot.boss && !slot.done && (
                  <Pressable
                    style={({ pressed }) => [styles.emberButton, pressed && styles.pressed]}
                    onPress={handleFightBoss}
                    disabled={isStartingBoss}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: isStartingBoss, busy: isStartingBoss }}
                  >
                    {isStartingBoss ? (
                      <ActivityIndicator color="#fff3ec" size="small" />
                    ) : (
                      <Text style={styles.emberText} numberOfLines={1} adjustsFontSizeToFit>
                        {`Fight ${slot.boss.name}`}
                      </Text>
                    )}
                  </Pressable>
                )}
              </GoalRow>
            ))}
          </View>
        )}

        {progress.recent_rewards.length > 0 && (
          <View style={styles.panel}>
            <Text style={styles.sectionTitle}>Recent rewards</Text>
            {progress.recent_rewards.map((r) => (
              <View key={`${r.event_id}-${r.at_ms}`} style={styles.rewardRow}>
                <Text style={styles.rewardName} numberOfLines={1}>
                  {r.name}
                </Text>
                <RewardChips coins={r.coins} shards={r.shards} keys={r.keys} marks={r.marks} size={13} />
              </View>
            ))}
          </View>
        )}

        <Text style={styles.footnote}>
          Rewards are added as soon as a goal is met. Times follow your phone&apos;s time zone.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── Season Marks track ──────────────────────────────────────────────────

function SeasonPanel({ progress }: { progress: EventProgress }) {
  const goal = SEASON_TRACK[SEASON_TRACK.length - 1].marks;
  const nextTier = SEASON_TRACK[progress.season_tiers_paid];
  return (
    <View style={[styles.panel, styles.seasonPanel]}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Season rewards</Text>
        <Text style={styles.sectionNote}>{`Week ${progress.season_week} of ${SEASON_WEEKS}`}</Text>
      </View>
      <View style={styles.markRow}>
        <GameIcon name="mark" size={22} />
        <Text style={styles.markCount}>{`${progress.season_marks} / ${goal}`}</Text>
        <Text style={styles.markLabel}>Season Marks</Text>
      </View>

      <View style={styles.tierRow}>
        {SEASON_TRACK.map((tier, i) => {
          const paid = i < progress.season_tiers_paid;
          const from = i === 0 ? 0 : SEASON_TRACK[i - 1].marks;
          const fill = Math.min(1, Math.max(0, (progress.season_marks - from) / (tier.marks - from)));
          const isChest = i === SEASON_TRACK.length - 1;
          return (
            <View key={tier.marks} style={styles.tier}>
              <View style={styles.tierTrack}>
                <View style={[styles.tierFill, { width: `${fill * 100}%` }]} />
              </View>
              <View style={[styles.tierGem, isChest && styles.tierChest, paid && styles.tierPaid]}>
                <GameIcon
                  name={
                    paid ? 'check' : isChest ? 'crown' : tier.reward.shards > 0 ? 'shard' : 'coin'
                  }
                  size={18}
                  color={paid ? EC.green : EC.gold}
                  strokeWidth={2.4}
                />
              </View>
              <Text style={styles.tierMarks}>{tier.marks}</Text>
            </View>
          );
        })}
      </View>

      {nextTier ? (
        <View style={styles.nextRow}>
          <Text style={styles.nextLabel}>
            {`Next at ${nextTier.marks}:`}
          </Text>
          <RewardChips {...nextTier.reward} />
        </View>
      ) : (
        <Text style={styles.doneText}>Season chest and badge earned. New season soon.</Text>
      )}
      <Text style={styles.hint}>
        {`Badges: ${progress.badges}${progress.title ? `  ·  Title: ${progress.title}` : ''}`}
      </Text>
    </View>
  );
}

// ─── One goal ────────────────────────────────────────────────────────────

function GoalRow({
  slot,
  multiplier,
  children,
}: {
  slot: EventSlot;
  multiplier: number;
  children?: React.ReactNode;
}) {
  const color = slot.done ? EC.green : slot.boss ? EC.emberSoft : EC.gold;
  return (
    <View style={[styles.panel, slot.done && styles.panelDone]}>
      <View style={styles.goalTop}>
        <View style={[styles.goalIcon, { borderColor: color }]}>
          <GameIcon
            name={slot.done ? 'check' : METRIC_ICON[slot.metric]}
            size={20}
            color={color}
            strokeWidth={2.2}
          />
        </View>
        <View style={styles.goalText}>
          <Text style={styles.goalName}>{slot.name}</Text>
          <Text style={styles.goalDesc}>{slot.goal_text}</Text>
        </View>
        <Text style={[styles.goalCount, slot.done && styles.doneText]}>
          {slot.done ? 'Done' : `${slot.progress}/${slot.target}`}
        </Text>
      </View>
      <EventProgressBar progress={slot.progress} target={slot.target} done={slot.done} />
      <RewardChips
        coins={slot.reward.coins * multiplier}
        shards={slot.reward.shards * multiplier}
        keys={slot.reward.keys * multiplier}
        marks={(slot.marks ?? 0) * multiplier}
      />
      {slot.boss && !slot.done && <Text style={styles.hint}>{slot.boss.blurb}</Text>}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: 'transparent' },
  scroll: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 32, gap: 18 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 12 },
  pressed: { opacity: 0.8 },
  emptyTitle: { color: EC.ink, fontFamily: FONT.display, fontSize: 17 },
  emptyBody: { color: EC.inkMuted, fontSize: 13, textAlign: 'center' },

  hero: {
    minHeight: 132,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: EC.ember,
    overflow: 'hidden',
    justifyContent: 'center',
    padding: 16,
    gap: 4,
    backgroundColor: '#1c0c08',
  },
  heroArt: { position: 'absolute', top: 0, bottom: 0, right: 0, width: '62%' },
  heroKicker: { color: EC.emberSoft, fontSize: 10.5, fontWeight: '800', letterSpacing: 1.6 },
  heroTitle: { color: '#fff3ec', fontFamily: FONT.displayHeavy, fontSize: 26 },
  heroBlurb: { maxWidth: '58%', color: '#f0cfc4', fontSize: 13, lineHeight: 18 },

  section: { gap: 10 },
  sectionHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  sectionTitle: { color: EC.goldSoft, fontFamily: FONT.displayHeavy, fontSize: 17 },
  sectionNote: { color: EC.inkMuted, fontSize: 12, fontWeight: '600' },

  panel: {
    padding: 14,
    gap: 9,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: EC.goldRim,
    backgroundColor: EC.panelSolid,
  },
  panelDone: { borderColor: '#2f5a38', backgroundColor: '#111713' },
  seasonPanel: { gap: 12, borderColor: EC.goldTrim, backgroundColor: '#1b1510' },
  markRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  markCount: { color: EC.ink, fontFamily: FONT.displayHeavy, fontSize: 18 },
  markLabel: { color: EC.inkMuted, fontSize: 12.5 },
  tierRow: { flexDirection: 'row', gap: 4 },
  tier: { flex: 1, alignItems: 'center', gap: 6 },
  tierTrack: {
    alignSelf: 'stretch',
    height: 7,
    borderRadius: 4,
    backgroundColor: EC.bar,
    overflow: 'hidden',
  },
  tierFill: { height: '100%', backgroundColor: EC.ember, borderRadius: 4 },
  tierGem: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: EC.goldRim,
    backgroundColor: EC.well,
  },
  tierChest: { borderWidth: 2, borderColor: EC.gold, backgroundColor: EC.goldBg },
  tierPaid: { borderColor: EC.green, backgroundColor: '#16241a' },
  tierMarks: { color: EC.inkMuted, fontSize: 11, fontWeight: '700' },
  nextRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  nextLabel: { color: EC.inkSoft, fontSize: 13, fontWeight: '600' },

  goalTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  goalIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: EC.well,
  },
  goalText: { flex: 1, minWidth: 0, gap: 2 },
  goalName: { color: EC.ink, fontFamily: FONT.display, fontSize: 15 },
  goalDesc: { color: EC.inkMuted, fontSize: 13, lineHeight: 18 },
  goalCount: { color: EC.inkSoft, fontSize: 14, fontWeight: '800' },
  doneText: { color: EC.green, fontSize: 13, fontWeight: '700' },
  hint: { color: EC.inkMuted, fontSize: 12, lineHeight: 17 },

  outlineButton: {
    height: 46,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: EC.gold,
    backgroundColor: 'rgba(58,44,18,0.75)',
  },
  outlineOff: { borderColor: EC.panelLine, backgroundColor: EC.well },
  outlineText: { color: EC.goldSoft, fontFamily: FONT.displayHeavy, fontSize: 13.5, letterSpacing: 0.5 },
  outlineTextOff: { color: EC.inkFaint },
  goldButton: {
    height: 46,
    paddingHorizontal: 24,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: EC.gold,
  },
  goldButtonText: { color: '#1a1206', fontFamily: FONT.displayHeavy, fontSize: 14 },
  emberButton: {
    height: 44,
    paddingHorizontal: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: EC.emberDeep,
    borderWidth: 1,
    borderColor: EC.emberRim,
  },
  emberText: { color: '#fff3ec', fontFamily: FONT.displayHeavy, fontSize: 13.5 },
  rewardRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  rewardName: { flexShrink: 1, color: EC.inkSoft, fontSize: 13 },
  footnote: { color: EC.inkFaint, fontSize: 12, textAlign: 'center' },
});
