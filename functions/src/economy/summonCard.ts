// functions/src/economy/summonCard.ts
// Callable: rolls a card from a banner and atomically debits the player's
// wallet, credits inventory, or converts a duplicate (>4 copies) into dust.

import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions/v2';
import * as admin from 'firebase-admin';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { BANNERS, MAX_COPIES_PER_CARD, DUPLICATE_DUST_VALUES } from '../lib/banners';
import type { BannerId, Rarity } from '../lib/banners';
import { applySoloUnlocks, prepareSoloUnlocks } from '../lib/factionUnlockHelpers';
import { settleInTx } from '../quests/questSettlement';
import { FREE_SUMMON_GRACE_MS, freeSummonWaitMs } from '../lib/adRewards';

// via_ad: one free Common Summon after a rewarded ad, once per cooldown. The
// last use is kept on the wallet doc (last_free_summon_at), which only the
// server can write.
type SummonInput = { bannerId: BannerId; via_ad?: boolean };

type SummonResult = {
  success: true;
  card_id: string;
  rarity: Rarity;
  converted_to_dust: boolean;
  dust_gained?: number;
  quantity_owned_after: number;
  wallet_after: { coins: number; shards: number; keys: number; dust: number };
  newly_unlocked_factions: string[];
};

export const summonCard = onCall<SummonInput, Promise<SummonResult>>(
  { region: 'us-central1' },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'Must be signed in.');
    }
    const uid = request.auth.uid;
    const { bannerId } = request.data;
    const viaAd = request.data.via_ad === true;

    const banner = BANNERS.find((b) => b.id === bannerId);
    if (!banner) {
      throw new HttpsError('invalid-argument', `Unknown banner: ${bannerId}`);
    }
    if (viaAd && banner.id !== 'common') {
      throw new HttpsError('invalid-argument', 'Only the Common Summon is free with an ad.');
    }
    const cost = viaAd ? 0 : banner.cost;

    const db = admin.firestore();

    const libSnap = await db.collection('card_library').get();
    const cardsByRarity = new Map<Rarity, Array<{ card_id: string; rarity: Rarity }>>();
    libSnap.docs.forEach((d) => {
      const data = d.data();
      // Release 1.3.0 — rank_unlock cards (Battle Mode tier-ladder rewards) are
      // never summonable. Legacy docs without the field default to summonable.
      if ((data.acquisition ?? 'summon') !== 'summon') return;
      const rarity = data.rarity as Rarity;
      const list = cardsByRarity.get(rarity) ?? [];
      list.push({ card_id: data.card_id, rarity });
      cardsByRarity.set(rarity, list);
    });

    function rollRarity(): Rarity {
      const r = Math.random() * 100;
      let cumulative = 0;
      for (const rarity of ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'] as Rarity[]) {
        cumulative += banner!.weights[rarity];
        if (r < cumulative) return rarity;
      }
      return 'Common';
    }

    function rollCardId(rarity: Rarity): string {
      const pool = cardsByRarity.get(rarity);
      if (!pool || pool.length === 0) {
        const fallback = cardsByRarity.get('Common');
        if (!fallback || fallback.length === 0) {
          throw new HttpsError('internal', 'No cards available for any rarity.');
        }
        return fallback[Math.floor(Math.random() * fallback.length)].card_id;
      }
      return pool[Math.floor(Math.random() * pool.length)].card_id;
    }

    const result = await db.runTransaction(async (tx) => {
      const walletRef = db.collection('player_wallets').doc(uid);
      const profileRef = db.collection('player_profiles').doc(uid);
      const inventoryCol = db
        .collection('player_inventories')
        .doc(uid)
        .collection('cards');

      // ALL READS FIRST. Order matters for the recompute helper, which itself
      // does a tx.getAll on card_library and then queues a tx.update.
      const walletSnap = await tx.get(walletRef);
      if (!walletSnap.exists) {
        throw new HttpsError('failed-precondition', 'Wallet not found.');
      }
      const wallet = walletSnap.data()!;

      if (viaAd) {
        const last = wallet.last_free_summon_at;
        const lastMs = last instanceof Timestamp ? last.toMillis() : null;
        if (freeSummonWaitMs(lastMs, Date.now()) > FREE_SUMMON_GRACE_MS) {
          throw new HttpsError('failed-precondition', 'The free summon is not ready yet.');
        }
      }

      const balance = wallet[banner.currency] ?? 0;
      if (balance < cost) {
        throw new HttpsError(
          'failed-precondition',
          `Insufficient ${banner.currency}: ${balance} < ${cost}`
        );
      }

      const rarity = rollRarity();
      const cardId = rollCardId(rarity);

      const inventoryRef = inventoryCol.doc(cardId);
      const inventorySnap = await tx.get(inventoryRef);
      const currentQuantity = inventorySnap.exists
        ? (inventorySnap.data()?.quantity_owned ?? 0)
        : 0;

      // Read profile + full inventory for the solo-unlock recompute.
      const profileSnap = await tx.get(profileRef);
      const allInventorySnap = await tx.get(inventoryCol);

      const wouldBeQuantity = currentQuantity + 1;
      const convertedToDust = wouldBeQuantity > MAX_COPIES_PER_CARD;

      const walletUpdates: Record<string, FieldValue | number> = {
        updated_at: FieldValue.serverTimestamp(),
      };
      walletUpdates[banner.currency] = FieldValue.increment(-cost);
      if (viaAd) walletUpdates.last_free_summon_at = FieldValue.serverTimestamp();

      let dustGained = 0;
      if (convertedToDust) {
        dustGained = DUPLICATE_DUST_VALUES[rarity];
        if (banner.currency === 'dust') {
          walletUpdates.dust = FieldValue.increment(dustGained - cost);
        } else {
          walletUpdates.dust = FieldValue.increment(dustGained);
        }
      }

      // Build the post-mutation inventory snapshot. If the card converted to
      // dust, inventory is unchanged; otherwise the target card's quantity
      // becomes wouldBeQuantity (or the card joins the map at quantity 1).
      const postMutationInventory = new Map<string, number>();
      allInventorySnap.forEach((d) => {
        const qty = d.data()?.quantity_owned ?? 0;
        if (qty >= 1) postMutationInventory.set(d.id, qty);
      });
      if (!convertedToDust) {
        postMutationInventory.set(cardId, wouldBeQuantity);
      }

      // Work out solo unlocks (reads only). The profile write is queued after
      // settleInTx below, because settleInTx still has reads to do and
      // Firestore refuses a read after any write in the same transaction.
      const profile = profileSnap.exists ? profileSnap.data()! : {};
      const recomputeResult = await prepareSoloUnlocks(
        tx,
        uid,
        profile,
        postMutationInventory,
      );

      // Release 1.1.0 — Quest counter for summons. Must run BEFORE the
      // writes below (settleInTx does its own reads).
      await settleInTx(
        tx,
        uid,
        { counterIncrements: { summons: 1 } },
        db,
      );

      applySoloUnlocks(tx, uid, recomputeResult);
      tx.update(walletRef, walletUpdates);

      let finalQuantity = currentQuantity;
      if (!convertedToDust) {
        finalQuantity = wouldBeQuantity;
        if (inventorySnap.exists) {
          tx.update(inventoryRef, { quantity_owned: finalQuantity });
        } else {
          tx.set(inventoryRef, {
            card_id: cardId,
            quantity_owned: finalQuantity,
            acquired_at: FieldValue.serverTimestamp(),
          });
        }
      }

      const walletAfter = {
        coins: (wallet.coins ?? 0) + (banner.currency === 'coins' ? -cost : 0),
        shards: (wallet.shards ?? 0) + (banner.currency === 'shards' ? -cost : 0),
        keys: (wallet.keys ?? 0) + (banner.currency === 'keys' ? -cost : 0),
        dust:
          (wallet.dust ?? 0) +
          (banner.currency === 'dust' ? -cost : 0) +
          dustGained,
      };

      logger.info('Summon complete', {
        uid,
        banner_id: bannerId,
        via_ad: viaAd,
        rolled_card: cardId,
        rolled_rarity: rarity,
        converted_to_dust: convertedToDust,
        dust_gained: dustGained,
        quantity_owned_after: finalQuantity,
        newly_unlocked_factions: recomputeResult.newlyUnlocked,
      });

      return {
        success: true as const,
        card_id: cardId,
        rarity,
        converted_to_dust: convertedToDust,
        dust_gained: convertedToDust ? dustGained : undefined,
        quantity_owned_after: finalQuantity,
        wallet_after: walletAfter,
        newly_unlocked_factions: recomputeResult.newlyUnlocked,
      };
    });

    return result;
  }
);
