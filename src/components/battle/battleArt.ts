// src/components/battle/battleArt.ts
// Banner art for the Battle tab, cropped from Brad's own card art (Emerald
// Crown set) and bundled so the screen never waits on a download.

import type { FactionId } from '../../lib/factions';

/* eslint-disable @typescript-eslint/no-require-imports */
export const BATTLE_ART = {
  solo: require('../../../assets/battle/solo.webp'), // Lord Commander
  campaign: require('../../../assets/battle/campaign.webp'), // Rallying Cry
  battleMode: require('../../../assets/battle/battle-mode.webp'), // Dread Knight
  events: require('../../../assets/battle/events.webp'), // Inferno Drake
  tutorial: require('../../../assets/battle/tutorial.webp'), // Banner Knight
  vanguard: require('../../../assets/battle/faction-vanguard.webp'), // Marshal Aldric
  ironPact: require('../../../assets/battle/faction-iron-pact.webp'), // The Mountain King
  arborea: require('../../../assets/battle/faction-arborea.webp'), // Queen Sylvara
  ashenSwarm: require('../../../assets/battle/faction-ashen-swarm.webp'), // Khazgoth
  obsidian: require('../../../assets/battle/faction-obsidian.webp'), // Hellfire Drake
  feralHollow: require('../../../assets/battle/faction-feral-hollow.webp'), // Feral Minotaur
} as const;
/* eslint-enable @typescript-eslint/no-require-imports */

export type BattleArtKey = keyof typeof BATTLE_ART;

export const FACTION_ART: Record<FactionId, BattleArtKey> = {
  'Vanguard Kingdoms': 'vanguard',
  'Iron Pact': 'ironPact',
  'Arborea Kingdom': 'arborea',
  'Ashen Swarm': 'ashenSwarm',
  'Obsidian Empire': 'obsidian',
  'Feral Hollow': 'feralHollow',
};

// The faction colours are dark by design (they fill tiles). Lines and small
// text on near-black need a brighter cousin of the same hue.
export const FACTION_GLOW: Record<FactionId, string> = {
  'Vanguard Kingdoms': '#e0b050',
  'Iron Pact': '#d9773a',
  'Arborea Kingdom': '#6fbf6a',
  'Ashen Swarm': '#a088cc',
  'Obsidian Empire': '#e0604a',
  'Feral Hollow': '#6fae90',
};
