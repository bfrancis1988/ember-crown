// src/hooks/useStartSoloMatch.ts
// Creates a Solo match and hands its id to the caller, which decides how to
// open it (push from a menu, replace from a finished match).

import { useState } from 'react';
import { Alert } from 'react-native';
import { httpsCallable } from 'firebase/functions';
import { useAuth } from '../contexts/AuthContext';
import { Analytics, fireOnceAnalyticsEvent } from '../lib/analytics';
import { functions } from '../lib/firebase';
import type { InitializeNewMatchResult } from '../types/matchActions';

export function useStartSoloMatch(onReady: (matchId: string) => void) {
  const { user } = useAuth();
  const [isStarting, setIsStarting] = useState(false);

  async function startSolo() {
    if (isStarting) return;
    setIsStarting(true);
    try {
      const fn = httpsCallable<Record<string, never>, InitializeNewMatchResult>(
        functions,
        'initializeNewMatch',
      );
      const result = await fn({});
      if (user) {
        fireOnceAnalyticsEvent(user.uid, 'first_match:solo', () =>
          Analytics.firstMatch('solo'),
        ).catch(() => {/* best-effort */});
      }
      onReady(result.data.match_id);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      Alert.alert('Could not start match', msg);
    } finally {
      setIsStarting(false);
    }
  }

  return { startSolo, isStarting };
}
