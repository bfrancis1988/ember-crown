// functions/src/economy/claimLevelRewards.ts
// Release 1.3.0 — settles the player level-reward track. Grants every reward
// for levels above the player's claimed-through pointer up to their CURRENT
// derived level (from total_xp), then advances the pointer. Idempotent and
// retroactive-safe: a player whose level jumped via the XP migration claims the
// whole span at once; re-calling with no new levels is a no-op.
//
// Mirrors the claimQuest transaction shape (read → validate → increment wallet
// → write pointer). Level is derived (never stored), so there is no in-claim-tx
// "level-up" event to hook — this callable is the settlement point, invoked from
// the rewards-track view (and opportunistically by the client on level-up).

import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions/v2';
import * as admin from 'firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';
import { levelForXp } from '../lib/leveling';
import { rewardsForRange } from '../lib/levelRewards';

type ClaimLevelRewardsInput = Record<string, never>;

type ClaimLevelRewardsResult = {
  success: true;
  newly_claimed_through: number;
  coins_earned: number;
  shards_earned: number;
  keys_earned: number;
  commanders_unlocked: string[];
  levels_claimed: number[];
};

export const claimLevelRewards = onCall<
  ClaimLevelRewardsInput,
  Promise<ClaimLevelRewardsResult>
>({ region: 'us-central1' }, async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Must be signed in.');
  }
  const uid = request.auth.uid;

  const db = admin.firestore();
  const statsRef = db.collection('player_stats').doc(uid);
  const profileRef = db.collection('player_profiles').doc(uid);
  const walletRef = db.collection('player_wallets').doc(uid);

  const result = await db.runTransaction(async (tx) => {
    // ── Reads ────────────────────────────────────────────────────────────
    const statsSnap = await tx.get(statsRef);
    if (!statsSnap.exists) {
      // No matches claimed yet → no XP doc → nothing to grant.
      throw new HttpsError('failed-precondition', 'No level progress yet.');
    }
    const stats = statsSnap.data()!;
    const currentLevel = levelForXp(stats.total_xp ?? 0);
    const claimedThrough = (stats.level_rewards_claimed_through as number) ?? 1;

    if (currentLevel <= claimedThrough) {
      // Idempotent no-op — already settled through the current level.
      return {
        through: claimedThrough,
        coins: 0,
        shards: 0,
        keys: 0,
        commanderIds: [] as string[],
        levels: [] as number[],
      };
    }

    const profileSnap = await tx.get(profileRef);
    const walletSnap = await tx.get(walletRef);
    if (!walletSnap.exists) {
      throw new HttpsError('failed-precondition', 'Wallet not found.');
    }

    const span = rewardsForRange(claimedThrough, currentLevel);

    // ── Writes ───────────────────────────────────────────────────────────
    if (span.coins || span.shards || span.keys) {
      tx.update(walletRef, {
        coins: FieldValue.increment(span.coins),
        shards: FieldValue.increment(span.shards),
        keys: FieldValue.increment(span.keys),
        updated_at: FieldValue.serverTimestamp(),
      });
    }

    if (span.commanderIds.length > 0) {
      // arrayUnion is itself idempotent at the field level (defense in depth on
      // top of the pointer guard above).
      if (profileSnap.exists) {
        tx.update(profileRef, {
          unlocked_commanders: FieldValue.arrayUnion(...span.commanderIds),
          updated_at: FieldValue.serverTimestamp(),
        });
      } else {
        tx.set(
          profileRef,
          {
            unlocked_commanders: span.commanderIds,
            updated_at: FieldValue.serverTimestamp(),
          },
          { merge: true },
        );
      }
    }

    // Advance the claimed-through pointer (server-write-only field).
    tx.set(
      statsRef,
      {
        level_rewards_claimed_through: currentLevel,
        updated_at: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );

    return {
      through: currentLevel,
      coins: span.coins,
      shards: span.shards,
      keys: span.keys,
      commanderIds: span.commanderIds,
      levels: span.levels,
    };
  });

  logger.info('Level rewards claimed', {
    uid,
    claimed_through: result.through,
    coins: result.coins,
    shards: result.shards,
    keys: result.keys,
    commanders_unlocked: result.commanderIds,
  });

  return {
    success: true as const,
    newly_claimed_through: result.through,
    coins_earned: result.coins,
    shards_earned: result.shards,
    keys_earned: result.keys,
    commanders_unlocked: result.commanderIds,
    levels_claimed: result.levels,
  };
});
