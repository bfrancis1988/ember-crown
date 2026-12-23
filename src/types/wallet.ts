// src/types/wallet.ts
// Shape of player_wallets/{uid} docs. Single doc per player. All mutations
// will move to Cloud Functions in Phase 6 — this type is read-only on the client.

import { Timestamp } from 'firebase/firestore';

export type PlayerWallet = {
  player_id: string;
  coins: number;
  shards: number;
  keys: number;
  dust: number;
  // When the player last used the free (ad) Common Summon. Server-written.
  last_free_summon_at?: Timestamp;
  created_at: Timestamp;
  updated_at: Timestamp;
};
