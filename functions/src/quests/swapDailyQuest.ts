// Callable: swap one unfinished daily quest for a different one after a
// rewarded ad. Up to DAILY_QUEST_SWAPS_PER_DAY per UTC quest day.
//
// Trust model matches claimMatchRewardsWithAd: the client says the ad was
// watched. The daily cap bounds what a tampered client could gain.

import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions/v2';
import * as admin from 'firebase-admin';
import { Timestamp } from 'firebase-admin/firestore';
import { questSwapsLeft } from '../lib/adRewards';
import type { AssignedQuest, QuestProgress } from './questTypes';
import { isQuestComplete } from './questTypes';
import { drawReplacementDaily } from './questAssignment';
import { getEligibilityContext } from './questSettlement';
import { isDailyCycleStale } from './questCycles';

type SwapInput = { quest_id: string };
type SwapResult = { success: true; quest: AssignedQuest; swaps_left: number };

export const swapDailyQuest = onCall<SwapInput, Promise<SwapResult>>(
  { region: 'us-central1' },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'Must be signed in.');
    }
    const uid = request.auth.uid;
    const questId = request.data?.quest_id;
    if (typeof questId !== 'string' || !questId) {
      throw new HttpsError('invalid-argument', 'quest_id is required.');
    }

    const db = admin.firestore();
    const progressRef = db.collection('quest_progress').doc(uid);
    const eligibility = await getEligibilityContext(uid, db);

    const result = await db.runTransaction(async (tx) => {
      const snap = await tx.get(progressRef);
      if (!snap.exists) {
        throw new HttpsError('failed-precondition', 'Quest progress not found.');
      }
      const progress = snap.data() as QuestProgress;
      const now = new Date();
      if (isDailyCycleStale(progress.daily_cycle_started_at, now)) {
        throw new HttpsError('failed-precondition', 'New daily quests are ready.');
      }

      const index = progress.daily_quests.findIndex((q) => q.quest_id === questId);
      if (index < 0) {
        throw new HttpsError('not-found', 'That quest is no longer active.');
      }
      const current = progress.daily_quests[index];
      if (current.claimed || isQuestComplete(current)) {
        throw new HttpsError('failed-precondition', 'That quest is already finished.');
      }

      const cycleMs = progress.daily_cycle_started_at.toMillis();
      const left = questSwapsLeft(progress.daily_swaps, cycleMs);
      if (left <= 0) {
        throw new HttpsError('resource-exhausted', 'No quest swaps left today.');
      }

      const quest = drawReplacementDaily(progress, eligibility);
      if (!quest) {
        throw new HttpsError('failed-precondition', 'No other quest is available right now.');
      }

      progress.daily_quests[index] = quest;
      const usedBefore =
        progress.daily_swaps?.cycle_ms === cycleMs ? progress.daily_swaps.used : 0;
      progress.daily_swaps = { cycle_ms: cycleMs, used: usedBefore + 1 };
      progress.updated_at = Timestamp.fromDate(now);
      tx.set(progressRef, progress);

      return { success: true as const, quest, swaps_left: left - 1 };
    });

    logger.info('Daily quest swapped', {
      uid,
      from: questId,
      to: result.quest.quest_id,
      swaps_left: result.swaps_left,
    });
    return result;
  },
);
