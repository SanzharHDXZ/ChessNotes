import { placePieces, readPosition } from './diagram.component';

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

  it('removes a pawn captured en passant', () => {
    const moves = ['e2e4', 'a7a6', 'e4e5', 'd7d5', 'e5d6'];
    expect(placePieces(moves)).toHaveSize(31);
    expect(at(moves, 3, 4)).toEqual([]);
    expect(at(moves, 3, 5)).toEqual(['assets/pieces/white pawn.svg']);
  });

  it('turns a pawn into the piece it was promoted to', () => {
    const start = readPosition('1n2k3/P7/8/8/8/8/8/4K3 w - - 0 1');
    const pieces = placePieces(['a7b8n'], start).map(({ image, file, rank }) => [image, file, rank]);
    expect(pieces).toHaveSize(3);
    expect(pieces).toContain(['assets/pieces/white knight.svg', 1, 7]);
  });

  it('reads a position written as FEN', () => {
    const pieces = readPosition('4k3/8/8/3pP3/8/8/8/R3K2R w KQ d6 0 2').map(({ image, file, rank }) => [image, file, rank]);
    expect(pieces).toHaveSize(6);
    expect(pieces).toContain(['assets/pieces/black pawn.svg', 3, 4]);
    expect(pieces).toContain(['assets/pieces/white rook.svg', 7, 0]);
  });

  it('takes a captured piece off the board', () => {
    const moves = ['e2e4', 'd7d5', 'e4d5'];
    expect(placePieces(moves)).toHaveSize(31);
    expect(at(moves, 3, 4)).toEqual(['assets/pieces/white pawn.svg']);
  });
});
