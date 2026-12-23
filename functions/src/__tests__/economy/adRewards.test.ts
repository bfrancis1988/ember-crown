import {
  AD_SOLO_LOSS_COINS,
  AD_SOLO_WIN_COINS,
  DAILY_QUEST_SWAPS_PER_DAY,
  FREE_SUMMON_COOLDOWN_MS,
  freeSummonWaitMs,
  questSwapsLeft,
} from '../../lib/adRewards';
import {
  MATCH_REWARD_COINS_LOSS,
  MATCH_REWARD_COINS_MAX,
  MATCH_REWARD_COINS_MIN,
} from '../../lib/matchConstants';
import { drawReplacementDaily } from '../../quests/questAssignment';
import { getAllDefinitionsForPeriod } from '../../quests/questDefinitions';
import type { AssignedQuest, QuestProgress } from '../../quests/questTypes';
import * as fs from 'fs';
import * as path from 'path';

const HOUR = 60 * 60 * 1000;

function daily(id: string): AssignedQuest {
  return {
    quest_id: id,
    target: 5,
    progress: 0,
    claimed: false,
    title: id,
    reward: { coins: 100, shards: 0, keys: 0 },
  } as unknown as AssignedQuest;
}

function progressWith(ids: string[], counters: Record<string, number> = {}, streak = 0): QuestProgress {
  return {
    daily_quests: ids.map(daily),
    daily_counters: counters,
    current_win_streak: streak,
  } as unknown as QuestProgress;
}

test('a win with an ad is a true double of the average win', () => {
  expect(AD_SOLO_WIN_COINS).toBe(MATCH_REWARD_COINS_MIN + MATCH_REWARD_COINS_MAX);
});

test('a loss with an ad beats a plain loss but never a plain win', () => {
  expect(AD_SOLO_LOSS_COINS).toBeGreaterThan(MATCH_REWARD_COINS_LOSS);
  expect(AD_SOLO_LOSS_COINS).toBeLessThan(MATCH_REWARD_COINS_MIN);
});

test('client and server copies of the config match', () => {
  const server = fs.readFileSync(path.resolve(__dirname, '../../lib/adRewards.ts'), 'utf-8');
  const client = fs.readFileSync(path.resolve(__dirname, '../../../../src/lib/adRewards.ts'), 'utf-8');
  expect(client).toBe(server);
});

test('free summon: ready at first, then every 4 hours', () => {
  expect(FREE_SUMMON_COOLDOWN_MS).toBe(4 * HOUR);
  expect(freeSummonWaitMs(null, 0)).toBe(0);
  expect(freeSummonWaitMs(1000, 1000)).toBe(4 * HOUR);
  expect(freeSummonWaitMs(1000, 1000 + 3 * HOUR)).toBe(HOUR);
  expect(freeSummonWaitMs(1000, 1000 + 4 * HOUR)).toBe(0);
  // Phone clock behind the server: never more than one full wait.
  expect(freeSummonWaitMs(10 * HOUR, 0)).toBe(4 * HOUR);
});

test('quest swaps reset with the daily cycle', () => {
  expect(questSwapsLeft(undefined, 1)).toBe(DAILY_QUEST_SWAPS_PER_DAY);
  expect(questSwapsLeft({ cycle_ms: 1, used: 2 }, 1)).toBe(DAILY_QUEST_SWAPS_PER_DAY - 2);
  expect(questSwapsLeft({ cycle_ms: 1, used: 99 }, 1)).toBe(0);
  expect(questSwapsLeft({ cycle_ms: 1, used: 3 }, 2)).toBe(DAILY_QUEST_SWAPS_PER_DAY);
});

describe('drawReplacementDaily', () => {
  const defs = getAllDefinitionsForPeriod('daily');
  const held = defs.slice(0, 3).map((d) => d.quest_id);

  test('never repeats a quest the player holds, and respects faction gating', () => {
    for (let i = 0; i < 300; i++) {
      const q = drawReplacementDaily(progressWith(held), { eligibleFactions: [] });
      expect(q).not.toBeNull();
      expect(held).not.toContain(q!.quest_id);
      expect(defs.find((d) => d.quest_id === q!.quest_id)!.filter).not.toBe('faction');
    }
  });

  test("never hands out a quest today's play already finished", () => {
    const counters: Record<string, number> = {};
    for (const d of defs) counters[d.counter_key] = 10_000;
    for (let i = 0; i < 300; i++) {
      const q = drawReplacementDaily(progressWith(held, counters, 10_000), {
        eligibleFactions: ['Iron Pact'],
      });
      if (q) expect(q.progress).toBeLessThan(q.target);
    }
  });

  test('returns null when nothing is left to draw', () => {
    const all = defs.map((d) => d.quest_id);
    expect(drawReplacementDaily(progressWith(all), { eligibleFactions: ['Iron Pact'] })).toBeNull();
  });
});
