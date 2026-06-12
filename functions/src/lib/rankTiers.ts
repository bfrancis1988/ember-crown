// functions/src/lib/rankTiers.ts
//
// Release 1.3.0 — Battle Mode tier ranking. SINGLE tunable place for the tier
// thresholds, point deltas, loss-safety rule, and the boss-legendary tier
// rewards.
//
// MIRROR: duplicated at src/lib/rankTiers.ts (client) and
// functions/src/lib/rankTiers.ts (server). KEEP THE TWO FILES IDENTICAL.
//
// Rules: 6 tiers, 200 points wide. Win +25. Loss -15 but ONLY at Platinum and
// above (Bronze/Silver/Gold are loss-safe). Hard floor at every tier boundary —
// once you reach a tier you cannot fall out of it. Emerald is terminal (1000+),
// points keep accruing. Season-ready: a future reset zeroes battle_rank_points /
// highest_tier_reached and bumps battle_season_id (a field update, not a
// redesign).

export type Tier = 'Bronze' | 'Silver' | 'Gold' | 'Platinum' | 'Diamond' | 'Emerald';

export const TIERS: Tier[] = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Emerald'];

// ---- Tunables (change here only) ----
export const TIER_WIDTH = 200; // points per tier (floors: 0/200/400/600/800/1000)
export const WIN_POINTS = 25;
export const LOSS_POINTS = 15; // subtracted on a loss, only at/above LOSS_PENALTY_FROM_TIER
const LOSS_PENALTY_FROM_TIER_INDEX = 3; // Platinum (index 3) and above lose points
export const SEASON_V1_ID = 'season_1';

// Boss-legendary granted on first reaching each tier (ascending menace).
// Bronze is granted on the player's FIRST Battle Mode win; the rest on first
// promotion into the tier. card_ids match the rank_unlock cards seeded in
// expansion_cards.ts.
export const BOSS_REWARD_BY_TIER: Record<Tier, string> = {
  Bronze: 'legendary_rank_vanguard_aldric_ascendant', // Aldric Ascendant, Saint of the Last Bastion
  Silver: 'legendary_rank_iron_pact_brunhild_worldforge', // Brunhild, the Worldforge
  Gold: 'legendary_rank_arborea_sylvara_wildheart_throne', // Sylvara, the Wildheart Throne
  Platinum: 'legendary_rank_ashen_khazgoth_endless_swarm', // Khazgoth, the Endless Swarm
  Diamond: 'legendary_rank_feral_vasha_eleventh_name', // Vasha, the Eleventh Name
  Emerald: 'legendary_rank_obsidian_vexarion_unbound', // Vexarion Unbound, Tyrant Eternal
};

export function tierIndexForPoints(points: number): number {
  const p = Math.max(0, Math.floor(points || 0));
  return Math.min(Math.floor(p / TIER_WIDTH), TIERS.length - 1);
}

export function tierForPoints(points: number): Tier {
  return TIERS[tierIndexForPoints(points)];
}

export function tierFloorForIndex(idx: number): number {
  return Math.max(0, idx) * TIER_WIDTH;
}

// Apply one match result to a points total. Encodes loss-safety (Bronze/Silver/
// Gold never lose points) and the hard tier floor (a loss can't drop you out of
// your current tier).
export function applyRankResult(points: number, isWin: boolean): number {
  const p = Math.max(0, Math.floor(points || 0));
  if (isWin) return p + WIN_POINTS;
  const idx = tierIndexForPoints(p);
  if (idx < LOSS_PENALTY_FROM_TIER_INDEX) return p; // loss-safe below Platinum
  return Math.max(p - LOSS_POINTS, tierFloorForIndex(idx));
}

export type TierProgress = {
  tier: Tier;
  index: number;
  points: number;
  intoTier: number; // points earned into the current tier
  tierWidth: number;
  pointsToNext: number; // 0 at Emerald
  fraction: number; // 0..1 (1 at Emerald)
  isMax: boolean;
};

export function tierProgress(points: number): TierProgress {
  const p = Math.max(0, Math.floor(points || 0));
  const index = tierIndexForPoints(p);
  const isMax = index === TIERS.length - 1;
  const floor = tierFloorForIndex(index);
  const intoTier = p - floor;
  return {
    tier: TIERS[index],
    index,
    points: p,
    intoTier,
    tierWidth: TIER_WIDTH,
    pointsToNext: isMax ? 0 : floor + TIER_WIDTH - p,
    fraction: isMax ? 1 : Math.min(1, intoTier / TIER_WIDTH),
    isMax,
  };
}

// Matchmaking: higher tiers bias the opponent power window upward (by tier
// index), so stronger players face stronger decks. (Tunable.)
export const TIER_POWER_BIAS: number[] = [0, 15, 35, 60, 90, 120];

export function tierPowerBias(points: number): number {
  return TIER_POWER_BIAS[tierIndexForPoints(points)];
}

// Display colors per tier (client UI).
export const TIER_COLORS: Record<Tier, string> = {
  Bronze: '#cd7f32',
  Silver: '#c0c0c0',
  Gold: '#d4a04a',
  Platinum: '#5fd3c4',
  Diamond: '#6aa6ff',
  Emerald: '#4caf50',
};
