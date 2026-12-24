// Release 1.4.0 — Events. Shared types for the event loops (daily, weekly,
// season) and holiday specials. Mirrored at src/types/events.ts for the
// client (only the Timestamp import differs). KEEP BOTH IN SYNC.

import type { Timestamp } from 'firebase-admin/firestore';
import type { BossSpecialRule } from '../types/campaign';

export type LaneKey = 'melee' | 'ranged' | 'siege';

// What an event counts. Every metric maps to a counter the match or summon
// flow already produces (see eventRules.activityFromSettlement).
export type EventMetric =
  | 'wins'
  | 'wins_featured_faction'
  | 'lane_melee'
  | 'lane_ranged'
  | 'lane_siege'
  | 'lane_each'
  | 'spells'
  | 'commander_uses'
  | 'summons'
  | 'boss_wins';

export type EventReward = {
  coins: number;
  shards: number;
  keys: number;
};

export type EventDef = {
  event_id: string;
  name: string;
  // "{n}" is replaced with the target, "{faction}" with the featured faction,
  // "{boss}" with the boss name.
  goal_template: string;
  metric: EventMetric;
  target: number;
  reward: EventReward;
  marks: number; // Season Marks
};

// One step of the season reward track.
export type SeasonTier = { marks: number; reward: EventReward };

export type EventBossDef = {
  boss_id: string;
  name: string;
  faction: string;
  blurb: string;
  rules: BossSpecialRule;
};

export type SpecialEventDef = {
  special_id: string;
  name: string;
  blurb: string;
  // Multiplies daily-event bonuses while the special runs (1 = no change).
  daily_bonus_multiplier: number;
  // Lane plays that count extra toward lane events while the special runs.
  lane_multipliers?: Partial<Record<LaneKey, number>>;
  // Replaces the Faction War featured faction while the special runs.
  featured_faction?: string;
  // Replaces the Boss Gauntlet boss while the special runs.
  boss_id?: string;
  // Earned by finishing that week's weekly event while the special runs.
  badge_id: string;
  badge_name: string;
};

// config/live — the one switch. Missing doc or missing fields = all off.
export type LiveConfig = {
  daily_loop: boolean;
  weekly_loop: boolean;
  special_event_id: string | null;
};

export type EventSlot = {
  event_id: string;
  name: string;
  goal_text: string;
  metric: EventMetric;
  target: number;
  progress: number;
  done: boolean;
  reward: EventReward;
  marks: number;
  featured_faction: string | null;
  boss: { boss_id: string; name: string; faction: string; blurb: string } | null;
};

export type RewardLogEntry = {
  kind: 'daily' | 'weekly' | 'season';
  event_id: string;
  name: string;
  coins: number;
  shards: number;
  keys: number;
  marks?: number;
  at_ms: number;
};

export type EventProgress = {
  player_id: string;
  // IANA zone the player's day and week follow. 'UTC' until the app syncs.
  time_zone: string;
  // When time_zone last changed. A change is allowed once every 7 days so a
  // player can't hop zones to start a second "today".
  time_zone_changed_ms: number;

  day_key: string; // local YYYY-MM-DD
  // Release 1.4.1: four daily goals at a time, a new set every 6 hours.
  daily_key: string; // "YYYY-MM-DD/0" .. "/3": which set the player holds
  dailies: EventSlot[];
  daily_resets_at_ms: number; // when the next set arrives
  daily_ad_reset_day: string; // local day the ad reset was last used
  // One of `dailies`, for 1.4.0 apps that only know a single daily event.
  daily: EventSlot | null;

  week_key: string; // local YYYY-MM-DD of that week's Monday
  weeklies: EventSlot[]; // Release 1.4.1: all four weekly events, all week
  // One of `weeklies`, for 1.4.0 apps.
  weekly: EventSlot | null;
  weekly_lanes: Record<LaneKey, number>; // lane_each counting

  season_index: number;
  season_week: number; // 1..4
  // Release 1.4.1: Season Marks fill a fixed reward track, then stop paying.
  season_marks: number;
  season_tiers_paid: number;
  season_week_keys: string[]; // weeks with a weekly event done (1.4.0 display)
  season_done: boolean; // whole track earned

  badges: number;
  title: string | null;
  special_badges: string[];

  special_event_id: string | null;
  // Display copy of the running holiday event, for the app.
  special_event: {
    special_id: string;
    name: string;
    blurb: string;
    daily_bonus_multiplier?: number;
  } | null;
  recent_rewards: RewardLogEntry[]; // newest first, at most 5

  updated_at: Timestamp;
};
