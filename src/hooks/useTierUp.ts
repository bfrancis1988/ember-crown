// src/hooks/useTierUp.ts
// Release 1.3.0 — detects when the player has reached a new Battle Mode tier
// (server-set highest_tier_reached) and surfaces a one-time tier-up moment with
// the boss-legendary reward. Mirrors useLevelUp: AsyncStorage-gated, fires once
// per tier, baselines silently on first observation (no spurious celebration
// for a player who already has rank when the feature ships).

import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../contexts/AuthContext';
import { usePlayerStats } from './usePlayerStats';
import { TIERS, BOSS_REWARD_BY_TIER, type Tier } from '../lib/rankTiers';

const storageKey = (uid: string) => `ember:last_celebrated_tier:${uid}`;

export type PendingTierUp = {
  tierIndex: number;
  tier: Tier;
  bossId: string;
};

type Result = {
  pending: PendingTierUp | null;
  dismiss: () => void;
};

export function useTierUp(): Result {
  const { user } = useAuth();
  const { stats, isLoading } = usePlayerStats();
  const [pending, setPending] = useState<PendingTierUp | null>(null);

  const uid = user?.uid ?? null;
  const reached = stats?.highest_tier_reached ?? -1;

  useEffect(() => {
    if (!uid || isLoading) return;

    let cancelled = false;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(storageKey(uid));
        if (cancelled) return;

        const stored = raw != null ? parseInt(raw, 10) : NaN;
        if (Number.isNaN(stored)) {
          await AsyncStorage.setItem(storageKey(uid), String(reached));
          return;
        }

        if (reached > stored && reached >= 0 && reached < TIERS.length) {
          // Celebrate the highest newly-reached tier (its boss was granted
          // server-side). Any skipped tiers' bosses are still granted; we just
          // show one moment.
          const tier = TIERS[reached];
          setPending({ tierIndex: reached, tier, bossId: BOSS_REWARD_BY_TIER[tier] });
        } else if (reached < stored) {
          await AsyncStorage.setItem(storageKey(uid), String(reached));
        }
      } catch {
        // AsyncStorage failure must never block the UI.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [uid, reached, isLoading]);

  const dismiss = () => {
    setPending(null);
    if (uid) {
      AsyncStorage.setItem(storageKey(uid), String(reached)).catch(() => {
        /* best-effort */
      });
    }
  };

  return { pending, dismiss };
}
