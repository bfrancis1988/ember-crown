// Release 1.4.0 — Event rules, calendar and payouts.

import * as fs from 'fs';
import * as path from 'path';
import { calendarFor, isValidTimeZone } from '../../events/eventCalendar';
import {
  NO_ACTIVITY,
  activityFromSettlement,
  applyActivity,
  emptyProgress,
  parseLiveConfig,
  resetDailies,
  rollover,
  titleForBadges,
  type EventActivity,
} from '../../events/eventRules';
import { bossDeckRarity } from '../../events/eventBoss';
import {
  DAILY_EVENTS,
  DAILY_POOL,
  SEASON_TRACK,
  WEEKLY_EVENTS,
} from '../../events/eventDefinitions';
import type { EventProgress, EventSlot, LiveConfig } from '../../events/eventTypes';

const ON: LiveConfig = { daily_loop: true, weekly_loop: true, special_event_id: null };

function act(over: Partial<EventActivity>): EventActivity {
  return { ...NO_ACTIVITY, lanes: { ...NO_ACTIVITY.lanes }, ...over };
}

type Core = Omit<EventProgress, 'updated_at'>;
const weekly = (p: Core, id: string): EventSlot => p.weeklies.find((w) => w.event_id === id)!;
const EVERYTHING = act({
  wins: 10, winFaction: 'Vanguard Kingdoms', lanes: { melee: 30, ranged: 30, siege: 30 },
  spells: 20, commanderUses: 10, summons: 20, bossWins: 5,
});

// Mon 5 Jan 2026 is week 0 (Faction War), season 0.
const MON_WEEK0_NOON_UTC = new Date('2026-01-05T12:00:00Z');

describe('calendar', () => {
  test('anchor Monday is week 0, weekday 0', () => {
    const cal = calendarFor(MON_WEEK0_NOON_UTC, 'UTC');
    expect(cal).toMatchObject({ dayKey: '2026-01-05', weekday: 0, weekKey: '2026-01-05', weekIndex: 0, seasonIndex: 0, weekInSeason: 0 });
  });

  test('local midnight, not UTC midnight', () => {
    // 03:00 UTC Tue = 21:00 Mon in Chicago (UTC-6 in January)
    const t = new Date('2026-01-06T03:00:00Z');
    expect(calendarFor(t, 'UTC').dayKey).toBe('2026-01-06');
    expect(calendarFor(t, 'America/Chicago').dayKey).toBe('2026-01-05');
  });

  test('Sunday belongs to the week that started the Monday before', () => {
    const cal = calendarFor(new Date('2026-01-11T12:00:00Z'), 'UTC');
    expect(cal.weekday).toBe(6);
    expect(cal.weekKey).toBe('2026-01-05');
  });

  test('weekly loop and season advance every 4 weeks', () => {
    const cal = calendarFor(new Date('2026-02-02T12:00:00Z'), 'UTC');
    expect(cal.weekIndex).toBe(4);
    expect(cal.seasonIndex).toBe(1);
    expect(cal.weekInSeason).toBe(0);
  });

  test('bad time zones fall back safely', () => {
    expect(isValidTimeZone('Not/AZone')).toBe(false);
    expect(isValidTimeZone('America/Chicago')).toBe(true);
    expect(calendarFor(MON_WEEK0_NOON_UTC, 'Not/AZone').dayKey).toBe('2026-01-05');
  });
});

describe('live config', () => {
  test('missing doc means everything off', () => {
    expect(parseLiveConfig(undefined)).toEqual({ daily_loop: false, weekly_loop: false, special_event_id: null });
  });
  test('unknown special is ignored', () => {
    expect(parseLiveConfig({ daily_loop: true, special_event_id: 'nope' }).special_event_id).toBeNull();
  });
});

