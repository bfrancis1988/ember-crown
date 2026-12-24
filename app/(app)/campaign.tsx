// app/(app)/campaign.tsx
// Campaign hub. One art banner per faction. Unlocked banners link to
// /campaign/[factionId] (URL form: spaces → underscores). Locked ones are
// dimmed and say how to unlock them.
//
// Release 1.4.1: restyled with ModeCard and bundled faction art, matching the
// Battle tab.

import React from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { usePlayerProfile } from '../../src/hooks/usePlayerProfile';
import { useCampaignProgress } from '../../src/hooks/useCampaignProgress';
import {
  useCampaignStages,
  getStagesByFaction,
} from '../../src/hooks/useCampaignStages';
import { FACTIONS } from '../../src/lib/factions';
import { ModeCard } from '../../src/components/battle/ModeCard';
import { FACTION_ART, FACTION_GLOW } from '../../src/components/battle/battleArt';
import { ScreenHeader } from '../../src/components/common/ScreenHeader';
import { EC } from '../../src/theme/ember';

const STAGES_PER_FACTION = 9;

export default function CampaignHubScreen() {
  const router = useRouter();
  const { profile, isLoading: profileLoading } = usePlayerProfile();
  const { progress, isLoading: progressLoading } = useCampaignProgress();
  const { stages, isLoading: stagesLoading } = useCampaignStages();

  const isLoading = profileLoading || progressLoading || stagesLoading;
  const unlockedFactions = profile?.unlocked_factions ?? [];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader title="Campaign" onBack={() => router.back()} />

      {isLoading ? (
        <View style={styles.loadingBlock}>
          <ActivityIndicator color={EC.gold} size="large" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.intro}>
            Six realms want the Ember Crown. Beat a faction&apos;s champion to unlock more.
          </Text>
          {FACTIONS.map((faction) => {
            const unlocked = unlockedFactions.includes(faction.id);
            const done = Math.min(STAGES_PER_FACTION, progress?.progress?.[faction.id] ?? 0);
            const complete = done >= STAGES_PER_FACTION;
            const next = getStagesByFaction(stages, faction.id).find(
              (s) => s.stage_number === done + 1,
            );
            return (
              <ModeCard
                key={faction.id}
                art={FACTION_ART[faction.id]}
                icon={complete ? 'crown' : 'campaign'}
                accent={FACTION_GLOW[faction.id]}
                kicker={
                  !unlocked
                    ? 'Locked'
                    : complete
                      ? 'Campaign complete'
                      : `${done} of ${STAGES_PER_FACTION} stages`
                }
                title={faction.name}
                subtitle={
                  !unlocked
                    ? faction.unlock_hint
                    : complete || !next
                      ? faction.description
                      : `Next: ${next.title}`
                }
                progress={unlocked ? done / STAGES_PER_FACTION : undefined}
                cta={complete ? 'Replay' : done > 0 ? 'Continue' : 'Begin'}
                locked={!unlocked}
                onPress={() => router.push(`/campaign/${faction.id.replace(/ /g, '_')}`)}
              />
            );
          })}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: 'transparent' },
  loadingBlock: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollContent: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 32, gap: 14 },
  intro: { color: EC.inkMuted, fontSize: 13, lineHeight: 19, textAlign: 'center' },
});
