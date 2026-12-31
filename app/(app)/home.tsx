// app/(app)/home.tsx
// Phase 9 Session 2: redesigned home / landing screen. Onboarding
// branches (steps 0-3) preserved; step 4+ now renders a content-rich
// landing page (greeting, wallet, active commander preview, daily
// check-in placeholder, quick actions) instead of stacked-button list.
// Mode entries (Solo / Campaign / Tutorial / Forge / Guild) move to
// the bottom nav bar.

import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  ScrollView,
  Pressable,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../src/lib/firebase';
import { useAuth } from '../../src/contexts/AuthContext';
import { useSaveProgressModal } from '../../src/contexts/SaveProgressContext';
import { usePlayerProfile } from '../../src/hooks/usePlayerProfile';
import { usePlayerWallet } from '../../src/hooks/usePlayerWallet';
import { usePlayerActiveDeck } from '../../src/hooks/usePlayerActiveDeck';
import { completeOnboarding } from '../../src/lib/completeOnboarding';
import { FACTIONS } from '../../src/lib/factions';
import type { FactionId } from '../../src/lib/factions';
import type { CommanderEntry } from '../../src/types/commander';
import { QuestPreviewLine } from '../../src/components/quests/QuestPreviewLine';
import { EventBanner } from '../../src/components/events/EventBanner';
import { usePlayerStats } from '../../src/hooks/usePlayerStats';
import { useTutorialAutoOpen } from '../../src/hooks/useTutorialAutoOpen';
import { useLevelUp } from '../../src/hooks/useLevelUp';
import { useHoldRatingPrompt } from '../../src/lib/ratingPrompt';
import { useLevelRewards } from '../../src/hooks/useLevelRewards';
import { LevelProgressBar } from '../../src/components/level/LevelProgressBar';
import { LevelUpCelebration } from '../../src/components/level/LevelUpCelebration';
import { CurrencyBar } from '../../src/components/common/CurrencyBar';
import { GameIcon, type GameIconName } from '../../src/components/common/GameIcon';
import { EC, FONT } from '../../src/theme/ember';

export default function HomeScreen() {
  const { user, signOut } = useAuth();
  const { profile } = usePlayerProfile();
  const router = useRouter();

  const isOpeningTutorial = useTutorialAutoOpen(user?.uid ?? null, profile);

  const [isSigningOut, setIsSigningOut] = useState(false);

  // completeOnboarding state (preserved from prior version).
  const [completionError, setCompletionError] = useState<string | null>(null);
  const [completionAttempt, setCompletionAttempt] = useState(0);
  const isCompletingRef = useRef(false);

  useEffect(() => {
    if (!user) return;
    if (!profile) return;
    if (profile.onboarding_step !== 3) return;
    if (!profile.active_faction) return;
    if (isCompletingRef.current) return;
    if (completionError) return;

    isCompletingRef.current = true;
    completeOnboarding(user.uid, profile.active_faction as FactionId)
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : 'Unknown error';
        console.warn('completeOnboarding failed', msg);
        setCompletionError(msg);
      })
      .finally(() => {
        isCompletingRef.current = false;
      });
  }, [user, profile, completionError, completionAttempt]);

  const handleRetry = () => {
    setCompletionError(null);
    setCompletionAttempt((n) => n + 1);
  };

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await signOut();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      Alert.alert('Sign out failed', msg);
      setIsSigningOut(false);
    }
  };

  // Gate rendering on profile being loaded. Without this, returning users
  // briefly see the step-0 onboarding UI (Welcome / Choose Your Faction)
  // because `profile?.onboarding_step ?? 0` defaults to 0 while loading.
  // The root splash screen stays visible until profile resolves (see
  // app/_layout.tsx), so this should not produce a perceptible blank frame.
  if (!profile) return null;

  const username = profile.username;
  const step = profile.onboarding_step;

  // Onboarding branches 0-3 (faction picker, commander picker, provisioning,
  // provisioning error). Step 4+ falls through to the full landing layout,
  // except for the moment before the tutorial opens by itself.
  if (step < 4 || isOpeningTutorial) {
    const isProvisioning = isOpeningTutorial || (step === 3 && !completionError);
    const showProvisioningError = step === 3 && completionError !== null;

    return (
      <View style={styles.container}>
        <TouchableOpacity
          style={[styles.logoutCorner, isSigningOut && styles.disabled]}
          onPress={handleSignOut}
          disabled={isSigningOut}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Text style={styles.logoutCornerText}>Logout</Text>
        </TouchableOpacity>

        <View style={styles.center}>
          <Text style={styles.brand}>Ember Crown</Text>

          {isProvisioning ? (
            <>
              <ActivityIndicator color="#d4a04a" size="large" style={styles.spinner} />
              <Text style={styles.title}>Forging your destiny…</Text>
              <Text style={styles.subtitle}>
                Assembling your starter forces and royal treasury.
              </Text>
            </>
          ) : showProvisioningError ? (
            <>
              <Text style={styles.title}>Something went wrong</Text>
              <Text style={styles.subtitle}>{completionError}</Text>
              <TouchableOpacity style={styles.primaryButton} onPress={handleRetry}>
                <Text style={styles.primaryButtonText}>Try again</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.title}>Welcome, {username}</Text>
              <Text style={styles.subtitle}>
                {step === 2
                  ? `${profile?.active_faction ?? 'Your faction'} stands ready. A leader is needed.`
                  : 'Your campaign begins with a choice.'}
              </Text>
              <TouchableOpacity
                style={styles.primaryButton}
                onPress={() =>
                  router.push(step === 2 ? '/onboarding/commander' : '/onboarding/faction')
                }
              >
                <Text style={styles.primaryButtonText}>
                  {step === 2 ? 'Choose Your Commander' : 'Choose Your Faction'}
                </Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    );
  }

  // ─── Step 4+: full landing layout ────────────────────────────────────
  return (
    <LandingView
      username={username}
      onSignOut={handleSignOut}
      isSigningOut={isSigningOut}
    />
  );
}

