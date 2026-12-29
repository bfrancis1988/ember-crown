// Per-account, per-device record of the tutorial tips the player has dismissed.
// One key per tip, so two quick dismissals can't overwrite each other.
// Best-effort: if storage fails, tips simply show again.

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { TooltipTrigger } from './TutorialTooltipProvider';

const keyPrefix = (uid: string) => `ember:tutorial_tip:${uid}:`;

export async function loadSeenTips(uid: string): Promise<TooltipTrigger[]> {
  try {
    const prefix = keyPrefix(uid);
    const keys = await AsyncStorage.getAllKeys();
    return keys
      .filter((key) => key.startsWith(prefix))
      .map((key) => key.slice(prefix.length) as TooltipTrigger);
  } catch {
    return [];
  }
}

export async function saveSeenTip(uid: string, trigger: TooltipTrigger): Promise<void> {
  try {
    await AsyncStorage.setItem(`${keyPrefix(uid)}${trigger}`, '1');
  } catch {
    /* best-effort */
  }
}
