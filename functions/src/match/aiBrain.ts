// functions/src/match/aiBrain.ts
// The bot's decision-making (Dec 2026 AI upgrade). Pure, no Firestore.
//
// Replaces aiHeuristics.ts, which only compared raw card power. That bot
// ignored the optimal-lane bonus (+2 on almost every unit), played Curse and
// Cleanse into whatever lane its unit logic picked, never used its commander,
// and threw its strongest card every turn.
//
// How it decides: list every legal move (each unit into each lane, each spell
// into each useful lane, activating the commander, passing), predict the lane
// totals after it, and score the result:
//   - lanes won vs lost this round (each lane is one victory point),
//   - a small bonus for a safe margin in lanes it is winning,
//   - minus the value of the card spent, weighted by how much the rest of the
//     match still needs it (high in round 1, nothing in round 3).
// Skill (aiSkill.ts) decides what it notices, whether it saves cards and
// passes tactically, and how often it slips to a weaker move.

import { LANES, type Lane } from '../lib/matchConstants';
import type { MatchSession, Side } from '../types/match';

export type LaneLoc = 'melee' | 'ranged' | 'siege';

export type BrainLibraryCard = {
  card_id: string;
  card_type: 'Unit' | 'Spell';
  klass?: string;
  base_power: number;
  optimal_lane?: Lane;
  optimal_lane_bonus?: number;
  keywords?: string[];
  keyword_params?: Record<string, unknown>;
};

export type BrainHandCard = {
  instance_id: string;
  card_id: string;
  base_power_bonus?: number;
};

export type BrainLaneCard = {
  instance_id: string;
  owner: Side;
  card_id: string;
  location_state: LaneLoc;
  /** Freshly computed power (see executeAITurn). */
  power: number;
};

export type BrainSession = Pick<
  MatchSession,
  | 'current_round'
  | 'player_a_passed'
  | 'player_a_wins'
  | 'player_b_wins'
  | 'player_a_commander_active_lane'
  | 'player_b_commander_active_lane'
  | 'player_a_melee_debuffed'
  | 'player_a_ranged_debuffed'
  | 'player_a_siege_debuffed'
  | 'player_b_melee_debuffed'
  | 'player_b_ranged_debuffed'
  | 'player_b_siege_debuffed'
  | 'bot_debuff_strength'
>;

export type BrainState = {
  hand: BrainHandCard[];
  lanes: BrainLaneCard[];
  library: Map<string, BrainLibraryCard>;
  session: BrainSession;
  opponentHandCount: number;
  /** The bot's commander: can it still be activated, and which lane it buffs. */
  commander: { available: boolean; lane: Lane | null };
};

export type BrainDecision =
  | { action: 'PASS' }
  | { action: 'PLAY'; instanceId: string; targetLane: Lane }
  | { action: 'ACTIVATE_COMMANDER' };

export type Rng = () => number;

export type BrainTraits = {
  /** Counts optimal-lane bonus, lane debuffs, Rally, Cleave and Swarm. */
  readsBoard: boolean;
  /** Aims Curse and Cleanse where they do the most. */
  aimsSpells: boolean;
  /** Saves strong cards in early rounds and passes tactically. */
  savesCards: boolean;
  /** Activates its commander at a good moment. */
  usesCommander: boolean;
  /** Weighs the player's hand size before giving up a round. */
  readsOpponent: boolean;
  /** Chance to pick a weaker move instead of the best one. */
  slipChance: number;
};

export function traitsFor(skill: number): BrainTraits {
  return {
    readsBoard: skill >= 0.3,
    aimsSpells: skill >= 0.35,
    savesCards: skill >= 0.5,
    usesCommander: skill >= 0.45,
    readsOpponent: skill >= 0.7,
    slipChance: Math.min(0.45, 0.45 * Math.pow(Math.max(0, 1 - skill), 1.4)),
  };
}

