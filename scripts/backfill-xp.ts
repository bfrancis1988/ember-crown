// scripts/backfill-xp.ts
//
// Release 1.3.0 one-time migration: grant retroactive XP to existing players so
// nobody restarts at level 1. total_xp is derived from the existing lifetime
// counters: wins*XP_PER_WIN + losses*XP_PER_LOSS (losses = total_matches -
// total_wins). Idempotent via the `xp_migrated` flag — safe to re-run.
//
// retroactiveXp() is imported from the client mirror (src/lib/leveling.ts) so
// the migration uses the exact same XP constants the live game uses.
//
// Deploy order: run AFTER deploying the 1.3.0 Cloud Functions (so the live
// increment path is active), ideally during a quiet window. Players with no
// player_stats doc yet (never finished a non-tutorial match) correctly start at
// level 1 and need no migration.
//   npx tsx scripts/backfill-xp.ts
//
// Prereqs: .secrets/service-account.json (gitignored).

import * as path from 'path';
import * as fs from 'fs';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { retroactiveXp } from '../src/lib/leveling';

const SERVICE_ACCOUNT_PATH = path.resolve(
  process.cwd(),
  '.secrets/service-account.json'
);

if (!fs.existsSync(SERVICE_ACCOUNT_PATH)) {
  console.error(`✗ Service account key not found at ${SERVICE_ACCOUNT_PATH}`);
  process.exit(1);
}

const serviceAccount = JSON.parse(fs.readFileSync(SERVICE_ACCOUNT_PATH, 'utf-8'));
initializeApp({ credential: cert(serviceAccount) });
const db = getFirestore();

async function main() {
  console.log('→ Reading player_stats...');
  const snap = await db.collection('player_stats').get();
  console.log(`  ${snap.size} player(s) found`);

  let batch = db.batch();
  let pending = 0;
  let migrated = 0;
  let skipped = 0;

  for (const doc of snap.docs) {
    const data = doc.data();
    if (data.xp_migrated === true) {
      skipped++;
      continue;
    }
    const xp = retroactiveXp(data.total_matches ?? 0, data.total_wins ?? 0);
    // total_xp is overwritten (not incremented) with the cumulative retro value,
    // which already accounts for every counted match — correct even if a match
    // landed between functions deploy and this run.
    batch.update(doc.ref, { total_xp: xp, xp_migrated: true });
    migrated++;
    pending++;
    if (pending >= 450) {
      await batch.commit();
      batch = db.batch();
      pending = 0;
    }
  }

  if (pending > 0) await batch.commit();

  console.log(
    `✓ XP migration complete. ${migrated} player(s) granted retroactive XP; ` +
      `${skipped} already migrated (skipped).`
  );
}

main().catch((err) => {
  console.error('\n✗ XP migration failed:', err.message);
  console.error(err);
  process.exit(1);
});
