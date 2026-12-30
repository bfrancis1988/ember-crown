import { recordLeftMatch } from '../../match/recordLeftMatch';
import { nextAdaptiveLevel } from '../../match/aiSkill';

type Doc = Record<string, unknown>;

function fakeDb(session: Doc | null, stats: Doc | null = null) {
  const docs: Record<string, Doc | null> = {
    'match_sessions/m1': session,
    'player_stats/u1': stats,
  };
  const writes: Array<{ path: string; data: Doc }> = [];
  const ref = (path: string) => ({
    path,
    collection: (name: string) => ({ doc: (id: string) => ref(`${path}/${name}/${id}`) }),
  });
  const query = {
    where: () => query,
    get: async () => ({ docs: [], size: 0 }),
    count: () => ({ get: async () => ({ data: () => ({ count: 0 }) }) }),
  };
  const tx = {
    get: async (r: { path: string }) => {
      if (writes.length > 0) throw new Error('read after write');
      const data = docs[r.path] ?? null;
      return { exists: data !== null, data: () => data ?? undefined };
    },
    set: (r: { path: string }, data: Doc) => writes.push({ path: r.path, data }),
    update: (r: { path: string }, data: Doc) => {
      writes.push({ path: r.path, data });
      docs[r.path] = { ...docs[r.path], ...data };
    },
  };
  const db = {
    collection: (name: string) => ({ ...query, doc: (id: string) => ref(`${name}/${id}`) }),
    runTransaction: async (fn: (t: typeof tx) => Promise<unknown>) => {
      writes.length = 0;
      return fn(tx);
    },
  };
  return { db: db as unknown as FirebaseFirestore.Firestore, writes };
}

const match = (over: Doc = {}): Doc => ({
  match_id: 'm1',
  player_a_id: 'u1',
  player_b_id: 'bot',
  status: 'in_progress',
  mode: 'solo',
  current_round: 2,
  player_a_wins: 3,
  player_b_wins: 0,
  player_a_claimed: false,
  ...over,
});

const at = (writes: Array<{ path: string; data: Doc }>, path: string) =>
  writes.filter((w) => w.path === path).map((w) => w.data);

test('records a loss even when the player was ahead, and closes the match', async () => {
  const f = fakeDb(match());
  await expect(recordLeftMatch(f.db, 'u1', 'm1')).resolves.toBe('loss');
  expect(at(f.writes, 'player_match_history/u1/matches/m1')[0]).toMatchObject({ outcome: 'loss' });
  const stats = at(f.writes, 'player_stats/u1')[0];
  expect(stats).toHaveProperty('total_matches');
  expect(stats).toHaveProperty('solo_matches');
  expect(stats).not.toHaveProperty('total_wins');
  expect(at(f.writes, 'match_sessions/m1')[0]).toMatchObject({
    status: 'cancelled',
    player_a_claimed: true,
  });
});

test('pays nothing: no wallet, quest or XP writes', async () => {
  const f = fakeDb(match());
  await recordLeftMatch(f.db, 'u1', 'm1');
  expect(f.writes.map((w) => w.path).sort()).toEqual([
    'match_sessions/m1',
    'player_match_history/u1/matches/m1',
    'player_stats/u1',
  ]);
  expect(at(f.writes, 'player_stats/u1')[0]).not.toHaveProperty('total_xp');
});

test('a second call does not record a second loss', async () => {
  const f = fakeDb(match());
  await recordLeftMatch(f.db, 'u1', 'm1');
  await expect(recordLeftMatch(f.db, 'u1', 'm1')).resolves.toBe('loss');
  expect(f.writes).toEqual([]);
});

test('a finished match keeps its real result', async () => {
  const f = fakeDb(match({ status: 'game_over' }));
  await expect(recordLeftMatch(f.db, 'u1', 'm1')).resolves.toBe('already_over');
  expect(f.writes).toEqual([]);
});

test('the tutorial is never recorded', async () => {
  const f = fakeDb(match({ mode: 'tutorial' }));
  await expect(recordLeftMatch(f.db, 'u1', 'm1')).resolves.toBe('not_recorded');
  expect(f.writes).toEqual([]);
});

test('Battle Mode applies the normal rank loss', async () => {
  const f = fakeDb(match({ mode: 'battle_mode' }), { battle_rank_points: 700 });
  await recordLeftMatch(f.db, 'u1', 'm1');
  expect(at(f.writes, 'player_stats/u1')).toContainEqual(
    expect.objectContaining({ battle_rank_points: 685 }),
  );
});

test('adaptive matches treat it as a loss', async () => {
  const f = fakeDb(match({ ai_adaptive: true, ai_adaptive_level: 0.5 }));
  await recordLeftMatch(f.db, 'u1', 'm1');
  expect(at(f.writes, 'player_profiles/u1')[0]).toEqual({
    ai_adaptive_level: nextAdaptiveLevel(0.5, 'loss'),
  });
});

test("rejects someone else's match and a missing one", async () => {
  const f = fakeDb(match({ player_a_id: 'other' }));
  await expect(recordLeftMatch(f.db, 'u1', 'm1')).rejects.toMatchObject({ code: 'permission-denied' });
  await expect(recordLeftMatch(fakeDb(null).db, 'u1', 'm1')).rejects.toMatchObject({ code: 'not-found' });
});