const LOCS: LaneLoc[] = ['melee', 'ranged', 'siege'];
const locOf = (lane: Lane): LaneLoc => lane.toLowerCase() as LaneLoc;
const laneOf = (loc: LaneLoc): Lane => LANES[LOCS.indexOf(loc)];

const ADJACENT: Record<LaneLoc, LaneLoc[]> = {
  melee: ['ranged'],
  ranged: ['melee', 'siege'],
  siege: ['ranged'],
};

type Totals = Record<Side, Record<LaneLoc, number>>;

function isDebuffed(session: BrainSession, side: Side, loc: LaneLoc): boolean {
  return session[`${side}_${loc}_debuffed` as keyof BrainSession] === true;
}

export function laneTotals(lanes: BrainLaneCard[], session: BrainSession): Totals {
  const t: Totals = {
    player_a: { melee: 0, ranged: 0, siege: 0 },
    player_b: { melee: 0, ranged: 0, siege: 0 },
  };
  for (const c of lanes) t[c.owner][c.location_state] += c.power;
  for (const side of ['player_a', 'player_b'] as const) {
    const active = session[`${side}_commander_active_lane`];
    if (active) {
      const loc = locOf(active);
      t[side][loc] += lanes.filter((c) => c.owner === side && c.location_state === loc).length;
    }
  }
  return t;
}

/** Bot's view of a round: lanes won minus lanes lost, plus margin safety. */
export function roundScore(t: Totals): number {
  let score = 0;
  for (const loc of LOCS) {
    const diff = t.player_b[loc] - t.player_a[loc];
    if (diff > 0) score += 10 + 0.6 * Math.min(diff, 4);
    else if (diff < 0) score -= 10;
  }
  return score;
}

function lanesWon(t: Totals): { won: number; lost: number; minWonMargin: number } {
  let won = 0;
  let lost = 0;
  let minWonMargin = Infinity;
  for (const loc of LOCS) {
    const diff = t.player_b[loc] - t.player_a[loc];
    if (diff > 0) {
      won++;
      minWonMargin = Math.min(minWonMargin, diff);
    } else if (diff < 0) lost++;
  }
  return { won, lost, minWonMargin };
}

type Move = {
  decision: BrainDecision;
  /** Lane totals after the move, as the bot predicts them. */
  after: Totals;
  /** Value of the card spent (before round weighting). */
  spend: number;
};

function cloneTotals(t: Totals): Totals {
  return {
    player_a: { ...t.player_a },
    player_b: { ...t.player_b },
  };
}

function unitPowerIn(
  card: BrainHandCard,
  lib: BrainLibraryCard,
  loc: LaneLoc,
  state: BrainState,
  traits: BrainTraits,
): number {
  const base = lib.base_power + (card.base_power_bonus ?? 0);
  if (!traits.readsBoard) return base;
  let p = base;
  if (lib.optimal_lane && locOf(lib.optimal_lane) === loc) p += lib.optimal_lane_bonus ?? 2;
  // Rally from allies already in the lane (lane scope) or anywhere (global).
  for (const ally of state.lanes) {
    if (ally.owner !== 'player_b') continue;
    const allyLib = state.library.get(ally.card_id);
    if (!allyLib?.keywords?.includes('rally')) continue;
    const params = (allyLib.keyword_params?.rally ?? {}) as { boost?: number; scope?: string };
    if ((params.scope ?? 'lane') === 'lane' && ally.location_state !== loc) continue;
    p += params.boost ?? 0;
  }
  if (isDebuffed(state.session, 'player_b', loc)) p -= 2;
  return Math.max(0, p);
}

