// src/lib/tutorialAutoOpen.ts
// Remembers, per account on this phone, whether the Tutorial intro still has to
// open by itself after onboarding.
//   'pending' - the player reached "Forging your destiny"; open it once Home is ready
//   'opened'  - it has opened; never open it by itself again
// Accounts that finished onboarding before this existed have no mark, so it
// never opens for them. The in-memory copy covers a phone whose storage fails.

import AsyncStorage from '@react-native-async-storage/async-storage';

type Mark = 'pending' | 'opened';

const marks = new Map<string, Mark>();
const storageKey = (uid: string) => `ember:tutorial_auto_open:${uid}`;

function setMark(uid: string, mark: Mark): void {
  marks.set(uid, mark);
  AsyncStorage.setItem(storageKey(uid), mark).catch(() => {
    /* best-effort */
  });
}

/** Call while the account is on the last onboarding step. */
export function markTutorialPending(uid: string): void {
  if (!marks.has(uid)) setMark(uid, 'pending');
}

export async function isTutorialPending(uid: string): Promise<boolean> {
  const known = marks.get(uid);
  if (known) return known === 'pending';
  try {
    const stored = await AsyncStorage.getItem(storageKey(uid));
    if (stored === 'pending' && !marks.has(uid)) marks.set(uid, 'pending');
  } catch {
    /* best-effort: treat as not pending */
  }
  return marks.get(uid) === 'pending';
}

/** True for exactly one caller: the one that should open the tutorial. */
export function claimTutorialAutoOpen(uid: string): boolean {
  if (marks.get(uid) !== 'pending') return false;
  setMark(uid, 'opened');
  return true;
}
