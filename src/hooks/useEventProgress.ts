// Release 1.4.0 — Live subscription to event_progress/{uid}.
//
// On mount, fires the `syncEventState` callable once with the device's time
// zone, so the player's day and week follow local midnight and today's
// events show before the first match. The snapshot listener then picks up
// server-side progress written at match claim and summon time.

import { useCallback, useEffect, useRef, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { useAuth } from '../contexts/AuthContext';
import { db, functions } from '../lib/firebase';
import type { EventProgress } from '../types/events';

type SyncInput = { time_zone?: string };
type SyncResult = { success: true; events_on: boolean };

type UseEventProgressResult = {
  progress: EventProgress | null;
  // True when the daily or weekly loop is running for this player.
  eventsOn: boolean;
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
};

function deviceTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
}

export function useEventProgress(): UseEventProgressResult {
  const { user } = useAuth();
  const [progress, setProgress] = useState<EventProgress | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const didInitialSyncRef = useRef(false);

  const callSync = useCallback(async () => {
    setError(null);
    try {
      const fn = httpsCallable<SyncInput, SyncResult>(functions, 'syncEventState');
      const tz = deviceTimeZone();
      await fn(tz ? { time_zone: tz } : {});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    }
  }, []);

  useEffect(() => {
    if (!user) {
      setProgress(null);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    if (!didInitialSyncRef.current) {
      didInitialSyncRef.current = true;
      callSync().catch(() => { /* error already captured */ });
    }
    const unsub = onSnapshot(
      doc(db, 'event_progress', user.uid),
      (snap) => {
        setProgress(snap.exists() ? (snap.data() as EventProgress) : null);
        setIsLoading(false);
      },
      (err) => {
        console.warn('useEventProgress: subscription failed', err.message);
        setError(err.message);
        setIsLoading(false);
      },
    );
    return unsub;
  }, [user, callSync]);

  const eventsOn = !!progress && (progress.daily !== null || progress.weekly !== null);
  return { progress, eventsOn, isLoading, error, refresh: callSync };
}