function unitMoves(state: BrainState, traits: BrainTraits, before: Totals): Move[] {
  const moves: Move[] = [];
  for (const card of state.hand) {
    const lib = state.library.get(card.card_id);
    if (!lib || lib.card_type !== 'Unit') continue;
    for (const lane of LANES) {
      const loc = locOf(lane);
      const after = cloneTotals(before);
      const power = unitPowerIn(card, lib, loc, state, traits);
      after.player_b[loc] += power;
      if (state.session.player_b_commander_active_lane === lane) after.player_b[loc] += 1;

      if (traits.readsBoard) {
        // This card's own Rally lifts allies.
        if (lib.keywords?.includes('rally')) {
          const params = (lib.keyword_params?.rally ?? {}) as { boost?: number; scope?: string };
          const boost = params.boost ?? 0;
          for (const l of LOCS) {
            if ((params.scope ?? 'lane') === 'lane' && l !== loc) continue;
            const allies = state.lanes.filter((c) => c.owner === 'player_b' && c.location_state === l).length;
            after.player_b[l] += boost * allies;
          }
        }
        // Cleave hits the strongest enemies in adjacent lanes.
        if (lib.keywords?.includes('cleave')) {
          const params = (lib.keyword_params?.cleave ?? {}) as { damage?: number; damage_split?: number[] };
          const hits = params.damage_split?.length ? params.damage_split : params.damage ? [params.damage] : [];
          const targets = state.lanes
            .filter((c) => c.owner === 'player_a' && ADJACENT[loc].includes(c.location_state))
            .sort((a, b) => b.power - a.power);
          hits.forEach((dmg, i) => {
            const t = targets[i];
            if (t) after.player_a[t.location_state] -= Math.min(t.power, dmg);
          });
        }
        // Swarm tokens.
        if (lib.keywords?.includes('swarm')) {
          const params = (lib.keyword_params?.swarm ?? {}) as {
            token_power?: number;
            spawn_count?: number;
            spawn_pattern?: string;
          };
          const tokenPower = params.token_power ?? 1;
          const count = params.spawn_count ?? 1;
          const pattern = params.spawn_pattern ?? 'this_lane';
          const targetsLocs =
            pattern === 'all_lanes' ? LOCS : pattern === 'adjacent_lanes' ? ADJACENT[loc] : [loc];
          // Tokens are spread over the target lanes; credit them evenly.
          const per = (tokenPower * count) / targetsLocs.length;
          for (const l of targetsLocs) after.player_b[l] += per;
        }
      }
      moves.push({
        decision: { action: 'PLAY', instanceId: card.instance_id, targetLane: lane },
        after,
        spend: lib.base_power + (card.base_power_bonus ?? 0),
      });
    }
  }
  return moves;
}

function spellMoves(state: BrainState, traits: BrainTraits, before: Totals, rng: Rng): Move[] {
  const moves: Move[] = [];
  const curseStrength = state.session.bot_debuff_strength ?? 2;
  for (const card of state.hand) {
    const lib = state.library.get(card.card_id);
    if (!lib || lib.card_type !== 'Spell') continue;
    const isCurse = lib.klass === 'Curse';
    const isCleanse = lib.klass === 'Cleanse';
    if (!isCurse && !isCleanse) continue;

    // A careless bot aims at a random lane.
    const lanes = traits.aimsSpells ? LANES : [LANES[Math.floor(rng() * LANES.length)]];
    for (const lane of lanes) {
      const loc = locOf(lane);
      const after = cloneTotals(before);
      let future = 0;
      if (isCurse) {
        if (isDebuffed(state.session, 'player_a', loc)) continue; // no effect
        // Curse lowers the player's units already there (the bot's curse on
        // player_a uses bot_debuff_strength) and any they add later.
        for (const c of state.lanes) {
          if (c.owner === 'player_a' && c.location_state === loc) {
            after.player_a[loc] -= Math.min(c.power, curseStrength);
          }
        }
        future = 0.6 * Math.min(state.opponentHandCount, 3);
      } else {
        if (!isDebuffed(state.session, 'player_b', loc)) continue; // nothing to clear
        for (const c of state.lanes) {
          if (c.owner === 'player_b' && c.location_state === loc) after.player_b[loc] += 2;
        }
        future = 0.6 * Math.min(state.hand.length - 1, 3);
      }
      moves.push({
        decision: { action: 'PLAY', instanceId: card.instance_id, targetLane: lane },
        after,
        // A spell's worth is what it does; it "costs" about a mid card.
        spend: 4 - future,
      });
    }
  }
  return moves;
}

