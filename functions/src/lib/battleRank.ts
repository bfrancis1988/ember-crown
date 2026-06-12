// functions/src/lib/battleRank.ts
// Release 1.3.0 — applies a Battle Mode match result to the player's rank,
// inside the existing claim transaction. Read-modify-write: encodes the
// loss-safe / hard-floor point rules and grants the boss-legendary tier rewards
// on first reaching each tier.
//
// statsSnap MUST be read in the transaction's reads phase BEFORE calling this.
// This function only WRITES (stats rank fields + boss inventory grants), so it
// is safe to call in the writes phase. Idempotency: the per-match claimed flag
// guarantees one call per match; highest_tier_reached guards the boss grants.

import * as admin from 'firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';
import {
  applyRankResult,
  tierForPoints,
  tierIndexForPoints,
  TIERS,
  BOSS_REWARD_BY_TIER,
  SEASON_V1_ID,
  type Tier,
} from './rankTiers';

export type BattleRankResult = {
  points_before: number;
  points_after: number;
  tier_before: Tier;
  tier_after: Tier;
  promoted: boolean;
  bosses_granted: string[];
};

export function applyBattleRankInTx(
  tx: admin.firestore.Transaction,
  uid: string,
  args: { isWin: boolean; statsSnap: admin.firestore.DocumentSnapshot },
  db: admin.firestore.Firestore,
): BattleRankResult {
  const stats = args.statsSnap.exists ? args.statsSnap.data()! : {};
  const before = (stats.battle_rank_points as number) ?? 0;
  const priorReached = (stats.highest_tier_reached as number) ?? -1;
  const after = applyRankResult(before, args.isWin);

  const tierBefore = tierForPoints(before);
  const tierAfter = tierForPoints(after);

  // Newly-reached tiers (rewards) — wins only. The first win reaches Bronze
  // (index 0) even if points are still within Bronze; promotions reach higher
  // indices. The loop grants every newly-crossed tier exactly once.
  const bosses: string[] = [];
  let reachedNow = priorReached;
  if (args.isWin) {
    reachedNow = Math.max(priorReached, tierIndexForPoints(after), 0);
    for (let t = priorReached + 1; t <= reachedNow; t++) {
      const bossId = BOSS_REWARD_BY_TIER[TIERS[t]];
      if (bossId) bosses.push(bossId);
    }
  }

  // ── Writes ──
  const statsRef = db.collection('player_stats').doc(uid);
  tx.set(
    statsRef,
    {
      battle_rank_points: after,
      battle_tier: tierAfter,
      highest_tier_reached: reachedNow,
      battle_season_id: (stats.battle_season_id as string) ?? SEASON_V1_ID,
      updated_at: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );

  for (const bossId of bosses) {
    const invRef = db
      .collection('player_inventories')
      .doc(uid)
      .collection('cards')
      .doc(bossId);
    tx.set(
      invRef,
      {
        card_id: bossId,
        quantity_owned: 1,
        acquired_at: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
  }

  return {
    points_before: before,
    points_after: after,
    tier_before: tierBefore,
    tier_after: tierAfter,
    promoted: reachedNow > priorReached,
    bosses_granted: bosses,
  };
}
