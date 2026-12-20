// Release 1.4.0 — Events screen: today's event, this week's event (with the
// Boss Gauntlet fight button on boss weeks), the season boxes, badges and
// recent event bonuses. Bonuses pay automatically; there is nothing to claim.

import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../../src/lib/firebase';
import { useEventProgress } from '../../src/hooks/useEventProgress';
import { EventProgressBar } from '../../src/components/events/EventProgressBar';
import type { EventReward, EventSlot } from '../../src/types/events';
import type { InitializeNewMatchResult } from '../../src/types/matchActions';

const SEASON_WEEKS = 4;
const SEASON_WEEKS_NEEDED = 3;

function rewardText(r: EventReward): string {
  const parts: string[] = [];
  if (r.coins > 0) parts.push(`${r.coins} Coins`);
  if (r.shards > 0) parts.push(`${r.shards} Shards`);
  if (r.keys > 0) parts.push(`${r.keys} Keys`);
  return parts.join('  ');
}

function SlotCard({
  label,
  slot,
  children,
}: {
  label: string;
  slot: EventSlot;
  children?: React.ReactNode;
}) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardLabel}>{label}</Text>
      <Text style={styles.cardTitle}>{slot.name}</Text>
      <Text style={styles.cardGoal}>{slot.goal_text}</Text>
      {slot.boss && <Text style={styles.cardNote}>{slot.boss.blurb}</Text>}
      <EventProgressBar progress={slot.progress} target={slot.target} done={slot.done} />
      <View style={styles.cardFooter}>
        <Text style={[styles.cardCount, slot.done && styles.done]}>
          {slot.done ? '✓ Bonus paid' : `${slot.progress} of ${slot.target}`}
        </Text>
        <Text style={styles.cardReward}>{rewardText(slot.reward)}</Text>
      </View>
      {children}
    </View>
  );
}

