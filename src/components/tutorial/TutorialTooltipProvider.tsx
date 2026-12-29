// React Context that gates tutorial tooltip showings.
// Lives outside the match board so any nested screen can call showTooltip().
// Each trigger is shown at most once per provider lifetime. Tips the player has
// dismissed are also saved on the device per account (tutorialTipStorage), so
// they don't repeat after an app restart.

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { loadSeenTips, saveSeenTip } from './tutorialTipStorage';

export type TooltipTrigger =
  | 'match_start'
  | 'optimal_lane_select'
  | 'first_card_played'
  | 'first_optimal_lane_bonus'
  | 'first_round_ended'
  | 'commander_activate_hint'
  | 'enemy_passed'
  | 'spell_select';

type TutorialTooltipContextType = {
  showTooltip: (trigger: TooltipTrigger) => void;
  dismissTooltip: () => void;
  activeTrigger: TooltipTrigger | null;
  shownTriggers: Set<TooltipTrigger>;
};

const TutorialTooltipContext = createContext<TutorialTooltipContextType | null>(null);

export function TutorialTooltipProvider({ children }: { children: ReactNode }) {
  const [activeTrigger, setActiveTrigger] = useState<TooltipTrigger | null>(null);
  // Mutated in-place; identity stable across renders. We don't need a re-render
  // from adds — only the activeTrigger setter triggers UI updates.
  const [shownTriggers] = useState<Set<TooltipTrigger>>(() => new Set());

  // The account whose saved tips are loaded. Until it matches, showTooltip does
  // nothing; when it does, showTooltip changes identity, which re-runs the
  // match screen's trigger effects, so a tip that was due is still shown.
  const uid = useAuth().user?.uid ?? null;
  const [loadedUid, setLoadedUid] = useState<string | null>(null);
  const tipsReady = uid !== null && loadedUid === uid;

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    void loadSeenTips(uid).then((seen) => {
      if (cancelled) return;
      for (const trigger of seen) shownTriggers.add(trigger);
      setLoadedUid(uid);
    });
    return () => {
      cancelled = true;
    };
  }, [uid, shownTriggers]);

  const showTooltip = useCallback(
    (trigger: TooltipTrigger) => {
      if (!tipsReady) return;
      if (shownTriggers.has(trigger)) return;
      shownTriggers.add(trigger);
      setActiveTrigger(trigger);
    },
    [shownTriggers, tipsReady],
  );

  const dismissTooltip = useCallback(() => {
    // Saved on dismiss, not on show: a tip cut off by a closed app, or replaced
    // by another tip before it was read, can still appear next time.
    if (uid && activeTrigger) void saveSeenTip(uid, activeTrigger);
    setActiveTrigger(null);
  }, [uid, activeTrigger]);

  return (
    <TutorialTooltipContext.Provider
      value={{ showTooltip, dismissTooltip, activeTrigger, shownTriggers }}
    >
      {children}
    </TutorialTooltipContext.Provider>
  );
}

export function useTutorialTooltips() {
  const ctx = useContext(TutorialTooltipContext);
  if (!ctx) {
    throw new Error('useTutorialTooltips must be inside TutorialTooltipProvider');
  }
  return ctx;
}
