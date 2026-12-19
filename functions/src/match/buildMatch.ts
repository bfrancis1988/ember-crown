// Pure logic for building a new match. No Firestore writes happen here —
// the caller (initializeNewMatch) does the batch.commit().

import type { Firestore, Timestamp } from 'firebase-admin/firestore';
import { FieldValue } from 'firebase-admin/firestore';
import { STARTING_HAND_SIZE, DECK_SIZE, type Lane } from '../lib/matchConstants';
import type { LiveBoardState, LocationState } from '../types/board';
import { laneToLocationState } from '../types/board';
import type { Side } from '../types/match';
import type { Rarity } from '../lib/banners';

// Phase 9.4.3B — rarity cap for AI deck composition. Order matters; index is
// the comparison key (Common=0, Legendary=4).
const RARITY_ORDER: readonly Rarity[] = [
  'Common',
  'Uncommon',
  'Rare',
  'Epic',
  'Legendary',
] as const;

// Server writes use FieldValue.serverTimestamp(); reads always come back as
// Timestamp. Widen the input type so the cast lives at the call site only.
type WriteTimestamp = Timestamp | FieldValue;

/**
 * Pull a random pool of Unit cards from card_library for the given faction
 * and sample 15. If the faction has fewer than 15 units, sample with
 * replacement — the bot deck is allowed to have duplicates in that edge case.
 *
 * Phase 9.4.3B — `maxRarity` (optional) caps the pool to cards at or below
 * that rarity tier. Used to keep the AI from running Legendaries against a
 * player who only owns Commons. If the cap leaves an empty pool, falls back
 * to the unfiltered faction pool (defensive — shouldn't trigger if seeded).
 */
export async function buildBotDeckCardIds(
  faction: string,
  db: Firestore,
  maxRarity?: Rarity,
): Promise<string[]> {
  const snap = await db
    .collection('card_library')
    .where('faction', '==', faction)
    .where('card_type', '==', 'Unit')
    .get();

  const allCards = snap.docs.map((d) => ({
    card_id: d.data().card_id as string,
    rarity: d.data().rarity as Rarity,
  }));
  if (allCards.length === 0) {
    throw new Error(`No Unit cards found in card_library for faction ${faction}`);
  }

  let pool: string[];
  if (maxRarity) {
    const maxIdx = RARITY_ORDER.indexOf(maxRarity);
    // Update 1.0.3 — require idx >= 0 so a card with a malformed or missing
    // rarity field (indexOf returns -1) can't sneak past the filter. Without
    // this guard, any garbage rarity would satisfy -1 <= maxIdx and inflate
    // the pool with unintended cards.
    const eligible = allCards.filter((c) => {
      const idx = RARITY_ORDER.indexOf(c.rarity);
      return idx >= 0 && idx <= maxIdx;
    });
    pool = eligible.length > 0
      ? eligible.map((c) => c.card_id)
      : allCards.map((c) => c.card_id);
  } else {
    pool = allCards.map((c) => c.card_id);
  }

  const picks: string[] = [];
  if (pool.length >= DECK_SIZE) {
    // Sample without replacement: shuffle, take first 15.
    const shuffled = [...pool];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    picks.push(...shuffled.slice(0, DECK_SIZE));
  } else {
    // Sample with replacement (rare fallback; shouldn't hit in v1).
    for (let i = 0; i < DECK_SIZE; i++) {
      picks.push(pool[Math.floor(Math.random() * pool.length)]);
    }
  }
  return picks;
}

/**
 * Update 1.0.3 — read the player's active deck slots and return the highest
 * rarity actually present in the deck they're bringing to the match. This is
 * the cap source used by initializeNewMatch for solo + campaign opponents.
 *
 * Preferred over getPlayerBestOwnedRarity because a player can pull a
 * Legendary in a faction they don't run (e.g. Premium Summon roll), and we
 * don't want that to inflate the bot's deck for their starter-faction match.
 *
 * Floor: 'Uncommon' (matches getPlayerBestOwnedRarity). Returned for empty
 * decks too, so a brand-new account with no slots still gets a sane cap.
 */
