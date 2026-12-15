// Release 1.4.0 — Event rules, calendar and payouts.

import { calendarFor, isValidTimeZone } from '../../events/eventCalendar';
import {
  NO_ACTIVITY,
  activityFromSettlement,
  applyActivity,
  emptyProgress,
  parseLiveConfig,
  rollover,
  titleForBadges,
  type EventActivity,
} from '../../events/eventRules';
import { bossDeckRarity } from '../../events/eventBoss';
import type { LiveConfig } from '../../events/eventTypes';

const ON: LiveConfig = { daily_loop: true, weekly_loop: true, special_event_id: null };

function act(over: Partial<EventActivity>): EventActivity {
  return { ...NO_ACTIVITY, lanes: { ...NO_ACTIVITY.lanes }, ...over };
}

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
    expect(p.weekly_lanes.melee).toBe(0); // Faction War week: lanes not tracked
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
    expect(first[0].reward.coins).toBe(60);
    expect(second.filter((x) => x.kind === 'daily')).toHaveLength(0);
    expect(p.recent_rewards[0].event_id).toBe('muster_monday');
  });

  test('Faction War counts only the featured faction when unlocked', () => {
    const p = emptyProgress('u1', 'UTC');
    rollover(p, MON_WEEK0_NOON_UTC, ON);
    const ctx = { config: ON, unlockedFactions: ['Vanguard Kingdoms', 'Iron Pact'] };
    applyActivity(p, act({ wins: 1, winFaction: 'Iron Pact' }), ctx, 0);
    expect(p.weekly?.progress).toBe(0);
    applyActivity(p, act({ wins: 1, winFaction: 'Vanguard Kingdoms' }), ctx, 0);
    expect(p.weekly?.progress).toBe(1);
  });

  test('Faction War waives a faction the player has not unlocked', () => {
    const p = emptyProgress('u1', 'UTC');
    rollover(p, MON_WEEK0_NOON_UTC, ON);
    applyActivity(p, act({ wins: 1, winFaction: 'Iron Pact' }), { config: ON, unlockedFactions: ['Iron Pact'] }, 0);
    expect(p.weekly?.progress).toBe(1);
  });

  test('Lane Lord caps each lane at 20', () => {
    const p = emptyProgress('u1', 'UTC');
    rollover(p, new Date('2026-01-26T12:00:00Z'), ON); // week 3 = Lane Lord
    expect(p.weekly?.event_id).toBe('lane_lord');
    const ctx = { config: ON, unlockedFactions: [] };
    applyActivity(p, act({ lanes: { melee: 50, ranged: 0, siege: 0 } }), ctx, 0);
    expect(p.weekly?.progress).toBe(20);
    applyActivity(p, act({ lanes: { melee: 0, ranged: 20, siege: 19 } }), ctx, 0);
    expect(p.weekly?.progress).toBe(59);
    expect(p.weekly?.done).toBe(false);
    const pay = applyActivity(p, act({ lanes: { melee: 0, ranged: 0, siege: 1 } }), ctx, 0);
    expect(pay.some((x) => x.event_id === 'lane_lord')).toBe(true);
  });

  test('special event doubles daily bonus and lane counts', () => {
    const p = emptyProgress('u1', 'UTC');
    const greening: LiveConfig = { ...ON, special_event_id: 'the_greening' };
    rollover(p, new Date('2026-01-11T12:00:00Z'), greening); // Sunday: Ranged Sunday
    expect(p.special_event?.name).toBe('The Greening');
    const pay = applyActivity(p, act({ lanes: { melee: 0, ranged: 4, siege: 0 } }), { config: greening, unlockedFactions: [] }, 0);
    expect(pay.find((x) => x.kind === 'daily')?.reward.coins).toBe(60);
    const frost: LiveConfig = { ...ON, special_event_id: 'frostfall' };
    const q = emptyProgress('u2', 'UTC');
    rollover(q, MON_WEEK0_NOON_UTC, frost);
    const pay2 = applyActivity(q, act({ wins: 1 }), { config: frost, unlockedFactions: [] }, 0);
    expect(pay2.find((x) => x.kind === 'daily')?.reward.coins).toBe(120);
  });

  test('season chest after 3 of 4 weekly events, once', () => {
    const p = emptyProgress('u1', 'UTC');
    const ctx = { config: ON, unlockedFactions: [] as string[] };
    const weeks = ['2026-01-05', '2026-01-12', '2026-01-19', '2026-01-26'];
    const finish: Record<string, EventActivity> = {
      faction_war: act({ wins: 8, winFaction: 'Iron Pact' }),
      boss_gauntlet: act({ bossWins: 3 }),
      forge_week: act({ summons: 10 }),
      lane_lord: act({ lanes: { melee: 20, ranged: 20, siege: 20 } }),
    };
    let seasonPays = 0;
    for (const w of weeks.slice(0, 3)) {
      rollover(p, new Date(`${w}T12:00:00Z`), ON);
      const pay = applyActivity(p, finish[p.weekly!.event_id], ctx, 0);
      seasonPays += pay.filter((x) => x.kind === 'season').length;
    }
    expect(seasonPays).toBe(1);
    expect(p.badges).toBe(1);
    rollover(p, new Date(`${weeks[3]}T12:00:00Z`), ON);
    const last = applyActivity(p, finish[p.weekly!.event_id], ctx, 0);
    expect(last.filter((x) => x.kind === 'season')).toHaveLength(0);
    // Next season resets the boxes.
    rollover(p, new Date('2026-02-02T12:00:00Z'), ON);
    expect(p.season_week_keys).toEqual([]);
    expect(p.season_done).toBe(false);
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
