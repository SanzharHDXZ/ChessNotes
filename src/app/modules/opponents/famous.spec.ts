import { Chess } from 'chess.js';
import { OpponentBot } from './bot';
import { FAMOUS_PLAYERS, FamousMoves, readMoveTable } from './famous';
import { positionKey } from './openings';

describe('Famous players', () => {
  it('reads how often each move was played', () => {
    const start = positionKey(new Chess());
    const table = readMoveTable(`${start}|e4 12 O-O-O 1\n8/8/8/8/8/8/8/K1k5 b -|Kc2 2\n`);
    expect(table.size).toBe(2);
    expect([...table.get(start)!]).toEqual([['e4', 12], ['O-O-O', 1]]);
  });

  it('gives an error when a file is missing', async () => {
    spyOn(window, 'fetch').and.resolveTo(new Response('', { status: 404 }));
    await expectAsync(new FamousMoves().load('nobody')).toBeRejected();
  });

  it('lists every player once', () => {
    expect(new Set(FAMOUS_PLAYERS.map(({ id }) => id)).size).toBe(FAMOUS_PLAYERS.length);
  });

  for (const { id, games } of FAMOUS_PLAYERS) {
    it(`has only legal moves for ${id}, starting from the first one`, async () => {
      const table = await new FamousMoves().load(id);
      expect(table.size).toBeGreaterThan(games * 0.5);
      const positions = [...table];
      // A sample keeps the test fast; the file is sorted, so it covers all kinds of positions.
      for (let i = 0; i < positions.length; i += 40) {
        const [position, counts] = positions[i];
        const legal = new Chess(`${position} - 0 1`).moves();
        for (const [san, count] of counts) {
          // Whether en passant is possible is not part of a saved position.
          if (!/^[a-h]x[a-h][36]/.test(san)) expect(legal).withContext(position).toContain(san);
          expect(count).toBeGreaterThan(0);
        }
      }
      const bot = new OpponentBot(table, async chess => new Map(chess.moves().map(san => [san, 1 / chess.moves().length])), () => 0.5);
      const first = await bot.choose(new Chess().fen());
      expect(first.played).toBeGreaterThan(0);
      // They had White in about half of the games.
      expect(first.seen).toBeGreaterThan(games * 0.4);
      expect(first.seen).toBeLessThan(games * 0.6);
    });
  }
});
