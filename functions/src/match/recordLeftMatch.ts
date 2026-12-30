// functions/src/match/recordLeftMatch.ts
// Records a match the player chose to leave as a loss, once.
//
// The loss goes on the same records a finished loss does: lifetime stats,
// match history, Battle Mode rank and the adaptive AI level. It pays no coins,
// shards or XP and moves no quests, so starting and leaving matches can't be
// used to collect rewards.
//
// The session becomes 'cancelled': every claim path requires 'game_over', and
// cleanupStaleMatches already removes cancelled sessions. player_a_claimed is
// set too, in case a round-end already in flight still writes 'game_over'.

import * as admin from 'firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import { applyBattleRankInTx } from '../lib/battleRank';
import { writeMatchHistoryInTx } from '../lib/matchHistory';
import { incrementMatchStatsInTx } from '../lib/playerStats';
import { countCardsLost } from '../quests/questSettlement';
import type { LeaveMatchResult } from '../types/actions';
import type { MatchSession } from '../types/match';
import { nextAdaptiveLevel } from './aiSkill';

export async function recordLeftMatch(
  db: admin.firestore.Firestore,
  uid: string,
  matchId: string,
): Promise<LeaveMatchResult['outcome']> {
  const sessionRef = db.collection('match_sessions').doc(matchId);
  const cardsLost = await countCardsLost(matchId, db);

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(sessionRef);
    if (!snap.exists) {
      throw new HttpsError('not-found', 'Match not found.');
    }
    const session = snap.data() as MatchSession;
    if (uid !== session.player_a_id) {
      throw new HttpsError('permission-denied', 'You are not a player in this match.');
    }
    // The last round ended first: the real result stands.
    if (session.status === 'game_over') return 'already_over';
    // A retry after a lost response: the loss is already recorded.
    if (session.status !== 'in_progress') return 'loss';
    // The tutorial is never recorded, win or lose.
    if (session.mode === 'tutorial') return 'not_recorded';

    const statsSnap =
      session.mode === 'battle_mode'
        ? await tx.get(db.collection('player_stats').doc(uid))
        : null;

    incrementMatchStatsInTx(
      tx,
      uid,
      { mode: session.mode, isVictory: false, awardXp: false },
      db,
    );
    writeMatchHistoryInTx(tx, uid, session, false, cardsLost, db);
    if (statsSnap) {
      applyBattleRankInTx(tx, uid, { isWin: false, statsSnap }, db);
    }
    if (session.ai_adaptive === true) {
      tx.set(
        db.collection('player_profiles').doc(uid),
        { ai_adaptive_level: nextAdaptiveLevel(session.ai_adaptive_level, 'loss') },
        { merge: true },
      );
    }
    tx.update(sessionRef, {
      status: 'cancelled',
      cancelled_reason: 'player_left',
      player_a_claimed: true,
      updated_at: FieldValue.serverTimestamp(),
    });
    return 'loss';
  });
}
