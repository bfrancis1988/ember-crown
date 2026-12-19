// functions/src/match/runBotTurn.ts
// Callable (Dec 2026): the app calls this right after the player plays or
// passes, so the bot answers straight away instead of waiting for the
// Firestore trigger to be delivered. onMatchTurnChange still fires as a
// fallback; the lock in executeAITurnInternal makes sure only one of them
// runs the bot's turn.

import { onCall, HttpsError } from 'firebase-functions/v2/https';
import * as admin from 'firebase-admin';
import { executeAITurnInternal } from './executeAITurn';
import { AI_BOT_UID } from '../lib/matchConstants';

type RunBotTurnInput = { matchId: string };

export const runBotTurn = onCall<RunBotTurnInput, Promise<{ ok: true }>>(
  { region: 'us-central1' },
  async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Must be signed in.');
    const matchId = request.data?.matchId;
    if (typeof matchId !== 'string' || matchId.length === 0) {
      throw new HttpsError('invalid-argument', 'matchId is required.');
    }
    const db = admin.firestore();
    const snap = await db.collection('match_sessions').doc(matchId).get();
    if (!snap.exists) throw new HttpsError('not-found', 'Match not found.');
    const session = snap.data()!;
    if (session.player_a_id !== request.auth.uid) {
      throw new HttpsError('permission-denied', 'You are not in this match.');
    }
    if (session.player_b_id === AI_BOT_UID && session.active_turn === 'player_b') {
      await executeAITurnInternal(matchId, db);
    }
    return { ok: true };
  },
);
