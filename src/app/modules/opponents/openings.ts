import { Chess } from 'chess.js';

/** Common openings as "Family" or "Family: Variation". Matched by position, so move order does not matter. */
const OPENINGS: Readonly<Record<string, string>> = {
  'e4': "King's Pawn",
  'e4 e5': 'Open Game',
  'e4 e5 Nf3 Nc6': 'Open Game',
  'e4 e5 Nf3 d6': 'Philidor Defense',
  'e4 e5 Nf3 Nf6': 'Petrov Defense',
  'e4 e5 f4': "King's Gambit",
  'e4 e5 f4 exf4': "King's Gambit: Accepted",
  'e4 e5 Nc3': 'Vienna Game',
  'e4 e5 Bc4': "Bishop's Opening",
  'e4 e5 d4 exd4': 'Center Game',
  'e4 e5 d4 exd4 c3': 'Danish Gambit',
  'e4 e5 Nf3 Nc6 d4': 'Scotch Game',
  'e4 e5 Nf3 Nc6 d4 exd4 Bc4': 'Scotch Game: Gambit',
  'e4 e5 Nf3 Nc6 c3': 'Ponziani Opening',
  'e4 e5 Nf3 Nc6 Nc3': 'Three Knights Game',
  'e4 e5 Nf3 Nc6 Nc3 Nf6': 'Four Knights Game',
  'e4 e5 Nf3 Nc6 Bc4': 'Italian Game',
  'e4 e5 Nf3 Nc6 Bc4 Bc5': 'Italian Game: Giuoco Piano',
  'e4 e5 Nf3 Nc6 Bc4 Bc5 b4': 'Italian Game: Evans Gambit',
  'e4 e5 Nf3 Nc6 Bc4 Nf6': 'Italian Game: Two Knights',
  'e4 e5 Nf3 Nc6 Bb5': 'Ruy Lopez',
  'e4 e5 Nf3 Nc6 Bb5 Nf6': 'Ruy Lopez: Berlin',
  'e4 e5 Nf3 Nc6 Bb5 a6': 'Ruy Lopez: Morphy Defense',
  'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6': 'Ruy Lopez: Exchange',
  'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Nxe4': 'Ruy Lopez: Open',
  'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7': 'Ruy Lopez: Closed',
  'e4 c5': 'Sicilian Defense',
  'e4 c5 c3': 'Sicilian Defense: Alapin',
  'e4 c5 Nc3': 'Sicilian Defense: Closed',
  'e4 c5 d4 cxd4 c3': 'Sicilian Defense: Smith-Morra Gambit',
  'e4 c5 Nf3 Nc6 Bb5': 'Sicilian Defense: Rossolimo',
  'e4 c5 Nf3 d6 Bb5+': 'Sicilian Defense: Moscow',
  'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6': 'Sicilian Defense: Najdorf',
  'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6': 'Sicilian Defense: Dragon',
  'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6': 'Sicilian Defense: Classical',
  'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 e6': 'Sicilian Defense: Scheveningen',
  'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6': 'Sicilian Defense: Accelerated Dragon',
  'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5': 'Sicilian Defense: Sveshnikov',
  'e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6': 'Sicilian Defense: Kan',
  'e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6': 'Sicilian Defense: Taimanov',
  'e4 e6': 'French Defense',
  'e4 e6 d4 d5 e5': 'French Defense: Advance',
  'e4 e6 d4 d5 exd5 exd5': 'French Defense: Exchange',
  'e4 e6 d4 d5 Nd2': 'French Defense: Tarrasch',
  'e4 e6 d4 d5 Nc3 Nf6': 'French Defense: Classical',
  'e4 e6 d4 d5 Nc3 Bb4': 'French Defense: Winawer',
  'e4 c6': 'Caro-Kann Defense',
  'e4 c6 d4 d5 e5': 'Caro-Kann Defense: Advance',
  'e4 c6 d4 d5 exd5 cxd5': 'Caro-Kann Defense: Exchange',
  'e4 c6 d4 d5 exd5 cxd5 c4': 'Caro-Kann Defense: Panov Attack',
  'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5': 'Caro-Kann Defense: Classical',
  'e4 d5': 'Scandinavian Defense',
  'e4 d6': 'Pirc Defense',
  'e4 d6 d4 Nf6 Nc3 g6': 'Pirc Defense',
  'e4 g6': 'Modern Defense',
  'e4 Nf6': 'Alekhine Defense',
  'e4 Nc6': 'Nimzowitsch Defense',
  'e4 b6': "Owen's Defense",
  'd4': "Queen's Pawn",
  'd4 d5': "Queen's Pawn",
  'd4 Nf6': 'Indian Defense',
  'd4 d5 Bf4': 'London System',
  'd4 d5 Nf3 Nf6 Bf4': 'London System',
  'd4 Nf6 Bf4': 'London System',
  'd4 Nf6 Nf3 e6 Bf4': 'London System',
  'd4 Nf6 Nf3 g6 Bf4': 'London System',
  'd4 Nf6 Bg5': 'Trompowsky Attack',
  'd4 Nf6 Nf3 e6 Bg5': 'Torre Attack',
  'd4 d5 Nf3 Nf6 e3': 'Colle System',
  'd4 d5 e4': 'Blackmar-Diemer Gambit',
  'd4 d5 Nc3 Nf6 Bg5': 'Veresov Attack',
  'd4 d5 c4': "Queen's Gambit",
  'd4 d5 c4 dxc4': "Queen's Gambit: Accepted",
  'd4 d5 c4 e6': "Queen's Gambit: Declined",
  'd4 d5 c4 e6 Nc3 Nf6 cxd5 exd5': "Queen's Gambit: Exchange",
  'd4 d5 c4 e6 Nc3 c5': "Queen's Gambit: Tarrasch Defense",
  'd4 d5 c4 c6': 'Slav Defense',
  'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6': 'Semi-Slav Defense',
  'd4 d5 c4 e5': 'Albin Countergambit',
  'd4 Nf6 c4 e6 Nc3 Bb4': 'Nimzo-Indian Defense',
  'd4 Nf6 c4 e6 Nf3 b6': "Queen's Indian Defense",
  'd4 Nf6 c4 e6 Nf3 Bb4+': 'Bogo-Indian Defense',
  'd4 Nf6 c4 e6 g3': 'Catalan Opening',
  'd4 Nf6 c4 g6': "King's Indian Defense",
  'd4 Nf6 c4 g6 Nc3 d5': 'Grünfeld Defense',
  'd4 Nf6 c4 c5 d5': 'Benoni Defense',
  'd4 Nf6 c4 c5 d5 b5': 'Benko Gambit',
  'd4 Nf6 c4 e5': 'Budapest Gambit',
  'd4 f5': 'Dutch Defense',
  'd4 c5': 'Old Benoni Defense',
  'c4': 'English Opening',
  'c4 e5': 'English Opening: Reversed Sicilian',
  'c4 c5': 'English Opening: Symmetrical',
  'Nf3': 'Réti Opening',
  'Nf3 d5 c4': 'Réti Opening',
  'Nf3 d5 g3': "King's Indian Attack",
  'b3': 'Larsen Opening',
  'f4': 'Bird Opening',
  'g3': 'Benko Opening',
  'b4': 'Polish Opening',
  'Nc3': 'Van Geet Opening',
  'g4': 'Grob Opening'
};

/** Named positions all appear within this many half-moves, allowing for a few transposed moves. */
export const OPENING_PLIES = 14;

/** Board, side to move and castling rights; move counters do not matter. */
export function positionKey(chess: Chess): string {
  return chess.fen().split(' ', 3).join(' ');
}

let namesByPosition: Map<string, string> | undefined;

export function openingAt(position: string): string | undefined {
  if (!namesByPosition) {
    namesByPosition = new Map();
    for (const [moves, name] of Object.entries(OPENINGS)) {
      const chess = new Chess();
      for (const move of moves.split(' ')) chess.move(move);
      namesByPosition.set(positionKey(chess), name);
    }
  }
  return namesByPosition.get(position);
}
