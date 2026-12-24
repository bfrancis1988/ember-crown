// Release 1.4.0 — Events. SINGLE tunable place for event content. Like
// questDefinitions, this is a code constant: tuning is a functions deploy,
// no app build. Bonus sizes are starting values; run
// `npx tsx scripts/simulateEventEconomy.ts` after changing them.
//
// Names of bosses and specials are placeholders for Brad to rename.

import type {
  EventBossDef,
  EventDef,
  EventReward,
  SeasonTier,
  SpecialEventDef,
} from './eventTypes';

export const FACTIONS = [
  'Vanguard Kingdoms',
  'Iron Pact',
  'Arborea Kingdom',
  'Ashen Swarm',
  'Obsidian Empire',
  'Feral Hollow',
] as const;

const coins = (n: number): EventReward => ({ coins: n, shards: 0, keys: 0 });

// Release 1.4.1 (Brad, Dec 23, 2026): four daily goals at a time and a new set
// every 6 hours (local midnight, 6 AM, noon, 6 PM), plus one ad reset a day.
// Each goal pays a few coins; most of its value is Season Marks, so more goals
// can't flood the economy (the season track is finite).
export const DAILY_GOALS_PER_SET = 4;
export const DAILY_SET_HOURS = 6;
const DAILY_GOAL_COINS = 10;
const DAILY_GOAL_MARKS = 5;
const WEEKLY_EVENT_MARKS = 25;

// The weekday's headline goal: always one of the four. Index 0 = Monday.
export const DAILY_EVENTS: EventDef[] = [
  { event_id: 'muster_monday', name: 'Muster Monday', goal_template: 'Win {n} match', metric: 'wins', target: 1, reward: coins(DAILY_GOAL_COINS), marks: DAILY_GOAL_MARKS },
  { event_id: 'melee_tuesday', name: 'Melee Tuesday', goal_template: 'Play {n} cards in the Melee lane', metric: 'lane_melee', target: 8, reward: coins(DAILY_GOAL_COINS), marks: DAILY_GOAL_MARKS },
  { event_id: 'spellfire_wednesday', name: 'Spellfire Wednesday', goal_template: 'Play {n} spells', metric: 'spells', target: 5, reward: coins(DAILY_GOAL_COINS), marks: DAILY_GOAL_MARKS },
  { event_id: 'siege_thursday', name: 'Siege Thursday', goal_template: 'Play {n} cards in the Siege lane', metric: 'lane_siege', target: 8, reward: coins(DAILY_GOAL_COINS), marks: DAILY_GOAL_MARKS },
  { event_id: 'commander_friday', name: 'Commander Friday', goal_template: 'Use your commander ability {n} times', metric: 'commander_uses', target: 3, reward: coins(DAILY_GOAL_COINS), marks: DAILY_GOAL_MARKS },
  { event_id: 'war_saturday', name: 'War Saturday', goal_template: 'Win {n} matches', metric: 'wins', target: 2, reward: coins(DAILY_GOAL_COINS), marks: DAILY_GOAL_MARKS },
  { event_id: 'ranged_sunday', name: 'Ranged Sunday', goal_template: 'Play {n} cards in the Ranged lane', metric: 'lane_ranged', target: 8, reward: coins(DAILY_GOAL_COINS), marks: DAILY_GOAL_MARKS },
];

// The other goals in each set are drawn from here, never two of one kind.
export const DAILY_POOL: EventDef[] = [
  { event_id: 'first_blood', name: 'First Blood', goal_template: 'Win {n} match', metric: 'wins', target: 1, reward: coins(DAILY_GOAL_COINS), marks: DAILY_GOAL_MARKS },
  { event_id: 'shield_wall', name: 'Shield Wall', goal_template: 'Play {n} cards in the Melee lane', metric: 'lane_melee', target: 6, reward: coins(DAILY_GOAL_COINS), marks: DAILY_GOAL_MARKS },
  { event_id: 'arrow_storm', name: 'Arrow Storm', goal_template: 'Play {n} cards in the Ranged lane', metric: 'lane_ranged', target: 6, reward: coins(DAILY_GOAL_COINS), marks: DAILY_GOAL_MARKS },
  { event_id: 'break_the_gates', name: 'Break the Gates', goal_template: 'Play {n} cards in the Siege lane', metric: 'lane_siege', target: 6, reward: coins(DAILY_GOAL_COINS), marks: DAILY_GOAL_MARKS },
  { event_id: 'spellbinder', name: 'Spellbinder', goal_template: 'Play {n} spells', metric: 'spells', target: 3, reward: coins(DAILY_GOAL_COINS), marks: DAILY_GOAL_MARKS },
  { event_id: 'lead_the_charge', name: 'Lead the Charge', goal_template: 'Use your commander ability {n} times', metric: 'commander_uses', target: 2, reward: coins(DAILY_GOAL_COINS), marks: DAILY_GOAL_MARKS },
];

