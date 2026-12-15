// Release 1.4.0 — Events. Pure rules: rolling a player's event state over to
// the current day/week/season, counting activity, and deciding payouts.
// No Firestore — eventSettlement.ts wraps this in a transaction, and
// scripts/simulateEventEconomy.ts runs it for the balance check.

import {
  SEASON_CHEST,
  SEASON_TITLES,
  SEASON_WEEKS_NEEDED,
  getSpecialEvent,
} from './eventDefinitions';
import {
  bossFor,
  calendarFor,
  dailyEventFor,
  featuredFactionFor,
  weeklyEventFor,
  type EventCalendar,
} from './eventCalendar';
import type {
  EventDef,
  EventProgress,
  EventReward,
  EventSlot,
  LaneKey,
  LiveConfig,
  RewardLogEntry,
  SpecialEventDef,
} from './eventTypes';

export const LIVE_CONFIG_OFF: LiveConfig = {
  daily_loop: false,
  weekly_loop: false,
  special_event_id: null,
};

export function parseLiveConfig(raw: Record<string, unknown> | undefined): LiveConfig {
  if (!raw) return { ...LIVE_CONFIG_OFF };
  return {
    daily_loop: raw.daily_loop === true,
    weekly_loop: raw.weekly_loop === true,
    special_event_id:
      typeof raw.special_event_id === 'string' && getSpecialEvent(raw.special_event_id)
        ? raw.special_event_id
        : null,
  };
}

// What one settlement brought in. Built from the quest SettlementInput.
export type EventActivity = {
  wins: number;
  winFaction: string | null; // faction played in a won match
  lanes: Record<LaneKey, number>;
  spells: number;
  commanderUses: number;
  summons: number;
  bossWins: number;
};

export const NO_ACTIVITY: EventActivity = {
  wins: 0,
  winFaction: null,
  lanes: { melee: 0, ranged: 0, siege: 0 },
  spells: 0,
  commanderUses: 0,
  summons: 0,
  bossWins: 0,
};

export type EventContext = {
  config: LiveConfig;
  // Factions the player has unlocked. A Faction War featured faction the
  // player can't field yet is waived: wins with any faction count.
  unlockedFactions: string[];
};

export type EventPayout = {
  kind: 'daily' | 'weekly' | 'season';
  event_id: string;
  name: string;
  reward: EventReward;
};

function renderGoal(def: EventDef, faction: string | null, bossName: string | null): string {
  return def.goal_template
    .replace('{n}', String(def.target))
    .replace('{faction}', faction ?? 'any faction')
    .replace('{boss}', bossName ?? 'the boss');
}

function makeSlot(
  def: EventDef,
  cal: EventCalendar,
  special: SpecialEventDef | null,
): EventSlot {
  const featured = def.metric === 'wins_featured_faction' ? featuredFactionFor(cal, special) : null;
  const boss = def.metric === 'boss_wins' ? bossFor(cal, special) : null;
  return {
    event_id: def.event_id,
    name: def.name,
    goal_text: renderGoal(def, featured, boss?.name ?? null),
    metric: def.metric,
    target: def.target,
    progress: 0,
    done: false,
    reward: { ...def.reward },
    featured_faction: featured,
    boss: boss
      ? { boss_id: boss.boss_id, name: boss.name, faction: boss.faction, blurb: boss.blurb }
      : null,
  };
}

export function emptyProgress(uid: string, tz: string): Omit<EventProgress, 'updated_at'> {
  return {
    player_id: uid,
    time_zone: tz,
    time_zone_changed_ms: 0,
    day_key: '',
    daily: null,
    week_key: '',
    weekly: null,
    weekly_lanes: { melee: 0, ranged: 0, siege: 0 },
    season_index: Number.NaN,
    season_week_keys: [],
    season_done: false,
    badges: 0,
    title: null,
    special_badges: [],
    special_event_id: null,
    special_event: null,
    recent_rewards: [],
  };
}

type ProgressCore = Omit<EventProgress, 'updated_at'>;

// Bring the state up to the player's current day, week and season. A loop
// switched off clears its slot; switching it back on starts a fresh one.
export function rollover(p: ProgressCore, now: Date, config: LiveConfig): EventCalendar {
  const cal = calendarFor(now, p.time_zone);
  const special = getSpecialEvent(config.special_event_id);
  p.special_event_id = config.special_event_id;
  p.special_event = special
    ? { special_id: special.special_id, name: special.name, blurb: special.blurb }
    : null;

  if (p.season_index !== cal.seasonIndex) {
    p.season_index = cal.seasonIndex;
    p.season_week_keys = [];
    p.season_done = false;
  }

  if (!config.daily_loop) {
    p.daily = null;
  } else if (p.day_key !== cal.dayKey || !p.daily) {
    p.day_key = cal.dayKey;
    p.daily = makeSlot(dailyEventFor(cal), cal, special);
  }

  if (!config.weekly_loop) {
    p.weekly = null;
  } else if (p.week_key !== cal.weekKey || !p.weekly) {
    p.week_key = cal.weekKey;
    p.weekly = makeSlot(weeklyEventFor(cal), cal, special);
    p.weekly_lanes = { melee: 0, ranged: 0, siege: 0 };
  }
  return cal;
}

function laneWeight(special: SpecialEventDef | null, lane: LaneKey): number {
  return special?.lane_multipliers?.[lane] ?? 1;
}

