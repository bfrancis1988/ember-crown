// functions/src/lib/levelRewards.ts
//
// Release 1.3.0 — the player level-reward track. SINGLE tunable place for what
// each level grants. Like questDefinitions, this is a code constant (no Firestore
// collection): fewer reads, no seed step, tuning is a code change anyway.
//
// MIRROR: duplicated at src/lib/levelRewards.ts (client, for the rewards-track
// view) and functions/src/lib/levelRewards.ts (server, for the grant). KEEP THE
// TWO FILES IDENTICAL.
//
// Design: every level >= 2 grants currency; every 5th level (5..60) ALSO grants
// one of the 12 imported commanders (level-gated unlocks). No card unlocks on
// this track (the 4 imported units are summon-only; boss legendaries are
// rank-gated). Level is DERIVED from total_xp (see leveling.ts); the grant is
// settled by claimLevelRewards via a claimed-through pointer (retroactive-safe).

export type LevelReward = {
  level: number;
  coins: number;
  shards: number;
  keys: number;
  commanderId: string | null;
};

// Which imported commander unlocks at which milestone level. One per faction
// across levels 5-30, the second per faction across 35-60 — so a player has one
// new commander per faction by level 30 and both by level 60.
export const COMMANDER_UNLOCK_BY_LEVEL: Record<number, string> = {
  5: 'CMD-VAN-05', // Father Tobias, the Lightbringer
  10: 'CMD-IRO-05', // Stoneward Hilda, the Steadfast
  15: 'CMD-ARB-05', // Grove-Warden Thandros, the Heart-Oak
  20: 'CMD-ASH-05', // Swarm-Queen Vexa, the Brood-Mother
  25: 'CMD-OBS-05', // Shadow-Priestess Nyx, the Unseen
  30: 'CMD-FER-05', // Curse-Singer Ophelia, the Wraith-Touched
  35: 'CMD-VAN-04', // Cavalier Reyna, the Charger
  40: 'CMD-IRO-04', // Grand Engineer Marcus, the Mechanist
  45: 'CMD-ARB-04', // Star-Caller Naelyth, the Cosmos-Touched
  50: 'CMD-ASH-04', // Lich-Empress Yveltal, the Soul-Drinker
  55: 'CMD-OBS-04', // Drakelord Vyserix, the Wing-Tyrant
  60: 'CMD-FER-04', // Alpha Volgath, the Bone-Eater
};

// The full set of commander_ids that are level-gated (never faction-auto-granted).
export const LEVEL_LOCKED_COMMANDER_IDS: string[] = Object.values(
  COMMANDER_UNLOCK_BY_LEVEL
);

// ---- Currency tunables (change here only) ----
const BASE_COINS_PER_LEVEL = 50;
const SHARDS_EVERY_2_LEVELS = 5; // granted on even levels
const KEY_EVERY_10_LEVELS = 1; // granted on levels divisible by 10
const COMMANDER_LEVEL_COIN_BONUS = 200; // extra coins on a commander-unlock level

// Reward granted for reaching a single level. Level 1 is the starting level
// (no reward).
export function rewardForLevel(level: number): LevelReward {
  if (level <= 1) {
    return { level, coins: 0, shards: 0, keys: 0, commanderId: null };
  }
  const commanderId = COMMANDER_UNLOCK_BY_LEVEL[level] ?? null;
  const coins = BASE_COINS_PER_LEVEL + (commanderId ? COMMANDER_LEVEL_COIN_BONUS : 0);
  const shards = level % 2 === 0 ? SHARDS_EVERY_2_LEVELS : 0;
  const keys = level % 10 === 0 ? KEY_EVERY_10_LEVELS : 0;
  return { level, coins, shards, keys, commanderId };
}

export type RewardSpan = {
  coins: number;
  shards: number;
  keys: number;
  commanderIds: string[];
  levels: number[]; // the levels that contributed a reward
};

// Aggregate all rewards for levels in (fromLevel, toLevel] — exclusive of the
// already-claimed floor, inclusive of the current level.
export function rewardsForRange(fromLevel: number, toLevel: number): RewardSpan {
  const span: RewardSpan = { coins: 0, shards: 0, keys: 0, commanderIds: [], levels: [] };
  const start = Math.max(2, Math.floor(fromLevel) + 1);
  for (let level = start; level <= toLevel; level++) {
    const r = rewardForLevel(level);
    span.coins += r.coins;
    span.shards += r.shards;
    span.keys += r.keys;
    if (r.commanderId) span.commanderIds.push(r.commanderId);
    if (r.coins || r.shards || r.keys || r.commanderId) span.levels.push(level);
  }
  return span;
}