// Release 1.4.1: all four run every week, Monday to Sunday. The order still
// decides which one 1.4.0 apps show. Rewards were cut when they stopped
// taking turns; see scripts/simulateEventEconomy.ts.
export const WEEKLY_EVENTS: EventDef[] = [
  { event_id: 'faction_war', name: 'Faction War', goal_template: 'Win {n} matches with {faction}', metric: 'wins_featured_faction', target: 8, reward: { coins: 0, shards: 1, keys: 0 }, marks: WEEKLY_EVENT_MARKS },
  { event_id: 'boss_gauntlet', name: 'Boss Gauntlet', goal_template: 'Beat {boss} {n} times', metric: 'boss_wins', target: 3, reward: { coins: 0, shards: 1, keys: 0 }, marks: WEEKLY_EVENT_MARKS },
  { event_id: 'forge_week', name: 'Forge Week', goal_template: 'Summon {n} cards', metric: 'summons', target: 10, reward: { coins: 100, shards: 0, keys: 0 }, marks: WEEKLY_EVENT_MARKS },
  { event_id: 'lane_lord', name: 'Lane Lord', goal_template: 'Play 20 cards in each lane ({n} total)', metric: 'lane_each', target: 60, reward: { coins: 0, shards: 1, keys: 0 }, marks: WEEKLY_EVENT_MARKS },
];

// Season = four weeks. Every event goal pays Season Marks, and marks fill this
// track once per season. The last step is the season chest and a badge. The
// track is finite on purpose: it caps what events can add to the economy.
export const SEASON_WEEKS = 4;
export const SEASON_TRACK: SeasonTier[] = [
  { marks: 60, reward: coins(150) },
  { marks: 160, reward: { coins: 0, shards: 2, keys: 0 } },
  { marks: 300, reward: coins(250) },
  { marks: 500, reward: { coins: 0, shards: 2, keys: 0 } },
  { marks: 750, reward: { coins: 300, shards: 3, keys: 1 } },
];
export const SEASON_TITLES: { badges: number; title: string }[] = [
  { badges: 3, title: 'Veteran' },
  { badges: 6, title: 'Warlord' },
  { badges: 13, title: 'Ember-Crowned' },
];

// Boss decks are generated from existing cards of the boss's faction, one
// rarity tier above the player's active deck, using the campaign boss rules.
export const EVENT_BOSSES: EventBossDef[] = [
  { boss_id: 'gilded_inquisitor', name: 'The Gilded Inquisitor', faction: 'Vanguard Kingdoms', blurb: 'Starts with his commander already active.', rules: { commander_pre_activated: true } },
  { boss_id: 'forgemaster_ironjaw', name: 'Forgemaster Ironjaw', faction: 'Iron Pact', blurb: 'Starts with 2 cards already in the Siege lane.', rules: { starting_lane_buff: { lane: 'Siege', card_count: 2 } } },
  { boss_id: 'thorn_matriarch', name: 'The Thorn Matriarch', faction: 'Arborea Kingdom', blurb: 'Draws an extra card every round.', rules: { extra_round_draw: 1 } },
  { boss_id: 'hollow_choir', name: 'The Hollow Choir', faction: 'Ashen Swarm', blurb: 'Starts with 2 cards already in the Melee lane.', rules: { starting_lane_buff: { lane: 'Melee', card_count: 2 } } },
  { boss_id: 'ashwing', name: 'Ashwing, the Ember Drake', faction: 'Obsidian Empire', blurb: 'Starts with its commander active and draws an extra card every round.', rules: { commander_pre_activated: true, extra_round_draw: 1 } },
  { boss_id: 'blood_moon_witch', name: 'The Blood Moon Witch', faction: 'Feral Hollow', blurb: 'Starts with 2 cards already in the Ranged lane.', rules: { starting_lane_buff: { lane: 'Ranged', card_count: 2 } } },
];

// Holiday events. Off until config/live.special_event_id names one.
export const SPECIAL_EVENTS: SpecialEventDef[] = [
  { special_id: 'frostfall', name: 'Frostfall', blurb: 'Daily event bonuses are doubled.', daily_bonus_multiplier: 2, badge_id: 'frostfall', badge_name: 'Frostfall' },
  { special_id: 'the_greening', name: 'The Greening', blurb: 'Arborea Kingdom is featured, and Ranged cards count double for events.', daily_bonus_multiplier: 1, lane_multipliers: { ranged: 2 }, featured_faction: 'Arborea Kingdom', badge_id: 'greenwarden', badge_name: 'Greenwarden' },
  { special_id: 'crown_day', name: 'Crown Day', blurb: 'One year of Ember Crown. Daily event bonuses are doubled.', daily_bonus_multiplier: 2, badge_id: 'founder', badge_name: 'Founder' },
  { special_id: 'summer_siege', name: 'Summer Siege', blurb: 'Siege cards count double for events.', daily_bonus_multiplier: 1, lane_multipliers: { siege: 2 }, badge_id: 'siegebreaker', badge_name: 'Siegebreaker' },
  { special_id: 'night_of_the_hallow', name: 'Night of the Hallow', blurb: 'Feral Hollow is featured, and the Blood Moon Witch rises.', daily_bonus_multiplier: 1, featured_faction: 'Feral Hollow', boss_id: 'blood_moon_witch', badge_id: 'hallow', badge_name: 'Hallow' },
  { special_id: 'ashes_of_the_crown', name: 'Ashes of the Crown', blurb: 'A week from A Crown of Ash: face Ashwing.', daily_bonus_multiplier: 1, boss_id: 'ashwing', badge_id: 'ashes', badge_name: 'Ashes of the Crown' },
];

export function getSpecialEvent(id: string | null | undefined): SpecialEventDef | null {
  if (!id) return null;
  return SPECIAL_EVENTS.find((s) => s.special_id === id) ?? null;
}

export function getBoss(id: string): EventBossDef | null {
  return EVENT_BOSSES.find((b) => b.boss_id === id) ?? null;
}
