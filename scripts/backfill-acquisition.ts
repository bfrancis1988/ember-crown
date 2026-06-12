// scripts/backfill-acquisition.ts
//
// Release 1.3.0 migration: add `acquisition: 'summon'` to every existing
// card_library doc that doesn't already have the field. This is an UPDATE (not
// a rewrite) — image_url and every other field are left untouched. Idempotent:
// docs that already carry `acquisition` (e.g. the 6 rank_unlock boss
// legendaries from --new-only) are skipped.
//
// Deploy order: run AFTER `seed-firestore.ts --new-only`, before/alongside
// upload-assets.ts. Safe to re-run.
//   npx tsx scripts/backfill-acquisition.ts
//
// Prereqs: .secrets/service-account.json (gitignored).

import * as path from 'path';
import * as fs from 'fs';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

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
  console.log('→ Reading card_library...');
  const snap = await db.collection('card_library').get();
  console.log(`  ${snap.size} docs found`);

  let batch = db.batch();
  let pending = 0;
  let updated = 0;
  let alreadySet = 0;

  for (const doc of snap.docs) {
    const data = doc.data();
    if (data.acquisition === undefined || data.acquisition === null) {
      // Single-field update — never rewrites image_url or any other field.
      batch.update(doc.ref, { acquisition: 'summon' });
      updated++;
      pending++;
      // Firestore batches cap at 500 ops; guard even though 144 < 500.
      if (pending >= 450) {
        await batch.commit();
        batch = db.batch();
        pending = 0;
      }
    } else {
      alreadySet++;
    }
  }

  if (pending > 0) await batch.commit();

  console.log(
    `✓ Backfill complete. ${updated} doc(s) set acquisition:'summon'; ` +
      `${alreadySet} already had the field (skipped).`
  );
}

main().catch((err) => {
  console.error('\n✗ Backfill failed:', err.message);
  console.error(err);
  process.exit(1);
});
