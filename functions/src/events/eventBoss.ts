// Release 1.4.0 — Events. Finds this week's Boss Gauntlet boss for a player,
// or refuses when no boss is up (weekly loop off, or another weekly event
// this week). Used by initializeNewMatch for mode 'event_boss'.

import * as admin from 'firebase-admin';
import { HttpsError } from 'firebase-functions/v2/https';
import type { Rarity } from '../lib/banners';
import { getSpecialEvent } from './eventDefinitions';
import { bossFor, calendarFor, weeklyEventFor } from './eventCalendar';
import { parseLiveConfig } from './eventRules';
import type { EventBossDef } from './eventTypes';

const RARITY_STEPS: readonly Rarity[] = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];

// Boss decks run one rarity tier above the player's active deck.
export function bossDeckRarity(playerMax: Rarity): Rarity {
  const idx = RARITY_STEPS.indexOf(playerMax);
  return RARITY_STEPS[Math.min(RARITY_STEPS.length - 1, Math.max(0, idx) + 1)];
}

export async function resolveCurrentEventBoss(
  uid: string,
  db: admin.firestore.Firestore,
): Promise<EventBossDef> {
  const [configSnap, progressSnap] = await Promise.all([
    db.collection('config').doc('live').get(),
    db.collection('event_progress').doc(uid).get(),
  ]);
  const config = parseLiveConfig(configSnap.data());
  if (!config.weekly_loop) {
    throw new HttpsError('failed-precondition', 'Weekly events are not running right now.');
  }
  const tz = (progressSnap.data()?.time_zone as string | undefined) ?? 'UTC';
  const cal = calendarFor(new Date(), tz);
  if (weeklyEventFor(cal).metric !== 'boss_wins') {
    throw new HttpsError('failed-precondition', 'The Boss Gauntlet is not this week.');
  }
  return bossFor(cal, getSpecialEvent(config.special_event_id));
}
