// Client copy of SEASON_TRACK and SEASON_WEEKS from
// functions/src/events/eventDefinitions.ts, for display only: the server pays
// the rewards. A test in functions/src/__tests__/events checks they match.

export const SEASON_WEEKS = 4;

export const SEASON_TRACK = [
  { marks: 60, reward: { coins: 150, shards: 0, keys: 0 } },
  { marks: 160, reward: { coins: 0, shards: 2, keys: 0 } },
  { marks: 300, reward: { coins: 250, shards: 0, keys: 0 } },
  { marks: 500, reward: { coins: 0, shards: 2, keys: 0 } },
  { marks: 750, reward: { coins: 300, shards: 3, keys: 1 } },
];
