// src/components/summon/summonArt.ts
// Dec 2026: Brad's summon door art (Drive: Fantasy card game / Game image /
// Summons images), bundled in assets/summons as 720x1280 WebP.
//   Banners: Common summon = green door, Rare = blue, Premium = gold.
//   Summon sequence: plays over the banner's door, then the door of the
//   rarity you pulled (Common/Uncommon green, Rare blue, Epic purple,
//   Legendary gold).

import type { BannerId, Rarity } from '../../lib/banners';

/* eslint-disable @typescript-eslint/no-require-imports */
export const DOORS = {
  green: require('../../../assets/summons/door-green.webp'),
  blue: require('../../../assets/summons/door-blue.webp'),
  purple: require('../../../assets/summons/door-purple.webp'),
  gold: require('../../../assets/summons/door-gold.webp'),
} as const;
/* eslint-enable @typescript-eslint/no-require-imports */

export type DoorColor = keyof typeof DOORS;

export const BANNER_DOOR: Record<BannerId, DoorColor> = {
  common: 'green',
  rare: 'blue',
  premium: 'gold',
};

export const RARITY_DOOR: Record<Rarity, DoorColor> = {
  Common: 'green',
  Uncommon: 'green',
  Rare: 'blue',
  Epic: 'purple',
  Legendary: 'gold',
};
