// Release 1.4.0 — Event balance check. Simulates a year of play for light,
// regular and heavy players and prints weekly income with and without the
// event loops, using the real event rules. Run before switching events on:
//
//   npx tsx scripts/simulateEventEconomy.ts
//
// Baseline income mirrors 1.3.x: match coins (win 50–80, loss 5), a shard
// every 5th win, daily quests (100 coins) and weekly quests (500 coins +
// 1 key). Activity numbers are assumptions; change PROFILES to test others.

import {
  applyActivity,
  emptyProgress,
  resetDailies,
  rollover,
  sumPayouts,
  type EventActivity,
} from '../functions/src/events/eventRules';
import type { LiveConfig } from '../functions/src/events/eventTypes';

type Profile = {
  name: string;
  matchesPerDay: number;
  winRate: number;
  dailyQuestsDone: number; // of 3
  weeklyQuestsDone: number; // of 3
  summonsPerDay: number;
  bossFightsPerDayOnBossWeek: number;
  bossWinRate: number;
  playsDaysPerWeek: number;
  // Local hours the player opens the app. Matches are split across them, and
  // each 6-hour block brings a new set of daily goals.
  sessionHours: number[];
  adReset: boolean; // uses the once-a-day ad reset
};

const PROFILES: Profile[] = [
  { name: 'Light (3 matches a day, 5 days a week)', matchesPerDay: 3, winRate: 0.55, dailyQuestsDone: 2, weeklyQuestsDone: 1, summonsPerDay: 0.3, bossFightsPerDayOnBossWeek: 1, bossWinRate: 0.4, playsDaysPerWeek: 5, sessionHours: [20], adReset: false },
  { name: 'Regular (8 a day, 6 days a week)', matchesPerDay: 8, winRate: 0.55, dailyQuestsDone: 3, weeklyQuestsDone: 2, summonsPerDay: 1, bossFightsPerDayOnBossWeek: 2, bossWinRate: 0.45, playsDaysPerWeek: 6, sessionHours: [12, 20], adReset: true },
  { name: 'Heavy (20 a day, every day)', matchesPerDay: 20, winRate: 0.6, dailyQuestsDone: 3, weeklyQuestsDone: 3, summonsPerDay: 2, bossFightsPerDayOnBossWeek: 3, bossWinRate: 0.5, playsDaysPerWeek: 7, sessionHours: [7, 12, 17, 21], adReset: true },
];

// Per match, on average: cards per lane, spells, commander uses.
const PER_MATCH = { melee: 4, ranged: 3, siege: 3, spells: 2, commander: 0.8 };

// Seeded random so every run gives the same numbers.
let seed = 20261214;
function rand(): number {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
}
function roll(expected: number): number {
  const base = Math.floor(expected);
  return base + (rand() < expected - base ? 1 : 0);
}

const ON: LiveConfig = { daily_loop: true, weekly_loop: true, special_event_id: null };
const WEEKS = 52;
const START = Date.UTC(2027, 0, 4); // a Monday, midnight
const HOUR = 3_600_000;

type Totals = { coins: number; shards: number; keys: number };

