import { LocalOpponents } from './local-opponents.service';
import { OpponentGame } from './pgn-import';

const game = (firstMove: string, date?: string): OpponentGame =>
  ({ side: 'white', game: { white: 'Aidos', black: 'Dana', result: '1-0', date, moves: [firstMove] } });

/** Uses its own database so tests never touch real saved games. */
function openStore(databaseName: string): LocalOpponents {
  const store = new LocalOpponents();
  Object.assign(store, { databaseName });
  return store;
}

describe('LocalOpponents', () => {
  let databaseName: string;
  let store: LocalOpponents;

  beforeEach(() => {
    databaseName = `test-${crypto.randomUUID()}`;
    store = openStore(databaseName);
  });

  afterEach(async () => {
    (await (store as unknown as { open(): Promise<IDBDatabase> }).open()).close();
    indexedDB.deleteDatabase(databaseName);
  });

  it('keeps games after the page is reopened', async () => {
    await store.save('Aidos', ['aidos'], [game('e4', '2025.01.01'), game('d4', '2026.01.01')]);
    const reopened = openStore(databaseName);
    const [opponent] = await reopened.list();
    expect(opponent).toEqual(jasmine.objectContaining({ name: 'Aidos', games: 2, aliases: ['aidos'] }));
    expect((await reopened.games(opponent.id)).map(g => g.moves[0])).toEqual(['d4', 'e4']);
    (await (reopened as unknown as { open(): Promise<IDBDatabase> }).open()).close();
  });

  it('adds only new games to an opponent with the same name', async () => {
    await store.save('Aidos K', ['aidos k'], [game('e4')]);
    const result = await store.save('k, aidos', ['a. k'], [game('e4'), game('c4')]);
    expect([result.added, result.alreadySaved]).toEqual([1, 1]);
    const opponents = await store.list();
    expect(opponents.map(o => [o.name, o.games, o.aliases])).toEqual([['Aidos K', 2, ['aidos k', 'a. k']]]);
  });

  it('deletes only the chosen opponent and their games', async () => {
    const { opponent } = await store.save('Aidos', [], [game('e4')]);
    await store.save('Dana', [], [game('e4')]);
    await store.remove(opponent.id);
    expect((await store.list()).map(o => [o.name, o.games])).toEqual([['Dana', 1]]);
    expect(await store.games(opponent.id)).toEqual([]);
  });

  it('saves hundreds of games', async () => {
    await store.save('Aidos', [], Array.from({ length: 500 }, (_, i) => game('e4', `game ${i}`)));
    expect((await store.list())[0].games).toBe(500);
  });
});
