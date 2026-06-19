// src/lib/colors.ts
// Small color utilities shared across the dark-fantasy panel styling (1.3.2).
// withAlpha turns a 6-digit hex accent into an rgba() string so borders, inner
// highlight rings, and tints can reuse the SAME source-of-truth accent colors
// (faction / rarity / tier) at varying opacities — no parallel palettes.

/**
 * Convert a `#rrggbb` hex string to `rgba(r, g, b, a)`.
 * Returns the input unchanged if it isn't a 6-digit hex (defensive — callers
 * pass colors straight from FACTIONS / RARITY_CRYSTAL_COLORS / TIER_COLORS,
 * all of which are 6-digit, but a future palette entry might not be).
 */
export function withAlpha(hex: string, alpha: number): string {
  const match = /^#?([0-9a-fA-F]{6})$/.exec(hex.trim());
  if (!match) return hex;
  const int = parseInt(match[1], 16);
  const r = (int >> 16) & 0xff;
  const g = (int >> 8) & 0xff;
  const b = int & 0xff;
  const a = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}
