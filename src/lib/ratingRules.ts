// src/lib/ratingRules.ts
// When the store rating pop-up may be asked for. Brad's call, Dec 29, 2026:
// after 3 wins. Design: docs/proposals/rating-prompt.md.

export const RATING_MIN_WINS = 3;
export const RATING_GAP_DAYS = 60;

const DAY_MS = 24 * 60 * 60 * 1000;

/** The last time this phone asked. */
export type RatingAsk = { at: number; version: string };

export function isRatingDue(args: {
  totalWins: number;
  lastAsk: RatingAsk | null;
  now: number;
  version: string;
}): boolean {
  const { totalWins, lastAsk, now, version } = args;
  if (totalWins < RATING_MIN_WINS) return false;
  if (!lastAsk) return true;
  return lastAsk.version !== version && now - lastAsk.at >= RATING_GAP_DAYS * DAY_MS;
}
