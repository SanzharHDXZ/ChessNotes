import { Chess } from 'chess.js';
import { OpponentBot, collectPlayedMoves, estimateRating, habitChances, pickMove, repeatChances, thinkingMs, withoutRareMoves } from './bot';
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

  it('prefers the most popular moves but still varies', () => {
    const chances = repeatChances(new Map([['c5', 30], ['e5', 10]]));
    expect(chances.get('c5')).toBeCloseTo(0.9);
    expect(chances.get('e5')).toBeCloseTo(0.1);
    expect([...repeatChances(new Map([['c5', 1]]))]).toEqual([['c5', 1]]);
  });

  it('repeats only the three most popular moves', () => {
    expect([...repeatChances(new Map([['a3', 1], ['d4', 5], ['e4', 9], ['c4', 3], ['h3', 1]])).keys()]).toEqual(['e4', 'd4', 'c4']);
  });

  it('plays habits in a new position, unless Maia finds them unlikely', async () => {
    // White has only played Nf3 and Bb5 after 1. e4 e5, and Black now answers with something new.
    const played = await collectPlayedMoves([...Array(3).fill(game('white', 'e4 e5 Nf3 Nc6 Bb5')), game('white', 'e4 e5 Nf3 Nc6 Bc4')]);
    const chess = new Chess();
    for (const san of ['e4', 'e5', 'Nf3', 'a6']) chess.move(san);
    const choose = (maia: [string, number][]) => new OpponentBot(played, async () => new Map(maia), () => 0).choose(chess.fen());

    const habit = await choose([['Nxe5', 0.6], ['Bb5', 0.3], ['Bc4', 0.1]]);
    expect([habit.move.san, habit.played, habit.seen, habit.habit]).toEqual(['Bb5', 0, 0, { played: 3, seen: 4 }]);
    const sane = await choose([['Nxe5', 0.6], ['Bb5', 0.01], ['Bc4', 0.39]]);
    expect([sane.move.san, sane.habit]).toEqual(['Bc4', { played: 1, seen: 4 }]);
    const maia = await choose([['Nxe5', 0.98], ['Bb5', 0.01], ['Bc4', 0.01]]);
    expect([maia.move.san, maia.habit]).toEqual(['Nxe5', undefined]);
  });

  it('lets Maia choose between habits', () => {
    const setup = new Map([['Bb5', 10], ['Bc4', 10]]);
    const chances = habitChances(setup, new Map([['Bb5', 0.1], ['Bc4', 0.4], ['Nxe5', 0.5]]));
    expect(chances.get('Bc4')! / chances.get('Bb5')!).toBeGreaterThan(7);
    expect(chances.get('Nxe5')!).toBeLessThan(0.01);
    expect([...chances.values()].reduce((sum, chance) => sum + chance, 0)).toBeCloseTo(1);
    // One game is weak evidence for a move that Maia hardly expects.
    const once = habitChances(new Map([['Na3', 1]]), new Map([['Na3', 0.03], ['d4', 0.97]]));
    expect(once.get('d4')!).toBeGreaterThan(once.get('Na3')!);
  });

  it('recognises a habit that gives check in one of the positions', async () => {
    const played = await collectPlayedMoves([game('white', 'e4 c5 Nf3 d6 Bb5+')]);
    const chess = new Chess();
    for (const san of ['e4', 'c5', 'Nf3', 'e6']) chess.move(san);
    const choice = await new OpponentBot(played, async () => new Map([['d4', 0.6], ['Bb5', 0.4]]), () => 0).choose(chess.fen());
    expect([choice.move.san, choice.habit]).toEqual(['Bb5', { played: 1, seen: 1 }]);
  });

  it('leaves habits after the opening', async () => {
    const played = await collectPlayedMoves([game('white', 'e4 e5 Nf3')]);
    const choice = await new OpponentBot(played, async () => new Map([['Nf3', 0.1], ['d4', 0.9]]), () => 0.5)
      .choose('rnbqkbnr/ppp1pppp/3p4/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 13');
    expect([choice.move.san, choice.habit]).toEqual(['d4', undefined]);
  });

  it('asks Maia only when the saved games have no move to repeat', async () => {
    const predict = jasmine.createSpy().and.callFake(evenly);
    const bot = new OpponentBot(await collectPlayedMoves([game('white', 'e4 e5 Nf3')]), predict);
    const chess = new Chess();
    expect((await bot.choose(chess.fen())).move.san).toBe('e4');
    expect(predict).not.toHaveBeenCalled();
    chess.move('d4');
    chess.move('d5');
    expect((await bot.choose(chess.fen())).played).toBe(0);
    expect(predict).toHaveBeenCalledTimes(1);
  });

  it('drops very unlikely Maia moves but keeps the best one', () => {
    expect([...withoutRareMoves(new Map([['e4', 0.985], ['h4', 0.015]])).keys()]).toEqual(['e4']);
    const spread = new Map(Array.from({ length: 100 }, (_, i) => [`move ${i}`, i === 7 ? 0.0199 : 0.0099] as const));
    expect([...withoutRareMoves(spread).keys()]).toEqual(['move 7']);
  });

  it('ignores a remembered move that is not legal now', async () => {
    const played = await collectPlayedMoves(Array.from({ length: 5 }, () => game('white', 'e4 a6 e5 d5 exd6')));
    const onlyE6 = async () => new Map([['e6', 1]]);
    // The same position, but Black's last move was not d7-d5, so taking en passant is not allowed.
    const choice = await new OpponentBot(played, onlyE6).choose('rnbqkbnr/1pp1pppp/p7/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq - 0 3');
    expect([choice.move.san, choice.played, choice.seen]).toEqual(['e6', 0, 5]);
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