function commanderMove(state: BrainState, before: Totals): Move | null {
  const { available, lane } = state.commander;
  if (!available || !lane || state.session.player_b_commander_active_lane) return null;
  const loc = locOf(lane);
  const after = cloneTotals(before);
  after.player_b[loc] += state.lanes.filter((c) => c.owner === 'player_b' && c.location_state === loc).length;
  return { decision: { action: 'ACTIVATE_COMMANDER' }, after, spend: 0 };
}

/** How much the rest of the match still needs a card, by round. */
function spendWeight(round: number, traits: BrainTraits): number {
  if (!traits.savesCards) return 0.25;
  if (round >= 3) return 0;
  return round === 1 ? 0.9 : 0.6;
}

export function decideMove(state: BrainState, skill: number, rng: Rng = Math.random): BrainDecision {
  const traits = traitsFor(skill);
  const session = state.session;
  const round = session.current_round ?? 1;
  const before = laneTotals(state.lanes, session);
  const beforeScore = roundScore(before);

  // Commander: worth it when it flips/secures a lane now, when the lane is
  // stacked, or in the last round (it is once per match, gone after that).
  if (traits.usesCommander) {
    const cm = commanderMove(state, before);
    if (cm) {
      const loc = locOf(state.commander.lane!);
      const units = state.lanes.filter((c) => c.owner === 'player_b' && c.location_state === loc).length;
      const gain = roundScore(cm.after) - beforeScore;
      if ((round >= 3 && units >= 1) || units >= 3 || gain >= 10) return cm.decision;
    }
  }

  if (state.hand.length === 0) return { action: 'PASS' };

  const weight = spendWeight(round, traits);
  const moves = [...unitMoves(state, traits, before), ...spellMoves(state, traits, before, rng)];
  if (moves.length === 0) return { action: 'PASS' };

  const valued = moves
    .map((m) => ({ m, value: roundScore(m.after) - beforeScore - weight * m.spend }))
    .sort((a, b) => b.value - a.value);
  const best = valued[0];
  const { won, lost, minWonMargin } = lanesWon(before);

  if (session.player_a_passed) {
    // The round ends as soon as the bot passes. Play only while it pays.
    if (best.value <= 0) return { action: 'PASS' };
    if (traits.savesCards && won >= 2 && round < 3) return { action: 'PASS' };
  } else if (traits.savesCards && round < 3) {
    // Tactical pass: comfortably ahead, make the player spend cards to catch up.
    const comfortable = won >= 2 && minWonMargin >= 3;
    const notOutnumbered = !traits.readsOpponent || state.hand.length + 1 >= state.opponentHandCount;
    if (comfortable && notOutnumbered && round === 2) return { action: 'PASS' };
    if (comfortable && notOutnumbered && round === 1 && best.value < 2) return { action: 'PASS' };
    // Give up a round that is badly lost instead of feeding it cards.
    const deficit = LOCS.reduce((s, l) => s + Math.max(0, before.player_a[l] - before.player_b[l]), 0);
    if (round === 1 && lost >= 2 && deficit >= 12 && best.value < 10) return { action: 'PASS' };
  }

  // Slips: sometimes take a weaker move, so lower skill feels human.
  const r = rng();
  if (r < traits.slipChance * 0.3) {
    const unitOnly = valued.filter((v) => v.m.decision.action === 'PLAY');
    return unitOnly[Math.floor(rng() * unitOnly.length)].m.decision;
  }
  if (r < traits.slipChance && valued.length > 1) {
    const top = valued.slice(1, Math.min(4, valued.length));
    return top[Math.floor(rng() * top.length)].m.decision;
  }
  return best.m.decision;
}

export { laneOf };
