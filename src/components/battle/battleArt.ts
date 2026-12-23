// src/components/battle/battleArt.ts
// Banner art for the Battle tab, cropped from Brad's own card art (Emerald
// Crown set) and bundled so the screen never waits on a download.

/* eslint-disable @typescript-eslint/no-require-imports */
export const BATTLE_ART = {
  solo: require('../../../assets/battle/solo.webp'), // Lord Commander
  campaign: require('../../../assets/battle/campaign.webp'), // Rallying Cry
  battleMode: require('../../../assets/battle/battle-mode.webp'), // Dread Knight
  events: require('../../../assets/battle/events.webp'), // Inferno Drake
  tutorial: require('../../../assets/battle/tutorial.webp'), // Banner Knight
} as const;
/* eslint-enable @typescript-eslint/no-require-imports */

export type BattleArtKey = keyof typeof BATTLE_ART;
