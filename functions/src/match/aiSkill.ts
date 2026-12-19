// functions/src/match/aiSkill.ts
// How strong the bot plays (Dec 2026 AI upgrade). Pure, no Firestore.
//
// Skill is a number from 0 (careless) to 1 (sharp). aiBrain.ts turns it into
// behaviour: what the bot notices, how much it saves cards, and how often it
// slips. Brad's rules:
//   - Campaign: you have to get stronger. Skill climbs with the stage and with
//     how many factions you have already cleared. Bosses are the peak.
//   - Battle Mode, Solo and events: the bot mirrors the player. A hidden
//     level goes up a little when the player wins and down a little more when
//     they lose, so it settles where the player wins a bit more than half the
//     time. Challenging, not overwhelming.
//   - Never unbeatable: skill is capped below 1, so even a boss slips now and
//     then.

import type { CampaignDifficulty } from '../types/campaign';
import type { BotDifficulty } from '../types/match';

export const SKILL_MIN = 0.15;
export const SKILL_MAX = 0.92;

// Adaptive level (stored on player_profiles.ai_adaptive_level).
export const ADAPTIVE_START = 0.45;
export const ADAPTIVE_MIN = 0.2;
export const ADAPTIVE_MAX = 0.88;
export const ADAPTIVE_WIN_STEP = 0.05;
export const ADAPTIVE_LOSS_STEP = 0.07;
// With these steps the level holds still when the player wins
// LOSS / (WIN + LOSS) = 7/12 ≈ 58% of their games.

export function clampSkill(x: number): number {
  return Math.min(SKILL_MAX, Math.max(SKILL_MIN, x));
}

export type PlayerOutcome = 'win' | 'loss' | 'draw';

export function nextAdaptiveLevel(level: number | undefined, outcome: PlayerOutcome): number {
  const current = typeof level === 'number' && Number.isFinite(level) ? level : ADAPTIVE_START;
  const delta =
    outcome === 'win' ? ADAPTIVE_WIN_STEP : outcome === 'loss' ? -ADAPTIVE_LOSS_STEP : 0.01;
  const next = Math.min(ADAPTIVE_MAX, Math.max(ADAPTIVE_MIN, current + delta));
  return Math.round(next * 1000) / 1000;
}

export function adaptiveLevelOf(profile: { ai_adaptive_level?: unknown } | undefined): number {
  const v = profile?.ai_adaptive_level;
  return typeof v === 'number' && Number.isFinite(v) ? v : ADAPTIVE_START;
}

/**
 * Campaign skill. Stage 1 is gentle (0.28); each stage adds 0.05; the stage-9
 * boss jumps to 0.80. Every faction already cleared adds 0.03 (up to 4), so
 * later chapters are harder than the first one.
 */
export function campaignSkill(
  stageNumber: number,
  difficulty: CampaignDifficulty,
  factionsCleared: number,
): number {
  const stage = Math.max(1, Math.min(9, Math.floor(stageNumber || 1)));
  let skill = difficulty === 'boss' || stage >= 9 ? 0.8 : 0.28 + 0.05 * (stage - 1);
  if (difficulty === 'easy') skill = Math.min(skill, 0.45);
  skill += 0.03 * Math.min(4, Math.max(0, factionsCleared));
  return clampSkill(skill);
}

/** Event bosses sit a step above the player's level. */
export function eventBossSkill(adaptiveLevel: number): number {
  return clampSkill(adaptiveLevel + 0.1);
}

/**
 * Skill for this turn. The bot eases off when it is already ahead on victory
 * points and pushes when it is behind, so a match stays close. Adaptive modes
 * lean on this more than the campaign, which should stay demanding.
 */
export function inMatchSkill(
  baseSkill: number,
  adaptive: boolean,
  playerVp: number,
  botVp: number,
): number {
  const lead = Math.max(-2, Math.min(3, (botVp || 0) - (playerVp || 0)));
  const perPoint = adaptive ? 0.08 : 0.03;
  return clampSkill(baseSkill - perPoint * lead);
}

export function difficultyLabel(skill: number): BotDifficulty {
  if (skill < 0.4) return 'easy';
  if (skill < 0.75) return 'standard';
  return 'boss';
}