describe('rollover', () => {
  test('creates Monday daily and Faction War weekly', () => {
    const p = emptyProgress('u1', 'UTC');
    rollover(p, MON_WEEK0_NOON_UTC, ON);
    expect(p.daily?.event_id).toBe('muster_monday');
    expect(p.weekly?.event_id).toBe('faction_war');
    expect(p.weekly?.featured_faction).toBe('Vanguard Kingdoms');
  });

  test('week 2 is the Boss Gauntlet with a boss', () => {
    const p = emptyProgress('u1', 'UTC');
    rollover(p, new Date('2026-01-12T12:00:00Z'), ON);
    expect(p.weekly?.event_id).toBe('boss_gauntlet');
    expect(p.weekly?.boss?.name).toBe('The Gilded Inquisitor');
    expect(p.weekly?.goal_text).toBe('Beat The Gilded Inquisitor 3 times');
  });

  test('loops off clears the slots', () => {
    const p = emptyProgress('u1', 'UTC');
    rollover(p, MON_WEEK0_NOON_UTC, ON);
    rollover(p, MON_WEEK0_NOON_UTC, { daily_loop: false, weekly_loop: false, special_event_id: null });
    expect(p.daily).toBeNull();
    expect(p.weekly).toBeNull();
  });

  test('same day keeps progress; next day resets the daily only', () => {
    const p = emptyProgress('u1', 'UTC');
    rollover(p, MON_WEEK0_NOON_UTC, ON);
    applyActivity(p, act({ lanes: { melee: 3, ranged: 0, siege: 0 } }), { config: ON, unlockedFactions: [] }, 0);
    rollover(p, new Date('2026-01-05T20:00:00Z'), ON);
    expect(p.weekly_lanes.melee).toBe(3); // Lane Lord runs every week now
    rollover(p, new Date('2026-01-06T12:00:00Z'), ON);
    expect(p.daily?.event_id).toBe('melee_tuesday');
    expect(p.weekly?.event_id).toBe('faction_war');
  });
});

describe('payouts', () => {
  test('daily pays exactly once', () => {
    const p = emptyProgress('u1', 'UTC');
    rollover(p, MON_WEEK0_NOON_UTC, ON);
    const ctx = { config: ON, unlockedFactions: ['Vanguard Kingdoms'] };
    const first = applyActivity(p, act({ wins: 1, winFaction: 'Iron Pact' }), ctx, 1);
    const second = applyActivity(p, act({ wins: 1, winFaction: 'Iron Pact' }), ctx, 2);
    expect(first.map((x) => x.event_id)).toEqual(['muster_monday']);
    expect(first[0].reward.coins).toBe(10);
    expect(first[0].marks).toBe(5);
    expect(p.season_marks).toBe(5);
    expect(second.filter((x) => x.kind === 'daily')).toHaveLength(0);
    expect(p.recent_rewards[0].event_id).toBe('muster_monday');
  });

  test('Faction War counts only the featured faction when unlocked', () => {
    const p = emptyProgress('u1', 'UTC');
    rollover(p, MON_WEEK0_NOON_UTC, ON);
    const ctx = { config: ON, unlockedFactions: ['Vanguard Kingdoms', 'Iron Pact'] };
    applyActivity(p, act({ wins: 1, winFaction: 'Iron Pact' }), ctx, 0);
    expect(weekly(p, 'faction_war').progress).toBe(0);
    applyActivity(p, act({ wins: 1, winFaction: 'Vanguard Kingdoms' }), ctx, 0);
    expect(weekly(p, 'faction_war').progress).toBe(1);
  });

  test('Faction War waives a faction the player has not unlocked', () => {
    const p = emptyProgress('u1', 'UTC');
    rollover(p, MON_WEEK0_NOON_UTC, ON);
    applyActivity(p, act({ wins: 1, winFaction: 'Iron Pact' }), { config: ON, unlockedFactions: ['Iron Pact'] }, 0);
    expect(weekly(p, 'faction_war').progress).toBe(1);
  });

  test('Lane Lord caps each lane at 20', () => {
    const p = emptyProgress('u1', 'UTC');
    rollover(p, MON_WEEK0_NOON_UTC, ON);
    const ctx = { config: ON, unlockedFactions: [] };
    applyActivity(p, act({ lanes: { melee: 50, ranged: 0, siege: 0 } }), ctx, 0);
    expect(weekly(p, 'lane_lord').progress).toBe(20);
    applyActivity(p, act({ lanes: { melee: 0, ranged: 20, siege: 19 } }), ctx, 0);
    expect(weekly(p, 'lane_lord')).toMatchObject({ progress: 59, done: false });
    const pay = applyActivity(p, act({ lanes: { melee: 0, ranged: 0, siege: 1 } }), ctx, 0);
    expect(pay.some((x) => x.event_id === 'lane_lord')).toBe(true);
  });

  test('Frostfall doubles daily coins and marks, not weekly ones', () => {
    const frost: LiveConfig = { ...ON, special_event_id: 'frostfall' };
    const p = emptyProgress('u2', 'UTC');
    rollover(p, MON_WEEK0_NOON_UTC, frost);
    expect(p.special_event?.daily_bonus_multiplier).toBe(2);
    const pay = applyActivity(p, act({ wins: 1 }), { config: frost, unlockedFactions: [] }, 0);
    expect(pay.find((x) => x.kind === 'daily')).toMatchObject({ reward: { coins: 20 }, marks: 10 });
    const w = applyActivity(p, act({ summons: 10 }), { config: frost, unlockedFactions: [] }, 0);
    expect(w.find((x) => x.event_id === 'forge_week')?.marks).toBe(25);
  });

  test('The Greening counts ranged cards double', () => {
    const greening: LiveConfig = { ...ON, special_event_id: 'the_greening' };
    const p = emptyProgress('u1', 'UTC');
    rollover(p, new Date('2026-01-11T12:00:00Z'), greening); // Ranged Sunday
    const pay = applyActivity(p, act({ lanes: { melee: 0, ranged: 4, siege: 0 } }), { config: greening, unlockedFactions: [] }, 0);
    expect(pay.some((x) => x.event_id === 'ranged_sunday')).toBe(true);
  });

  test('titles at 3, 6 and 13 badges', () => {
    expect(titleForBadges(2)).toBeNull();
    expect(titleForBadges(3)).toBe('Veteran');
    expect(titleForBadges(12)).toBe('Warlord');
    expect(titleForBadges(13)).toBe('Ember-Crowned');
  });

  test('loops off pay nothing', () => {
    const p = emptyProgress('u1', 'UTC');
    const off: LiveConfig = { daily_loop: false, weekly_loop: false, special_event_id: null };
    rollover(p, MON_WEEK0_NOON_UTC, off);
    expect(applyActivity(p, act({ wins: 5 }), { config: off, unlockedFactions: [] }, 0)).toEqual([]);
  });
});

