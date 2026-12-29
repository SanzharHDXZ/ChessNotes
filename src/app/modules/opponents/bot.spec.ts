import { Chess } from 'chess.js';
import { OpponentBot, collectPlayedMoves, estimateRating, mixChances, pickMove, thinkingMs } from './bot';
import { ProfileGame } from './profile';

const game = (opponentSide: 'white' | 'black', moves: string): ProfileGame =>
  ({ opponentSide, result: '1-0', moves: moves.split(' ') });

const evenly = async (chess: Chess) => {
  const moves = chess.moves();
  return new Map(moves.map(san => [san, 1 / moves.length]));
};

describe('opponent bot', () => {
  it("remembers only the opponent's own moves, across move orders", async () => {
    const played = await collectPlayedMoves([game('black', 'd4 Nf6 c4 e6'), game('black', 'c4 Nf6 d4 g6'), game('white', 'd4 d5')]);
    const bot = new OpponentBot(played, evenly, () => 0.999);
    const chess = new Chess();
    for (const san of ['d4', 'Nf6', 'c4']) chess.move(san);
    expect((await bot.choose(chess.fen())).seen).toBe(2);
    expect([...played.values()].reduce((sum, moves) => sum + moves.size, 0)).toBe(5);
  });

  it('trusts the saved games more as they grow', () => {
    const maia = new Map([['e5', 0.8], ['c5', 0.2]]);
    expect(mixChances(new Map([['c5', 1]]), maia).get('c5')).toBeCloseTo(0.84);
    expect(mixChances(new Map([['c5', 9]]), maia).get('c5')).toBeCloseTo(0.978);
    expect(mixChances(new Map(), maia)).toEqual(maia);
  });

  it('drops very unlikely Maia moves but keeps the best one', () => {
    expect([...mixChances(new Map(), new Map([['e4', 0.985], ['h4', 0.015]])).keys()]).toEqual(['e4']);
    const spread = new Map(Array.from({ length: 100 }, (_, i) => [`move ${i}`, i === 7 ? 0.0199 : 0.0099] as const));
    expect([...mixChances(new Map(), spread).keys()]).toEqual(['move 7']);
  });

  it('ignores a remembered move that is not legal now', () => {
    expect([...mixChances(new Map([['exd6', 5]]), new Map([['e6', 1]])).keys()]).toEqual(['e6']);
  });

  it('picks in proportion to the chances', () => {
    const chances = new Map([['a', 0.25], ['b', 0.75]]);
    expect([0, 0.24, 0.26, 0.99, 1].map(random => pickMove(chances, random))).toEqual(['a', 'a', 'b', 'b', 'b']);
  });

  it('plays the known reply and reports how often it was played', async () => {
    const played = await collectPlayedMoves(Array.from({ length: 30 }, () => game('black', 'e4 c6')));
    const choice = await new OpponentBot(played, evenly, () => 0.9).choose('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1');
    expect([choice.move.san, choice.played, choice.seen]).toEqual(['c6', 30, 30]);
  });

  it('takes longer over a position it has not met, unless there is one legal move', () => {
    expect([0, 1].map(random => thinkingMs(true, 30, random))).toEqual([700, 1500]);
    expect([0, 1].map(random => thinkingMs(false, 30, random))).toEqual([1200, 2800]);
    expect(thinkingMs(false, 1, 1)).toBe(1500);
  });

  it("estimates the rating from the opponent's side of recent games", () => {
    const rated = (whiteElo?: number, blackElo?: number) => ({ ...game('white', 'e4'), whiteElo, blackElo });
    expect(estimateRating([rated(1800, 900), rated(undefined, 1000), rated(1700), rated(1900)])).toBe(1800);
    expect(estimateRating([rated()])).toBeUndefined();
  });
});
