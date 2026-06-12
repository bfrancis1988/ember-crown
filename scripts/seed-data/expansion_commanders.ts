// scripts/seed-data/expansion_commanders.ts
//
// Release 1.3.0 — 12 imported commanders (2 per faction), granted as player
// level-up rewards (Phase 4 rewards track; see questDefinitions-style table).
// They use the existing lane-templated passive/active system (passiveForLane /
// activeForLane in seed-firestore.ts) — NO unique abilities. Names + art are
// imported from the Emerald Crown roster; none collide with Ember's existing
// 18 commanders or any card name.
//
// Lanes are chosen so each faction gains a second commander in two of its three
// lanes (the base set has exactly one commander per lane), creating overlap.
//
// Used by scripts/seed-firestore.ts.

export type ExpansionCommander = {
  commander_id: string;
  name: string; // must equal the Emerald commander name (bare, no " (Commander)")
  faction: string; // bare faction name; seed-firestore normalizes
  lane: 'Melee' | 'Ranged' | 'Siege';
};

export const EXPANSION_COMMANDERS: ExpansionCommander[] = [
  // ===== Vanguard Kingdoms =====
  { commander_id: 'CMD-VAN-04', name: 'Cavalier Reyna, the Charger', faction: 'Vanguard Kingdoms', lane: 'Melee' },
  { commander_id: 'CMD-VAN-05', name: 'Father Tobias, the Lightbringer', faction: 'Vanguard Kingdoms', lane: 'Ranged' },
  // ===== Iron Pact =====
  { commander_id: 'CMD-IRO-04', name: 'Grand Engineer Marcus, the Mechanist', faction: 'Iron Pact', lane: 'Siege' },
  { commander_id: 'CMD-IRO-05', name: 'Stoneward Hilda, the Steadfast', faction: 'Iron Pact', lane: 'Melee' },
  // ===== Arborea Kingdom =====
  { commander_id: 'CMD-ARB-04', name: 'Star-Caller Naelyth, the Cosmos-Touched', faction: 'Arborea Kingdom', lane: 'Ranged' },
  { commander_id: 'CMD-ARB-05', name: 'Grove-Warden Thandros, the Heart-Oak', faction: 'Arborea Kingdom', lane: 'Melee' },
  // ===== Ashen Swarm =====
  { commander_id: 'CMD-ASH-04', name: 'Lich-Empress Yveltal, the Soul-Drinker', faction: 'Ashen Swarm', lane: 'Ranged' },
  { commander_id: 'CMD-ASH-05', name: 'Swarm-Queen Vexa, the Brood-Mother', faction: 'Ashen Swarm', lane: 'Siege' },
  // ===== Obsidian Empire =====
  { commander_id: 'CMD-OBS-04', name: 'Drakelord Vyserix, the Wing-Tyrant', faction: 'Obsidian Empire', lane: 'Siege' },
  { commander_id: 'CMD-OBS-05', name: 'Shadow-Priestess Nyx, the Unseen', faction: 'Obsidian Empire', lane: 'Ranged' },
  // ===== Feral Hollow =====
  { commander_id: 'CMD-FER-04', name: 'Alpha Volgath, the Bone-Eater', faction: 'Feral Hollow', lane: 'Melee' },
  { commander_id: 'CMD-FER-05', name: 'Curse-Singer Ophelia, the Wraith-Touched', faction: 'Feral Hollow', lane: 'Ranged' },
];
