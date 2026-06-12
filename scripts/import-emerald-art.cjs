// scripts/import-emerald-art.cjs
//
// Release 1.3.0 — one-time, reproducible art import. Copies the 12 imported
// commander portraits and 6 ascended-boss CARD portraits from the Emerald
// Crown project (READ-ONLY source) into Ember Crown's gitignored assets/
// folders, normalized to Ember's source spec (1125x2000 PNG). The existing
// scripts/upload-assets.ts then converts these to WebP and pushes them to
// Firebase Storage at deploy time (cards 400x600 q80, commanders 500x500 q80).
//
// This script NEVER writes into the emerald-crown directory (read-only source).
// Re-runnable / idempotent (overwrites the Ember destinations).
//
// Run: node scripts/import-emerald-art.cjs

const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const EMERALD = 'C:/Dev/Projects/emerald-crown';
const EMBER = path.join(__dirname, '..'); // C:/Dev/Projects/ember-crown

// Ember's assets/ source spec.
const SRC_W = 1125, SRC_H = 2000;
// Storage WebP targets (mirrors upload-assets.ts) — used ONLY to estimate the
// eventual Firebase Storage footprint here; nothing is uploaded by this script.
const CARD_WEBP = { w: 400, h: 600 };
const CMD_WEBP = { w: 500, h: 500 };

// 12 commanders: Emerald portrait -> Ember assets/commanders/<faction>/<file>.
const COMMANDERS = [
  ['Vanguard Kingdoms', 'Cavalier Reyna, the Charger (Commander).png'],
  ['Vanguard Kingdoms', 'Father Tobias, the Lightbringer (Commander).png'],
  ['Iron Pact', 'Grand Engineer Marcus, the Mechanist (Commander).png'],
  ['Iron Pact', 'Stoneward Hilda, the Steadfast (Commander).png'],
  ['Arborea Kingdom', 'Star-Caller Naelyth, the Cosmos-Touched (Commander).png'],
  ['Arborea Kingdom', 'Grove-Warden Thandros, the Heart-Oak (Commander).png'],
  ['Ashen Swarm', 'Lich-Empress Yveltal, the Soul-Drinker (Commander).png'],
  ['Ashen Swarm', 'Swarm-Queen Vexa, the Brood-Mother (Commander).png'],
  ['Obsidian Empire', 'Drakelord Vyserix, the Wing-Tyrant (Commander).png'],
  ['Obsidian Empire', 'Shadow-Priestess Nyx, the Unseen (Commander).png'],
  ['Feral Hollow', 'Alpha Volgath, the Bone-Eater (Commander).png'],
  ['Feral Hollow', 'Curse-Singer Ophelia, the Wraith-Touched (Commander).png'],
];

// 6 ascended-boss CARD portraits. dest filename MUST equal the card_name so
// upload-assets.ts can match it to its card_library doc.
const BOSS_CARDS = [
  { faction: 'Vanguard Kingdoms', src: path.join(EMERALD, 'assets/commanders/Vanguard Kingdoms/Bosses/Marshal Aldric, the Iron Saint (Boss).png'), destName: 'Aldric Ascendant, Saint of the Last Bastion.png' },
  { faction: 'Iron Pact', src: path.join(EMERALD, 'assets/commanders/Iron Pact/Bosses/Forgemaster Brunhild (Boss).png'), destName: 'Brunhild, the Worldforge.png' },
  { faction: 'Feral Hollow', src: path.join(EMERALD, 'assets/commanders/Feral Hollow/Bosses/Mother Vasha, the Crone of Ten Names (Boss).png'), destName: 'Vasha, the Eleventh Name.png' },
  { faction: 'Arborea Kingdom', src: path.join(EMERALD, 'assets/commanders/Arborea Kingdom/Bosses/Queen Sylvara, the Greenmother (Boss).png'), destName: 'Sylvara, the Wildheart Throne.png' },
  // No dedicated Emerald boss art — reuse the base legendary CARD art (the same
  // hero) from Emerald's read-only card set (flagged: "art upgrade: Vexarion +
  // Khazgoth boss portraits"). Hot-swappable from Storage later, no app release.
  { faction: 'Obsidian Empire', src: path.join(EMERALD, 'assets/cards/Obsidian Empire/Vexarion, the Black Tyrant.png'), destName: 'Vexarion Unbound, Tyrant Eternal.png', reused: true },
  { faction: 'Ashen Swarm', src: path.join(EMERALD, 'assets/cards/Ashen Swarm/Khazgoth, the Hive King.png'), destName: 'Khazgoth, the Endless Swarm.png', reused: true },
];

