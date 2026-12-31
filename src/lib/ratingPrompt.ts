// src/lib/ratingPrompt.ts
// Asks for a store rating with the phone's own pop-up after a win. The stores
// decide whether it really appears and never tell us what the player did, so
// nothing in the app may depend on it, reward it or mention it.

import { useEffect } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { doc, getDoc } from 'firebase/firestore';
import { db } from './firebase';
import { isRatingDue, type RatingAsk } from './ratingRules';
import type { PlayerStats } from '../types/playerStats';

// Per phone, not per account: the stores' limits are per phone too.
const STORAGE_KEY = 'ember:rating_last_ask';
// Lets the next screen, and any pop-up of its own, settle first.
const SETTLE_MS = 1500;

let holds = 0;
let asking = false;

/** While `active`, the rating pop-up stays away and waits for a later win. */
export function useHoldRatingPrompt(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    holds += 1;
    return () => {
      holds -= 1;
    };
  }, [active]);
}

async function readLastAsk(): Promise<RatingAsk | null> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  return raw ? (JSON.parse(raw) as RatingAsk) : null;
}

/**
 * Call when the player leaves the results screen of a win they have claimed.
 * Never throws: a missed rating request must not affect the game.
 */
export async function askForRatingAfterWin(uid: string): Promise<void> {
  if (asking) return;
  asking = true;
  try {
    const version = Constants.expoConfig?.version ?? 'unknown';
    const [lastAsk, statsSnap] = await Promise.all([
      readLastAsk(),
      getDoc(doc(db, 'player_stats', uid)),
      new Promise((resolve) => setTimeout(resolve, SETTLE_MS)),
    ]);
    const stats = statsSnap.data() as Partial<PlayerStats> | undefined;
    const now = Date.now();
    if (!isRatingDue({ totalWins: stats?.total_wins ?? 0, lastAsk, now, version })) return;

    // Loaded here, not at the top: app builds without the native part throw on
    // import, and that must not stop the match screen from opening.
    const StoreReview = await import('expo-store-review');
    if (!(await StoreReview.isAvailableAsync())) return;
    if (holds > 0 || AppState.currentState !== 'active') return;

    // Saved first, so a failure can only mean asking too rarely.
    const ask: RatingAsk = { at: now, version };
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(ask));
    await StoreReview.requestReview();
  } catch (err: unknown) {
    console.warn('ratingPrompt: skipped', err instanceof Error ? err.message : err);
  } finally {
    asking = false;
  }
}
