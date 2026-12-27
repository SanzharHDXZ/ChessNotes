import { Chess } from 'chess.js';
import { MaiaService } from './maia.service';

/** These run the real model, because a wrong board encoding still returns plausible numbers. */
describe('MaiaService', () => {
  const maia = new MaiaService();
  const after = (moves: string) => {
    const chess = new Chess();
    moves.split(' ').forEach(san => chess.move(san));
    return chess;
  };
  const best = async (chess: Chess, rating = 1500) =>
    [...await maia.predict(chess, rating)].sort((a, b) => b[1] - a[1])[0][0];

  beforeAll(() => maia.load(), 30_000);

  it('finds a mate in one', async () => {
    expect(await best(after('e4 e5 Bc4 Nc6 Qh5 Nf6'))).toBe('Qxf7#');
  });

  it('answers differently at different ratings', async () => {
    expect(await best(after('e4'), 1500)).toBe('e5');
    expect(await best(after('e4'), 2400)).toBe('c5');
  });

  it('gives mirrored positions the same chances for both colors', async () => {
    const white = await maia.predict(new Chess('8/P6k/8/8/8/8/7K/8 w - - 0 1'), 1500);
    const black = await maia.predict(new Chess('8/7k/8/8/8/8/p6K/8 b - - 0 1'), 1500);
    expect(white.get('a8=Q')).toBeGreaterThan(0.8);
    expect(black.get('a1=Q')).toBeCloseTo(white.get('a8=Q')!, 4);
  });

  it('shares the chances among legal moves only', async () => {
    const chances = await maia.predict(new Chess(), 1500);
    expect(chances.size).toBe(20);
    expect([...chances.values()].reduce((sum, chance) => sum + chance, 0)).toBeCloseTo(1, 6);
  });

  it('reports a failed download and can try again', async () => {
    const other = new MaiaService();
    spyOn(globalThis.caches, 'open').and.rejectWith(new Error('blocked'));
    const fetchSpy = spyOn(globalThis, 'fetch').and.resolveTo(new Response('<!doctype html>'));
    await expectAsync(other.load()).toBeRejectedWithError(/incomplete/);
    fetchSpy.and.callThrough();
    await expectAsync(other.load()).toBeResolved();
  }, 30_000);
});
