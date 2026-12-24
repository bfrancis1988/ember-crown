import * as fs from 'fs';
import * as path from 'path';
import { deletePlayerData, PLAYER_COLLECTIONS } from '../../profile/deletePlayerData';

function fakeDb(matchCount: number) {
  const calls: string[] = [];
  const batchSizes: number[] = [];
  const statuses: string[] = [];
  const wheres: unknown[][] = [];
  const docs = Array.from({ length: matchCount }, (_, i) => ({ ref: `m${i}` }));
  const db = {
    collection: (name: string) => ({
      doc: (id: string) => `${name}/${id}`,
      where: (...args: unknown[]) => {
        wheres.push([name, ...args]);
        return { get: async () => ({ docs, size: docs.length }) };
      },
    }),
    batch: () => {
      let ops = 0;
      return {
        update: (_ref: string, data: { status: string }) => {
          ops++;
          statuses.push(data.status);
        },
        commit: async () => {
          batchSizes.push(ops);
        },
      };
    },
    recursiveDelete: async (ref: string) => {
      calls.push(ref);
    },
  };
  return { db: db as unknown as FirebaseFirestore.Firestore, calls, batchSizes, statuses, wheres };
}

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.name === '__tests__') return [];
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return sourceFiles(full);
    return e.name.endsWith('.ts') ? [full] : [];
  });
}

test('deletes this player from every collection, profile last', async () => {
  const f = fakeDb(0);
  await deletePlayerData(f.db, 'u1');
  expect(f.calls).toEqual(PLAYER_COLLECTIONS.map((c) => `${c}/u1`));
  expect(f.calls[f.calls.length - 1]).toBe('player_profiles/u1');
});

test('covers match history, stats, quests and events', () => {
  expect(PLAYER_COLLECTIONS).toEqual(
    expect.arrayContaining(['player_match_history', 'player_stats', 'quest_progress', 'event_progress']),
  );
});

test("cancels only this player's matches, in batches under the 500 limit", async () => {
  const f = fakeDb(950);
  const result = await deletePlayerData(f.db, 'u1');
  expect(f.wheres).toEqual([['match_sessions', 'player_a_id', '==', 'u1']]);
  expect(f.batchSizes).toEqual([400, 400, 150]);
  expect(new Set(f.statuses)).toEqual(new Set(['cancelled']));
  expect(result.matches_cancelled).toBe(950);
});

test('every per-player collection used by the server is on the list', () => {
  const used = new Set<string>();
  for (const file of sourceFiles(path.join(__dirname, '../..'))) {
    const text = fs.readFileSync(file, 'utf8');
    for (const m of text.matchAll(/['"`](player_[a-z_]+|[a-z]+_progress)['"`/]/g)) {
      const quoted = text.slice(0, m.index).trimEnd();
      if (quoted.endsWith('collection(')) used.add(m[1]);
    }
  }
  expect(used.size).toBeGreaterThan(5);
  expect([...used].filter((c) => !(PLAYER_COLLECTIONS as readonly string[]).includes(c))).toEqual([]);
});
