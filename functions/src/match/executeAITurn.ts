// functions/src/match/executeAITurn.ts
// Internal AI turn executor. Not a callable / not a trigger — invoked by:
//   - runBotTurn, which the app calls right after the player acts (fast path)
//   - onMatchTurnChange when active_turn flips to player_b (fallback for
//     older app versions, or if the app's call never arrives)
//   - initializeNewMatch when the bot won the coin flip
//
// Dec 2026 AI upgrade:
//   - Decisions come from aiBrain.ts, at a skill set when the match starts
//     (aiSkill.ts) and eased or sharpened by the score as the match goes.
//   - Lane powers are recomputed here with the same math as the board trigger,
//     so the bot never reads a card whose power the trigger hasn't caught up on.
//   - The bot can activate its commander.
//   - A short lock on the session (ai_running_until) stops two callers from
//     running the same bot turn twice.
//   - Loops instead of recursing: while it is still the bot's turn (the player
//     has passed), it keeps deciding, up to MAX_AI_ITERATIONS.

import { logger } from 'firebase-functions/v2';
import * as admin from 'firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';
import {
  decideMove,
  type BrainHandCard,
  type BrainLaneCard,
  type BrainLibraryCard,
} from './aiBrain';
import { inMatchSkill } from './aiSkill';
import { computePowerUpdates, type CardLibraryDataForPowerCalc, type CardForPowerCalc } from './calculatePower';
import { resolvePassiveContext } from './commanderPassives';
import { playCardHelper } from './playCardHelper';
import { passTurnHelper } from './passTurnHelper';
import { AI_BOT_UID, type Lane } from '../lib/matchConstants';
import type { MatchSession } from '../types/match';

const MAX_AI_ITERATIONS = 20;
const LOCK_MS = 45_000;

// Matches created before the upgrade have no ai_skill; map their label.
const LEGACY_SKILL: Record<string, number> = { easy: 0.3, standard: 0.55, boss: 0.8 };

function botCanAct(session: MatchSession): boolean {
  return (
    session.status === 'in_progress' &&
    session.active_turn === 'player_b' &&
    session.player_b_id === AI_BOT_UID &&
    !session.player_b_passed
  );
}

export async function executeAITurnInternal(
  matchId: string,
  db: admin.firestore.Firestore,
): Promise<void> {
  const sessionRef = db.collection('match_sessions').doc(matchId);

  // Take the lock, or step aside if another call is already running the bot.
  const gotLock = await db.runTransaction(async (tx) => {
    const snap = await tx.get(sessionRef);
    if (!snap.exists) return false;
    const session = snap.data() as MatchSession & { ai_running_until?: number };
    if (!botCanAct(session)) return false;
    if ((session.ai_running_until ?? 0) > Date.now()) return false;
    tx.update(sessionRef, { ai_running_until: Date.now() + LOCK_MS });
    return true;
  });
  if (!gotLock) return;

  try {
    const cache: BotCache = { library: new Map(), commanderLane: new Map() };
    for (let iteration = 0; iteration < MAX_AI_ITERATIONS; iteration++) {
      const snap = await sessionRef.get();
      if (!snap.exists) return;
      const session = snap.data() as MatchSession;
      if (!botCanAct(session)) return;

      const keepGoing =
        session.mode === 'tutorial' && session.bot_scripted_actions
          ? await executeScriptedAITurn(matchId, session, db, iteration)
          : await botStep(matchId, session, db, iteration, cache);
      if (!keepGoing) return;
    }
    logger.error('executeAITurn: max iterations reached', { matchId });
  } finally {
    await sessionRef.update({ ai_running_until: 0 }).catch(() => {});
  }
}

type BotCache = {
  library: Map<string, CardLibraryDataForPowerCalc & BrainLibraryCard>;
  commanderLane: Map<string, Lane | null>;
};

async function loadLibrary(
  ids: string[],
  db: admin.firestore.Firestore,
  cache: BotCache,
): Promise<void> {
  const missing = [...new Set(ids)].filter((id) => !cache.library.has(id));
  if (missing.length === 0) return;
  const snaps = await db.getAll(...missing.map((id) => db.collection('card_library').doc(id)));
  for (const snap of snaps) {
    if (!snap.exists) continue;
    const d = snap.data()!;
    cache.library.set(d.card_id as string, {
      card_id: d.card_id,
      card_type: d.card_type,
      klass: d.klass,
      base_power: d.base_power ?? 0,
      optimal_lane: d.optimal_lane,
      optimal_lane_bonus: d.optimal_lane_bonus,
      faction: d.faction,
      keywords: d.keywords,
      keyword_params: d.keyword_params,
    });
  }
}

async function commanderLaneOf(
  commanderId: string | undefined,
  db: admin.firestore.Firestore,
  cache: BotCache,
): Promise<Lane | null> {
  if (!commanderId) return null;
  if (!cache.commanderLane.has(commanderId)) {
    const snap = await db.collection('commander_library').doc(commanderId).get();
    cache.commanderLane.set(commanderId, snap.exists ? ((snap.data()!.lane as Lane) ?? null) : null);
  }
  return cache.commanderLane.get(commanderId) ?? null;
}

