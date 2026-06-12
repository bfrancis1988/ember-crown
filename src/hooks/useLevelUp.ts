// src/hooks/useLevelUp.ts
// Release 1.3.0 — detects when the player's derived level has increased and
// surfaces a one-time "Level Up" moment. Fires exactly once per level gained,
// gated by a per-account AsyncStorage marker so it survives the match
// round-trip and app restarts.
//
// Important: on the FIRST observation for an account/device (no stored marker),
// it baselines silently. This means existing players do NOT get a spurious
// celebration for the retroactive XP grant (scripts/backfill-xp.ts) — their
// real level is simply baselined the first time Home mounts post-update.

import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../contexts/AuthContext';
import { usePlayerStats } from './usePlayerStats';
import { levelForXp } from '../lib/leveling';

const storageKey = (uid: string) => `ember:last_celebrated_level:${uid}`;

export type PendingLevelUp = { from: number; to: number };

type Result = {
  pending: PendingLevelUp | null;
  dismiss: () => void;
};

export function useLevelUp(): Result {
  const { user } = useAuth();
  const { stats, isLoading } = usePlayerStats();
  const [pending, setPending] = useState<PendingLevelUp | null>(null);

  const uid = user?.uid ?? null;
  const level = levelForXp(stats?.total_xp ?? 0);

  useEffect(() => {
    // Wait for a signed-in user and a resolved stats subscription so we never
    // baseline against a transient level 1.
    if (!uid || isLoading) return;

    let cancelled = false;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(storageKey(uid));
        if (cancelled) return;

        const stored = raw != null ? parseInt(raw, 10) : NaN;
        if (Number.isNaN(stored)) {
          // First observation for this account on this device — baseline
          // silently (no celebration for historical / retroactive levels).
          await AsyncStorage.setItem(storageKey(uid), String(level));
          return;
        }

        if (level > stored) {
          setPending({ from: stored, to: level });
        } else if (level < stored) {
          // Defensive resync — XP only grows, so this shouldn't happen.
          await AsyncStorage.setItem(storageKey(uid), String(level));
        }
      } catch {
        // AsyncStorage failure must never block the UI; just skip the moment.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [uid, level, isLoading]);

  const dismiss = () => {
    setPending(null);
    if (uid) {
      AsyncStorage.setItem(storageKey(uid), String(level)).catch(() => {
        /* best-effort */
      });
    }
  };

  return { pending, dismiss };
}
