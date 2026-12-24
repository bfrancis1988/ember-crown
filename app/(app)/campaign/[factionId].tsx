// app/(app)/campaign/[factionId].tsx
// Per-faction stage map. URL form has underscores ('Vanguard_Kingdoms');
// converted to display form ('Vanguard Kingdoms') for filtering. Shows 9
// stages as a vertical list with locked/unlocked/completed/boss states.
// Tapping an unlocked stage opens StageDetailModal with battle CTA.
//
// Release 1.4.1: faction art header and a drawn path with medallions.

import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../../../src/lib/firebase';
import { Analytics, fireOnceAnalyticsEvent } from '../../../src/lib/analytics';
import { useAuth } from '../../../src/contexts/AuthContext';
import { usePlayerProfile } from '../../../src/hooks/usePlayerProfile';
import { useCampaignProgress } from '../../../src/hooks/useCampaignProgress';
import {
  useCampaignStages,
  getStagesByFaction,
} from '../../../src/hooks/useCampaignStages';
import { FACTIONS } from '../../../src/lib/factions';
import { StageDetailModal } from '../../../src/components/campaign/StageDetailModal';
import { BATTLE_ART, FACTION_ART, FACTION_GLOW } from '../../../src/components/battle/battleArt';
import { ScreenHeader } from '../../../src/components/common/ScreenHeader';
import { RewardChips } from '../../../src/components/common/RewardChips';
import { GameIcon, type GameIconName } from '../../../src/components/common/GameIcon';
import { withAlpha } from '../../../src/lib/colors';
import { EC, FONT } from '../../../src/theme/ember';
import type { CampaignStage } from '../../../src/types/campaign';
import type { InitializeNewMatchResult } from '../../../src/types/matchActions';

type StageStatus = 'locked' | 'unlocked' | 'completed';

type InitializeNewMatchInput = {
  mode: 'campaign';
  stage_id: string;
};

