// functions/src/__tests__/match/aiBrain.test.ts
// Dec 2026 AI upgrade: the bot's decisions (aiBrain.ts) and skill model
// (aiSkill.ts).

import {
  decideMove,
  traitsFor,
  type BrainLaneCard,
  type BrainLibraryCard,
  type BrainSession,
  type BrainState,
} from '../../match/aiBrain';
import {
  ADAPTIVE_LOSS_STEP,
  ADAPTIVE_WIN_STEP,
  SKILL_MAX,
  campaignSkill,
  difficultyLabel,
  eventBossSkill,
  inMatchSkill,
  nextAdaptiveLevel,
} from '../../match/aiSkill';

const NO_SLIP = () => 0.999;

function session(over: Partial<BrainSession> = {}): BrainSession {
  return {
    current_round: 1,
    player_a_passed: false,
    player_a_wins: 0,
    player_b_wins: 0,
    player_a_commander_active_lane: null,
    player_b_commander_active_lane: null,
    player_a_melee_debuffed: false,
    player_a_ranged_debuffed: false,
    player_a_siege_debuffed: false,
    player_b_melee_debuffed: false,
    player_b_ranged_debuffed: false,
    player_b_siege_debuffed: false,
    bot_debuff_strength: 2,
    ...over,
  };
}

const unit = (id: string, power: number, optimal?: 'Melee' | 'Ranged' | 'Siege'): BrainLibraryCard => ({
  card_id: id,
  card_type: 'Unit',
  base_power: power,
  optimal_lane: optimal,
});

function lane(owner: 'player_a' | 'player_b', loc: 'melee' | 'ranged' | 'siege', power: number, n: number): BrainLaneCard {
  return { instance_id: `${owner}-${loc}-${n}`, owner, card_id: 'x', location_state: loc, power };
}

function state(over: Partial<BrainState>): BrainState {
  return {
    hand: [],
    lanes: [],
    library: new Map(),
    session: session(),
    opponentHandCount: 5,
    commander: { available: false, lane: null },
    ...over,
  };
}

describe('aiBrain decisions', () => {
  test('uses the optimal-lane bonus to win a lane it otherwise could not', () => {
    const lib = new Map([['siege5', unit('siege5', 5, 'Siege')]]);
    const s = state({
      library: lib,
      hand: [{ instance_id: 'h1', card_id: 'siege5' }],
      lanes: [lane('player_a', 'melee', 6, 1), lane('player_a', 'ranged', 6, 1), lane('player_a', 'siege', 6, 1)],
    });
    expect(decideMove(s, 0.9, NO_SLIP)).toEqual({ action: 'PLAY', instanceId: 'h1', targetLane: 'Siege' });
  });

  test('aims a Curse at the lane where it flips the result', () => {
    const lib = new Map<string, BrainLibraryCard>([
      ['curse', { card_id: 'curse', card_type: 'Spell', klass: 'Curse', base_power: 0 }],
    ]);
    const s = state({
      library: lib,
      hand: [{ instance_id: 'c1', card_id: 'curse' }],
      lanes: [
        lane('player_a', 'ranged', 3, 1),
        lane('player_a', 'ranged', 3, 2),
        lane('player_a', 'ranged', 3, 3),
        lane('player_b', 'ranged', 8, 1),
      ],
    });
    expect(decideMove(s, 0.9, NO_SLIP)).toEqual({ action: 'PLAY', instanceId: 'c1', targetLane: 'Ranged' });
  });

  test('passes to save cards once the player passed and it already holds 2 lanes (round 1)', () => {
    const lib = new Map([['u6', unit('u6', 6)]]);
    const s = state({
      library: lib,
      hand: [{ instance_id: 'h1', card_id: 'u6' }],
      session: session({ player_a_passed: true }),
      lanes: [lane('player_b', 'melee', 5, 1), lane('player_b', 'ranged', 5, 1), lane('player_a', 'siege', 4, 1)],
    });
    expect(decideMove(s, 0.9, NO_SLIP)).toEqual({ action: 'PASS' });
  });

  test('in round 3 it spends cards to take a lane after the player passed', () => {
    const lib = new Map([['u6', unit('u6', 6)]]);
    const s = state({
      library: lib,
      hand: [{ instance_id: 'h1', card_id: 'u6' }],
      session: session({ player_a_passed: true, current_round: 3 }),
      lanes: [lane('player_b', 'melee', 5, 1), lane('player_b', 'ranged', 5, 1), lane('player_a', 'siege', 4, 1)],
    });
    expect(decideMove(s, 0.9, NO_SLIP)).toEqual({ action: 'PLAY', instanceId: 'h1', targetLane: 'Siege' });
  });

  test('activates its commander in round 3 when it has units in that lane', () => {
    const lib = new Map([['u3', unit('u3', 3)]]);
    const s = state({
      library: lib,
      hand: [{ instance_id: 'h1', card_id: 'u3' }],
      session: session({ current_round: 3 }),
      lanes: [lane('player_b', 'melee', 4, 1)],
      commander: { available: true, lane: 'Melee' },
    });
    expect(decideMove(s, 0.8, NO_SLIP)).toEqual({ action: 'ACTIVATE_COMMANDER' });
    // A careless bot doesn't.
    expect(decideMove(s, 0.2, NO_SLIP).action).not.toBe('ACTIVATE_COMMANDER');
  });

  test('lower skill takes the best move less often', () => {
    const lib = new Map([['siege5', unit('siege5', 5, 'Siege')], ['m2', unit('m2', 2)]]);
    const s = state({
      library: lib,
      hand: [{ instance_id: 'h1', card_id: 'siege5' }, { instance_id: 'h2', card_id: 'm2' }],
      lanes: [lane('player_a', 'melee', 6, 1), lane('player_a', 'ranged', 6, 1), lane('player_a', 'siege', 6, 1)],
    });
    let seed = 42;
    const rng = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    const bestRate = (skill: number) => {
      let best = 0;
      for (let i = 0; i < 2000; i++) {
        const d = decideMove(s, skill, rng);
        if (d.action === 'PLAY' && d.instanceId === 'h1' && d.targetLane === 'Siege') best++;
      }
      return best / 2000;
    };
    const sharp = bestRate(0.9);
    const careless = bestRate(0.35);
    expect(sharp).toBeGreaterThan(0.95);
    expect(careless).toBeLessThan(sharp - 0.15);
    expect(careless).toBeGreaterThan(0.4); // still mostly sensible
  });

  test('traits switch on with skill', () => {
    expect(traitsFor(0.2).readsBoard).toBe(false);
    expect(traitsFor(0.6).savesCards).toBe(true);
    expect(traitsFor(0.92).slipChance).toBeLessThan(0.02);
    expect(traitsFor(0.2).slipChance).toBeGreaterThan(0.25);
  });
});