/**
 * Card ids in the player's active-deck buffer that belong to `faction`.
 *
 * The buffer (player_active_decks/{uid}/slots) holds every faction's
 * in-progress build side by side: each slot carries its own `faction`, and the
 * Guild Hall shows one faction at a time. Counting the whole buffer made a
 * player with two 15-card faction decks see "Deck must be 15 cards
 * (currently 30)". Slots written before the faction field existed count as
 * Vanguard Kingdoms, the same default the client's lazy migration uses.
 */
export const LEGACY_SLOT_FACTION = 'Vanguard Kingdoms';

export function slotFaction(data: { faction?: unknown }): string {
  return typeof data.faction === 'string' && data.faction.length > 0
    ? data.faction
    : LEGACY_SLOT_FACTION;
}

export async function loadActiveFactionDeck(
  uid: string,
  faction: string,
  db: Firestore,
): Promise<string[]> {
  const slotsSnap = await db
    .collection('player_active_decks')
    .doc(uid)
    .collection('slots')
    .get();
  return slotsSnap.docs
    .map((d) => d.data())
    .filter((data) => slotFaction(data) === faction)
    .map((data) => data.card_id as string | undefined)
    .filter((id): id is string => typeof id === 'string' && id.length > 0);
}

export async function getPlayerActiveDeckMaxRarity(
  uid: string,
  db: Firestore,
  faction?: string,
): Promise<Rarity> {
  const slotsSnap = await db
    .collection('player_active_decks')
    .doc(uid)
    .collection('slots')
    .get();

  if (slotsSnap.empty) return 'Uncommon';

  const cardIds = slotsSnap.docs
    .map((d) => d.data())
    .filter((data) => faction === undefined || slotFaction(data) === faction)
    .map((data) => data.card_id as string | undefined)
    .filter((id): id is string => typeof id === 'string' && id.length > 0);

  if (cardIds.length === 0) return 'Uncommon';

  const refs = cardIds.map((id) => db.collection('card_library').doc(id));
  const docs = await db.getAll(...refs);

  let bestIdx = RARITY_ORDER.indexOf('Uncommon');
  for (const d of docs) {
    if (!d.exists) continue;
    const rarity = d.data()!.rarity as Rarity;
    const idx = RARITY_ORDER.indexOf(rarity);
    if (idx > bestIdx) bestIdx = idx;
  }
  return RARITY_ORDER[bestIdx];
}

/**
 * Phase 9.4.3B — read player inventory and return the highest rarity they own
 * (any quantity_owned >= 1). Returns 'Uncommon' as the floor for fresh
 * accounts so the tutorial / first solo match stays friendly.
 *
 * Update 1.0.3 — kept for future use (matchmaking, achievements). The
 * solo + campaign bot cap now uses getPlayerActiveDeckMaxRarity instead,
 * because owning a card and bringing it into a match aren't the same thing.
 */
export async function getPlayerBestOwnedRarity(
  uid: string,
  db: Firestore,
): Promise<Rarity> {
  const inventorySnap = await db
    .collection('player_inventories')
    .doc(uid)
    .collection('cards')
    .get();

  if (inventorySnap.empty) return 'Uncommon';

  const ownedCardIds = inventorySnap.docs
    .filter((d) => (d.data().quantity_owned ?? 0) >= 1)
    .map((d) => d.id);

  if (ownedCardIds.length === 0) return 'Uncommon';

  // Look up rarities. card_library is keyed by card_id.
  const refs = ownedCardIds.map((id) => db.collection('card_library').doc(id));
  const docs = await db.getAll(...refs);

  let bestIdx = RARITY_ORDER.indexOf('Uncommon');
  for (const d of docs) {
    if (!d.exists) continue;
    const rarity = d.data()!.rarity as Rarity;
    const idx = RARITY_ORDER.indexOf(rarity);
    if (idx > bestIdx) bestIdx = idx;
  }
  return RARITY_ORDER[bestIdx];
}

/**
 * Pick a random commander_id from commander_library for the given faction.
 */