export default function FactionStageMapScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { factionId: rawFactionId } = useLocalSearchParams<{ factionId: string }>();
  const factionId = (rawFactionId ?? '').replace(/_/g, ' ');

  const { profile, isLoading: profileLoading } = usePlayerProfile();
  const { progress, isLoading: progressLoading } = useCampaignProgress();
  const { stages: allStages, isLoading: stagesLoading } = useCampaignStages();

  const [selectedStage, setSelectedStage] = useState<CampaignStage | null>(null);
  const [isStarting, setIsStarting] = useState(false);

  const factionMeta = FACTIONS.find((f) => f.id === factionId);
  const factionStages = useMemo(
    () => getStagesByFaction(allStages, factionId),
    [allStages, factionId],
  );
  const factionProgress = progress?.progress?.[factionId] ?? 0;
  const isLoading = profileLoading || progressLoading || stagesLoading;

  const isFactionUnlocked =
    profile?.unlocked_factions?.includes(factionId) ?? false;

  // Defensive: URL-hack into a locked faction.
  if (!isLoading && (!factionMeta || !isFactionUnlocked)) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.errorBlock}>
          <Text style={styles.errorTitle}>Faction not unlocked</Text>
          <Text style={styles.errorBody}>
            You haven't unlocked {factionId || 'this faction'} yet.
          </Text>
          <TouchableOpacity
            style={styles.errorButton}
            onPress={() => router.replace('/campaign')}
          >
            <Text style={styles.errorButtonText}>Back to Campaign</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  function getStageStatus(stage: CampaignStage): StageStatus {
    if (stage.stage_number <= factionProgress) return 'completed';
    if (stage.stage_number === factionProgress + 1) return 'unlocked';
    return 'locked';
  }

  async function handleStartBattle() {
    if (!selectedStage) return;
    setIsStarting(true);
    try {
      const fn = httpsCallable<InitializeNewMatchInput, InitializeNewMatchResult>(
        functions,
        'initializeNewMatch',
      );
      const result = await fn({
        mode: 'campaign',
        stage_id: selectedStage.stage_id,
      });
      if (user) {
        fireOnceAnalyticsEvent(user.uid, 'first_match:campaign', () =>
          Analytics.firstMatch('campaign'),
        ).catch(() => {/* best-effort */});
      }
      // Replace the stage detail modal route with the match screen so back
      // navigation from the match returns to the stage map.
      setSelectedStage(null);
      router.push(`/match/${result.data.match_id}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      Alert.alert('Could not start match', msg);
    } finally {
      setIsStarting(false);
    }
  }

  const glow = factionMeta ? FACTION_GLOW[factionMeta.id] : EC.gold;
  const cleared = Math.min(9, factionProgress);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader title={factionId} onBack={() => router.back()} />

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={glow} size="large" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {factionMeta && (
            <View style={[styles.hero, { borderColor: withAlpha(glow, 0.7) }]}>
              <ExpoImage
                source={BATTLE_ART[FACTION_ART[factionMeta.id]]}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                contentPosition="top"
                accessibilityIgnoresInvertColors
              />
              <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
                <Defs>
                  <LinearGradient id="stage-hero" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0.2" stopColor="#0e0c12" stopOpacity={0} />
                    <Stop offset="0.85" stopColor="#0e0c12" stopOpacity={0.94} />
                  </LinearGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#stage-hero)" />
              </Svg>
              <View style={styles.heroBody}>
                <Text style={styles.heroText}>
                  {cleared >= 9 ? 'Campaign complete' : `${cleared} of 9 stages cleared`}
                </Text>
                <View style={styles.pips}>
                  {Array.from({ length: 9 }, (_, n) => (
                    <View
                      key={n}
                      style={[styles.pip, n < cleared && { backgroundColor: glow, borderColor: glow }]}
                    />
                  ))}
                </View>
              </View>
            </View>
          )}

          <View>
            {factionStages.map((stage, index) => (
              <StageNode
                key={stage.stage_id}
                stage={stage}
                status={getStageStatus(stage)}
                glow={glow}
                isFirst={index === 0}
                isLast={index === factionStages.length - 1}
                onPress={() => setSelectedStage(stage)}
              />
            ))}
          </View>
        </ScrollView>
      )}

      <StageDetailModal
        stage={selectedStage}
        isReplay={
          selectedStage ? selectedStage.stage_number <= factionProgress : false
        }
        isStarting={isStarting}
        onStartBattle={handleStartBattle}
        onClose={() => setSelectedStage(null)}
      />
    </SafeAreaView>
  );
}

// One stop on the road: a medallion on the path line, and a panel beside it.
// The next stage to fight is the only one with a filled button.
function StageNode({
  stage,
  status,
  glow,
  isFirst,
  isLast,
  onPress,
}: {
  stage: CampaignStage;
  status: StageStatus;
  glow: string;
  isFirst: boolean;
  isLast: boolean;
  onPress: () => void;
}) {
  const isBoss = stage.difficulty === 'boss';
  const locked = status === 'locked';
  const done = status === 'completed';
  const next = status === 'unlocked';

  const icon: GameIconName = locked ? 'lock' : done ? 'check' : isBoss ? 'skull' : 'battle';
  const ring = locked ? '#4a4440' : done ? EC.green : isBoss ? EC.ember : glow;
  const size = isBoss ? 56 : 46;

  return (
    <Pressable
      onPress={onPress}
      disabled={locked}
      style={({ pressed }) => [styles.stageRow, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`Stage ${stage.stage_number}${isBoss ? ', boss' : ''}: ${stage.title}. ${
        locked ? 'Locked' : done ? 'Cleared, replay' : 'Battle'
      }`}
      accessibilityState={{ disabled: locked }}
    >
      <View style={styles.pathColumn}>
        <View
          style={[
            styles.pathLine,
            !isFirst && { backgroundColor: locked ? '#332d28' : withAlpha(EC.green, 0.7) },
          ]}
        />
        <View
          style={[
            styles.medallion,
            { width: size, height: size, borderRadius: size / 2, borderColor: ring },
            next && { backgroundColor: withAlpha(ring, 0.28) },
          ]}
        >
          <GameIcon name={icon} size={isBoss ? 28 : 22} color={ring} strokeWidth={2.2} />
        </View>
        <View
          style={[
            styles.pathLine,
            !isLast && { backgroundColor: done ? withAlpha(EC.green, 0.7) : '#332d28' },
          ]}
        />
      </View>

      <View
        style={[
          styles.stagePanel,
          done && styles.panelDone,
          next && { borderColor: ring, borderWidth: 1.5, backgroundColor: '#1a1418' },
          isBoss && !locked && !done && styles.panelBoss,
          locked && styles.panelLocked,
        ]}
      >
        <View style={styles.stageBody}>
          <Text style={[styles.stageNumber, isBoss && { color: locked ? '#8a5548' : EC.emberSoft }]}>
            {isBoss ? 'FINAL BOSS' : `STAGE ${stage.stage_number}`}
          </Text>
          <Text style={[styles.stageTitle, locked && styles.titleLocked]} numberOfLines={2}>
            {stage.title}
          </Text>
          {next && <RewardChips {...stage.rewards} />}
        </View>
        {next ? (
          <View style={styles.battleButton}>
            <Text style={styles.battleText}>Battle</Text>
          </View>
        ) : done ? (
          <Text style={styles.replayText}>Replay</Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: 'transparent' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollContent: { padding: 16, paddingBottom: 32, gap: 12 },
  pressed: { opacity: 0.8 },
  hero: {
    height: 168,
    borderRadius: 14,
    borderWidth: 1.5,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    backgroundColor: '#0e0c12',
  },
  heroBody: { padding: 14, gap: 8 },
  heroText: { color: EC.ink, fontFamily: FONT.display, fontSize: 16 },
  pips: { flexDirection: 'row', gap: 5 },
  pip: {
    flex: 1,
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(10,8,12,0.7)',
    borderWidth: 1,
    borderColor: '#5a5044',
  },
  stageRow: { flexDirection: 'row', alignItems: 'stretch', gap: 12 },
  pathColumn: { width: 56, alignItems: 'center' },
  pathLine: { flex: 1, width: 3 },
  medallion: {
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#14110f',
  },
  stagePanel: {
    flex: 1,
    minWidth: 0,
    minHeight: 72,
    marginVertical: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: EC.panelLine,
    backgroundColor: EC.panelSolid,
  },
  panelDone: { borderColor: '#2f5a38' },
  panelBoss: { backgroundColor: '#24100c', borderColor: EC.ember },
  panelLocked: { backgroundColor: 'rgba(16,14,18,0.82)', borderColor: '#2a2520' },
  stageBody: { flex: 1, minWidth: 0, gap: 4 },
  stageNumber: { color: EC.goldDeep, fontSize: 10.5, fontWeight: '800', letterSpacing: 1.4 },
  stageTitle: { color: EC.ink, fontFamily: FONT.display, fontSize: 15 },
  titleLocked: { color: EC.inkFaint },
  battleButton: {
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: EC.emberDeep,
    borderWidth: 1,
    borderColor: EC.emberRim,
  },
  battleText: { color: '#fff3ec', fontFamily: FONT.displayHeavy, fontSize: 13, letterSpacing: 0.6 },
  replayText: { color: EC.green, fontFamily: FONT.display, fontSize: 12.5 },
  errorBlock: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  errorTitle: {
    color: EC.ink,
    fontFamily: FONT.displayHeavy,
    fontSize: 21,
    marginBottom: 10,
    textAlign: 'center',
  },
  errorBody: { color: EC.inkMuted, fontSize: 14, textAlign: 'center', marginBottom: 20 },
  errorButton: {
    paddingHorizontal: 22,
    paddingVertical: 12,
    backgroundColor: EC.gold,
    borderRadius: 9,
  },
  errorButtonText: { color: '#1a1206', fontFamily: FONT.displayHeavy, fontSize: 14 },
});