/** One bot decision. Returns true if the loop should check for another. */
async function botStep(
  matchId: string,
  session: MatchSession,
  db: admin.firestore.Firestore,
  iteration: number,
  cache: BotCache,
): Promise<boolean> {
  const boardSnap = await db.collection('live_board_state')
    .where('match_id', '==', matchId)
    .where('location_state', 'in', ['hand', 'melee', 'ranged', 'siege'])
    .get();
  const board = boardSnap.docs.map((d) => d.data());
  await loadLibrary(board.map((c) => c.card_id as string), db, cache);

  const hand: BrainHandCard[] = board
    .filter((c) => c.owner === 'player_b' && c.location_state === 'hand')
    .map((c) => ({
      instance_id: c.instance_id,
      card_id: c.card_id,
      base_power_bonus: c.base_power_bonus,
    }));
  const opponentHandCount = board.filter(
    (c) => c.owner === 'player_a' && c.location_state === 'hand',
  ).length;

  // Fresh lane powers, same math as onBoardStateChange.
  const inLane = board.filter((c) => c.location_state !== 'hand') as unknown as CardForPowerCalc[];
  const passiveCtx = await resolvePassiveContext(session, db);
  const fresh = new Map(
    computePowerUpdates(inLane, cache.library, session, passiveCtx).map((u) => [u.instance_id, u.new_power]),
  );
  const lanes: BrainLaneCard[] = inLane.map((c) => ({
    instance_id: c.instance_id,
    owner: c.owner,
    card_id: c.card_id,
    location_state: c.location_state as BrainLaneCard['location_state'],
    power: fresh.get(c.instance_id) ?? c.current_power,
  }));

  const commanderLane = await commanderLaneOf(session.player_b_commander_id, db, cache);
  const baseSkill = session.ai_skill ?? LEGACY_SKILL[session.bot_difficulty] ?? 0.55;
  const skill = inMatchSkill(
    baseSkill,
    session.ai_adaptive === true,
    session.player_a_wins,
    session.player_b_wins,
  );

  const decision = decideMove(
    {
      hand,
      lanes,
      library: cache.library,
      session,
      opponentHandCount,
      commander: { available: !session.player_b_commander_used, lane: commanderLane },
    },
    skill,
  );

  logger.info('AI decision', {
    match_id: matchId,
    iteration,
    hand_size: hand.length,
    skill: Math.round(skill * 100) / 100,
    decision,
  });

  try {
    if (decision.action === 'ACTIVATE_COMMANDER') {
      await activateBotCommander(matchId, commanderLane, db);
      return true; // activation doesn't use the turn; decide again
    }
    if (decision.action === 'PASS') {
      await passTurnHelper(matchId, 'player_b', db);
    } else {
      await playCardHelper(matchId, decision.instanceId, decision.targetLane, 'player_b', db);
    }
  } catch (err) {
    logger.error('executeAITurn: helper threw', {
      match_id: matchId,
      iteration,
      decision,
      error: err instanceof Error ? err.message : String(err),
    });
    return false;
  }
  return true;
}

// Same writes as the activateCommander callable, for the bot's side.
async function activateBotCommander(
  matchId: string,
  lane: Lane | null,
  db: admin.firestore.Firestore,
): Promise<void> {
  const ref = db.collection('match_sessions').doc(matchId);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return;
    const session = snap.data() as MatchSession;
    if (session.player_b_commander_used || !lane) return;
    tx.update(ref, {
      player_b_commander_used: true,
      player_b_commander_active_lane: lane,
      updated_at: FieldValue.serverTimestamp(),
    });
  });
}

// Tutorial bot: pop the next action from the scripted queue.
// The bot doesn't react to player choices — it follows its queue.
async function executeScriptedAITurn(
  matchId: string,
  session: MatchSession,
  db: admin.firestore.Firestore,
  iteration: number,
): Promise<boolean> {
  const sessionRef = db.collection('match_sessions').doc(matchId);
  const actions = session.bot_scripted_actions!;
  const actionIndex = session.bot_scripted_action_index ?? 0;

  if (actionIndex >= actions.length) {
    logger.info('Tutorial bot: scripted actions exhausted, passing', { matchId });
    try {
      await passTurnHelper(matchId, 'player_b', db);
    } catch (err) {
      logger.error('executeScriptedAITurn: pass after exhaustion failed', {
        matchId,
        error: err instanceof Error ? err.message : String(err),
      });
    }
    return false;
  }

  const action = actions[actionIndex];

  // Increment FIRST so a retry doesn't re-execute the same action.
  await sessionRef.update({ bot_scripted_action_index: actionIndex + 1 });

  try {
    if (action.action === 'pass') {
      await passTurnHelper(matchId, 'player_b', db);
    } else {
      // Load bot's hand and find the matching card_id (in-memory filter
      // avoids a 4-equality composite index).
      const handSnap = await db.collection('live_board_state')
        .where('match_id', '==', matchId)
        .where('owner', '==', 'player_b')
        .where('location_state', '==', 'hand')
        .get();

      const match = handSnap.docs.find((d) => d.data().card_id === action.card_id);
      if (!match) {
        logger.warn('Tutorial bot: scripted card not in hand, passing instead', {
          matchId,
          card_id: action.card_id,
          action_index: actionIndex,
        });
        await passTurnHelper(matchId, 'player_b', db);
      } else {
        await playCardHelper(
          matchId,
          match.data().instance_id,
          action.lane,
          'player_b',
          db,
        );
      }
    }
  } catch (err) {
    logger.error('executeScriptedAITurn: helper threw', {
      matchId,
      iteration,
      action,
      error: err instanceof Error ? err.message : String(err),
    });
    return false;
  }

  // The loop re-checks whose turn it is.
  return true;
}
