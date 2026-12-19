// src/components/guild-hall/CommanderPicker.tsx
// Compact horizontal selector for the 3 commanders of the active faction.
// Highlights the currently selected commander; tapping any other tile fires
// onSelectCommander to update the active commander on the player profile.

import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { FACTIONS, type FactionId } from '../../lib/factions';
import { LEVEL_LOCKED_COMMANDER_IDS } from '../../lib/levelRewards';
import type { CommanderEntry } from '../../types/commander';

type Props = {
  factionId: FactionId;
  selectedCommanderId: string | null;
  onSelectCommander: (commanderId: string) => void;
  // Long-press a tile to open a read-only detail view (tap still selects).
  onViewCommander?: (commander: CommanderEntry) => void;
  // Release 1.3.0 — commander_ids the player has unlocked via the level-reward
  // track. Level-gated commanders not in this list are hidden (not selectable).
  unlockedCommanders?: string[];
};

function CommanderArtSquare({
  imageUrl,
  factionColor,
}: {
  imageUrl: string | undefined;
  factionColor: string;
}) {
  const [error, setError] = useState(false);
  const showImage = !!imageUrl && !error;
  return (
    <View style={[styles.art, { backgroundColor: factionColor }]}>
      {showImage && (
        <ExpoImage
          source={{ uri: imageUrl! }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          // Commander art is portrait: anchor to the top so a short tile
          // shows the face, not the chest (heads were being cut off).
          contentPosition="top"
          transition={200}
          onError={() => setError(true)}
        />
      )}
    </View>
  );
}

export function CommanderPicker({
  factionId,
  selectedCommanderId,
  onSelectCommander,
  onViewCommander,
  unlockedCommanders,
}: Props) {
  const [commanders, setCommanders] = useState<CommanderEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const factionColor = FACTIONS.find((f) => f.id === factionId)?.color ?? '#888';

  // Level-gated commanders are only shown once unlocked via the rewards track.
  const visibleCommanders = commanders.filter(
    (c) =>
      !LEVEL_LOCKED_COMMANDER_IDS.includes(c.commander_id) ||
      (unlockedCommanders ?? []).includes(c.commander_id),
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const q = query(
          collection(db, 'commander_library'),
          where('faction', '==', factionId)
        );
        const snap = await getDocs(q);
        if (cancelled) return;
        setCommanders(snap.docs.map((d) => d.data() as CommanderEntry));
      } catch (err) {
        console.warn('CommanderPicker: fetch failed', err);
        if (!cancelled) setCommanders([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [factionId]);

  return (
    <View style={styles.container}>
      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator color="#666" size="small" />
        </View>
      ) : (
        <View style={styles.row}>
          {visibleCommanders.map((c) => {
            const selected = c.commander_id === selectedCommanderId;
            return (
              <Pressable
                key={c.commander_id}
                onPress={() => onSelectCommander(c.commander_id)}
                onLongPress={onViewCommander ? () => onViewCommander(c) : undefined}
                style={[
                  styles.tile,
                  selected && {
                    borderColor: '#4caf50',
                    borderWidth: 2,
                  },
                  !selected && styles.dim,
                ]}
              >
                <CommanderArtSquare
                  imageUrl={c.image_url}
                  factionColor={factionColor}
                />
                <Text style={styles.name} numberOfLines={1}>
                  {c.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
      {!loading && onViewCommander && visibleCommanders.length > 0 && (
        <Text style={styles.hint}>Hold a commander to view details</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 4,
  },
  loading: {
    height: 70,
    justifyContent: 'center',
    alignItems: 'center',
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  tile: {
    flex: 1,
    backgroundColor: '#1a1a1a',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#333',
    padding: 6,
    alignItems: 'center',
  },
  dim: {
    opacity: 0.7,
  },
  art: {
    width: '100%',
    height: 84,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 4,
  },
  name: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  hint: {
    color: '#666',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 6,
  },
});
