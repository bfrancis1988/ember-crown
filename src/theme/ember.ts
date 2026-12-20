// src/theme/ember.ts
// Dec 2026 screen redesign: shared look for Home, Guild Hall, Forge, summons
// and the battle screen (design canvas "Ember Crown battle screen redesign").
// Dark panels over the title art, gold for the player, ember red for the
// opponent, Cinzel for display text.

export const EC = {
  ink: '#f2ede4',
  inkSoft: '#d9ceb8',
  inkMuted: '#b8b1a6',
  inkFaint: '#8f887d',
  gold: '#f0c46a',
  goldSoft: '#f6d78a',
  goldDeep: '#c9a35a',
  goldRim: '#6b5426',
  goldTrim: '#9a7a3a',
  goldBg: '#3a2c12',
  ember: '#e0563a',
  emberSoft: '#ef7a5e',
  emberDeep: '#b8381f',
  emberRim: '#ffb39e',
  green: '#7fd18b',
  panel: 'rgba(14,12,18,0.85)',
  panelSolid: '#15131c',
  panelLine: '#3a3024',
  well: 'rgba(10,8,12,0.8)',
  bar: '#2a2418',
} as const;

// Loaded in app/_layout.tsx with useFonts (@expo-google-fonts/cinzel).
export const FONT = {
  display: 'Cinzel_700Bold',
  displayHeavy: 'Cinzel_800ExtraBold',
} as const;
