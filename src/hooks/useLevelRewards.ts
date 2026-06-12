// src/hooks/useLevelRewards.ts
// Release 1.3.0 — derives level-reward-track state from player_stats: the
// player's current (derived) level, how far rewards have been claimed, and
// whether there are unclaimed levels pending. Used for the rewards-track view
// and the "claimable" badge on Home.

import { usePlayerStats } from './usePlayerStats';
import { levelForXp } from '../lib/leveling';

type Result = {
  currentLevel: number;
  claimedThrough: number;
  pendingLevels: number; // count of levels with unclaimed rewards
  hasPending: boolean;
  isLoading: boolean;
};

export function useLevelRewards(): Result {
  const { stats, isLoading } = usePlayerStats();
  const currentLevel = levelForXp(stats?.total_xp ?? 0);
  // Pointer defaults to 1 (the starting level — nothing to claim).
  const claimedThrough = stats?.level_rewards_claimed_through ?? 1;
  const pendingLevels = Math.max(0, currentLevel - claimedThrough);
  return {
    currentLevel,
    claimedThrough,
    pendingLevels,
    hasPending: pendingLevels > 0,
    isLoading,
  };
}
