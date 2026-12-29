import { CommonModule } from '@angular/common';
import { Component, Input, OnChanges } from '@angular/core';

interface DiagramPiece {
  id: number;
  image: string;
  /** File and rank, both from 0. */
  file: number;
  rank: number;
}

const BACK_RANK = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];
const START: readonly DiagramPiece[] = [0, 1, 6, 7].flatMap(rank => BACK_RANK.map((piece, file) => ({
  id: rank * 8 + file,
  image: `assets/pieces/${rank < 2 ? 'white' : 'black'} ${rank === 1 || rank === 6 ? 'pawn' : piece}.svg`,
  file,
  rank
})));

const square = (name: string) => ({ file: name.charCodeAt(0) - 97, rank: Number(name[1]) - 1 });

/** Where the pieces stand after moves written as "e2e4" or "e7e8q". A piece keeps its id, so it slides on the board. */
export function placePieces(moves: readonly string[], start: readonly DiagramPiece[] = START): DiagramPiece[] {
  let pieces = start.map(piece => ({ ...piece }));
  for (const move of moves) {
    const [from, to] = [square(move.slice(0, 2)), square(move.slice(2, 4))];
    const at = ({ file, rank }: { file: number; rank: number }) => pieces.find(p => p.file === file && p.rank === rank);
    const moving = at(from);
    if (!moving) continue;
    // A pawn that changes files without landing on a piece captures en passant.
    const enPassant = moving.image.includes('pawn') && from.file !== to.file && !at(to);
    const taken = at(enPassant ? { file: to.file, rank: from.rank } : to);
    pieces = pieces.filter(p => p !== taken);
    if (moving.image.includes('king') && Math.abs(to.file - from.file) === 2) {
      const short = to.file > from.file;
      const rook = at({ file: short ? 7 : 0, rank: from.rank });
      if (rook) rook.file = short ? 5 : 3;
    }
    if (move[4]) moving.image = moving.image.replace('pawn', NAMES[move[4]]);
    Object.assign(moving, to);
  }
  return pieces;
}

const NAMES: Record<string, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

/** Where the pieces stand in a position written as FEN. */
export function readPosition(fen: string): DiagramPiece[] {
  return fen.split(' ')[0].split('/').flatMap((row, i) => {
    const pieces: DiagramPiece[] = [];
    let file = 0;
    for (const symbol of row) {
      const kind = symbol.toLowerCase();
      if (!NAMES[kind]) {
        file += Number(symbol);
        continue;
      }
      const rank = 7 - i;
      pieces.push({ id: rank * 8 + file, image: `assets/pieces/${kind === symbol ? 'black' : 'white'} ${NAMES[kind]}.svg`, file, rank });
      file++;
    }
    return pieces;
  });
}

/** A board to look at, not to play on. */
@Component({
  selector: 'app-diagram',
  standalone: true,
  imports: [CommonModule],
  template: `
    <span class="mark" *ngFor="let mark of marks" [style.transform]="at(mark.file, mark.rank)"></span>
    <img *ngFor="let piece of pieces; trackBy: byId" [src]="piece.image" alt="" draggable="false"
      [style.transform]="at(piece.file, piece.rank)">
  `,
  styles: [`
    :host { position: relative; display: block; aspect-ratio: 1; background: var(--paper); overflow: hidden; }
    :host::before {
      content: ''; position: absolute; inset: 0; background: var(--hatch);
      -webkit-mask: conic-gradient(#000 25%, #0000 0 50%, #000 0 75%, #0000 0) 0 0 / 25% 25%;
      mask: conic-gradient(#000 25%, #0000 0 50%, #000 0 75%, #0000 0) 0 0 / 25% 25%;
    }
    img, .mark { position: absolute; top: 0; left: 0; width: 12.5%; height: 12.5%; }
    img { padding: 0.7%; transition: transform 0.45s cubic-bezier(0.3, 0.7, 0.2, 1); }
    .mark { background: var(--yellow); }
  `]
})
export class DiagramComponent implements OnChanges {
  @Input() moves: readonly string[] = [];
  /** Where the moves begin, when it is not the usual starting position. */
  @Input() start?: string;
  /** A position to show instead of the one after the moves; the last move is still marked. */
  @Input() position?: string;
  @Input() flipped = false;

  pieces = placePieces([]);
  marks: { file: number; rank: number }[] = [];

  ngOnChanges(): void {
    this.pieces = this.position ? readPosition(this.position) : placePieces(this.moves, this.start ? readPosition(this.start) : undefined);
    const last = this.moves[this.moves.length - 1];
    this.marks = last ? [square(last.slice(0, 2)), square(last.slice(2, 4))] : [];
  }

  at(file: number, rank: number): string {
    const [x, y] = this.flipped ? [7 - file, rank] : [file, 7 - rank];
    return `translate(${x * 100}%, ${y * 100}%)`;
  }

  byId(_index: number, piece: DiagramPiece): number {
    return piece.id;
  }
}
