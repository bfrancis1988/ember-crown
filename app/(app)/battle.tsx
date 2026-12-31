// app/(app)/battle.tsx
// Phase 9 Session 2: Battle hub. Consolidated landing page for all match
// modes (solo, campaign, tutorial). Replaces the stacked home-screen
// buttons that previously routed to each mode directly.
//
// Release 1.4.1: each mode is an art banner (ModeCard). When Solo can't start,
// its button goes to the Guild Hall to fix the reason instead of sitting grey.
// Tutorial card disappears once profile.tutorial_completed
// flips true (Phase 7.1's tutorial gate).

import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../../src/lib/firebase';
import { Analytics, fireOnceAnalyticsEvent } from '../../src/lib/analytics';
import { useAuth } from '../../src/contexts/AuthContext';
import { useSaveProgressModal } from '../../src/contexts/SaveProgressContext';
import { useCanStartMatch } from '../../src/hooks/useCanStartMatch';
import { useCampaignProgress } from '../../src/hooks/useCampaignProgress';
import { FACTIONS } from '../../src/lib/factions';
import { BattleModeGateModal } from '../../src/components/auth/BattleModeGateModal';
import { usePlayerStats } from '../../src/hooks/usePlayerStats';
import { useTierUp } from '../../src/hooks/useTierUp';
import { useHoldRatingPrompt } from '../../src/lib/ratingPrompt';
import { RankProgressBar } from '../../src/components/level/RankProgressBar';
import { TierUpCelebration } from '../../src/components/level/TierUpCelebration';
import { ModeCard } from '../../src/components/battle/ModeCard';
import { tierForPoints, WIN_POINTS } from '../../src/lib/rankTiers';
import { EC, FONT } from '../../src/theme/ember';
import { useEventProgress } from '../../src/hooks/useEventProgress';
import type { InitializeNewMatchResult } from '../../src/types/matchActions';

const TOTAL_STAGES = 54;

