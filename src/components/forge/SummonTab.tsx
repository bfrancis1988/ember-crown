// src/components/forge/SummonTab.tsx
// Phase 9 Session 2: extracted summon body. Renders the 3 banner cards and
// drives the summonCard Cloud Function. Used by the Forge's Summon tab
// (the old standalone /summon route now redirects to the Forge).
//
// The host screen owns the top-bar + wallet-strip chrome. This component is
// just the scrolling banner list + result modal.

import React, { useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { httpsCallable } from 'firebase/functions';
import { doc, getDoc } from 'firebase/firestore';
import { db, functions } from '../../lib/firebase';
import { Analytics, fireOnceAnalyticsEvent } from '../../lib/analytics';
import { useAuth } from '../../contexts/AuthContext';
import { BANNERS, type BannerId, type Rarity } from '../../lib/banners';
import { useWalletAndCanSummon } from '../../hooks/useWalletAndCanSummon';
import { BannerCard } from '../summon/BannerCard';
import { FreeSummonCard } from '../summon/FreeSummonCard';
import { AD_OUTCOME_COPY, showRewardedAd } from '../../lib/admob';
import {
  SummonResultModal,
  type SummonResult,
} from '../summon/SummonResultModal';
import type { CardLibraryEntry } from '../../types/card';
import { SummonCrystalAnimation } from '../summon/SummonCrystalAnimation';
import { RARITY_CRYSTAL_COLORS } from '../summon/rarityColors';
import { resetAllSummonSkipState } from '../summon/summonSkipStorage';
import { SummonPending } from '../summon/SummonPending';
import { BANNER_DOOR, DOORS, RARITY_DOOR } from '../summon/summonArt';
import { Image as ExpoImage } from 'expo-image';
import {
  freeSummonErrorCopy,
  isRetryableSummonError,
  summonErrorCopy,
} from '../../lib/summonErrors';

type SummonInput = { bannerId: BannerId; via_ad?: boolean };

// Dec 2026 screen review: the full summon sequence now plays on every pull.
//   tap → 'forming'   neutral crystal while the server picks the card
//       → 'cracking'  SummonCrystalAnimation in the rarity's colour
//       → result      SummonResultModal reveals the card straight away
// The crystal animation used to be reachable only from the dev test strip;
// real pulls went straight to a plain fade-in card.
type Stage = 'idle' | 'forming' | 'cracking' | 'result';

export function SummonTab() {
  const { user } = useAuth();
  const { canSummon, wallet } = useWalletAndCanSummon();

  const [stage, setStage] = useState<Stage>('idle');
  const [isPulling, setIsPulling] = useState<BannerId | null>(null);
  const [lastResult, setLastResult] = useState<SummonResult | null>(null);
  const [lastResultCard, setLastResultCard] = useState<CardLibraryEntry | null>(null);
  const [lastBannerId, setLastBannerId] = useState<BannerId | null>(null);

  // Free summon for an ad (every 4 hours). adCredit = ad watched, summon not
  // delivered yet, so a dropped connection doesn't cost a second ad.
  const [isWatchingAd, setIsWatchingAd] = useState(false);
  const [adCredit, setAdCredit] = useState(false);
  const [adMessage, setAdMessage] = useState<string | null>(null);
  const [lastPullWasFree, setLastPullWasFree] = useState(false);

  async function handleFreeSummon() {
    if (isPulling || isWatchingAd) return;
    setAdMessage(null);
    if (!adCredit) {
      setIsWatchingAd(true);
      const outcome = await showRewardedAd('free_summon');
      if (outcome !== 'earned') {
        setIsWatchingAd(false);
        setAdMessage(AD_OUTCOME_COPY[outcome]);
        return;
      }
      setAdCredit(true);
      // Let the ad screen finish closing before the summon modal opens.
      await new Promise((r) => setTimeout(r, 350));
      setIsWatchingAd(false);
    }
    await handlePull('common', true);
  }

  async function handlePull(bannerId: BannerId, viaAd = false) {
    if (isPulling) return;
    const banner = BANNERS.find((b) => b.id === bannerId);
    setIsPulling(bannerId);
    setLastBannerId(bannerId);
    setLastPullWasFree(viaAd);
    setLastResult(null);
    setLastResultCard(null);
    setStage('forming');
    try {
      const fn = httpsCallable<SummonInput, SummonResult>(functions, 'summonCard');
      const result = (await fn(viaAd ? { bannerId, via_ad: true } : { bannerId })).data;
      if (viaAd) {
        setAdCredit(false);
        void Analytics.adReward('free_summon');
      }
      const cardSnap = await getDoc(doc(db, 'card_library', result.card_id));
      const cardData = cardSnap.exists() ? (cardSnap.data() as CardLibraryEntry) : null;
      if (user) {
        fireOnceAnalyticsEvent(user.uid, `first_summon:${bannerId}`, () =>
          Analytics.firstSummon(bannerId),
        ).catch(() => {/* best-effort */});
      }
      setLastResult(result);
      setLastResultCard(cardData);
      setStage('cracking');
    } catch (err) {
      setStage('idle');
      if (viaAd && !isRetryableSummonError(err)) setAdCredit(false);
      const copy = viaAd
        ? freeSummonErrorCopy(err)
        : summonErrorCopy(err, banner?.currency ?? 'coins');
      // Let the summon modal finish closing first: an alert raised while a
      // modal is dismissing can be dropped on iOS.
      setTimeout(() => Alert.alert(copy.title, copy.message), 350);
    } finally {
      setIsPulling(null);
    }
  }

  function closeResult() {
    setStage('idle');
    setLastResult(null);
    setLastResultCard(null);
  }

  const handlePullAgain = () => {
    if (!lastBannerId) return;
    handlePull(lastBannerId);
  };

  const canPullAgain = lastBannerId ? canSummon[lastBannerId] : false;

  return (
    <>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {__DEV__ && <DevCrystalTestStrip />}
        <FreeSummonCard
          lastFreeSummonAt={wallet?.last_free_summon_at ?? null}
          hasCredit={adCredit}
          isBusy={isWatchingAd}
          disabled={!wallet || isPulling !== null}
          message={adMessage}
          onPress={handleFreeSummon}
        />

        {BANNERS.map((banner) => (
          <View key={banner.id} style={styles.bannerWrap}>
            <BannerCard
              banner={banner}
              canAfford={canSummon[banner.id]}
              onPress={() => {
                if (!isWatchingAd) void handlePull(banner.id);
              }}
              isPulling={isPulling === banner.id}
              affordCount={
                wallet ? Math.floor((wallet[banner.currency] ?? 0) / banner.cost) : undefined
              }
            />
          </View>
        ))}
      </ScrollView>

      {/* One modal for the whole sequence: pending crystal → rarity crystal
          → card reveal. Swapping between two native modals is unreliable on
          iOS, so the reveal renders embedded here. */}
      <Modal
        visible={stage !== 'idle'}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (stage === 'result') closeResult();
        }}
      >
        {stage === 'result' ? (
          <SummonResultModal
            result={lastResult}
            cardLibraryEntry={lastResultCard}
            instantReveal
            embedded
            onClose={closeResult}
            onPullAgain={lastPullWasFree ? undefined : handlePullAgain}
            canPullAgain={canPullAgain && !isPulling}
          />
        ) : (
          <View style={styles.summonBackdrop}>
            {/* Brad's door art behind the crystal: the banner's door while
                the server picks, then the door of the rarity you pulled. */}
            <ExpoImage
              source={
                DOORS[
                  stage === 'cracking' && lastResult
                    ? RARITY_DOOR[lastResult.rarity]
                    : BANNER_DOOR[lastBannerId ?? 'common']
                ]
              }
              style={[StyleSheet.absoluteFill, styles.summonDoor]}
              contentFit="cover"
              transition={350}
            />
            {stage === 'forming' && <SummonPending />}
            {stage === 'cracking' && lastResult && (
              <SummonCrystalAnimation
                rarity={lastResult.rarity}
                onComplete={() => setStage('result')}
              />
            )}
          </View>
        )}
      </Modal>
    </>
  );
}

