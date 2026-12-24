// src/components/campaign/StageDetailModal.tsx
// Pre-battle modal that previews a campaign stage's opponent, difficulty,
// boss rules (if any), and rewards. CTA dispatches initializeNewMatch via
// the parent's onStartBattle handler.

import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { Image as ExpoImage } from 'expo-image';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { FACTIONS } from '../../lib/factions';
import { BATTLE_ART, FACTION_ART, FACTION_GLOW } from '../battle/battleArt';
import { ScreenHeader } from '../common/ScreenHeader';
import { RewardChips } from '../common/RewardChips';
import { GameIcon } from '../common/GameIcon';
import { withAlpha } from '../../lib/colors';
import { EC, FONT } from '../../theme/ember';
import type { CampaignStage, BossSpecialRule } from '../../types/campaign';
import type { CommanderEntry } from '../../types/commander';

type Props = {
  stage: CampaignStage | null;
  isReplay: boolean;
  isStarting: boolean;
  onStartBattle: () => void;
  onClose: () => void;
};

export function StageDetailModal({
  stage,
  isReplay,
  isStarting,
  onStartBattle,
  onClose,
}: Props) {
  const [commander, setCommander] = useState<CommanderEntry | null>(null);

  useEffect(() => {
    if (!stage) {
      setCommander(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const snap = await getDoc(
          doc(db, 'commander_library', stage.opponent_commander_id),
        );
        if (cancelled) return;
        setCommander(snap.exists() ? (snap.data() as CommanderEntry) : null);
      } catch (err) {
        console.warn('StageDetailModal: commander fetch failed', err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [stage]);

  const visible = stage !== null;
  if (!stage) {
    return (
      <Modal visible={false} onRequestClose={onClose} transparent>
        <View />
      </Modal>
    );
  }

  const factionMeta = FACTIONS.find((f) => f.id === stage.faction);
  const glow = factionMeta ? FACTION_GLOW[factionMeta.id] : EC.gold;
  const isBoss = stage.difficulty === 'boss';
  // The opponent's own portrait when it loads, the faction art until then.
  const heroSource = commander?.image_url
    ? { uri: commander.image_url }
    : factionMeta
      ? BATTLE_ART[FACTION_ART[factionMeta.id]]
      : null;

  const difficultyLabel =
    stage.difficulty === 'boss'
      ? 'Boss'
      : stage.difficulty === 'standard'
        ? 'Standard'
        : 'Easy';
  const difficultyColor =
    stage.difficulty === 'boss'
      ? '#e05a5a'
      : stage.difficulty === 'standard'
        ? '#d4a04a'
        : '#6abf6a';

  const ctaLabel = isReplay ? 'Replay' : 'Battle';

  return (
    <Modal
      visible={visible}
      onRequestClose={onClose}
      animationType="slide"
      presentationStyle="fullScreen"
    >
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScreenHeader
          title={isBoss ? 'Final Boss' : `Stage ${stage.stage_number}`}
          onBack={onClose}
        />

        <ScrollView contentContainerStyle={styles.content}>
          <View style={[styles.hero, { borderColor: withAlpha(isBoss ? EC.ember : glow, 0.8) }]}>
            {heroSource && (
              <ExpoImage
                source={heroSource}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                contentPosition="top"
                transition={200}
                cachePolicy="memory-disk"
                accessibilityIgnoresInvertColors
              />
            )}
            <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
              <Defs>
                <LinearGradient id="stage-shade" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0.35" stopColor="#0e0c12" stopOpacity={0} />
                  <Stop offset="0.9" stopColor="#0e0c12" stopOpacity={0.95} />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill="url(#stage-shade)" />
            </Svg>
            <View style={styles.heroBody}>
              <Text style={styles.label}>OPPONENT</Text>
              <Text style={styles.opponentName}>{stage.opponent_name}</Text>
              <View style={styles.heroMeta}>
                <Text style={styles.commanderLine} numberOfLines={1}>
                  {commander
                    ? `${commander.name} · ${commander.lane}`
                    : stage.faction}
                </Text>
                <View style={[styles.difficultyBadge, { borderColor: difficultyColor }]}>
                  <Text style={[styles.difficultyText, { color: difficultyColor }]}>
                    {difficultyLabel}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          <Text style={styles.stageTitle}>{stage.title}</Text>
          <Text style={styles.description}>{stage.description}</Text>

          {stage.boss_special_rules ? (
            <BossRulesBlock rules={stage.boss_special_rules} />
          ) : null}

          <View style={styles.rewardsBlock}>
            <Text style={styles.label}>{isReplay ? 'REPLAY REWARD' : 'FIRST WIN REWARD'}</Text>
            <StageRewardRow rewards={stage.rewards} isReplay={isReplay} />
          </View>
        </ScrollView>

        <SafeAreaView edges={['bottom']} style={styles.footer}>
          <TouchableOpacity
            style={styles.ctaButton}
            onPress={onStartBattle}
            disabled={isStarting}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={ctaLabel}
          >
            {isStarting ? (
              <ActivityIndicator color="#fff3ec" />
            ) : (
              <>
                <GameIcon name="battle" size={22} color="#fff3ec" strokeWidth={2} />
                <Text style={styles.ctaText}>{ctaLabel}</Text>
              </>
            )}
          </TouchableOpacity>
        </SafeAreaView>
      </SafeAreaView>
    </Modal>
  );
}

function BossRulesBlock({ rules }: { rules: BossSpecialRule }) {
  const lines: string[] = [];
  if (rules.commander_pre_activated) {
    lines.push('Commander begins pre-activated');
  }
  if (rules.debuff_strength_override) {
    lines.push(
      `Debuffs hit harder (−${rules.debuff_strength_override} instead of −2)`,
    );
  }
  if (rules.extra_round_draw) {
    lines.push(
      `Boss draws +${rules.extra_round_draw} card${rules.extra_round_draw === 1 ? '' : 's'} per round`,
    );
  }
  if (rules.starting_lane_buff) {
    const { lane, card_count } = rules.starting_lane_buff;
    lines.push(
      `Boss starts with ${card_count} card${card_count === 1 ? '' : 's'} already in ${lane}`,
    );
  }
  if (lines.length === 0) return null;

  return (
    <View style={styles.bossBlock}>
      <View style={styles.bossHeaderRow}>
        <GameIcon name="skull" size={18} color={EC.emberSoft} strokeWidth={2} />
        <Text style={styles.bossHeader}>Boss rules</Text>
      </View>
      {lines.map((line, i) => (
        <Text key={i} style={styles.bossRuleLine}>
          • {line}
        </Text>
      ))}
    </View>
  );
}

function StageRewardRow({
  rewards,
  isReplay,
}: {
  rewards: CampaignStage['rewards'];
  isReplay: boolean;
}) {
  // Replays pay half the coins and shards, and never keys.
  const shown = isReplay
    ? { coins: Math.floor(rewards.coins / 2), shards: Math.floor(rewards.shards / 2), keys: 0 }
    : rewards;
  return (
    <>
      <RewardChips {...shown} size={18} />
      {isReplay && (
        <Text style={styles.rewardSub}>Half of the first win. Keys are first win only.</Text>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0c0a0e' },
  content: { padding: 16, paddingBottom: 32, gap: 14 },
  hero: {
    height: 300,
    borderRadius: 14,
    borderWidth: 1.5,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    backgroundColor: '#16110a',
  },
  heroBody: { padding: 14, gap: 3 },
  heroMeta: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  label: { color: EC.goldDeep, fontSize: 10.5, fontWeight: '800', letterSpacing: 1.5 },
  opponentName: { color: EC.ink, fontFamily: FONT.displayHeavy, fontSize: 22 },
  commanderLine: { flex: 1, color: EC.inkSoft, fontSize: 13 },
  difficultyBadge: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 11,
    borderWidth: 1.5,
    backgroundColor: 'rgba(10,8,12,0.7)',
  },
  difficultyText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  stageTitle: { color: EC.goldSoft, fontFamily: FONT.displayHeavy, fontSize: 22 },
  description: { color: EC.inkSoft, fontSize: 15, lineHeight: 22 },
  bossBlock: {
    backgroundColor: '#24100c',
    borderColor: EC.ember,
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    gap: 4,
  },
  bossHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
  bossHeader: { color: EC.emberSoft, fontFamily: FONT.displayHeavy, fontSize: 14 },
  bossRuleLine: { color: '#f0cfc4', fontSize: 14, lineHeight: 20 },
  rewardsBlock: {
    backgroundColor: EC.panelSolid,
    borderColor: EC.goldRim,
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    gap: 8,
  },
  rewardSub: { color: EC.inkMuted, fontSize: 12 },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: EC.goldRim,
  },
  ctaButton: {
    height: 56,
    borderRadius: 12,
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: EC.emberDeep,
    borderWidth: 1,
    borderColor: EC.emberRim,
  },
  ctaText: { color: '#fff3ec', fontFamily: FONT.displayHeavy, fontSize: 19, letterSpacing: 2 },
});
