// Release 1.4.1 — Events. Callable: after a rewarded ad, swap the player's four
// daily goals for four new ones. Once per local day.
//
// Trust model matches the other ad rewards: the client says the ad was
// watched, and the once-a-day cap bounds what a tampered client could gain.

import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions/v2';
import * as admin from 'firebase-admin';
import { Timestamp } from 'firebase-admin/firestore';
import { emptyProgress, resetDailies, rollover } from './eventRules';
import { eventProgressRef, readLiveConfigInTx, stripTimestamp } from './eventSettlement';
import type { EventProgress } from './eventTypes';

export const resetDailyEvents = onCall<Record<string, never>, Promise<{ success: true }>>(
  { region: 'us-central1' },
  async (request) => {
    const uid = request.auth?.uid;
    if (!uid) throw new HttpsError('unauthenticated', 'Sign in first.');
    const db = admin.firestore();

    await db.runTransaction(async (tx) => {
      const config = await readLiveConfigInTx(tx, db);
      if (!config.daily_loop) {
        throw new HttpsError('failed-precondition', 'Daily events are not running right now.');
      }
      const ref = eventProgressRef(uid, db);
      const snap = await tx.get(ref);
      const progress = snap.exists
        ? stripTimestamp(snap.data() as EventProgress)
        : emptyProgress(uid, 'UTC');
      const now = new Date();
      rollover(progress, now, config);
      if (!resetDailies(progress, now, config)) {
        throw new HttpsError('resource-exhausted', 'You already used your reset today.');
      }
      tx.set(ref, { ...progress, updated_at: Timestamp.now() });
    });

    logger.info('Daily events reset with ad', { uid });
    return { success: true };
  },
);
