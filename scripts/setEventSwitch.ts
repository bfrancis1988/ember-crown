// Release 1.4.0 — The event switch. Writes config/live, which every player's
// event state reads. No app update needed. Run from the repo root with the
// same service account the seed scripts use:
//
//   npx tsx scripts/setEventSwitch.ts --status
//   npx tsx scripts/setEventSwitch.ts --on                 (daily + weekly loops)
//   npx tsx scripts/setEventSwitch.ts --off
//   npx tsx scripts/setEventSwitch.ts --daily on --weekly off
//   npx tsx scripts/setEventSwitch.ts --special frostfall  (or --special none)
//
// Holiday ids are in functions/src/events/eventDefinitions.ts (SPECIAL_EVENTS).

import * as fs from 'fs';
import * as path from 'path';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { SPECIAL_EVENTS } from '../functions/src/events/eventDefinitions';

const SERVICE_ACCOUNT_PATH = path.resolve(process.cwd(), '.secrets/service-account.json');
if (!fs.existsSync(SERVICE_ACCOUNT_PATH)) {
  console.error(`✗ Service account key not found at ${SERVICE_ACCOUNT_PATH}`);
  process.exit(1);
}
initializeApp({ credential: cert(JSON.parse(fs.readFileSync(SERVICE_ACCOUNT_PATH, 'utf-8'))) });
const db = getFirestore();

function argValue(flag: string): string | undefined {
  const i = process.argv.indexOf(flag);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

function onOff(value: string | undefined, flag: string): boolean | undefined {
  if (value === undefined) return undefined;
  if (value === 'on') return true;
  if (value === 'off') return false;
  console.error(`✗ ${flag} takes "on" or "off"`);
  process.exit(1);
}

async function main(): Promise<void> {
  const ref = db.collection('config').doc('live');
  const update: Record<string, unknown> = {};

  if (process.argv.includes('--on')) {
    update.daily_loop = true;
    update.weekly_loop = true;
  }
  if (process.argv.includes('--off')) {
    update.daily_loop = false;
    update.weekly_loop = false;
  }
  const daily = onOff(argValue('--daily'), '--daily');
  const weekly = onOff(argValue('--weekly'), '--weekly');
  if (daily !== undefined) update.daily_loop = daily;
  if (weekly !== undefined) update.weekly_loop = weekly;

  const special = argValue('--special');
  if (special !== undefined) {
    if (special === 'none') {
      update.special_event_id = null;
    } else if (SPECIAL_EVENTS.some((s) => s.special_id === special)) {
      update.special_event_id = special;
    } else {
      console.error(`✗ Unknown holiday "${special}". Known: ${SPECIAL_EVENTS.map((s) => s.special_id).join(', ')}`);
      process.exit(1);
    }
  }

  if (Object.keys(update).length > 0) {
    update.updated_at = FieldValue.serverTimestamp();
    await ref.set(update, { merge: true });
  }
  const now = (await ref.get()).data() ?? {};
  console.log('config/live:', {
    daily_loop: now.daily_loop === true,
    weekly_loop: now.weekly_loop === true,
    special_event_id: now.special_event_id ?? null,
  });
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
