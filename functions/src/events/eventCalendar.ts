// Release 1.4.0 — Events. Pure calendar math in the player's own time zone.
// No Firestore. A player's day runs local midnight to local midnight; a
// week runs local Monday to local Monday.

import {
  DAILY_EVENTS,
  EVENT_BOSSES,
  FACTIONS,
  SEASON_WEEKS,
  WEEKLY_EVENTS,
  getBoss,
} from './eventDefinitions';
import type { EventBossDef, EventDef, SpecialEventDef } from './eventTypes';

const DAY_MS = 86_400_000;
// Monday 5 Jan 2026 — week 0 of the weekly loop and season 0.
const ANCHOR_MONDAY_DAY = Date.UTC(2026, 0, 5) / DAY_MS;

export function isValidTimeZone(tz: unknown): tz is string {
  if (typeof tz !== 'string' || tz.length === 0 || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function localDayNumber(now: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: isValidTimeZone(tz) ? tz : 'UTC',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type: string): number =>
    Number(parts.find((p) => p.type === type)?.value ?? '0');
  return Date.UTC(get('year'), get('month') - 1, get('day')) / DAY_MS;
}

export function dayKeyFromNumber(dayNumber: number): string {
  return new Date(dayNumber * DAY_MS).toISOString().slice(0, 10);
}

export type EventCalendar = {
  dayKey: string;
  weekday: number; // 0 = Monday … 6 = Sunday
  weekKey: string; // Monday of this week
  weekIndex: number; // weeks since the anchor Monday
  seasonIndex: number;
  weekInSeason: number; // 0..SEASON_WEEKS-1
};

export function calendarFor(now: Date, tz: string): EventCalendar {
  const day = localDayNumber(now, tz);
  const weekday = (new Date(day * DAY_MS).getUTCDay() + 6) % 7;
  const monday = day - weekday;
  const weekIndex = Math.floor((monday - ANCHOR_MONDAY_DAY) / 7);
  const seasonIndex = Math.floor(weekIndex / SEASON_WEEKS);
  const weekInSeason = ((weekIndex % SEASON_WEEKS) + SEASON_WEEKS) % SEASON_WEEKS;
  return {
    dayKey: dayKeyFromNumber(day),
    weekday,
    weekKey: dayKeyFromNumber(monday),
    weekIndex,
    seasonIndex,
    weekInSeason,
  };
}

export function dailyEventFor(cal: EventCalendar): EventDef {
  return DAILY_EVENTS[cal.weekday];
}

export function weeklyEventFor(cal: EventCalendar): EventDef {
  return WEEKLY_EVENTS[cal.weekInSeason];
}

// Each faction and boss comes around once every 6 seasons. Negative season
// indexes (dates before the anchor) still map into range.
function rotation(seasonIndex: number, length: number): number {
  return ((seasonIndex % length) + length) % length;
}

export function featuredFactionFor(
  cal: EventCalendar,
  special: SpecialEventDef | null,
): string {
  if (special?.featured_faction) return special.featured_faction;
  return FACTIONS[rotation(cal.seasonIndex, FACTIONS.length)];
}

export function bossFor(
  cal: EventCalendar,
  special: SpecialEventDef | null,
): EventBossDef {
  if (special?.boss_id) {
    const b = getBoss(special.boss_id);
    if (b) return b;
  }
  return EVENT_BOSSES[rotation(cal.seasonIndex, EVENT_BOSSES.length)];
}
