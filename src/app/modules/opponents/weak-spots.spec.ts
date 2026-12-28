import { Side } from './pgn-import';
import { ProfileGame } from './profile';
import { StockfishService, readInfo, winningChance } from './stockfish.service';
import { drop, findWeakSpots, moveText } from './weak-spots';

const game = (opponentSide: Side, result: string, moves: string, date?: string): ProfileGame & { date?: string } =>
  ({ opponentSide, result, moves: moves.split(' '), date });
const times = <T>(count: number, make: () => T): T[] => Array.from({ length: count }, make);

describe('weak spots', () => {
  const stockfish = new StockfishService();
  const evaluate = (fen: string, nodes: number) => stockfish.evaluate(fen, nodes);

  // Légal's trap: 4… Bg4 and 5… g6 look natural, and 5. Nc3 then wins a pawn with Nxe5.
  const LEGAL = 'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 d3 Nf6';

  it('finds a mistake that was repeated, with the punishment', async () => {
    const { mistakes } = await findWeakSpots([
      game('black', '1-0', LEGAL, '2026.02.01'), game('black', '0-1', LEGAL, '2026.03.01'), game('black', '1-0', 'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 Nf6')
    ], 'black', evaluate);
    const mistake = mistakes.find(({ line }) => line.join(' ') === 'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6')!;
    expect(mistake).toEqual(jasmine.objectContaining({ played: 2, seen: 3, last: '2026.03.01' }));
    expect(mistake.answer[0]).toBe('Nxe5');
    expect(mistake.better).not.toBe('g6');
    expect(mistake.cost).toBeGreaterThanOrEqual(10);
  }, 30_000);

  it('does not call a slip made once, or a sound opening, a mistake', async () => {
    const once = await findWeakSpots([game('black', '1-0', 'f3 e5 g4 a6')], 'black', evaluate);
    expect(once.mistakes).toEqual([]);
    const sound = await findWeakSpots(times(4, () => game('black', '1-0', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6')), 'black', evaluate);
    expect(sound.mistakes).toEqual([]);
  }, 30_000);

  it('skips a move that gives mate', async () => {
    const { mistakes } = await findWeakSpots(times(2, () => game('black', '0-1', 'f3 e5 g4 Qh4#')), 'black', evaluate);
    expect(mistakes).toEqual([]);
  }, 30_000);

  it('suggests a sound position in which they score less than usual', async () => {
    const { targets } = await findWeakSpots([
      ...times(8, () => game('black', '1-0', 'd4 d5 c4 e6 Nc3 Nf6')),
      ...times(12, () => game('black', '0-1', 'e4 c5 Nf3 d6'))
    ], 'black', evaluate);
    expect(targets.map(({ line }) => line)).toEqual([['d4']]);
    expect(targets[0]).toEqual(jasmine.objectContaining({ score: { wins: 0, draws: 0, losses: 8 }, reply: { move: 'd5', count: 8 } }));
  }, 30_000);

  it('does not suggest a bad move because it happened to win', async () => {
    const { targets } = await findWeakSpots([
      ...times(8, () => game('black', '1-0', 'g4 d5 f3 e5')), ...times(12, () => game('black', '0-1', 'e4 c5 Nf3 d6'))
    ], 'black', evaluate);
    expect(targets).toEqual([]);
  }, 30_000);

  it('trusts a drop less when there are few games', () => {
    const usual = { wins: 50, draws: 0, losses: 50 };
    expect(drop({ wins: 0, draws: 0, losses: 5 }, usual)).toBeLessThan(drop({ wins: 0, draws: 0, losses: 20 }, usual));
    expect(drop({ wins: 5, draws: 0, losses: 5 }, usual)).toBe(0);
  });

  it('writes moves with their numbers', () => {
    expect(moveText(['e4', 'c5', 'Nf3'])).toBe('1. e4 c5 2. Nf3');
    expect(moveText(['Bg4', 'Nc3'], 5)).toBe('3… Bg4 4. Nc3');
  });

  it('reads Stockfish’s scores and ignores bounds', () => {
    expect(readInfo('info depth 9 seldepth 12 multipv 1 score cp 0 nodes 5 nps 5 time 1 pv e2e4 e7e5')).toEqual({ chance: 50, moves: ['e2e4', 'e7e5'] });
    expect(readInfo('info depth 9 score mate -2 nodes 5 pv e2e4')?.chance).toBe(0);
    expect(readInfo('info depth 9 score cp 31 upperbound nodes 5 pv e2e4')).toBeUndefined();
    expect(winningChance(100)).toBeCloseTo(59.1, 1);
  });
});