// ─── LandingView ─────────────────────────────────────────────────────────

type LandingViewProps = {
  username: string;
  onSignOut: () => void;
  isSigningOut: boolean;
};

// Logout moved to Settings (Dec 2026); the sign-out props stay for callers.
function LandingView({ username }: LandingViewProps) {
  const router = useRouter();
  // Keep the header below the phone's status bar (the player name was
  // drawing under the clock on Android).
  const insets = useSafeAreaInsets();
  const { isAnonymous } = useAuth();
  const { showSaveModal } = useSaveProgressModal();
  const { profile } = usePlayerProfile();
  const { wallet } = usePlayerWallet();
  const { deck } = usePlayerActiveDeck();
  const { stats } = usePlayerStats();
  const { pending: levelUp, dismiss: dismissLevelUp } = useLevelUp();
  useHoldRatingPrompt(levelUp !== null);
  const { pendingLevels: levelRewardsPending } = useLevelRewards();
  const [commander, setCommander] = useState<CommanderEntry | null>(null);

  // Resolve the active commander (matches PlaySoloMatchButton's pattern).
  useEffect(() => {
    const id = profile?.selected_commander;
    if (!id) {
      setCommander(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const snap = await getDoc(doc(db, 'commander_library', id));
        if (cancelled) return;
        if (snap.exists()) {
          setCommander(snap.data() as CommanderEntry);
        }
      } catch {
        // Silent fail — preview just falls back to id below.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [profile?.selected_commander]);

  const factionMeta = profile?.active_faction
    ? FACTIONS.find((f) => f.id === profile.active_faction)
    : undefined;
  const accent = factionMeta?.color ?? '#d4a04a';

  // Legacy slots without a faction are Vanguard (same rule as the server).
  const activeFactionDeck = deck.filter(
    (s) => (s.faction || 'Vanguard Kingdoms') === profile?.active_faction,
  );
  const deckSize = activeFactionDeck.length;
  const deckReady = deckSize === 15;
  const initials = username.replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() || '?';

  // Dec 2026 screen redesign (design canvas, "Home"): player strip with a
  // settings gear (Logout now lives only in Settings), the drawn currency
  // bar, a commander hero card, one big Battle button, then events, quests
  // and shortcuts with drawn icons instead of emoji.
  return (
    <View style={styles.landingRoot}>
      <ScrollView
        contentContainerStyle={[styles.homeScroll, { paddingTop: insets.top + 8 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.playerRow}>
          <View style={styles.avatarRing}>
            <View style={styles.avatarInner}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
          </View>
          <Pressable
            onPress={() => router.push('/rewards')}
            style={({ pressed }) => [styles.playerInfo, pressed && styles.pressedDim]}
            accessibilityRole="button"
            accessibilityLabel="View level rewards"
          >
            <Text style={styles.playerName} numberOfLines={1}>{username}</Text>
            <LevelProgressBar totalXp={stats?.total_xp ?? 0} compact />
          </Pressable>
          {levelRewardsPending > 0 && (
            <Pressable
              onPress={() => router.push('/rewards')}
              style={({ pressed }) => [styles.claimPill, pressed && styles.pressedDim]}
              accessibilityRole="button"
              accessibilityLabel="Claim level rewards"
            >
              <Text style={styles.claimPillText}>CLAIM</Text>
            </Pressable>
          )}
          <Pressable
            onPress={() => router.push('/settings')}
            style={({ pressed }) => [styles.gearButton, pressed && styles.pressedDim]}
            accessibilityRole="button"
            accessibilityLabel="Settings"
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          >
            <GameIcon name="settings" size={18} color={EC.goldDeep} />
          </Pressable>
        </View>

        {isAnonymous && (
          <Pressable
            onPress={() => showSaveModal('manual')}
            style={({ pressed }) => [styles.saveBanner, pressed && styles.pressedDim]}
            accessibilityRole="button"
            accessibilityLabel="Save your progress by creating an account"
          >
            <Text style={styles.saveBannerText}>Save your progress: create a free account</Text>
          </Pressable>
        )}

        {wallet && <CurrencyBar wallet={wallet} />}

        <Pressable
          onPress={() => router.push('/guild-hall')}
          style={({ pressed }) => [styles.heroCard, pressed && styles.pressedDim]}
          accessibilityRole="button"
          accessibilityLabel={`Active commander ${commander?.name ?? ''}. Open the Guild Hall.`}
        >
          <View style={[StyleSheet.absoluteFill, { backgroundColor: accent, opacity: 0.25 }]} />
          {commander?.image_url ? (
            <ExpoImage
              source={{ uri: commander.image_url }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              contentPosition="top"
              cachePolicy="memory-disk"
            />
          ) : null}
          <View style={styles.heroShade} />
          <View style={styles.heroText}>
            <Text style={styles.heroLabel}>ACTIVE COMMANDER</Text>
            <Text style={styles.heroName} numberOfLines={1}>
              {commander?.name ?? profile?.selected_commander ?? 'Choose a commander'}
            </Text>
            <View style={styles.heroMetaRow}>
              <Text style={styles.heroMeta} numberOfLines={1}>
                {factionMeta?.name ?? profile?.active_faction ?? ''}
                {commander?.lane ? ` · ${commander.lane}` : ''}
              </Text>
              <View style={[styles.deckChip, deckReady ? styles.deckChipReady : styles.deckChipBuild]}>
                <Text style={[styles.deckChipText, deckReady ? styles.deckChipTextReady : styles.deckChipTextBuild]}>
                  {deckReady ? 'Deck 15 / 15 · Ready' : `Deck ${deckSize} / 15`}
                </Text>
              </View>
            </View>
          </View>
        </Pressable>

        <Pressable
          onPress={() => router.push('/battle')}
          style={({ pressed }) => [styles.battleButton, pressed && styles.battleButtonPressed]}
          accessibilityRole="button"
          accessibilityLabel="Battle"
        >
          <GameIcon name="battle" size={26} color="#fff3ec" strokeWidth={2} />
          <View>
            <Text style={styles.battleText}>BATTLE</Text>
            <Text style={styles.battleSub}>Solo · Battle Mode · Campaign</Text>
          </View>
        </Pressable>

        <EventBanner />
        <QuestPreviewLine />

        <View style={styles.shortcutRow}>
          <Shortcut icon="campaign" label="Campaign" onPress={() => router.push('/campaign')} />
          <Shortcut icon="library" label="Card Library" onPress={() => router.push('/library')} />
          {profile && !profile.tutorial_completed ? (
            <Shortcut icon="scroll" label="Tutorial" accent onPress={() => router.push('/tutorial')} />
          ) : (
            <Shortcut icon="help" label="How to Play" onPress={() => router.push('/how-to-play')} />
          )}
        </View>
      </ScrollView>

      {__DEV__ && (
        <TouchableOpacity
          style={styles.devProfileLink}
          onPress={() => router.push('/profile')}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={styles.devProfileLinkText}>dev: /profile</Text>
        </TouchableOpacity>
      )}

      {levelUp && (
        <LevelUpCelebration
          fromLevel={levelUp.from}
          toLevel={levelUp.to}
          onContinue={dismissLevelUp}
        />
      )}
    </View>
  );
}

// ─── Shortcut tile ───────────────────────────────────────────────────────

type ShortcutProps = {
  icon: GameIconName;
  label: string;
  accent?: boolean;
  onPress: () => void;
};

function Shortcut({ icon, label, accent, onPress }: ShortcutProps) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.shortcut,
        accent && styles.shortcutAccent,
        pressed && styles.pressedDim,
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <GameIcon name={icon} size={20} color={accent ? EC.gold : EC.goldDeep} />
      <Text style={styles.shortcutLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // ── Dec 2026 redesigned landing ──
  homeScroll: { padding: 16, paddingTop: 12, gap: 12 },
  pressedDim: { opacity: 0.75 },
  playerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatarRing: {
    width: 46, height: 46, borderRadius: 23, padding: 3,
    backgroundColor: EC.goldBg, borderWidth: 1.5, borderColor: EC.gold,
  },
  avatarInner: {
    flex: 1, borderRadius: 20, backgroundColor: '#16110a',
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { color: '#f6e3b4', fontFamily: FONT.displayHeavy, fontSize: 13 },
  playerInfo: { flex: 1, minWidth: 0, gap: 4 },
  playerName: { color: EC.ink, fontFamily: FONT.display, fontSize: 15 },
  claimPill: {
    height: 30, paddingHorizontal: 10, borderRadius: 15, justifyContent: 'center',
    borderWidth: 1, borderColor: EC.gold, backgroundColor: EC.goldBg,
  },
  claimPillText: { color: EC.goldSoft, fontFamily: FONT.display, fontSize: 11, letterSpacing: 1 },
  gearButton: {
    width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: EC.panelLine, backgroundColor: EC.well,
  },
  saveBanner: {
    paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10,
    borderWidth: 1, borderColor: '#4a7a2a', backgroundColor: 'rgba(31,58,36,0.6)',
  },
  saveBannerText: { color: '#bfeac6', fontSize: 13, fontWeight: '600', textAlign: 'center' },
  heroCard: {
    height: 230, borderRadius: 12, overflow: 'hidden', justifyContent: 'flex-end',
    borderWidth: 1, borderColor: EC.goldRim, backgroundColor: '#16110a',
  },
  heroShade: {
    position: 'absolute', left: 0, right: 0, bottom: 0, height: 108,
    backgroundColor: 'rgba(10,8,6,0.82)',
  },
  heroText: { paddingHorizontal: 14, paddingBottom: 12, gap: 4 },
  heroLabel: { color: EC.goldDeep, fontSize: 10, fontWeight: '700', letterSpacing: 1.6 },
  heroName: { color: EC.ink, fontFamily: FONT.displayHeavy, fontSize: 22 },
  heroMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heroMeta: { flex: 1, color: EC.inkSoft, fontSize: 12 },
  deckChip: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 10, borderWidth: 1 },
  deckChipReady: { backgroundColor: '#1f3a24', borderColor: EC.green },
  deckChipBuild: { backgroundColor: EC.goldBg, borderColor: EC.goldRim },
  deckChipText: { fontSize: 11, fontWeight: '700' },
  deckChipTextReady: { color: '#bfeac6' },
  deckChipTextBuild: { color: EC.goldSoft },
  battleButton: {
    height: 64, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 12, backgroundColor: EC.emberDeep, borderWidth: 1, borderColor: EC.emberRim,
  },
  battleButtonPressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  battleText: { color: '#fff3ec', fontFamily: FONT.displayHeavy, fontSize: 22, letterSpacing: 3 },
  battleSub: { color: '#ffd9cc', fontSize: 11 },
  shortcutRow: { flexDirection: 'row', gap: 8 },
  shortcut: {
    flex: 1, height: 62, borderRadius: 10, alignItems: 'center', justifyContent: 'center', gap: 5,
    backgroundColor: EC.panel, borderWidth: 1, borderColor: EC.panelLine,
  },
  shortcutAccent: { borderColor: EC.gold },
  shortcutLabel: { color: '#e8dcc0', fontFamily: FONT.display, fontSize: 11 },

  // ── Onboarding states (steps 0-3) — kept compatible with prior styling
  container: {
    flex: 1,
    backgroundColor: 'transparent',
    paddingHorizontal: 24,
  },
  logoutCorner: {
    position: 'absolute',
    top: 56,
    right: 24,
    zIndex: 1,
  },
  logoutCornerText: {
    color: '#888',
    fontSize: 14,
    fontWeight: '500',
  },
  // Update 1.0.2: Save Progress CTA for anonymous players. Sits to the
  // left of Logout in the same top-right corner. Bordered to read as a
  // mild call-to-action, not as decoration.
  saveProgressCorner: {
    position: 'absolute',
    top: 50,
    right: 90,
    zIndex: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#4a7a2a',
  },
  saveProgressCornerPressed: {
    opacity: 0.7,
  },
  saveProgressCornerText: {
    color: '#9bca6e',
    fontSize: 12,
    fontWeight: '600',
  },
  disabled: { opacity: 0.5 },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  brand: {
    color: '#666',
    fontSize: 14,
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 32,
  },
  title: {
    color: '#fff',
    fontSize: 28,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 12,
  },
  subtitle: {
    color: '#bbb',
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 32,
    paddingHorizontal: 8,
  },
  primaryButton: {
    height: 52,
    paddingHorizontal: 32,
    borderRadius: 10,
    backgroundColor: '#d4a04a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#111',
    fontSize: 16,
    fontWeight: '700',
  },
  spinner: { marginBottom: 24 },

  // ── Step 4+ landing layout
  landingRoot: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  landingScroll: {
    paddingHorizontal: 20,
    paddingTop: 56,
    paddingBottom: 96, // 72 nav + 24 buffer so Settings link clears the bar
  },
  greeting: {
    color: '#bbb',
    fontSize: 16,
    fontWeight: '500',
  },
  greetingName: {
    color: '#fff',
    fontSize: 28,
    fontWeight: '800',
    marginTop: 2,
    marginBottom: 18,
  },
  levelTrackPressable: {
    position: 'relative',
  },
  levelTrackPressed: {
    opacity: 0.85,
  },
  claimBadge: {
    position: 'absolute',
    top: 6,
    right: 8,
    backgroundColor: '#4caf50',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  claimBadgeText: {
    color: '#0a0a0a',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  walletStrip: {
    backgroundColor: 'rgba(20, 20, 26, 0.85)',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    marginBottom: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#222',
  },
  walletText: {
    color: '#ddd',
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  commanderCard: {
    flexDirection: 'row',
    backgroundColor: 'rgba(20, 20, 26, 0.85)',
    borderRadius: 12,
    borderLeftWidth: 4,
    borderColor: '#222',
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
    marginBottom: 18,
  },
  commanderCardPressed: {
    opacity: 0.85,
  },
  commanderArt: {
    width: 90,
    height: 110,
    borderRadius: 8,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  commanderArtFallback: {
    color: '#fff',
    fontSize: 36,
    opacity: 0.7,
  },
  commanderInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  commanderLabel: {
    color: '#888',
    fontSize: 11,
    letterSpacing: 1,
    textTransform: 'uppercase',
    fontWeight: '700',
    marginBottom: 4,
  },
  commanderName: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  commanderMeta: {
    color: '#bbb',
    fontSize: 13,
    marginTop: 2,
  },
  deckBadge: {
    color: '#888',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 8,
  },
  sectionLabel: {
    color: '#888',
    fontSize: 11,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    fontWeight: '700',
    marginBottom: 8,
  },
  quickActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 22,
  },
  quickAction: {
    flex: 1,
    backgroundColor: 'rgba(20, 20, 26, 0.85)',
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#222',
    paddingVertical: 16,
    alignItems: 'center',
  },
  quickActionAccent: {
    backgroundColor: '#d4a04a',
    borderColor: '#d4a04a',
  },
  quickActionPressed: {
    opacity: 0.8,
  },
  quickActionIcon: {
    fontSize: 22,
    color: '#ddd',
  },
  quickActionIconAccent: {
    color: '#111',
  },
  quickActionLabel: {
    color: '#ddd',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 4,
    letterSpacing: 0.3,
  },
  quickActionLabelAccent: {
    color: '#111',
  },
  howToPlayLink: {
    marginTop: 4,
    paddingVertical: 8,
    alignItems: 'center',
  },
  howToPlayLinkText: {
    color: '#666',
    fontSize: 13,
  },
  settingsLink: {
    position: 'absolute',
    bottom: 84, // sits above the 72px bottom nav with a 12px gap
    right: 20,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  settingsLinkText: {
    color: '#666',
    fontSize: 12,
  },
  devProfileLink: {
    position: 'absolute',
    bottom: 84,
    left: 20,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  devProfileLinkText: {
    color: '#553',
    fontSize: 11,
  },
});
