// Single quest visual: title, progress bar, reward icons, claim button.
// Used in app/(app)/quests.tsx inside the daily and weekly sections.

import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { isQuestComplete, STREAK_QUEST_IDS } from '../../types/quests';
import type { AssignedQuest } from '../../types/quests';
import { renderRewardSegments } from '../../lib/quests';
import { GameIcon } from '../common/GameIcon';
import { EC, FONT } from '../../theme/ember';

type Props = {
  quest: AssignedQuest;
  onClaim: () => void;
  isClaiming: boolean;
  // Set only while an ad swap is allowed for this quest.
  onSwap?: () => void;
  isSwapping?: boolean;
};

export function QuestCard({ quest, onClaim, isClaiming, onSwap, isSwapping = false }: Props) {
  const isComplete = isQuestComplete(quest);
  const isStreak = STREAK_QUEST_IDS.has(quest.quest_id);
  const ratio = quest.target > 0 ? Math.min(1, quest.progress / quest.target) : 0;
  const segments = renderRewardSegments(quest.reward);

  // Visual state precedence: claimed > complete > in-progress.
  const showAsClaimed = quest.claimed;
  const showAsClaimable = !quest.claimed && isComplete;

  return (
    <View
      style={[
        styles.card,
        isStreak && styles.streakCard,
        showAsClaimed && styles.cardClaimed,
      ]}
    >
      <View style={styles.headerRow}>
        {isStreak && (
          <View style={styles.streakBadge}>
            <Text style={styles.streakBadgeText}>STREAK</Text>
          </View>
        )}
        <Text style={[styles.title, isStreak && styles.streakTitle]} numberOfLines={2}>
          {quest.title}
        </Text>
      </View>

      <View style={styles.progressRow}>
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: `${ratio * 100}%` },
              isComplete && styles.progressFillComplete,
              isStreak && !isComplete && styles.progressFillStreak,
            ]}
          />
        </View>
        <Text style={styles.progressText}>
          {quest.progress}/{quest.target}
        </Text>
      </View>

      <View style={styles.footerRow}>
        <View style={styles.rewardRow}>
          {segments.map((seg, i) => (
            <View key={i} style={styles.rewardSeg}>
              <GameIcon name={seg.icon} size={14} />
              <Text style={styles.rewardText}>{seg.amount}</Text>
            </View>
          ))}
        </View>

        {showAsClaimed && (
          <View style={[styles.claimButton, styles.claimButtonClaimed]}>
            <Text style={styles.claimedText}>Claimed</Text>
          </View>
        )}
        {showAsClaimable && (
          <Pressable
            style={({ pressed }) => [
              styles.claimButton,
              styles.claimButtonReady,
              pressed && styles.claimButtonPressed,
              isClaiming && styles.claimButtonDisabled,
            ]}
            onPress={isClaiming ? undefined : onClaim}
            disabled={isClaiming}
          >
            {isClaiming ? (
              <ActivityIndicator color="#111" size="small" />
            ) : (
              <Text style={styles.claimReadyText}>Claim</Text>
            )}
          </Pressable>
        )}
        {!showAsClaimed && !showAsClaimable && (
          <View style={styles.idleRow}>
            {onSwap && (
              <Pressable
                style={({ pressed }) => [
                  styles.claimButton,
                  styles.swapButton,
                  pressed && styles.claimButtonPressed,
                  isSwapping && styles.claimButtonDisabled,
                ]}
                onPress={onSwap}
                disabled={isSwapping}
                accessibilityRole="button"
                accessibilityLabel={`Watch an ad to swap this quest: ${quest.title}`}
              >
                {isSwapping ? (
                  <ActivityIndicator color="#d4a04a" size="small" />
                ) : (
                  <Text style={styles.swapText}>▶ Swap</Text>
                )}
              </Pressable>
            )}
            <View style={[styles.claimButton, styles.claimButtonIdle]}>
              <Text style={styles.claimIdleText}>In Progress</Text>
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  rewardSeg: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  card: {
    backgroundColor: EC.panelSolid,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: EC.goldRim,
    padding: 14,
    marginBottom: 10,
  },
  streakCard: {
    borderLeftWidth: 3,
    borderLeftColor: '#d4a04a',
  },
  cardClaimed: {
    opacity: 0.55,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  streakBadge: {
    backgroundColor: '#d4a04a',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginRight: 8,
  },
  streakBadgeText: {
    color: '#111',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  title: {
    color: EC.ink,
    fontFamily: FONT.display,
    fontSize: 14.5,
    flex: 1,
  },
  streakTitle: {
    color: '#f4d49a',
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 10,
  },
  progressTrack: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: EC.gold,
    borderRadius: 4,
  },
  progressFillStreak: {
    backgroundColor: '#d4a04a',
  },
  progressFillComplete: {
    backgroundColor: '#5cd35c',
  },
  progressText: {
    color: '#bbb',
    fontSize: 12,
    fontWeight: '600',
    minWidth: 56,
    textAlign: 'right',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rewardRow: {
    flexDirection: 'row',
    gap: 12,
  },
  rewardText: {
    color: '#ddd',
    fontSize: 13,
    fontWeight: '600',
  },
  claimButton: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 6,
    minWidth: 86,
    alignItems: 'center',
    justifyContent: 'center',
  },
  claimButtonReady: {
    backgroundColor: '#5cd35c',
  },
  claimButtonPressed: {
    opacity: 0.75,
  },
  claimButtonDisabled: {
    opacity: 0.6,
  },
  claimButtonClaimed: {
    backgroundColor: '#2a2a30',
  },
  claimButtonIdle: {
    backgroundColor: '#1a1a20',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#333',
  },
  idleRow: { flexDirection: 'row', gap: 8 },
  swapButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#d4a04a',
  },
  swapText: { color: '#d4a04a', fontSize: 12, fontWeight: '700' },
  claimReadyText: {
    color: '#111',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  claimedText: {
    color: '#888',
    fontSize: 12,
    fontWeight: '600',
  },
  claimIdleText: {
    color: '#666',
    fontSize: 12,
    fontWeight: '600',
  },
});
