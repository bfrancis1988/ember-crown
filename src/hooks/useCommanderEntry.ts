// src/hooks/useCommanderEntry.ts
// Reads one commander_library doc (name, lane, art). Dec 2026: used by the
// Guild Hall's slim commander strip.

import { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { CommanderEntry } from '../types/commander';

export function useCommanderEntry(commanderId: string | null | undefined): CommanderEntry | null {
  const [entry, setEntry] = useState<CommanderEntry | null>(null);
  useEffect(() => {
    if (!commanderId) {
      setEntry(null);
      return;
    }
    let cancelled = false;
    getDoc(doc(db, 'commander_library', commanderId))
      .then((snap) => {
        if (!cancelled) setEntry(snap.exists() ? (snap.data() as CommanderEntry) : null);
      })
      .catch(() => {
        if (!cancelled) setEntry(null);
      });
    return () => {
      cancelled = true;
    };
  }, [commanderId]);
  return entry;
}
