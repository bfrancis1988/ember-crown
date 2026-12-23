// SHARED CONFIG — keep src/lib/adRewards.ts and functions/src/lib/adRewards.ts
// identical. Every rewarded-ad number lives here (Brad, Dec 23, 2026).
// Changing the server copy is a functions deploy; the client copy only drives
// what the buttons say.

// Solo, Battle Mode and event-boss matches.
export const AD_SOLO_WIN_COINS = 130; // double the average win (50-80)
export const AD_SOLO_LOSS_COINS = 40; // a no-ad loss pays 5
// Campaign wins with an ad: coins and shards ×1.5, keys unchanged.
export const AD_CAMPAIGN_WIN_MULTIPLIER = 1.5;
// Campaign losses with an ad: half of what a first win would pay.
export const AD_CAMPAIGN_LOSS_MULTIPLIER = 0.5;

// One free Common Summon per ad, at most once every 4 hours.
export const FREE_SUMMON_COOLDOWN_MS = 4 * 60 * 60 * 1000;
// Phone clocks drift. The server accepts a claim this much early so nobody
// watches an ad and is then refused over a few seconds.
export const FREE_SUMMON_GRACE_MS = 2 * 60 * 1000;

// Swap an unfinished daily quest for a new one. Per UTC quest day.
export const DAILY_QUEST_SWAPS_PER_DAY = 3;

/** Milliseconds until the next free summon; 0 = ready. */
export function freeSummonWaitMs(lastFreeSummonMs: number | null, nowMs: number): number {
  if (lastFreeSummonMs === null) return 0;
  const wait = lastFreeSummonMs + FREE_SUMMON_COOLDOWN_MS - nowMs;
  // A phone clock set behind the server must not show more than a full wait.
  return Math.min(FREE_SUMMON_COOLDOWN_MS, Math.max(0, wait));
}

/** Swaps left today. The record counts only for the day it was written. */
export function questSwapsLeft(
  swaps: { cycle_ms: number; used: number } | undefined,
  currentCycleMs: number,
): number {
  const used = swaps && swaps.cycle_ms === currentCycleMs ? swaps.used : 0;
  return Math.max(0, DAILY_QUEST_SWAPS_PER_DAY - used);
}