// ─── Dev-only crystal animation test strip ─────────────────────────────
// Renders the SummonCrystalAnimation in its own Modal — bypasses the
// summonCard Cloud Function entirely so no currency is spent. Will be
// stripped from production builds by the __DEV__ guard at the call site.

const TEST_RARITIES: Rarity[] = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];

function DevCrystalTestStrip() {
  const [testRarity, setTestRarity] = useState<Rarity | null>(null);

  return (
    <>
      <View style={devStyles.strip}>
        <Text style={devStyles.label}>DEV crystal test</Text>
        <View style={devStyles.chipRow}>
          {TEST_RARITIES.map((r) => (
            <Pressable
              key={r}
              style={({ pressed }) => [
                devStyles.chip,
                { borderColor: RARITY_CRYSTAL_COLORS[r] },
                pressed && devStyles.chipPressed,
              ]}
              onPress={() => setTestRarity(r)}
            >
              <Text style={[devStyles.chipText, { color: RARITY_CRYSTAL_COLORS[r] }]}>
                {r}
              </Text>
            </Pressable>
          ))}
          <Pressable
            style={({ pressed }) => [
              devStyles.chip,
              devStyles.resetChip,
              pressed && devStyles.chipPressed,
            ]}
            onPress={() => {
              resetAllSummonSkipState()
                .then(() => Alert.alert('Skip state cleared', 'All rarities back to first-view delay.'))
                .catch(() => Alert.alert('Reset failed', 'Could not clear AsyncStorage.'));
            }}
          >
            <Text style={[devStyles.chipText, { color: '#aaa' }]}>Reset skip</Text>
          </Pressable>
        </View>
      </View>

      <Modal
        visible={testRarity !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setTestRarity(null)}
      >
        <View style={devStyles.modalBackdrop}>
          {testRarity !== null && (
            <SummonCrystalAnimation
              rarity={testRarity}
              onComplete={() => setTestRarity(null)}
            />
          )}
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 32,
  },
  bannerWrap: { marginBottom: 14 },
  summonBackdrop: { flex: 1, backgroundColor: '#050407' },
  summonDoor: { opacity: 0.45 },
});

const devStyles = StyleSheet.create({
  strip: {
    marginBottom: 16,
    padding: 10,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#444',
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  label: {
    color: '#888',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 6,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  resetChip: {
    borderColor: '#555',
  },
  chipPressed: {
    opacity: 0.6,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
  },
});
