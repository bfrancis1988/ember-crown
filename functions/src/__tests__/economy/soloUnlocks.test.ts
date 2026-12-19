// functions/src/__tests__/economy/soloUnlocks.test.ts
//
// Playtest fix (Dec 2026): "Summon failed INTERNAL". summonCard queued the
// solo-unlock profile write and THEN ran quest settlement, which reads
// quest_progress. Firestore rejects a read after a write in the same
// transaction, so any pull that unlocked a faction failed. These tests pin the
// split: prepareSoloUnlocks only reads, applySoloUnlocks only writes.

jest.mock('firebase-admin', () => {
  const doc = (path: string) => ({ path, id: path.split('/').pop() });
  const firestore = () => ({
    collection: (col: string) => ({ doc: (id: string) => doc(`${col}/${id}`) }),
  });
  (firestore as unknown as { FieldValue: unknown }).FieldValue = {
    serverTimestamp: () => 'SERVER_TS',
  };
  return { firestore };
});

import {
  SOLO_UNLOCK_THRESHOLD,
  applySoloUnlocks,
  prepareSoloUnlocks,
} from '../../lib/factionUnlockHelpers';

type Op = { kind: 'read' | 'write'; path: string };

function fakeTx(factionOf: (cardId: string) => string) {
  const ops: Op[] = [];
  const tx = {
    getAll: async (...refs: Array<{ path: string; id: string }>) =>
      refs.map((r) => {
        ops.push({ kind: 'read', path: r.path });
        return { exists: true, data: () => ({ faction: factionOf(r.id) }) };
      }),
    get: async (ref: { path: string }) => {
      if (ops.some((o) => o.kind === 'write')) {
        throw new Error('Firestore transactions require all reads to be executed before all writes.');
      }
      ops.push({ kind: 'read', path: ref.path });
      return { exists: false, data: () => undefined };
    },
    update: (ref: { path: string }) => {
      ops.push({ kind: 'write', path: ref.path });
    },
  };
  return { tx, ops };
}

function inventoryOf(count: number, prefix: string): Map<string, number> {
  const m = new Map<string, number>();
  for (let i = 0; i < count; i++) m.set(`${prefix}${i}`, 1);
  return m;
}

describe('solo unlock prepare/apply split', () => {
  test('prepare finds a new unlock without writing anything', async () => {
    const { tx, ops } = fakeTx(() => 'Arborea Kingdom');
    const result = await prepareSoloUnlocks(
      tx as never,
      'u1',
      { solo_unlocked_factions: ['Vanguard Kingdoms'] },
      inventoryOf(SOLO_UNLOCK_THRESHOLD, 'arb'),
    );
    expect(result.newlyUnlocked).toEqual(['Arborea Kingdom']);
    expect(ops.every((o) => o.kind === 'read')).toBe(true);
  });

  test('a read after prepare still works (the summon order)', async () => {
    const { tx, ops } = fakeTx(() => 'Arborea Kingdom');
    const result = await prepareSoloUnlocks(
      tx as never,
      'u1',
      {},
      inventoryOf(SOLO_UNLOCK_THRESHOLD, 'arb'),
    );
    // quest settlement's read
    await expect(tx.get({ path: 'quest_progress/u1' })).resolves.toBeDefined();
    applySoloUnlocks(tx as never, 'u1', result);
    expect(ops[ops.length - 1]).toEqual({ kind: 'write', path: 'player_profiles/u1' });
  });

  test('apply writes nothing when no faction newly unlocks', async () => {
    const { tx, ops } = fakeTx(() => 'Arborea Kingdom');
    const result = await prepareSoloUnlocks(
      tx as never,
      'u1',
      {},
      inventoryOf(SOLO_UNLOCK_THRESHOLD - 1, 'arb'),
    );
    applySoloUnlocks(tx as never, 'u1', result);
    expect(result.newlyUnlocked).toEqual([]);
    expect(ops.some((o) => o.kind === 'write')).toBe(false);
  });
});
