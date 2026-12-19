// src/components/level/CommanderUnlockCelebration.tsx
// Release 1.3.0 — full-screen celebration shown when a level-reward claim
// unlocks one or more commanders. Mirrors campaign/FactionUnlockCelebration.
// Resolves names/art from the cached commander_library.

import React, { useEffect, useRef } from 'react';
import {
  Animated,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { useCommanderLibrary } from '../../hooks/useCommanderLibrary';
import { FACTIONS } from '../../lib/factions';

type Props = {
  commanderIds: string[];
  onContinue: () => void;
};

const FADE_MS = 200;

export function CommanderUnlockCelebration({ commanderIds, onContinue }: Props) {
  const { commanders } = useCommanderLibrary();
  const byId = new Map(commanders.map((c) => [c.commander_id, c]));
  const unlocked = commanderIds
    .map((id) => byId.get(id))
    .filter((c): c is NonNullable<typeof c> => !!c);

  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const contentOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: FADE_MS,
        useNativeDriver: true,
      }),
      Animated.timing(contentOpacity, {
        toValue: 1,
        duration: FADE_MS,
        useNativeDriver: true,
      }),
    ]).start();
  }, [backdropOpacity, contentOpacity]);

  const header =
    commanderIds.length > 1
      ? '★ NEW COMMANDERS UNLOCKED ★'
      : '★ NEW COMMANDER UNLOCKED ★';

  return (
    <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]}>
      <Animated.View style={[styles.content, { opacity: contentOpacity }]}>
        <Text style={styles.header}>{header}</Text>

        {unlocked.map((c) => {
          const meta = FACTIONS.find((f) => f.id === c.faction);
          const color = meta?.color ?? '#d4a04a';
          return (
            <View key={c.commander_id} style={[styles.card, { borderColor: color }]}>
              <View style={[styles.art, { backgroundColor: color }]}>
                {c.image_url ? (
                  <ExpoImage
                    source={{ uri: c.image_url }}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                    contentPosition="top"
                  />
                ) : null}
              </View>
              <View style={styles.info}>
                <Text style={styles.name}>{c.name}</Text>
                <Text style={styles.meta}>
                  {c.lane} · {meta?.name ?? c.faction}
                </Text>
                <Text style={styles.passive} numberOfLines={2}>
                  {c.passive?.description ?? ''}
                </Text>
              </View>
            </View>
          );
        })}

        <Text style={styles.hint}>Equip from the Guild Hall.</Text>

        <TouchableOpacity style={styles.continueButton} onPress={onContinue}>
          <Text style={styles.continueButtonText}>Continue</Text>
        </TouchableOpacity>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.92)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 300,
    paddingHorizontal: 20,
  },
  content: {
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
  },
  header: {
    color: '#f5e7c2',
    fontSize: 15,
    letterSpacing: 2.5,
    fontWeight: '900',
    textAlign: 'center',
    marginBottom: 22,
    textTransform: 'uppercase',
  },
  card: {
    width: '100%',
    flexDirection: 'row',
    backgroundColor: 'rgba(20,20,26,0.95)',
    borderRadius: 12,
    borderWidth: 2,
    padding: 12,
    marginBottom: 12,
    alignItems: 'center',
  },
  art: {
    width: 72,
    height: 90,
    borderRadius: 8,
    overflow: 'hidden',
    marginRight: 14,
  },
  info: {
    flex: 1,
  },
  name: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '800',
  },
  meta: {
    color: '#bbb',
    fontSize: 13,
    marginTop: 2,
    marginBottom: 6,
  },
  passive: {
    color: '#9a9a9a',
    fontSize: 12,
    lineHeight: 17,
  },
  hint: {
    color: '#888',
    fontSize: 13,
    marginTop: 4,
    marginBottom: 20,
  },
  continueButton: {
    width: '100%',
    height: 50,
    borderRadius: 8,
    backgroundColor: '#d4a04a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  continueButtonText: {
    color: '#111',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 1,
  },
});
