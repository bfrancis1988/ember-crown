// src/lib/levelRewardsClient.ts
// Release 1.3.0 — client wrapper for the claimLevelRewards callable. All
// validation + granting is server-side (functions/src/economy/claimLevelRewards.ts);
// this just centralizes the httpsCallable plumbing.

import { httpsCallable } from 'firebase/functions';
import { functions } from './firebase';

export type ClaimLevelRewardsResult = {
  success: true;
  newly_claimed_through: number;
  coins_earned: number;
  shards_earned: number;
  keys_earned: number;
  commanders_unlocked: string[];
  levels_claimed: number[];
};

export async function callClaimLevelRewards(): Promise<ClaimLevelRewardsResult> {
  const fn = httpsCallable<Record<string, never>, ClaimLevelRewardsResult>(
    functions,
    'claimLevelRewards',
  );
  const res = await fn({});
  return res.data;
}
