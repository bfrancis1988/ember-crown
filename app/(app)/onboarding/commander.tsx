// app/(app)/onboarding/commander.tsx
// Commander picker. Reads profile.active_faction (set in the faction picker)
// and queries commander_library for the 3 commanders of that faction.

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { useRouter } from 'expo-router';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../../../src/lib/firebase';
import { usePlayerProfile } from '../../../src/hooks/usePlayerProfile';
import { useAuth } from '../../../src/contexts/AuthContext';
import { Analytics, fireOnceAnalyticsEvent } from '../../../src/lib/analytics';
import { FACTIONS } from '../../../src/lib/factions';
import { LEVEL_LOCKED_COMMANDER_IDS } from '../../../src/lib/levelRewards';
import type { CommanderEntry } from '../../../src/types/commander';

function CommanderArt({
  imageUrl,
  fallbackName,
  factionColor,
}: {
  imageUrl: string | undefined;
  fallbackName: string;
  factionColor: string;
}) {
  const [error, setError] = useState(false);
  const showImage = !!imageUrl && !error;
  return (
    <View style={[styles.art, { backgroundColor: factionColor }]}>
      {showImage ? (
        <ExpoImage
          source={{ uri: imageUrl }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          contentPosition="top"
          transition={200}
          onError={() => setError(true)}
        />
      ) : (
        <Text style={styles.artText}>{fallbackName}</Text>
      )}
    </View>
  );
}

export default function CommanderPickerScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { profile, isLoading, updateProfile } = usePlayerProfile();
  const [commanders, setCommanders] = useState<CommanderEntry[] | null>(null);
  const [committingId, setCommittingId] = useState<string | null>(null);

  const activeFaction = profile?.active_faction ?? null;
  const factionMeta = FACTIONS.find((f) => f.id === activeFaction);

  // Level-gated commanders are excluded until unlocked via the rewards track.
  // For onboarding (brand-new player), this leaves only the 3 starter commanders.
  const visibleCommanders =
    commanders?.filter(
      (c) =>
        !LEVEL_LOCKED_COMMANDER_IDS.includes(c.commander_id) ||
        (profile?.unlocked_commanders ?? []).includes(c.commander_id),
    ) ?? null;

  useEffect(() => {
    if (!activeFaction) return;
    let cancelled = false;
    (async () => {
      try {
        const q = query(
          collection(db, 'commander_library'),
          where('faction', '==', activeFaction)
        );
        const snap = await getDocs(q);
        if (cancelled) return;
        setCommanders(snap.docs.map((d) => d.data() as CommanderEntry));
      } catch (err) {
        console.warn('CommanderPicker: fetch failed', err);
        if (!cancelled) setCommanders([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeFaction]);

  const handleChoose = async (commander: CommanderEntry) => {
    setCommittingId(commander.commander_id);
    try {
      await updateProfile({
        selected_commander: commander.commander_id,
        onboarding_step: 3,
      });
      if (user) {
        void fireOnceAnalyticsEvent(user.uid, 'commander_picked', () =>
          Analytics.commanderPicked(commander.commander_id),
        );
      }
      // Home is already open underneath and is showing "Forging your destiny"
      // by now. Going back to it avoids mounting a second, briefly blank Home.
      router.dismissTo('/home');
    } catch (err: any) {
      Alert.alert('Could not save commander', err?.message ?? 'Unknown error');
      setCommittingId(null);
    }
  };

  // The faction picker opens this screen directly, so the profile is still
  // loading on the first render. Without this, "No faction selected" flashes.
  if (isLoading) {
    return (
      <View style={styles.containerCentered}>
        <ActivityIndicator color="#fff" />
      </View>
    );
  }

  if (!activeFaction || !factionMeta) {
    return (
      <View style={styles.containerCentered}>
        <Text style={styles.errorTitle}>No faction selected</Text>
        <Text style={styles.errorBody}>
          Choose a faction first before picking a commander.
        </Text>
        <TouchableOpacity
          style={styles.returnButton}
          onPress={() => router.replace('/home')}
        >
          <Text style={styles.returnButtonText}>Return to Home</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (visibleCommanders === null) {
    return (
      <View style={styles.containerCentered}>
        <ActivityIndicator color="#fff" />
      </View>
    );
  }

  if (visibleCommanders.length === 0) {
    return (
      <View style={styles.containerCentered}>
        <Text style={styles.errorTitle}>No commanders found</Text>
        <Text style={styles.errorBody}>
          We couldn't find any commanders for {factionMeta.name}. Please contact support.
        </Text>
        <TouchableOpacity
          style={styles.returnButton}
          onPress={() => router.replace('/home')}
        >
          <Text style={styles.returnButtonText}>Return to Home</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
      <Text style={styles.header}>Choose Your Commander</Text>
      <Text style={styles.subtitle}>
        {factionMeta.name} stands ready. Pick your leader.
      </Text>

      <View style={styles.explainerCard}>
        <Text style={styles.explainerHeader}>About your commander</Text>
        <Text style={styles.explainerBody}>
          Your commander accompanies your deck into every match.
        </Text>
        <Text style={styles.explainerBullet}>
          • Each commander specializes in one lane (Melee, Ranged, or Siege)
        </Text>
        <Text style={styles.explainerBullet}>
          • Their active ability buffs that lane with +1 Power per card, once per match
        </Text>
        <Text style={styles.explainerBullet}>
          • They have a passive that's always on
        </Text>
        <Text style={styles.explainerFooter}>
          Choose your commander based on the lane you want to dominate.
        </Text>
      </View>

      {visibleCommanders.map((commander) => {
        const isCommitting = committingId === commander.commander_id;
        const isAnyCommitting = committingId !== null;
        return (
          <View key={commander.commander_id} style={styles.card}>
            <CommanderArt
              imageUrl={commander.image_url}
              fallbackName={commander.name}
              factionColor={factionMeta.color}
            />

            <View style={styles.cardBody}>
              <View style={styles.nameRow}>
                <Text style={styles.commanderName}>{commander.name}</Text>
                <View style={[styles.laneBadge, { borderColor: factionMeta.color }]}>
                  <Text style={[styles.laneBadgeText, { color: factionMeta.color }]}>
                    {commander.lane}
                  </Text>
                </View>
              </View>

              <Text style={styles.abilityLabel}>Passive</Text>
              <Text style={styles.abilityText}>{commander.passive.description}</Text>

              <Text style={styles.abilityLabel}>Active</Text>
              <Text style={styles.abilityText}>{commander.active.description}</Text>

              <TouchableOpacity
                style={[
                  styles.chooseButton,
                  { backgroundColor: factionMeta.color },
                  isAnyCommitting && styles.chooseButtonDisabled,
                ]}
                onPress={() => handleChoose(commander)}
                disabled={isAnyCommitting}
              >
                <Text style={styles.chooseButtonText}>
                  {isCommitting ? 'Saving…' : 'Choose'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  containerCentered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
    paddingHorizontal: 24,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 64,
    paddingBottom: 32,
  },
  header: {
    color: '#fff',
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 8,
  },
  subtitle: {
    color: '#aaa',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 24,
  },
  explainerCard: {
    backgroundColor: '#161616',
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#2a2a2a',
    padding: 14,
    marginBottom: 24,
  },
  explainerHeader: {
    color: '#d4a04a',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  explainerBody: {
    color: '#bbb',
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 8,
  },
  explainerBullet: {
    color: '#9a9a9a',
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 4,
    paddingLeft: 4,
  },
  explainerFooter: {
    color: '#bbb',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 8,
    fontStyle: 'italic',
  },
  card: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#2a2a2a',
  },
  art: {
    width: '100%',
    aspectRatio: 5 / 7,
    justifyContent: 'center',
    alignItems: 'center',
  },
  artText: {
    color: '#fff',
    fontSize: 24,
    fontWeight: '700',
    textAlign: 'center',
    paddingHorizontal: 16,
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  cardBody: {
    padding: 16,
  },
  nameRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  commanderName: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '700',
    flex: 1,
    marginRight: 12,
  },
  laneBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  laneBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  abilityLabel: {
    color: '#888',
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: 8,
    marginBottom: 4,
  },
  abilityText: {
    color: '#ddd',
    fontSize: 14,
    lineHeight: 20,
  },
  chooseButton: {
    height: 48,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 16,
  },
  chooseButtonDisabled: {
    opacity: 0.5,
  },
  chooseButtonText: {
    color: '#111',
    fontSize: 16,
    fontWeight: '700',
  },
  errorTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'center',
  },
  errorBody: {
    color: '#aaa',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
  },
  returnButton: {
    height: 48,
    paddingHorizontal: 24,
    borderRadius: 10,
    backgroundColor: '#444',
    justifyContent: 'center',
    alignItems: 'center',
  },
  returnButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
  },
});