describe('aiSkill', () => {
  test('campaign gets harder by stage, the boss is hardest, later factions add more', () => {
    const s1 = campaignSkill(1, 'easy', 0);
    const s5 = campaignSkill(5, 'standard', 0);
    const s8 = campaignSkill(8, 'standard', 0);
    const boss = campaignSkill(9, 'boss', 0);
    expect(s1).toBeLessThan(s5);
    expect(s5).toBeLessThan(s8);
    expect(s8).toBeLessThan(boss);
    expect(campaignSkill(5, 'standard', 3)).toBeGreaterThan(s5);
    expect(campaignSkill(9, 'boss', 10)).toBeLessThanOrEqual(SKILL_MAX);
  });

  test('adaptive level settles near a 58% player win rate', () => {
    expect(nextAdaptiveLevel(0.5, 'win')).toBeCloseTo(0.5 + ADAPTIVE_WIN_STEP);
    expect(nextAdaptiveLevel(0.5, 'loss')).toBeCloseTo(0.5 - ADAPTIVE_LOSS_STEP);
    expect(nextAdaptiveLevel(undefined, 'win')).toBeGreaterThan(0.45);
    expect(nextAdaptiveLevel(0.88, 'win')).toBe(0.88);
    expect(nextAdaptiveLevel(0.2, 'loss')).toBe(0.2);
    const equilibrium = ADAPTIVE_LOSS_STEP / (ADAPTIVE_WIN_STEP + ADAPTIVE_LOSS_STEP);
    expect(equilibrium).toBeGreaterThan(0.55);
    expect(equilibrium).toBeLessThan(0.62);
  });

  test('eases off when ahead and pushes when behind, more in adaptive modes', () => {
    expect(inMatchSkill(0.6, true, 0, 3)).toBeLessThan(0.6);
    expect(inMatchSkill(0.6, true, 2, 0)).toBeGreaterThan(0.6);
    expect(0.6 - inMatchSkill(0.6, false, 0, 3)).toBeLessThan(0.6 - inMatchSkill(0.6, true, 0, 3));
  });

  test('event bosses sit above the player level; labels follow skill', () => {
    expect(eventBossSkill(0.5)).toBeCloseTo(0.6);
    expect(difficultyLabel(0.3)).toBe('easy');
    expect(difficultyLabel(0.6)).toBe('standard');
    expect(difficultyLabel(0.85)).toBe('boss');
  });
});
