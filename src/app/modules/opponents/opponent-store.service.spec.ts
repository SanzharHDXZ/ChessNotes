import { AuthService } from '../../account/auth.service';
import { CloudDb, OpponentStore, OpponentSummary, packGames } from './opponent-store.service';
import { OpponentGame } from './pgn-import';

const game = (firstMove: string, date?: string): OpponentGame =>
  ({ side: 'white', game: { white: 'Aidos', black: 'Dana', result: '1-0', date, moves: [firstMove] } });

/** A database kept in memory, one per test. */
function memoryDb(): CloudDb {
  const opponents = new Map<string, OpponentSummary>();
  const batches = new Map<string, string[]>();
  const of = (accountId: string) => [...opponents].filter(([key]) => key.startsWith(`${accountId}/`)).map(([, o]) => ({ ...o }));
  return {
    opponents: async accountId => of(accountId),
    batches: async (accountId, id) => [...(batches.get(`${accountId}/${id}`) ?? [])],
    add: async (accountId, opponent, batch, count) => {
      const key = `${accountId}/${opponent.id}`;
      opponents.set(key, { ...opponent, games: (opponents.get(key)?.games ?? 0) + count, updated: 1 });
      if (batch) batches.set(key, [...(batches.get(key) ?? []), batch]);
    },
    remove: async (accountId, id) => {
      opponents.delete(`${accountId}/${id}`);
      batches.delete(`${accountId}/${id}`);
    }
  };
}

const storeFor = (db: CloudDb, id: string | null) =>
  new OpponentStore({ account: () => id && { id, name: id } } as unknown as AuthService, async () => db);

describe('OpponentStore', () => {
  let db: CloudDb;
  let store: OpponentStore;

  beforeEach(() => {
    db = memoryDb();
    store = storeFor(db, 'me');
  });

  it('shows the same games on another device, newest first', async () => {
    const { opponent } = await store.save('Aidos', ['aidos'], [game('e4', '2025.01.01'), game('d4', '2026.01.01')]);
    const elsewhere = storeFor(db, 'me');
    expect((await elsewhere.list()).map(o => [o.name, o.games])).toEqual([['Aidos', 2]]);
    expect((await elsewhere.games(opponent.id)).map(g => [g.moves[0], g.opponentSide])).toEqual([['d4', 'white'], ['e4', 'white']]);
  });

  it('keeps accounts apart and needs one', async () => {
    await store.save('Aidos', [], [game('e4')]);
    expect(await storeFor(db, 'other').list()).toEqual([]);
    await expectAsync(storeFor(db, null).list()).toBeRejectedWithError(/signed in/);
  });

  it('adds only new games to an opponent with the same name', async () => {
    const { opponent } = await store.save('Aidos K', ['aidos k'], [game('e4')]);
    await store.games(opponent.id);
    const result = await store.save('k, aidos', ['a. k'], [game('e4'), game('c4'), game('c4')]);
    expect([result.added, result.alreadySaved]).toEqual([1, 2]);
    expect((await store.list()).map(o => [o.name, o.games, o.aliases])).toEqual([['Aidos K', 2, ['aidos k', 'a. k']]]);
    expect(await store.games(opponent.id)).toHaveSize(2);
  });

  it('deletes only the chosen opponent', async () => {
    const { opponent } = await store.save('Aidos', [], [game('e4')]);
    await store.save('Dana', [], [game('e4')]);
    await store.games(opponent.id);
    await store.remove(opponent.id);
    expect((await store.list()).map(o => o.name)).toEqual(['Dana']);
    expect(await store.games(opponent.id)).toEqual([]);
  });

  it('splits games by size in bytes without losing any', () => {
    const games = Array.from({ length: 50 }, (_, i) => ({ ...game('e4', `игра ${i}`).game, opponentSide: 'white' as const }));
    const batches = packGames(games, 1000);
    expect(batches.length).toBeGreaterThan(1);
    expect(batches.every(({ json }) => new TextEncoder().encode(json).length <= 1000)).toBeTrue();
    expect(batches.flatMap(({ json }) => JSON.parse(json))).toEqual(JSON.parse(JSON.stringify(games)));
    expect(batches.reduce((total, { count }) => total + count, 0)).toBe(50);
  });
});