// 4 imported unit CARDS. Ember's art folder uses different filenames for two of
// these (Shield-Maiden / Ghoul Scavenger), so pull all four from Emerald to be
// safe. dest filename MUST equal the card_name.
const UNIT_CARDS = [
  ['Iron Pact', 'Mechanic.png'],
  ['Iron Pact', 'Shieldwarden.png'],
  ['Feral Hollow', 'Looter Ghoul.png'],
  ['Feral Hollow', 'Necromancer.png'],
];

function guardEmerald(p) {
  const norm = path.resolve(p).replace(/\\/g, '/').toLowerCase();
  if (norm.includes('/emerald-crown/')) {
    throw new Error(`Refusing to WRITE inside emerald-crown (read-only): ${p}`);
  }
}

async function processOne(srcPath, destPath, webp, label) {
  if (!fs.existsSync(srcPath)) {
    console.log(`  x MISSING SOURCE: ${label}\n        ${srcPath}`);
    return { ok: false, webpBytes: 0 };
  }
  guardEmerald(destPath);
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  const pngBuf = await sharp(srcPath)
    .resize(SRC_W, SRC_H, { fit: 'cover', position: 'center' })
    .png()
    .toBuffer();
  fs.writeFileSync(destPath, pngBuf);
  const webpBuf = await sharp(srcPath)
    .resize(webp.w, webp.h, { fit: 'cover', position: 'center' })
    .webp({ quality: 80 })
    .toBuffer();
  console.log(`  ok ${label}  [src->png ${(pngBuf.length / 1024).toFixed(0)}KB | webp ${(webpBuf.length / 1024).toFixed(1)}KB]`);
  return { ok: true, webpBytes: webpBuf.length };
}

(async () => {
  console.log('=== Release 1.3.0 art import (Emerald -> Ember; source is READ-ONLY) ===\n');
  let ok = 0, miss = 0, totalWebp = 0;

  console.log('Commanders (12) -> assets/commanders/<faction>/');
  for (const [faction, file] of COMMANDERS) {
    const src = path.join(EMERALD, 'assets/commanders', faction, file);
    const dest = path.join(EMBER, 'assets/commanders', faction, file);
    const r = await processOne(src, dest, CMD_WEBP, `${faction}/${file}`);
    if (r.ok) ok++; else miss++;
    totalWebp += r.webpBytes;
  }

  console.log('\nAscended boss CARDS (6) -> assets/cards/<faction>/');
  for (const b of BOSS_CARDS) {
    const dest = path.join(EMBER, 'assets/cards', b.faction, b.destName);
    const tag = b.reused ? '  (REUSED base card art - art-upgrade backlog)' : '';
    const r = await processOne(b.src, dest, CARD_WEBP, `${b.faction}/${b.destName}${tag}`);
    if (r.ok) ok++; else miss++;
    totalWebp += r.webpBytes;
  }

  console.log('\nImported unit CARDS (4) -> assets/cards/<faction>/');
  for (const [faction, file] of UNIT_CARDS) {
    const src = path.join(EMERALD, 'assets/cards', faction, file);
    const dest = path.join(EMBER, 'assets/cards', faction, file);
    const r = await processOne(src, dest, CARD_WEBP, `${faction}/${file}`);
    if (r.ok) ok++; else miss++;
    totalWebp += r.webpBytes;
  }

  console.log('\n=== Summary ===');
  console.log(`Imported: ${ok} / 22    Missing sources: ${miss}`);
  console.log(`Estimated NEW Firebase Storage footprint (WebP): ${(totalWebp / 1024 / 1024).toFixed(2)} MB`);
  console.log('App binary (AAB/IPA) size impact: 0 MB - card/commander art is served from Storage, never bundled.');
  if (miss > 0) console.log('\n!! Some sources missing - see "x" lines above.');
})().catch((e) => { console.error(e); process.exit(1); });
