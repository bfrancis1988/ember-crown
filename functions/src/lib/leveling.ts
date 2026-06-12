// functions/src/lib/leveling.ts
//
// Release 1.3.0 — player XP + level curve. This is the SINGLE tunable place for
// XP values and the level curve.
//
// MIRROR: this file is duplicated at src/lib/leveling.ts (client) and
// functions/src/lib/leveling.ts (server) — the same convention as the
// src/types <-> functions/src/types mirror. KEEP THE TWO FILES IDENTICAL.
//
// Player LEVEL is DERIVED from total_xp (never stored), mirroring the codebase's
// "derive, don't duplicate" approach (losses are derived from matches - wins).
// This keeps XP awards increment-only and read-free inside the claim tx.

// ---- Tunables (change here only) ----
export const XP_PER_WIN = 100;
export const XP_PER_LOSS = 40;
const XP_BASE = 100; // XP to go from level 1 -> 2
const XP_STEP = 40; // each level costs XP_STEP more than the previous
const MAX_LEVEL = 999; // safety bound only; gameplay supports well past 50

// XP awarded for a single match result (tutorial is excluded by the caller).
export function xpForResult(isVictory: boolean): number {
  return isVictory ? XP_PER_WIN : XP_PER_LOSS;
}

// XP cost to advance FROM `level` to `level + 1`. L1->2 = 100, L2->3 = 140, ...
export function xpToNext(level: number): number {
  return XP_BASE + XP_STEP * (level - 1);
}

// Cumulative XP required to REACH `level` (level 1 = 0 XP). Closed form of the
// sum of xpToNext(1..level-1), so it stays correct if XP_BASE/XP_STEP retune.
export function xpToReachLevel(level: number): number {
  if (level <= 1) return 0;
  const n = level - 1;
  return XP_BASE * n + (XP_STEP * n * (n - 1)) / 2;
}

// Level for a given lifetime XP total.
export function levelForXp(totalXp: number): number {
  const xp = Math.max(0, Math.floor(totalXp || 0));
  let level = 1;
  while (level < MAX_LEVEL && xp >= xpToReachLevel(level + 1)) level++;
  return level;
}

export type LevelProgress = {
  level: number;
  xpIntoLevel: number; // XP earned into the current level
  xpForLevel: number; // total XP span of the current level
  xpToNextLevel: number; // XP remaining to the next level
  fraction: number; // 0..1 progress through the current level
  totalXp: number;
};

export function levelProgress(totalXp: number): LevelProgress {
  const xp = Math.max(0, Math.floor(totalXp || 0));
  const level = levelForXp(xp);
  const floor = xpToReachLevel(level);
  const ceil = xpToReachLevel(level + 1);
  const span = ceil - floor;
  const into = xp - floor;
  return {
    level,
    xpIntoLevel: into,
    xpForLevel: span,
    xpToNextLevel: Math.max(0, span - into),
    fraction: span > 0 ? Math.min(1, into / span) : 0,
    totalXp: xp,
  };
}

// Retroactive XP for a player's historical record (one-time migration), so
// existing players don't restart at level 1.
export function retroactiveXp(totalMatches: number, totalWins: number): number {
  const wins = Math.max(0, totalWins || 0);
  const losses = Math.max(0, (totalMatches || 0) - wins);
  return wins * XP_PER_WIN + losses * XP_PER_LOSS;
}
