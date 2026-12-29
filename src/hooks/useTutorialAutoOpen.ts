// src/hooks/useTutorialAutoOpen.ts
// First ten minutes #3 (Brad, Dec 28, 2026: "The tutorial opens by itself").
// Opens the Tutorial intro over Home once, right after onboarding. Returns true
// while that is about to happen, so Home can keep "Forging your destiny" up
// instead of flashing the full landing page.

import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  claimTutorialAutoOpen,
  isTutorialPending,
  markTutorialPending,
} from '../lib/tutorialAutoOpen';
import type { PlayerProfile } from '../types/player';

export function useTutorialAutoOpen(
  uid: string | null,
  profile: PlayerProfile | null,
): boolean {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const step = profile?.onboarding_step ?? null;

  useEffect(() => {
    if (!uid || step === null || step < 3) return;
    if (step === 3) {
      markTutorialPending(uid);
      setPending(true);
      return;
    }
    // Also covers the app being closed during "Forging your destiny".
    let cancelled = false;
    void isTutorialPending(uid).then((value) => {
      if (!cancelled) setPending(value);
    });
    return () => {
      cancelled = true;
    };
  }, [uid, step]);

  const ready =
    pending && step !== null && step >= 4 && profile?.tutorial_completed !== true;

  // Only while Home is focused: the commander picker may still be on top, and
  // its return to Home would close the tutorial again.
  useFocusEffect(
    useCallback(() => {
      if (!ready || !uid) return;
      if (!claimTutorialAutoOpen(uid)) {
        setPending(false);
        return;
      }
      router.push('/tutorial');
      return () => setPending(false);
    }, [ready, uid, router]),
  );

  return ready;
}
