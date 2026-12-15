// Release 1.4.0 — Events. Callable the app fires when Home or the Events
// screen opens. Saves the player's time zone (so their day and week follow
// local midnight) and rolls their event state over to today, so the screen
// shows today's events before the first match of the day.

import { onCall, HttpsError } from 'firebase-functions/v2/https';
import * as admin from 'firebase-admin';
import { Timestamp } from 'firebase-admin/firestore';
import { isValidTimeZone } from './eventCalendar';
import { emptyProgress, rollover } from './eventRules';
import {
  eventProgressRef,
  readLiveConfigInTx,
  stripTimestamp,
} from './eventSettlement';
import type { EventProgress } from './eventTypes';

const TIME_ZONE_CHANGE_COOLDOWN_MS = 7 * 86_400_000;

type SyncEventStateInput = { time_zone?: string };
type SyncEventStateResult = { success: true; events_on: boolean };

export const syncEventState = onCall<SyncEventStateInput, Promise<SyncEventStateResult>>(
  async (request) => {
    const uid = request.auth?.uid;
    if (!uid) throw new HttpsError('unauthenticated', 'Sign in first.');
    const requestedTz = request.data?.time_zone;
    const db = admin.firestore();

    return db.runTransaction(async (tx) => {
      const config = await readLiveConfigInTx(tx, db);
      const ref = eventProgressRef(uid, db);
      const snap = await tx.get(ref);
      const progress = snap.exists
        ? stripTimestamp(snap.data() as EventProgress)
        : emptyProgress(uid, 'UTC');

      const now = new Date();
      if (isValidTimeZone(requestedTz) && requestedTz !== progress.time_zone) {
        const lastChange = progress.time_zone_changed_ms ?? 0;
        const firstSync = !snap.exists || (progress.time_zone === 'UTC' && lastChange === 0);
        if (firstSync || now.getTime() - lastChange >= TIME_ZONE_CHANGE_COOLDOWN_MS) {
          progress.time_zone = requestedTz;
          progress.time_zone_changed_ms = now.getTime();
        }
      }
      rollover(progress, now, config);

      tx.set(ref, { ...progress, updated_at: Timestamp.now() });
      return { success: true, events_on: config.daily_loop || config.weekly_loop };
    });
  },
);
