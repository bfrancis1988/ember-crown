// Release 1.4.0 — Events. Pure rules: rolling a player's event state over to
// the current day/week/season, counting activity, and deciding payouts.
// No Firestore — eventSettlement.ts wraps this in a transaction, and
// scripts/simulateEventEconomy.ts runs it for the balance check.

import {
  SEASON_TRACK,
  SEASON_TITLES,
  WEEKLY_EVENTS,
  getSpecialEvent,
} from './eventDefinitions';
import {
  bossFor,
  calendarFor,
  dailySetFor,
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
  marks: number;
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
    marks: def.marks,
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
    daily_key: '',
    dailies: [],
    daily_resets_at_ms: 0,
    daily_ad_reset_day: '',
    daily: null,
    week_key: '',
    weeklies: [],
    weekly: null,
    weekly_lanes: { melee: 0, ranged: 0, siege: 0 },
    season_index: Number.NaN,
    season_week: 1,
    season_marks: 0,
    season_tiers_paid: 0,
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

// 1.4.0 apps read one `daily` and one `weekly`. Point them at a goal that is
// still open (this week's rotation pick first), so they keep working.
function mirrorForOldApps(p: ProgressCore, cal: EventCalendar): void {
  const pick = (slots: EventSlot[], preferredId?: string): EventSlot | null => {
    const preferred = slots.find((s) => s.event_id === preferredId) ?? slots[0] ?? null;
    return preferred?.done ? slots.find((s) => !s.done) ?? preferred : preferred;
  };
  p.daily = pick(p.dailies);
  p.weekly = pick(p.weeklies, weeklyEventFor(cal).event_id);
}

// Bring the state up to the player's current day, week and season. A loop
// switched off clears its slot; switching it back on starts a fresh one.
export function rollover(p: ProgressCore, now: Date, config: LiveConfig): EventCalendar {
  const cal = calendarFor(now, p.time_zone);
  const special = getSpecialEvent(config.special_event_id);
  p.special_event_id = config.special_event_id;
  p.special_event = special
    ? {
        special_id: special.special_id,
        name: special.name,
        blurb: special.blurb,
        daily_bonus_multiplier: special.daily_bonus_multiplier,
      }
    : null;

  if (p.season_index !== cal.seasonIndex) {
    p.season_index = cal.seasonIndex;
    p.season_marks = 0;
    p.season_tiers_paid = 0;
    p.season_week_keys = [];
    p.season_done = false;
  }
  p.season_week = cal.weekInSeason + 1;
  p.season_marks = p.season_marks ?? 0;
  p.season_tiers_paid = p.season_tiers_paid ?? 0;

  // Docs written by 1.4.0 have none of the 1.4.1 fields yet.
  p.daily_ad_reset_day = p.daily_ad_reset_day ?? '';
  p.dailies = p.dailies ?? [];
  p.weeklies = p.weeklies ?? [];

  if (!config.daily_loop) {
    p.dailies = [];
    p.daily_key = '';
    p.daily_resets_at_ms = 0;
  } else {
    const key = `${cal.dayKey}/${cal.dailySet}`;
    if (p.daily_key !== key || p.dailies.length === 0) {
      p.daily_key = key;
      p.dailies = dailySetFor(cal, false).map((d) => makeSlot(d, cal, special));
    }
    p.day_key = cal.dayKey;
    p.daily_resets_at_ms = cal.dailySetEndsMs;
  }

  if (!config.weekly_loop) {
    p.weeklies = [];
  } else if (p.week_key !== cal.weekKey || p.weeklies.length === 0) {
    const sameWeek = p.week_key === cal.weekKey;
    // Moving from 1.4.0 mid-week: keep what the player did on their one event.
    const old = sameWeek ? p.weekly : null;
    p.weeklies = WEEKLY_EVENTS.map((d) => {
      const slot = makeSlot(d, cal, special);
      return old?.event_id === slot.event_id
        ? { ...slot, progress: Math.min(slot.target, old.progress), done: old.done }
        : slot;
    });
    if (!sameWeek) p.weekly_lanes = { melee: 0, ranged: 0, siege: 0 };
    p.week_key = cal.weekKey;
  }
  mirrorForOldApps(p, cal);
  return cal;
}

// The once-a-day ad reset: four new daily goals right now. Returns false when
// it was already used today or daily events are off. Call after rollover.
export function resetDailies(p: ProgressCore, now: Date, config: LiveConfig): boolean {
  if (!config.daily_loop) return false;
  const cal = calendarFor(now, p.time_zone);
  if (p.daily_ad_reset_day === cal.dayKey) return false;
  const special = getSpecialEvent(config.special_event_id);
  p.dailies = dailySetFor(cal, true).map((d) => makeSlot(d, cal, special));
  p.daily_ad_reset_day = cal.dayKey;
  mirrorForOldApps(p, cal);
  return true;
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
  const dailyMultiplier = special?.daily_bonus_multiplier ?? 1;

  if (ctx.config.daily_loop) {
    for (const daily of p.dailies) {
      if (daily.done) continue;
      const d = deltaFor(daily, a, special, ctx);
      if (d <= 0) continue;
      daily.progress = Math.min(daily.target, daily.progress + d);
      if (daily.progress >= daily.target) {
        daily.done = true;
        payouts.push({
          kind: 'daily',
          event_id: daily.event_id,
          name: daily.name,
          reward: scale(daily.reward, dailyMultiplier),
          marks: Math.round(daily.marks * dailyMultiplier),
        });
      }
    }
  }

  if (ctx.config.weekly_loop) {
    for (const weekly of p.weeklies) {
      if (weekly.done) continue;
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
      if (weekly.progress < weekly.target) continue;
      weekly.done = true;
      payouts.push({ kind: 'weekly', event_id: weekly.event_id, name: weekly.name, reward: { ...weekly.reward }, marks: weekly.marks });
      if (special && !p.special_badges.includes(special.badge_id)) {
        p.special_badges.push(special.badge_id);
      }
    }
    if (p.weeklies.some((w) => w.done) && !p.season_week_keys.includes(p.week_key)) {
      p.season_week_keys.push(p.week_key);
    }
  }

  // Marks earned just now, then every track step they reach. Each step pays
  // once a season; past the last one, marks stop counting.
  const lastTier = SEASON_TRACK[SEASON_TRACK.length - 1].marks;
  p.season_marks = Math.min(lastTier, p.season_marks + payouts.reduce((s, x) => s + x.marks, 0));
  while (
    p.season_tiers_paid < SEASON_TRACK.length &&
    p.season_marks >= SEASON_TRACK[p.season_tiers_paid].marks
  ) {
    const tier = SEASON_TRACK[p.season_tiers_paid];
    p.season_tiers_paid += 1;
    const last = p.season_tiers_paid === SEASON_TRACK.length;
    if (last) {
      p.season_done = true;
      p.badges += 1;
      p.title = titleForBadges(p.badges);
    }
    payouts.push({
      kind: 'season',
      event_id: `season_${p.season_index}_step_${p.season_tiers_paid}`,
      name: last ? 'Season chest' : `Season reward ${p.season_tiers_paid}`,
      reward: { ...tier.reward },
      marks: 0,
    });
  }
  mirrorForOldApps(p, calendarFor(new Date(nowMs), p.time_zone));

  if (payouts.length > 0) {
    const entries: RewardLogEntry[] = payouts.map((x) => ({
      kind: x.kind,
      event_id: x.event_id,
      name: x.name,
      coins: x.reward.coins,
      shards: x.reward.shards,
      keys: x.reward.keys,
      marks: x.marks,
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