function simulate(p: Profile): { base: Totals; events: Totals; weeklyDone: number; seasons: number } {
  const base: Totals = { coins: 0, shards: 0, keys: 0 };
  const events: Totals = { coins: 0, shards: 0, keys: 0 };
  let winsSinceShard = 0;
  let weeklyDone = 0;
  const progress = emptyProgress('sim', 'UTC');
  const ctx = { config: ON, unlockedFactions: ['Vanguard Kingdoms'] };

  for (let day = 0; day < WEEKS * 7; day++) {
    let now = new Date(START + day * 86_400_000 + p.sessionHours[0] * HOUR);
    rollover(progress, now, ON);
    let usedReset = false;
    const weekday = day % 7;
    if (weekday >= p.playsDaysPerWeek) continue;

    // Quests (baseline): dailies every play day, weeklies on the last play day.
    base.coins += 100 * p.dailyQuestsDone;
    if (weekday === p.playsDaysPerWeek - 1) {
      base.coins += 500 * p.weeklyQuestsDone;
      base.keys += p.weeklyQuestsDone;
    }

    // The Gauntlet runs every week now; players fight until it's done.
    const gauntlet = progress.weeklies.find((w) => w.metric === 'boss_wins');
    const bossWeek = gauntlet !== undefined && !gauntlet.done;
    const fights = p.matchesPerDay + (bossWeek ? p.bossFightsPerDayOnBossWeek : 0);
    for (let m = 0; m < fights; m++) {
      const session = Math.floor((m * p.sessionHours.length) / fights);
      now = new Date(START + day * 86_400_000 + p.sessionHours[session] * HOUR);
      rollover(progress, now, ON);
      if (p.adReset && !usedReset && progress.dailies.every((d) => d.done)) {
        usedReset = resetDailies(progress, now, ON);
      }
      const isBoss = bossWeek && m >= p.matchesPerDay;
      const won = rand() < (isBoss ? p.bossWinRate : p.winRate);
      base.coins += won ? 50 + Math.floor(rand() * 31) : 5;
      if (won && ++winsSinceShard >= 5) {
        base.shards += 1;
        winsSinceShard = 0;
      }
      const a: EventActivity = {
        wins: won ? 1 : 0,
        // Featured faction matches half the time for a one-faction player.
        winFaction: won ? (rand() < 0.5 ? progress.weeklies[0]?.featured_faction ?? null : 'Iron Pact') : null,
        lanes: { melee: roll(PER_MATCH.melee), ranged: roll(PER_MATCH.ranged), siege: roll(PER_MATCH.siege) },
        spells: roll(PER_MATCH.spells),
        commanderUses: roll(PER_MATCH.commander),
        summons: 0,
        bossWins: isBoss && won ? 1 : 0,
      };
      const pay = applyActivity(progress, a, ctx, now.getTime());
      weeklyDone += pay.filter((x) => x.kind === 'weekly').length;
      const t = sumPayouts(pay);
      events.coins += t.coins;
      events.shards += t.shards;
      events.keys += t.keys;
    }
    const summons = roll(p.summonsPerDay);
    if (summons > 0) {
      const pay = applyActivity(progress, { ...EMPTY, summons }, ctx, now.getTime());
      weeklyDone += pay.filter((x) => x.kind === 'weekly').length;
      const t = sumPayouts(pay);
      events.coins += t.coins;
      events.shards += t.shards;
      events.keys += t.keys;
    }
  }
  return { base, events, weeklyDone, seasons: progress.badges };
}

const EMPTY: EventActivity = {
  wins: 0,
  winFaction: null,
  lanes: { melee: 0, ranged: 0, siege: 0 },
  spells: 0,
  commanderUses: 0,
  summons: 0,
  bossWins: 0,
};

const perWeek = (n: number): string => (n / WEEKS).toFixed(1);
const pct = (add: number, base: number): string => (base > 0 ? `+${Math.round((add / base) * 100)}%` : 'new');

console.log(`Event balance check — ${WEEKS} weeks, loops on, no holiday event\n`);
for (const p of PROFILES) {
  const r = simulate(p);
  console.log(p.name);
  console.log(`  Weekly events finished: ${r.weeklyDone} of ${WEEKS * 4}; season badges: ${r.seasons} of 13`);
  console.log(`  Per week          base     events   uplift`);
  console.log(`  Coins        ${perWeek(r.base.coins).padStart(9)} ${perWeek(r.events.coins).padStart(9)}   ${pct(r.events.coins, r.base.coins)}`);
  console.log(`  Shards       ${perWeek(r.base.shards).padStart(9)} ${perWeek(r.events.shards).padStart(9)}   ${pct(r.events.shards, r.base.shards)}`);
  console.log(`  Keys         ${perWeek(r.base.keys).padStart(9)} ${perWeek(r.events.keys).padStart(9)}   ${pct(r.events.keys, r.base.keys)}`);
  const rareBase = r.base.shards / 4 / WEEKS;
  const rareAll = (r.base.shards + r.events.shards) / 4 / WEEKS;
  console.log(`  Rare summons a week (4 shards): ${rareBase.toFixed(2)} -> ${rareAll.toFixed(2)}`);
  console.log(`  Premium summons a week (1 key): ${(r.base.keys / WEEKS).toFixed(2)} -> ${((r.base.keys + r.events.keys) / WEEKS).toFixed(2)}\n`);
}
