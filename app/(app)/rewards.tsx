// app/(app)/rewards.tsx
// Release 1.3.0 — level reward track. Shows the player's level + XP, a Claim
// button for any unclaimed levels, and the full reward roadmap (claimed /
// claimable / locked), with the 12 commander milestones highlighted.

import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image as ExpoImage } from 'expo-image';
import { usePlayerStats } from '../../src/hooks/usePlayerStats';
import { useLevelRewards } from '../../src/hooks/useLevelRewards';
import { useCommanderLibrary } from '../../src/hooks/useCommanderLibrary';
import { LevelProgressBar } from '../../src/components/level/LevelProgressBar';
import { CommanderUnlockCelebration } from '../../src/components/level/CommanderUnlockCelebration';
import { rewardForLevel, type LevelReward } from '../../src/lib/levelRewards';
import { callClaimLevelRewards } from '../../src/lib/levelRewardsClient';
import { FACTIONS } from '../../src/lib/factions';

function formatCurrency(reward: LevelReward): string {
  const parts: string[] = [];
  if (reward.coins) parts.push(`${reward.coins} Coins`);
  if (reward.shards) parts.push(`${reward.shards} Shards`);
  if (reward.keys) parts.push(`${reward.keys} Keys`);
  return parts.join('  ·  ') || '—';
}

