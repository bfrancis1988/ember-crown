// Release 1.4.0 — Events. Pure calendar math in the player's own time zone.
// No Firestore. A player's day runs local midnight to local midnight; a
// week runs local Monday to local Monday.

import {
  DAILY_EVENTS,
  DAILY_GOALS_PER_SET,
  DAILY_POOL,
  DAILY_SET_HOURS,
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

function localMinuteOfDay(now: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: isValidTimeZone(tz) ? tz : 'UTC',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (type: string): number =>
    Number(parts.find((p) => p.type === type)?.value ?? '0');
  return get('hour') * 60 + get('minute');
}

export type EventCalendar = {
  dayNumber: number;
  dailySet: number; // 0..3: which 6-hour set of the local day
  dailySetEndsMs: number;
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
  const setMinutes = DAILY_SET_HOURS * 60;
  const minute = localMinuteOfDay(now, tz);
  const minuteStartMs = Math.floor(now.getTime() / 60_000) * 60_000;
  return {
    dayNumber: day,
    dailySet: Math.floor(minute / setMinutes),
    dailySetEndsMs: minuteStartMs + (setMinutes - (minute % setMinutes)) * 60_000,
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

// Small seeded generator: every player in a time zone gets the same set, and
// re-reading a set never changes it.
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The four goals of a set: the weekday's headline plus three from the pool, no
// two of the same kind. An ad reset swaps in four others without the headline.
export function dailySetFor(cal: EventCalendar, adReset: boolean): EventDef[] {
  const headline = dailyEventFor(cal);
  const pool = DAILY_POOL.filter((d) => d.metric !== headline.metric);
  const rand = seeded(cal.dayNumber * 8 + cal.dailySet * 2 + (adReset ? 1 : 0));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return adReset
    ? pool.slice(0, DAILY_GOALS_PER_SET)
    : [headline, ...pool.slice(0, DAILY_GOALS_PER_SET - 1)];
}

// The weekly event 1.4.0 apps show this week (they know only one).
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
