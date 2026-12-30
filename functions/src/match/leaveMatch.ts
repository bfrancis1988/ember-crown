// functions/src/match/leaveMatch.ts
// Callable: the player chose to leave a match before it finished.
// Brad, Dec 29, 2026: leaving in the middle of a match counts as a loss.
//
// Only a deliberate exit calls this. A match interrupted by a call, a crash or
// a closed app never reaches it; cleanupStaleMatches deletes those after 12 h
// with no result recorded.

import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions/v2';
import * as admin from 'firebase-admin';
import { recordLeftMatch } from './recordLeftMatch';
import type { LeaveMatchResult } from '../types/actions';

type LeaveMatchInput = { matchId: string };

export const leaveMatch = onCall<LeaveMatchInput, Promise<LeaveMatchResult>>(
  { region: 'us-central1' },
  async (request) => {
    const matchId = request.data?.matchId;
    if (typeof matchId !== 'string' || !matchId) {
      throw new HttpsError('invalid-argument', 'matchId is required.');
    }
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'Must be signed in.');
    }
    const uid = request.auth.uid;
    const outcome = await recordLeftMatch(admin.firestore(), uid, matchId);
    logger.info('Match left', { match_id: matchId, uid, outcome });
    return { success: true, outcome };
  },
);
