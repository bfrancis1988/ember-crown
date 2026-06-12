// Release 1.1.0 — lifetime match counters. Server-only writes via
// functions/src/lib/playerStats.ts on each claim. Owner-readable.

import { Timestamp } from 'firebase/firestore';

export type PlayerStats = {
  player_id: string;
  total_matches: number;
  total_wins: number;
  // Release 1.3.0 — lifetime XP (server-authoritative; +100 win / +40 loss per
  // claim, tutorial excluded). Player LEVEL is derived from this via
  // src/lib/leveling.ts, never stored. Optional for docs predating the migration.
  total_xp?: number;
  // Set true by the one-time scripts/backfill-xp.ts retroactive-grant migration.
  xp_migrated?: boolean;
  // Release 1.3.0 — level-reward track pointer: rewards have been granted for
  // every level up to and including this one. Server-write-only (claimLevelRewards).
  // Absent → treated as 1 (nothing claimed). Derived current level vs this drives
  // whether the rewards track has anything to claim.
  level_rewards_claimed_through?: number;
  // Release 1.3.0 — Battle Mode tier ranking (server-write-only; see
  // functions/src/lib/battleRank.ts + rankTiers.ts).
  battle_rank_points?: number;
  battle_tier?: string; // cached tier name for the current points
  // Highest tier INDEX whose boss reward has been granted (-1 / absent = none).
  // Guards the one-time tier-reward grants and the client tier-up celebration.
  highest_tier_reached?: number;
  battle_season_id?: string; // 'season_1' in v1; bumped on a future season reset
  // Per-mode breakdowns. Optional / default 0 for back-compat with the
  // first write that only includes the mode the player just finished.
  solo_matches?: number;
  campaign_matches?: number;
  battle_matches?: number;
  updated_at: Timestamp;
};