export default function EventsScreen() {
  const router = useRouter();
  const { progress, eventsOn, isLoading, error, refresh } = useEventProgress();
  const [isStartingBoss, setIsStartingBoss] = useState(false);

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

  const topBar = (
    <View style={styles.topBar}>
      <Pressable
        style={styles.backButton}
        onPress={() => router.back()}
        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
      >
        <Text style={styles.backText}>←</Text>
      </Pressable>
      <Text style={styles.title}>Events</Text>
      <View style={styles.topBarRightSpacer} />
    </View>
  );

  if (isLoading && !progress) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        {topBar}
        <View style={styles.center}>
          <ActivityIndicator color="#d4a04a" />
        </View>
      </SafeAreaView>
    );
  }

  if (!progress || !eventsOn) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        {topBar}
        <View style={styles.center}>
          <Text style={styles.emptyTitle}>No events running right now</Text>
          {error && <Text style={styles.emptyBody}>{error}</Text>}
          <Pressable style={({ pressed }) => [styles.button, pressed && styles.pressed]} onPress={refresh}>
            <Text style={styles.buttonText}>Check again</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const weeksDone = Math.min(SEASON_WEEKS, progress.season_week_keys.length);
  const bossUp = progress.weekly?.metric === 'boss_wins' && !progress.weekly.done;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {topBar}
      <ScrollView contentContainerStyle={styles.scroll}>
        {progress.special_event && (
          <View style={styles.special}>
            <Text style={styles.specialName}>✦ {progress.special_event.name}</Text>
            <Text style={styles.specialBlurb}>{progress.special_event.blurb}</Text>
          </View>
        )}

        {progress.daily && <SlotCard label="Today" slot={progress.daily} />}

        {progress.weekly && (
          <SlotCard label="This week" slot={progress.weekly}>
            {bossUp && progress.weekly.boss && (
              <Pressable
                style={({ pressed }) => [styles.button, pressed && styles.pressed, isStartingBoss && styles.disabled]}
                onPress={handleFightBoss}
                disabled={isStartingBoss}
              >
                <Text style={styles.buttonText}>
                  {isStartingBoss ? 'Starting…' : `Fight ${progress.weekly.boss.name}`}
                </Text>
              </Pressable>
            )}
          </SlotCard>
        )}

        <View style={styles.card}>
          <Text style={styles.cardLabel}>Season</Text>
          <Text style={styles.cardGoal}>
            Finish {SEASON_WEEKS_NEEDED} of {SEASON_WEEKS} weekly events for the season chest and a badge.
          </Text>
          <View style={styles.boxes}>
            {Array.from({ length: SEASON_WEEKS }, (_, i) => (
              <View key={i} style={[styles.box, i < weeksDone && styles.boxDone]} />
            ))}
          </View>
          <Text style={styles.cardCount}>
            {progress.season_done ? '✓ Season chest earned' : `${weeksDone} of ${SEASON_WEEKS_NEEDED} weeks`}
          </Text>
          <Text style={styles.badgeLine}>
            Badges: {progress.badges}
            {progress.title ? `  ·  Title: ${progress.title}` : ''}
          </Text>
        </View>

        {progress.recent_rewards.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>Recent event bonuses</Text>
            {progress.recent_rewards.map((r) => (
              <View key={`${r.event_id}-${r.at_ms}`} style={styles.rewardRow}>
                <Text style={styles.rewardName}>{r.name}</Text>
                <Text style={styles.cardReward}>{rewardText(r)}</Text>
              </View>
            ))}
          </View>
        )}

        <Text style={styles.footnote}>
          Bonuses are added to your wallet as soon as a goal is met. Days and weeks follow your phone's time zone.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: 'transparent' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#222',
  },
  backButton: { width: 40 },
  backText: { color: '#ddd', fontSize: 22, fontWeight: '500' },
  title: { flex: 1, color: '#fff', fontSize: 18, fontWeight: '700', textAlign: 'center' },
  topBarRightSpacer: { width: 40 },
  scroll: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 32, gap: 14 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 12 },
  emptyTitle: { color: '#fff', fontSize: 17, fontWeight: '700' },
  emptyBody: { color: '#bbb', fontSize: 13, textAlign: 'center' },
  special: {
    backgroundColor: 'rgba(212, 160, 74, 0.15)',
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#d4a04a',
    padding: 12,
  },
  specialName: { color: '#d4a04a', fontSize: 15, fontWeight: '800' },
  specialBlurb: { color: '#ddd', fontSize: 13, marginTop: 2 },
  card: {
    backgroundColor: 'rgba(20, 20, 26, 0.85)',
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#222',
    padding: 14,
    gap: 4,
  },
  cardLabel: {
    color: '#888',
    fontSize: 11,
    letterSpacing: 1,
    textTransform: 'uppercase',
    fontWeight: '700',
  },
  cardTitle: { color: '#fff', fontSize: 18, fontWeight: '800' },
  cardGoal: { color: '#ddd', fontSize: 14 },
  cardNote: { color: '#bbb', fontSize: 12, fontStyle: 'italic' },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  cardCount: { color: '#bbb', fontSize: 13, fontWeight: '700' },
  cardReward: { color: '#ddd', fontSize: 13, fontWeight: '600' },
  done: { color: '#5cd35c' },
  boxes: { flexDirection: 'row', gap: 8, marginVertical: 8 },
  box: {
    flex: 1,
    height: 18,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#555',
  },
  boxDone: { backgroundColor: '#d4a04a', borderColor: '#d4a04a' },
  badgeLine: { color: '#d4a04a', fontSize: 13, fontWeight: '700', marginTop: 4 },
  rewardRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  rewardName: { color: '#ddd', fontSize: 13 },
  button: {
    marginTop: 10,
    backgroundColor: '#d4a04a',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  buttonText: { color: '#111', fontSize: 15, fontWeight: '800' },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.5 },
  footnote: { color: '#777', fontSize: 12, textAlign: 'center' },
});