export default function BattleHubScreen() {
  const router = useRouter();
  const { progress: eventProgress, eventsOn } = useEventProgress();
  const { user, isAnonymous } = useAuth();
  const { showSaveModal } = useSaveProgressModal();
  const { readiness, profile } = useCanStartMatch();
  const { progress } = useCampaignProgress();
  const { stats } = usePlayerStats();
  const { pending: tierUp, dismiss: dismissTierUp } = useTierUp();
  useHoldRatingPrompt(tierUp !== null);
  const [isStartingSolo, setIsStartingSolo] = useState(false);
  const [battleModeGateVisible, setBattleModeGateVisible] = useState(false);

  const handleEnterBattleMode = () => {
    if (isAnonymous) {
      setBattleModeGateVisible(true);
      return;
    }
    router.push('/battle-mode');
  };

  const factionMeta = profile?.active_faction
    ? FACTIONS.find((f) => f.id === profile.active_faction)
    : undefined;
  const soloAccent = factionMeta?.color ?? '#d4a04a';

  const stagesCleared = progress
    ? Object.values(progress.progress ?? {}).reduce((acc, n) => acc + n, 0)
    : 0;
  const factionsUnlocked = profile?.unlocked_factions?.length ?? 1;

  const rankPoints = stats?.battle_rank_points ?? 0;
  const soloFix = soloFixLabel(readiness);

  const showTutorial = profile != null && !profile.tutorial_completed;

  async function handleStartSolo() {
    if (isStartingSolo) return;
    if (!readiness.ready) {
      Alert.alert('Match unavailable', soloUnavailableCopy(readiness));
      return;
    }
    setIsStartingSolo(true);
    try {
      const fn = httpsCallable<Record<string, never>, InitializeNewMatchResult>(
        functions,
        'initializeNewMatch'
      );
      const result = await fn({});
      if (user) {
        fireOnceAnalyticsEvent(user.uid, 'first_match:solo', () =>
          Analytics.firstMatch('solo'),
        ).catch(() => {/* best-effort */});
      }
      router.push(`/match/${result.data.match_id}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      Alert.alert('Could not start match', msg);
    } finally {
      setIsStartingSolo(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.topBar}>
        <Text style={styles.topBarTitle} accessibilityRole="header" accessibilityLabel="Battle">
          BATTLE
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {!isAnonymous && (
          <RankProgressBar points={rankPoints} />
        )}

        {/* Dec 2026: events get the top spot on the Battle screen while
            they're running (hidden when the event switch is off). */}
        {eventsOn && eventProgress && (
          <ModeCard
            art="events"
            icon="crown"
            accent={EC.ember}
            kicker="Live event"
            title={eventProgress.special_event?.name ?? 'Events'}
            subtitle={[
              eventProgress.dailies.length > 0
                ? `Daily goals: ${doneOf(eventProgress.dailies)}`
                : null,
              eventProgress.weeklies.length > 0
                ? `Weekly events: ${doneOf(eventProgress.weeklies)}`
                : null,
            ]
              .filter(Boolean)
              .join('\n')}
            cta="Open Events"
            onPress={() => router.push('/events')}
          />
        )}

        {showTutorial && (
          <ModeCard
            art="tutorial"
            icon="scroll"
            accent={EC.gold}
            kicker="Start here"
            title="Tutorial"
            subtitle="Learn the basics. Earn 100 coins, 1 shard and 1 key."
            cta="Begin"
            onPress={() => router.push('/tutorial')}
          />
        )}

        <ModeCard
          art="solo"
          icon="battle"
          accent={soloAccent}
          kicker={factionMeta?.name}
          title="Solo Match"
          subtitle={soloSubtitle(readiness)}
          cta={soloFix ?? 'Play'}
          tone={soloFix ? 'gold' : 'ember'}
          onPress={soloFix ? () => router.push('/guild-hall') : handleStartSolo}
          disabled={!readiness.ready && !soloFix}
          loading={isStartingSolo}
        />

        <ModeCard
          art="campaign"
          icon="campaign"
          accent="#5fa8a0"
          kicker={`${factionsUnlocked} of 6 factions unlocked`}
          title="Campaign"
          subtitle={`${stagesCleared} of ${TOTAL_STAGES} stages cleared`}
          progress={stagesCleared / TOTAL_STAGES}
          cta={stagesCleared > 0 ? 'Continue' : 'Begin'}
          onPress={() => router.push('/campaign')}
        />

        <ModeCard
          art="battleMode"
          icon="guild"
          accent="#9a6ad0"
          kicker={isAnonymous ? 'Ranked' : `Ranked · ${tierForPoints(rankPoints)}`}
          title="Battle Mode"
          subtitle={`Fight decks built by other commanders. +${WIN_POINTS} rank points a win.`}
          cta="Find Battle"
          onPress={handleEnterBattleMode}
        />
      </ScrollView>

      <BattleModeGateModal
        visible={battleModeGateVisible}
        onCreateAccount={() => {
          setBattleModeGateVisible(false);
          showSaveModal('manual');
        }}
        onBack={() => setBattleModeGateVisible(false)}
      />

      {tierUp && (
        <TierUpCelebration
          tier={tierUp.tier}
          bossId={tierUp.bossId}
          onContinue={dismissTierUp}
        />
      )}
    </SafeAreaView>
  );
}

// ─── Helpers ────────────────────────────────────────────────────────────

function doneOf(slots: { done: boolean }[]): string {
  return `${slots.filter((s) => s.done).length} of ${slots.length} done`;
}

type Readiness = ReturnType<typeof useCanStartMatch>['readiness'];

function soloSubtitle(readiness: Readiness): string {
  if (readiness.ready) return 'A quick match against an AI that adapts to you.';
  if (readiness.reason === 'loading') return 'Checking your loadout…';
  // Switching factions clears the commander, so this one is common.
  if (readiness.reason === 'no_commander') return 'This faction needs a commander to lead it.';
  return soloUnavailableCopy(readiness);
}

// Problems the player can fix in the Guild Hall get a button that goes there.
function soloFixLabel(readiness: Readiness): string | null {
  if (readiness.ready) return null;
  switch (readiness.reason) {
    case 'no_commander':
      return 'Choose Commander';
    case 'wrong_deck_size':
      return 'Finish Deck';
    default:
      return null;
  }
}

function soloUnavailableCopy(r: Readiness): string {
  if (r.ready) return '';
  switch (r.reason) {
    case 'loading':
      return 'Loading…';
    case 'incomplete_onboarding':
      return 'Complete onboarding first.';
    case 'no_faction':
      return 'Choose a faction first.';
    case 'no_commander':
      return 'Choose a commander first.';
    case 'wrong_deck_size':
      return `Your active deck has ${r.current} of 15 cards. Finish it in the Guild Hall.`;
  }
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: 'transparent' },
  topBar: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: EC.goldRim,
    backgroundColor: 'rgba(10,8,12,0.55)',
  },
  topBarTitle: {
    color: EC.goldSoft,
    fontFamily: FONT.displayHeavy,
    fontSize: 22,
    letterSpacing: 4,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 32,
    gap: 14,
  },
});
