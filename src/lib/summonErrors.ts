// src/lib/summonErrors.ts
// Dec 2026 screen review: plain-language summon errors. Players used to see
// the raw callable code, e.g. "Summon failed INTERNAL".
//
// summonCard debits the wallet inside a Firestore transaction, so a server
// error means nothing was spent. A lost connection is the one case where the
// summon may have gone through without the app hearing back.

import type { CurrencyType } from './banners';

const CURRENCY_NAME: Record<CurrencyType, string> = {
  coins: 'Coins',
  shards: 'Shards',
  keys: 'Keys',
  dust: 'Dust',
};

function codeOf(err: unknown): string {
  return typeof err === 'object' && err !== null && 'code' in err
    ? String((err as { code: unknown }).code).replace(/^functions\//, '')
    : '';
}

export type SummonErrorCopy = { title: string; message: string };

export function summonErrorCopy(err: unknown, currency: CurrencyType): SummonErrorCopy {
  const code = codeOf(err);

  switch (code) {
    case 'failed-precondition':
    case 'resource-exhausted':
      return {
        title: `Not enough ${CURRENCY_NAME[currency]}`,
        message: `You need more ${CURRENCY_NAME[currency]} for this summon. Nothing was spent.`,
      };
    case 'unauthenticated':
      return {
        title: 'Signed out',
        message: 'Please sign in again, then try the summon. Nothing was spent.',
      };
    case 'unavailable':
    case 'deadline-exceeded':
      return {
        title: 'Connection lost',
        message:
          'We lost the connection during the summon. If your balance went down, the card is already in your collection.',
      };
    default:
      return {
        title: "The summon didn't go through",
        message: 'Nothing was spent. Please try again in a moment.',
      };
  }
}

// Free (ad) summon. 'failed-precondition' = the 4-hour wait isn't over; every
// other failure is worth retrying with the same ad.
export function isRetryableSummonError(err: unknown): boolean {
  return !['failed-precondition', 'invalid-argument'].includes(codeOf(err));
}

export function freeSummonErrorCopy(err: unknown): SummonErrorCopy {
  if (!isRetryableSummonError(err)) {
    return {
      title: 'Free summon not ready',
      message:
        'The 4-hour wait is not over yet. If you just had a connection problem, your card may already be in your collection.',
    };
  }
  return {
    title: "The summon didn't go through",
    message: 'Your ad still counts. Tap "Claim your free summon" to try again.',
  };
}