export default function RewardsScreen() {
  const { stats } = usePlayerStats();
  const { currentLevel, claimedThrough, hasPending, pendingLevels } =
    useLevelRewards();
  const { commanders } = useCommanderLibrary();
  const commandersById = useMemo(
    () => new Map(commanders.map((c) => [c.commander_id, c])),
    [commanders],
  );

  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [celebrateIds, setCelebrateIds] = useState<string[] | null>(null);
  const [summary, setSummary] = useState<string | null>(null);

  const maxLevel = Math.max(60, currentLevel);
  const levels = useMemo(() => {
    const out: number[] = [];
    for (let L = 2; L <= maxLevel; L++) out.push(L);
    return out;
  }, [maxLevel]);

  const handleClaim = async () => {
    setClaiming(true);
    setError(null);
    try {
      const r = await callClaimLevelRewards();
      const parts: string[] = [];
      if (r.coins_earned) parts.push(`+${r.coins_earned} Coins`);
      if (r.shards_earned) parts.push(`+${r.shards_earned} Shards`);
      if (r.keys_earned) parts.push(`+${r.keys_earned} Keys`);
      setSummary(parts.length ? `Claimed:  ${parts.join('   ')}` : 'Rewards claimed.');
      if (r.commanders_unlocked.length > 0) setCelebrateIds(r.commanders_unlocked);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Could not claim rewards.';
      setError(msg);
    } finally {
      setClaiming(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.topBar}>
        <Text style={styles.topBarTitle}>Rewards</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <LevelProgressBar totalXp={stats?.total_xp ?? 0} />

        {hasPending ? (
          <Pressable
            style={({ pressed }) => [
              styles.claimButton,
              (pressed || claiming) && styles.claimButtonPressed,
            ]}
            onPress={handleClaim}
            disabled={claiming}
          >
            {claiming ? (
              <ActivityIndicator color="#111" />
            ) : (
              <Text style={styles.claimButtonText}>
                Claim {pendingLevels} level reward{pendingLevels > 1 ? 's' : ''}
              </Text>
            )}
          </Pressable>
        ) : (
          <Text style={styles.allClaimed}>All available rewards claimed.</Text>
        )}

        {summary ? <Text style={styles.summary}>{summary}</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Text style={styles.sectionTitle}>Reward Track</Text>

        {levels.map((L) => {
          const reward = rewardForLevel(L);
          const state =
            L <= claimedThrough ? 'claimed' : L <= currentLevel ? 'ready' : 'locked';
          const commander = reward.commanderId
            ? commandersById.get(reward.commanderId)
            : null;
          const factionColor = commander
            ? FACTIONS.find((f) => f.id === commander.faction)?.color ?? '#d4a04a'
            : '#d4a04a';
          return (
            <View
              key={L}
              style={[
                styles.row,
                reward.commanderId ? styles.rowMilestone : null,
                state === 'ready' ? styles.rowReady : null,
              ]}
            >
              <View
                style={[
                  styles.levelPill,
                  state === 'claimed' ? styles.levelPillClaimed : null,
                  state === 'ready' ? styles.levelPillReady : null,
                ]}
              >
                <Text style={styles.levelPillText}>{L}</Text>
              </View>

              {commander ? (
                <View style={[styles.cmdThumb, { backgroundColor: factionColor }]}>
                  {commander.image_url ? (
                    <ExpoImage
                      source={{ uri: commander.image_url }}
                      style={StyleSheet.absoluteFill}
                      contentFit="cover"
                    />
                  ) : null}
                </View>
              ) : null}

              <View style={styles.rowBody}>
                <Text style={styles.rowReward}>
                  {reward.commanderId
                    ? `Commander · ${commander?.name ?? reward.commanderId}`
                    : formatCurrency(reward)}
                </Text>
                {reward.commanderId ? (
                  <Text style={styles.rowSub}>{formatCurrency(reward)}</Text>
                ) : null}
              </View>

              <Text
                style={[
                  styles.rowState,
                  state === 'claimed' ? styles.stateClaimed : null,
                  state === 'ready' ? styles.stateReady : null,
                  state === 'locked' ? styles.stateLocked : null,
                ]}
              >
                {state === 'claimed' ? '✓' : state === 'ready' ? 'READY' : 'LOCKED'}
              </Text>
            </View>
          );
        })}
      </ScrollView>

      {celebrateIds && (
        <CommanderUnlockCelebration
          commanderIds={celebrateIds}
          onContinue={() => setCelebrateIds(null)}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: 'transparent' },
  topBar: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#222',
  },
  topBarTitle: { color: '#fff', fontSize: 20, fontWeight: '700', letterSpacing: 0.5 },
  scroll: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 32 },
  claimButton: {
    height: 50,
    borderRadius: 10,
    backgroundColor: '#d4a04a',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  claimButtonPressed: { opacity: 0.85 },
  claimButtonText: { color: '#111', fontSize: 16, fontWeight: '700', letterSpacing: 0.5 },
  allClaimed: {
    color: '#888',
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 8,
  },
  summary: {
    color: '#9bca6e',
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 8,
  },
  error: { color: '#e05a5a', fontSize: 13, textAlign: 'center', marginBottom: 8 },
  sectionTitle: {
    color: '#888',
    fontSize: 11,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    fontWeight: '700',
    marginTop: 12,
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(20, 20, 26, 0.85)',
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#222',
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 6,
  },
  rowMilestone: {
    borderColor: '#3a3320',
    backgroundColor: 'rgba(40, 34, 18, 0.6)',
  },
  rowReady: {
    borderColor: '#4caf50',
  },
  levelPill: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#1f1f24',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  levelPillClaimed: { backgroundColor: '#2a3a2a' },
  levelPillReady: { backgroundColor: '#d4a04a' },
  levelPillText: { color: '#fff', fontSize: 14, fontWeight: '800' },
  cmdThumb: {
    width: 38,
    height: 48,
    borderRadius: 6,
    overflow: 'hidden',
    marginRight: 10,
  },
  rowBody: { flex: 1 },
  rowReward: { color: '#fff', fontSize: 14, fontWeight: '600' },
  rowSub: { color: '#999', fontSize: 12, marginTop: 2 },
  rowState: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginLeft: 8,
  },
  stateClaimed: { color: '#5cd35c', fontSize: 16 },
  stateReady: { color: '#d4a04a' },
  stateLocked: { color: '#555' },
});
