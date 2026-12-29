import { Side } from './pgn-import';
import { ProfileGame, buildProfile, confidence, points, remembered } from './profile';

const game = (opponentSide: Side, result: string, moves: string, startFen?: string): ProfileGame =>
  ({ opponentSide, result, startFen, moves: moves.replace(/\d+\.+\s*/g, '').trim().split(/\s+/) });

// Morphy's Opera Game: 17 moves, White castles queenside on move 12, no queen-for-queen trade.
const OPERA = '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 '
  + '10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8#';

// Berlin endgame, 20 moves. White castles on move 4 and takes first in the queen trade on move 8; Black never castles.
// Off the board after move 20: a queen, rook, bishop and knight for each side, so 8 pieces.
const BERLIN = '1. e4 e5 2. Nf3 Nc6 3. Bb5 Nf6 4. O-O Nxe4 5. d4 Nd6 6. Bxc6 dxc6 7. dxe5 Nf5 8. Qxd8+ Kxd8 9. Nc3 Ke8 '
  + '10. h3 h5 11. Bf4 Be7 12. Rad1 Be6 13. Ng5 Rh6 14. Rfe1 Bb4 15. Nxe6 Rxe6 16. a3 Ba5 17. b4 Bb6 18. Ne4 Rd8 '
  + '19. Rxd8+ Kxd8 20. c4 Ke8';

describe('opponent profile', () => {
  it('matches the Opera Game checked by hand', async () => {
    const profile = await buildProfile([game('white', '1-0', OPERA)]);
    expect(profile.sides.white.openings[0]).toEqual(jasmine.objectContaining({ name: 'Philidor Defense', count: 1, total: 1 }));
    expect(profile.sides.white.score).toEqual({ wins: 1, draws: 0, losses: 0 });
    expect(profile.castling.queenside).toEqual({ count: 1, total: 1 });
    expect(profile.castling.move?.value).toBe(12);
    expect(profile.startsQueenTrade.total).toBe(0);
    expect(profile.queensOff.total).toBe(0);
    expect(profile.length.wins?.value).toBe(17);
  });

  it('matches the Berlin endgame checked by hand, from both sides', async () => {
    const white = await buildProfile([game('white', '1/2-1/2', BERLIN)]);
    expect(white.castling.kingside).toEqual({ count: 1, total: 1 });
    expect(white.castling.move?.value).toBe(4);
    expect(white.startsQueenTrade).toEqual({ count: 1, total: 1 });
    expect(white.queensOff).toEqual({ count: 1, total: 1 });
    expect(white.piecesTraded?.value).toBe(8);

    const black = await buildProfile([game('black', '1/2-1/2', BERLIN)]);
    expect(black.castling.none).toEqual({ count: 1, total: 1 });
    expect(black.startsQueenTrade).toEqual({ count: 0, total: 1 });
    expect(black.sides.black.openings[0].name).toBe('Ruy Lopez');
    expect(black.sides.black.openings[0].variations).toEqual([{ name: 'Berlin', count: 1 }]);
  });

  it('counts first moves and replies separately for each color', async () => {
    const { sides } = await buildProfile([
      game('white', '1-0', 'e4 e5'), game('white', '0-1', 'e4 c5'), game('white', '*', 'd4 d5'),
      game('black', '0-1', 'e4 c5'), game('black', '1-0', 'e4 e6'), game('black', '0-1', 'e4 c5'), game('black', '1-0', 'd4 Nf6')
    ]);
    expect(sides.white.firstMoves).toEqual([{ against: undefined, total: 3, choices: [
      { move: 'e4', count: 2, total: 3 }, { move: 'd4', count: 1, total: 3 }
    ] }]);
    expect(sides.black.firstMoves.map(g => [g.against, g.total, g.choices[0].move])).toEqual([['e4', 3, 'c5'], ['d4', 1, 'Nf6']]);
    expect(sides.white.score).toEqual({ wins: 1, draws: 0, losses: 1 });
    expect(sides.black.score).toEqual({ wins: 2, draws: 0, losses: 2 });
  });

  it('recognises an opening reached by another move order', async () => {
    const { sides } = await buildProfile([game('white', '1-0', 'c4 e6 d4 d5')]);
    expect(sides.white.openings[0].name).toBe("Queen's Gambit");
    expect(sides.white.openings[0].variations[0].name).toBe('Declined');
  });

  it('does not judge castling or trades from short games', async () => {
    const profile = await buildProfile([game('white', '1-0', 'e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#')]);
    expect(profile.castling.none.total).toBe(0);
    expect(profile.piecesTraded).toBeUndefined();
  });

  it('uses games from a set-up position only for the score', async () => {
    const profile = await buildProfile([game('white', '1-0', 'a8=Q+', '4k3/P7/8/8/8/8/8/4K3 w - - 0 1')]);
    expect(profile.setUpGames).toBe(1);
    expect(profile.sides.white.score.wins).toBe(1);
    expect(profile.sides.white.openings).toEqual([]);
    expect(profile.length.all).toBeUndefined();
  });

  it('grows more confident with more games', () => {
    expect(confidence({ count: 3, total: 3 })).toBe('few');
    expect(confidence({ count: 7, total: 10 })).toBe('rough');
    expect(confidence({ count: 18, total: 22 })).toBe('solid');
    expect(points({ wins: 2, draws: 1, losses: 1 })).toEqual({ count: 2.5, total: 4 });
  });

  it('reads the same list of games once, and again after a failure', async () => {
    const read = jasmine.createSpy().and.returnValues(Promise.reject(new Error('lost')), Promise.resolve(1), Promise.resolve(2));
    const count = remembered<string[], number>(read);
    const games = ['e4'];
    await expectAsync(count(games)).toBeRejected();
    expect([await count(games), await count(games), await count(['e4'])]).toEqual([1, 1, 2]);
    expect(read).toHaveBeenCalledTimes(3);
  });
});
