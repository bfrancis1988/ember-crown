// Release 1.4.0 — Events. Transaction wrapper around the pure event rules.
//
// Called from questSettlement.settleInTx, so every path that already counts
// quests (match claims, ad claims, campaign wins, summons) also counts
// events, in the same transaction. prepareEventsInTx only READS; call it in
// the reads phase. commitEventsInTx only WRITES; call it after all reads.

import * as admin from 'firebase-admin';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions/v2';
import {
  applyActivity,
  emptyProgress,
  parseLiveConfig,
  rollover,
  sumPayouts,
  type EventActivity,
  type EventPayout,
} from './eventRules';
import type { EventProgress, LiveConfig } from './eventTypes';

export type PreparedEvents = {
  ref: admin.firestore.DocumentReference;
  progress: Omit<EventProgress, 'updated_at'>;
  payouts: EventPayout[];
};

export function liveConfigRef(db: admin.firestore.Firestore): admin.firestore.DocumentReference {
  return db.collection('config').doc('live');
}

export function eventProgressRef(
  uid: string,
  db: admin.firestore.Firestore,
): admin.firestore.DocumentReference {
  return db.collection('event_progress').doc(uid);
}

export function stripTimestamp(data: EventProgress): Omit<EventProgress, 'updated_at'> {
  const core: Partial<EventProgress> = { ...data };
  delete core.updated_at;
  return core as Omit<EventProgress, 'updated_at'>;
}

export async function readLiveConfigInTx(
  tx: admin.firestore.Transaction,
  db: admin.firestore.Firestore,
): Promise<LiveConfig> {
  const snap = await tx.get(liveConfigRef(db));
  return parseLiveConfig(snap.data());
}

// READS ONLY. Returns null when both loops are off (nothing to count).
export async function prepareEventsInTx(
  tx: admin.firestore.Transaction,
  uid: string,
  activity: EventActivity,
  db: admin.firestore.Firestore,
): Promise<PreparedEvents | null> {
  try {
    const config = await readLiveConfigInTx(tx, db);
    if (!config.daily_loop && !config.weekly_loop) return null;

    const ref = eventProgressRef(uid, db);
    const snap = await tx.get(ref);
    const progress = snap.exists
      ? stripTimestamp(snap.data() as EventProgress)
      : emptyProgress(uid, 'UTC');

    const now = new Date();
    rollover(progress, now, config);

    let unlockedFactions: string[] = [];
    if (progress.weeklies.some((w) => w.metric === 'wins_featured_faction') && activity.wins > 0) {
      const profileSnap = await tx.get(db.collection('player_profiles').doc(uid));
      const raw = profileSnap.data()?.unlocked_factions;
      unlockedFactions = Array.isArray(raw) ? raw.filter((f): f is string => typeof f === 'string') : [];
    }

    const payouts = applyActivity(progress, activity, { config, unlockedFactions }, now.getTime());
    return { ref, progress, payouts };
  } catch (err: unknown) {
    // Events must never block a match claim or a summon.
    logger.error('Event settlement skipped', {
      uid,
      error: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

// WRITES ONLY. Saves the event state and pays any finished bonuses.
export function commitEventsInTx(
  tx: admin.firestore.Transaction,
  uid: string,
  prepared: PreparedEvents | null,
  db: admin.firestore.Firestore,
): void {
  if (!prepared) return;
  tx.set(prepared.ref, { ...prepared.progress, updated_at: Timestamp.now() });

  const total = sumPayouts(prepared.payouts);
  if (total.coins + total.shards + total.keys > 0) {
    tx.set(
      db.collection('player_wallets').doc(uid),
      {
        coins: FieldValue.increment(total.coins),
        shards: FieldValue.increment(total.shards),
        keys: FieldValue.increment(total.keys),
      },
      { merge: true },
    );
    logger.info('Event bonuses paid', {
      uid,
      events: prepared.payouts.map((p) => p.event_id),
      ...total,
    });
  }
}