export async function pickBotCommander(
  faction: string,
  db: Firestore,
): Promise<string> {
  const snap = await db
    .collection('commander_library')
    .where('faction', '==', faction)
    .get();

  if (snap.empty) {
    throw new Error(`No commanders found in commander_library for faction ${faction}`);
  }
  const ids = snap.docs.map((d) => d.data().commander_id as string);
  return ids[Math.floor(Math.random() * ids.length)];
}

/**
 * Build 30 LiveBoardState docs (15 per side). The first STARTING_HAND_SIZE
 * cards in each ordered list go to 'hand'; the rest go to 'deck'.
 *
 * Optional preplacedCardsForB pre-places N cards from the bot's deck into a
 * specified lane (used by boss stages with starting_lane_buff). For each
 * { card_id, lane } entry, the first un-consumed instance of that card_id in
 * playerBCardIds is set to that lane's location_state. Remaining cards are
 * dealt normally — first STARTING_HAND_SIZE non-preplaced go to 'hand', rest
 * to 'deck'. So a 15-card deck with 2 preplaced becomes 7 hand + 6 deck + 2 lane.
 */
export function buildBoardStateDocs(args: {
  matchId: string;
  playerACardIds: string[];
  playerBCardIds: string[];
  cardLibraryMap: Map<string, { base_power: number }>;
  now: WriteTimestamp;
  preplacedCardsForB?: Array<{ card_id: string; lane: Lane }>;
}): LiveBoardState[] {
  const {
    matchId,
    playerACardIds,
    playerBCardIds,
    cardLibraryMap,
    now,
    preplacedCardsForB,
  } = args;

  // Player deck must always be exactly DECK_SIZE.
  // Bot deck must be at least STARTING_HAND_SIZE (so it can deal a hand);
  // tutorial bots use a smaller curated deck.
  if (playerACardIds.length !== DECK_SIZE) {
    throw new Error(
      `Player deck must have exactly ${DECK_SIZE} cards ` +
        `(got ${playerACardIds.length})`,
    );
  }
  if (playerBCardIds.length < STARTING_HAND_SIZE) {
    throw new Error(
      `Bot deck must have at least ${STARTING_HAND_SIZE} cards ` +
        `(got ${playerBCardIds.length})`,
    );
  }

  const buildSide = (
    cardIds: string[],
    owner: Side,
    preplacements: Array<{ card_id: string; lane: Lane }> | null,
  ): LiveBoardState[] => {
    const preplaceLaneByIndex: Array<Lane | null> = new Array(cardIds.length).fill(null);
    if (preplacements && preplacements.length > 0) {
      const consumed = new Array<boolean>(cardIds.length).fill(false);
      for (const pre of preplacements) {
        const idx = cardIds.findIndex(
          (id, i) => !consumed[i] && id === pre.card_id,
        );
        if (idx === -1) {
          throw new Error(
            `Preplaced card ${pre.card_id} not found in ${owner} deck (lane ${pre.lane})`,
          );
        }
        consumed[idx] = true;
        preplaceLaneByIndex[idx] = pre.lane;
      }
    }
    let dealtHand = 0;
    return cardIds.map((cardId, idx) => {
      const lib = cardLibraryMap.get(cardId);
      if (!lib) throw new Error(`card_library lookup missing for ${cardId}`);
      const lane = preplaceLaneByIndex[idx];
      let location_state: LocationState;
      if (lane) {
        location_state = laneToLocationState(lane);
      } else if (dealtHand < STARTING_HAND_SIZE) {
        location_state = 'hand';
        dealtHand++;
      } else {
        location_state = 'deck';
      }
      return {
        instance_id: crypto.randomUUID(),
        match_id: matchId,
        owner,
        card_id: cardId,
        current_power: lib.base_power,
        location_state,
        status_effect: null,
        created_at: now as Timestamp,
        // Update 1.0.7 — Cleave damage accumulator; starts clean.
        damage_taken: 0,
      };
    });
  };

  return [
    ...buildSide(playerACardIds, 'player_a', null),
    ...buildSide(playerBCardIds, 'player_b', preplacedCardsForB ?? null),
  ];
}

/**
 * Coin flip: 50/50 between player_a and player_b.
 */
export function pickFirstTurn(): Side {
  return Math.random() < 0.5 ? 'player_a' : 'player_b';
}
