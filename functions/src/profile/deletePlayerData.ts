// functions/src/profile/deletePlayerData.ts
// Erases every Firestore record keyed on one player. Kept separate from the
// callable so it can be tested with a fake Firestore.

import { FieldValue } from 'firebase-admin/firestore';

// Every collection whose document id is the player's UID. Subcollections go
// with their document. player_profiles stays LAST so a failed run can be
// retried from a mostly intact account. Adding a new per-player collection?
// List it here; deletePlayerData.test.ts fails if one is missing.
export const PLAYER_COLLECTIONS = [
  'player_inventories',
  'player_wallets',
  'player_active_decks',
  'player_saved_decks',
  'player_campaign_progress',
  'player_match_history',
  'player_stats',
  'quest_progress',
  'event_progress',
  'player_profiles',
] as const;

// Firestore allows 500 writes per batch.
const MAX_OPS_PER_BATCH = 400;

export type DeletePlayerDataResult = {
  collections_cleared: number;
  matches_cancelled: number;
};

export async function deletePlayerData(
  db: FirebaseFirestore.Firestore,
  uid: string,
): Promise<DeletePlayerDataResult> {
  // Matches in ANY status are flagged 'cancelled'; cleanupStaleMatches deletes
  // those and their live_board_state docs on its next nightly run. Finished but
  // unclaimed matches would otherwise never be cleaned up. player_b is always
  // the bot in v1.
  const matches = await db
    .collection('match_sessions')
    .where('player_a_id', '==', uid)
    .get();
  for (let i = 0; i < matches.docs.length; i += MAX_OPS_PER_BATCH) {
    const batch = db.batch();
    matches.docs.slice(i, i + MAX_OPS_PER_BATCH).forEach((doc) =>
      batch.update(doc.ref, {
        status: 'cancelled',
        cancelled_reason: 'account_deleted',
        updated_at: FieldValue.serverTimestamp(),
      }),
    );
    await batch.commit();
  }

  // recursiveDelete also clears subcollections, of any size, even when the
  // parent document itself doesn't exist (player_match_history).
  for (const name of PLAYER_COLLECTIONS) {
    await db.recursiveDelete(db.collection(name).doc(uid));
  }

  return {
    collections_cleared: PLAYER_COLLECTIONS.length,
    matches_cancelled: matches.size,
  };
}