function deltaFor(
  slot: EventSlot,
  a: EventActivity,
  special: SpecialEventDef | null,
  ctx: EventContext,
): number {
  switch (slot.metric) {
    case 'wins':
      return a.wins;
    case 'wins_featured_faction': {
      if (a.wins === 0) return 0;
      const featured = slot.featured_faction;
      const waived = !featured || !ctx.unlockedFactions.includes(featured);
      return waived || a.winFaction === featured ? a.wins : 0;
    }
    case 'lane_melee':
      return a.lanes.melee * laneWeight(special, 'melee');
    case 'lane_ranged':
      return a.lanes.ranged * laneWeight(special, 'ranged');
    case 'lane_siege':
      return a.lanes.siege * laneWeight(special, 'siege');
    case 'spells':
      return a.spells;
    case 'commander_uses':
      return a.commanderUses;
    case 'summons':
      return a.summons;
    case 'boss_wins':
      return a.bossWins;
    case 'lane_each':
      return 0; // handled with weekly_lanes below
    default:
      return 0;
  }
}

function scale(r: EventReward, m: number): EventReward {
  return {
    coins: Math.round(r.coins * m),
    shards: Math.round(r.shards * m),
    keys: Math.round(r.keys * m),
  };
}

export function titleForBadges(badges: number): string | null {
  let title: string | null = null;
  for (const t of SEASON_TITLES) if (badges >= t.badges) title = t.title;
  return title;
}

// Count activity and return what was earned. Each slot pays exactly once:
// `done` flips true in the same write that records the payout.
export function applyActivity(
  p: ProgressCore,
  a: EventActivity,
  ctx: EventContext,
  nowMs: number,
): EventPayout[] {
  const special = getSpecialEvent(ctx.config.special_event_id);
  const payouts: EventPayout[] = [];

  const daily = p.daily;
  if (ctx.config.daily_loop && daily && !daily.done) {
    const d = deltaFor(daily, a, special, ctx);
    if (d > 0) {
      daily.progress = Math.min(daily.target, daily.progress + d);
      if (daily.progress >= daily.target) {
        daily.done = true;
        payouts.push({
          kind: 'daily',
          event_id: daily.event_id,
          name: daily.name,
          reward: scale(daily.reward, special?.daily_bonus_multiplier ?? 1),
        });
      }
    }
  }

  const weekly = p.weekly;
  if (ctx.config.weekly_loop && weekly && !weekly.done) {
    if (weekly.metric === 'lane_each') {
      // Each lane counts up to a third of the target (20 of 60).
      const cap = Math.ceil(weekly.target / 3);
      for (const lane of ['melee', 'ranged', 'siege'] as LaneKey[]) {
        p.weekly_lanes[lane] += a.lanes[lane] * laneWeight(special, lane);
      }
      weekly.progress = Math.min(
        weekly.target,
        (['melee', 'ranged', 'siege'] as LaneKey[]).reduce(
          (s, lane) => s + Math.min(cap, p.weekly_lanes[lane]),
          0,
        ),
      );
    } else {
      const d = deltaFor(weekly, a, special, ctx);
      if (d > 0) weekly.progress = Math.min(weekly.target, weekly.progress + d);
    }
    if (weekly.progress >= weekly.target) {
      weekly.done = true;
      payouts.push({ kind: 'weekly', event_id: weekly.event_id, name: weekly.name, reward: { ...weekly.reward } });
      if (!p.season_week_keys.includes(p.week_key)) p.season_week_keys.push(p.week_key);
      if (special && !p.special_badges.includes(special.badge_id)) {
        p.special_badges.push(special.badge_id);
      }
      if (!p.season_done && p.season_week_keys.length >= SEASON_WEEKS_NEEDED) {
        p.season_done = true;
        p.badges += 1;
        p.title = titleForBadges(p.badges);
        payouts.push({ kind: 'season', event_id: `season_${p.season_index}`, name: 'Season chest', reward: { ...SEASON_CHEST } });
      }
    }
  }

  if (payouts.length > 0) {
    const entries: RewardLogEntry[] = payouts.map((x) => ({
      kind: x.kind,
      event_id: x.event_id,
      name: x.name,
      coins: x.reward.coins,
      shards: x.reward.shards,
      keys: x.reward.keys,
      at_ms: nowMs,
    }));
    p.recent_rewards = [...entries.reverse(), ...p.recent_rewards].slice(0, 5);
  }
  return payouts;
}

export function sumPayouts(payouts: EventPayout[]): EventReward {
  return payouts.reduce(
    (s, x) => ({
      coins: s.coins + x.reward.coins,
      shards: s.shards + x.reward.shards,
      keys: s.keys + x.reward.keys,
    }),
    { coins: 0, shards: 0, keys: 0 },
  );
}

// Translate the quest-settlement input into event activity.
export function activityFromSettlement(
  counterIncrements: Record<string, number>,
  match?: { isVictory: boolean; player_a_faction?: string; mode?: string },
): EventActivity {
  const n = (k: string): number => Math.max(0, counterIncrements[k] ?? 0);
  const won = match?.isVictory === true;
  return {
    wins: won ? 1 : 0,
    winFaction: won ? match?.player_a_faction ?? null : null,
    lanes: {
      melee: n('lane_melee_played'),
      ranged: n('lane_ranged_played'),
      siege: n('lane_siege_played'),
    },
    spells: n('spells_played'),
    commanderUses: n('commander_used_count'),
    summons: n('summons'),
    bossWins: won && match?.mode === 'event_boss' ? 1 : 0,
  };
}
