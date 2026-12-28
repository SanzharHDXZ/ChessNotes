import { placePieces } from './diagram.component';

describe('placePieces', () => {
  const at = (moves: string[], file: number, rank: number) =>
    placePieces(moves).filter(piece => piece.file === file && piece.rank === rank).map(piece => piece.image);

  it('moves the rook when castling', () => {
    const cleared = ['g1f3', 'b8c6', 'g2g3', 'd7d5', 'f1g2', 'c8f5', 'a2a3', 'd8d6'];
    const castled = [...cleared, 'e1g1', 'e8c8'];
    expect(at(castled, 5, 0)).toEqual(['assets/pieces/white rook.svg']);
    expect(at(castled, 7, 0)).toEqual([]);
    expect(at(castled, 3, 7)).toEqual(['assets/pieces/black rook.svg']);
  });

  it('takes a captured piece off the board', () => {
    const moves = ['e2e4', 'd7d5', 'e4d5'];
    expect(placePieces(moves)).toHaveSize(31);
    expect(at(moves, 3, 4)).toEqual(['assets/pieces/white pawn.svg']);
  });
});