describe('four daily goals (1.4.1)', () => {
  test('four goals of different kinds, headline first, new set every 6 hours', () => {
    const p = emptyProgress('u1', 'UTC');
    const seen: string[] = [];
    for (const hour of ['00:00', '05:59', '06:00', '12:00', '18:00']) {
      rollover(p, new Date(`2026-01-05T${hour}:00Z`), ON);
      expect(p.dailies).toHaveLength(4);
      expect(new Set(p.dailies.map((d) => d.metric)).size).toBe(4);
      expect(p.dailies[0].event_id).toBe('muster_monday');
      seen.push(p.daily_key);
    }
    expect(seen).toEqual(['2026-01-05/0', '2026-01-05/0', '2026-01-05/1', '2026-01-05/2', '2026-01-05/3']);
  });

  test('the countdown ends at the next local 6-hour mark', () => {
    const p = emptyProgress('u1', 'America/Chicago');
    rollover(p, new Date('2026-01-06T03:30:20Z'), ON); // 9:30 PM Monday in Chicago
    expect(p.daily_key).toBe('2026-01-05/3');
    expect(new Date(p.daily_resets_at_ms).toISOString()).toBe('2026-01-06T06:00:00.000Z');
  });

  test('progress survives inside a set and clears with the next', () => {
    const p = emptyProgress('u1', 'UTC');
    rollover(p, MON_WEEK0_NOON_UTC, ON);
    applyActivity(p, act({ wins: 1 }), { config: ON, unlockedFactions: [] }, MON_WEEK0_NOON_UTC.getTime());
    rollover(p, new Date('2026-01-05T17:59:00Z'), ON);
    expect(p.dailies[0].done).toBe(true);
    rollover(p, new Date('2026-01-05T18:00:00Z'), ON);
    expect(p.dailies[0].done).toBe(false);
  });

  test('ad reset: four other goals, once a day', () => {
    const p = emptyProgress('u1', 'UTC');
    rollover(p, MON_WEEK0_NOON_UTC, ON);
    expect(resetDailies(p, MON_WEEK0_NOON_UTC, ON)).toBe(true);
    expect(p.dailies).toHaveLength(4);
    expect(p.dailies.some((d) => d.metric === 'wins')).toBe(false); // headline kind left out
    expect(new Set(p.dailies.map((d) => d.metric)).size).toBe(4);
    const evening = new Date('2026-01-05T19:00:00Z');
    rollover(p, evening, ON);
    expect(resetDailies(p, evening, ON)).toBe(false);
    const tuesday = new Date('2026-01-06T01:00:00Z');
    rollover(p, tuesday, ON);
    expect(resetDailies(p, tuesday, ON)).toBe(true);
  });

  test('an ad reset survives the next sync in the same set', () => {
    const p = emptyProgress('u1', 'UTC');
    rollover(p, MON_WEEK0_NOON_UTC, ON);
    resetDailies(p, MON_WEEK0_NOON_UTC, ON);
    const ids = p.dailies.map((d) => d.event_id);
    rollover(p, new Date('2026-01-05T13:00:00Z'), ON);
    expect(p.dailies.map((d) => d.event_id)).toEqual(ids);
  });

  test('event ids are unique', () => {
    const ids = [...DAILY_EVENTS, ...DAILY_POOL, ...WEEKLY_EVENTS].map((d) => d.event_id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('season track (1.4.1)', () => {
  test("the app's display copy of the track matches the server", () => {
    // Read as text: the app's source is outside this package's TypeScript root.
    const src = fs.readFileSync(path.resolve(__dirname, '../../../../src/lib/seasonTrack.ts'), 'utf-8');
    const steps = [...src.matchAll(/marks: (\d+), reward: \{ coins: (\d+), shards: (\d+), keys: (\d+) \}/g)];
    expect(
      steps.map((m) => ({ marks: +m[1], reward: { coins: +m[2], shards: +m[3], keys: +m[4] } })),
    ).toEqual(SEASON_TRACK);
  });

  test('all four weekly events run at once and pay once', () => {
    const p = emptyProgress('u1', 'UTC');
    rollover(p, MON_WEEK0_NOON_UTC, ON);
    const ctx = { config: ON, unlockedFactions: ['Vanguard Kingdoms'] };
    const now = MON_WEEK0_NOON_UTC.getTime();
    expect(applyActivity(p, EVERYTHING, ctx, now).filter((x) => x.kind === 'weekly')).toHaveLength(4);
    expect(applyActivity(p, EVERYTHING, ctx, now)).toHaveLength(0);
  });

  test('steps pay in order, once, and the track stops at the chest', () => {
    const p = emptyProgress('u1', 'UTC');
    const ctx = { config: ON, unlockedFactions: ['Vanguard Kingdoms'] };
    let steps = 0;
    for (let set = 0; set < 4 * 28; set++) {
      const now = new Date(Date.UTC(2026, 0, 5) + set * 6 * 3_600_000);
      rollover(p, now, ON);
      steps += applyActivity(p, EVERYTHING, ctx, now.getTime()).filter((x) => x.kind === 'season').length;
    }
    expect(steps).toBe(SEASON_TRACK.length);
    expect(p).toMatchObject({ season_done: true, badges: 1, season_marks: SEASON_TRACK[SEASON_TRACK.length - 1].marks });
    rollover(p, new Date('2026-02-02T12:00:00Z'), ON);
    expect(p).toMatchObject({ season_done: false, season_marks: 0, season_tiers_paid: 0, badges: 1 });
  });
});

describe('moving a 1.4.0 player to 1.4.1', () => {
  test('keeps the weekly progress and never writes undefined', () => {
    const now = new Date('2026-12-24T01:00:00Z');
    const p = emptyProgress('u1', 'UTC');
    rollover(p, now, ON);
    const old = JSON.parse(JSON.stringify(p)) as Record<string, unknown>;
    for (const k of ['daily_key', 'dailies', 'daily_resets_at_ms', 'daily_ad_reset_day', 'weeklies', 'season_week', 'season_marks', 'season_tiers_paid']) delete old[k];
    (old.weekly as EventSlot).progress = 7;
    const q = old as unknown as Core;
    rollover(q, now, ON);
    expect(q.weekly?.event_id).toBe('forge_week');
    expect(weekly(q, 'forge_week').progress).toBe(7);
    expect(q.dailies).toHaveLength(4);
    expect(Object.values(q)).not.toContain(undefined);
  });

  test('1.4.0 apps are pointed at a goal that is still open', () => {
    const p = emptyProgress('u1', 'UTC');
    rollover(p, MON_WEEK0_NOON_UTC, ON);
    applyActivity(p, act({ wins: 1 }), { config: ON, unlockedFactions: [] }, MON_WEEK0_NOON_UTC.getTime());
    expect(p.daily?.done).toBe(false);
    expect(p.weekly?.event_id).toBe('faction_war');
  });
});

describe('settlement input', () => {
  test('boss wins only from event_boss victories', () => {
    expect(activityFromSettlement({}, { isVictory: true, mode: 'event_boss' }).bossWins).toBe(1);
    expect(activityFromSettlement({}, { isVictory: false, mode: 'event_boss' }).bossWins).toBe(0);
    expect(activityFromSettlement({}, { isVictory: true, mode: 'solo' }).bossWins).toBe(0);
  });
  test('maps quest counters', () => {
    const a = activityFromSettlement({ lane_siege_played: 4, spells_played: 2, summons: 1, commander_used_count: 1 });
    expect(a).toMatchObject({ wins: 0, spells: 2, summons: 1, commanderUses: 1 });
    expect(a.lanes.siege).toBe(4);
  });
  test('boss decks run one rarity above the player', () => {
    expect(bossDeckRarity('Rare')).toBe('Epic');
    expect(bossDeckRarity('Legendary')).toBe('Legendary');
  });
});
