// functions/src/profile/deleteUserAccount.ts
// Phase 9.5C2: full account deletion. App Store / Play Store require an
// in-app delete-account flow that wipes both auth and stored data.
//
// Order of operations:
//   1. Firestore data (see deletePlayerData): matches flagged cancelled, then
//      every per-player collection, profile last.
//   2. Auth user, done LAST so a mid-run failure leaves the account
//      reachable for a retry rather than orphaned.
//
// Not atomic (Firestore transactions cannot iterate subcollections), but every
// step is safe to repeat, so calling again finishes a partial run.
//
// The client confirms identity first: password, Google or Apple sign-in, or
// typing DELETE for guests, who have no sign-in to repeat.

import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions/v2';
import * as admin from 'firebase-admin';
import { deletePlayerData } from './deletePlayerData';

type DeleteUserAccountInput = Record<string, never>;
type DeleteUserAccountResult = { success: true };

export const deleteUserAccount = onCall<
  DeleteUserAccountInput,
  Promise<DeleteUserAccountResult>
>(
  { region: 'us-central1', timeoutSeconds: 120 },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'Must be signed in.');
    }
    const uid = request.auth.uid;

    logger.info('Deleting user account', { uid });
    const result = await deletePlayerData(admin.firestore(), uid);

    // After this, the client signs out and the app routes back to /login.
    await admin.auth().deleteUser(uid);
    logger.info('User account deleted', { uid, ...result });

    return { success: true as const };
  },
);
