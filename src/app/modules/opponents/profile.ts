import { Chess } from 'chess.js';
import { OPENING_PLIES, openingAt, positionKey } from './openings';
import { ParsedGame, Side } from './pgn-import';

export type Confidence = 'solid' | 'rough' | 'few';

/** `count` of `total` games. */
export interface Share {
  count: number;
  total: number;
}

export interface Score {
  wins: number;
  draws: number;
  losses: number;
}

export interface MoveChoice extends Share {
  move: string;
}

export interface MoveGroup {
  /** White's first move this answers; absent for the opponent's own first move as White. */
  against?: string;
  total: number;
  choices: MoveChoice[];
}

export interface OpeningStat extends Share {
  name: string;
  score: Score;
  variations: { name: string; count: number }[];
}

export interface SideProfile {
  games: number;
  score: Score;
  firstMoves: MoveGroup[];
  openings: OpeningStat[];
}

export interface Typical {
  /** Median. */
  value: number;
  games: number;
}

export interface OpponentProfile {
  games: number;
  /** Games from a set-up position; they count only towards results. */
  setUpGames: number;
  sides: Record<Side, SideProfile>;
  castling: { kingside: Share; queenside: Share; none: Share; move?: Typical };
  queensOff: Share;
  startsQueenTrade: Share;
  piecesTraded?: Typical;
  length: { all?: Typical; wins?: Typical; losses?: Typical };
}

export type ProfileGame = Pick<ParsedGame, 'moves' | 'result' | 'startFen'> & { opponentSide: Side };

/** Castling is judged only in games this long, so short games do not look like a refusal to castle. */
export const CASTLING_MOVES = 15;
/** Trades are measured at the end of this move, in games that got there. */
export const TRADES_MOVE = 20;

const GAMES_PER_CHUNK = 10;
const PIECES_AT_START = 14;

/** How far to trust a share, from the width of its 95% Wilson interval. */
export function confidence({ count, total }: Share): Confidence {
  if (total < 5) return 'few';
  const z = 1.96;
  const p = count / total;
  const margin = z / (1 + z * z / total) * Math.sqrt(p * (1 - p) / total + z * z / (4 * total * total));
  if (total >= 15 && margin <= 0.2) return 'solid';
  return margin <= 0.3 ? 'rough' : 'few';
}

export function typicalConfidence({ games }: Typical): Confidence {
  return games >= 15 ? 'solid' : games >= 5 ? 'rough' : 'few';
}

export function points({ wins, draws, losses }: Score): Share {
  return { count: wins + draws / 2, total: wins + draws + losses };
}

function typical(values: number[]): Typical | undefined {
  if (!values.length) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  const value = sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  return { value: Math.round(value), games: values.length };
}

/** Reading thousands of games takes seconds, so the result is kept for as long as the list of games is. */
export function remembered<Games extends object, Result>(read: (games: Games) => Promise<Result>): (games: Games) => Promise<Result> {
  const known = new WeakMap<Games, Promise<Result>>();
  return games => {
    let result = known.get(games);
    if (!result) {
      result = read(games);
      known.set(games, result);
      result.catch(() => known.delete(games));
    }
    return result;
  };
}

const emptyScore = (): Score => ({ wins: 0, draws: 0, losses: 0 });

type Outcome = keyof Score | undefined;

function outcome({ result, opponentSide }: ProfileGame): Outcome {
  if (result === '1/2-1/2') return 'draws';
  if (result !== '1-0' && result !== '0-1') return undefined;
  return (result === '1-0') === (opponentSide === 'white') ? 'wins' : 'losses';
}

function addOutcome(score: Score, result: Outcome): void {
  if (result) score[result]++;
}

interface Replay {
  opening: string;
  castled?: { side: 'kingside' | 'queenside'; move: number };
  /** Whether the opponent took first in an immediate queen-for-queen trade. */
  startedQueenTrade?: boolean;
  atTradesMove?: { queens: number; piecesTraded: number };
}

function replay({ moves, opponentSide }: ProfileGame): Replay {
  const chess = new Chess();
  const color = opponentSide === 'white' ? 'w' : 'b';
  const facts: Replay = { opening: `1. ${moves[0]}` };
  let queenTakenBy: string | undefined;

  moves.forEach((san, ply) => {
    const move = chess.move(san);

    if (ply < OPENING_PLIES) facts.opening = openingAt(positionKey(chess)) ?? facts.opening;

    if (move.color === color && /^O-O/.test(move.san)) {
      facts.castled = { side: move.san.startsWith('O-O-O') ? 'queenside' : 'kingside', move: (ply >> 1) + 1 };
    }

    if (move.captured === 'q') {
      if (queenTakenBy && facts.startedQueenTrade === undefined) facts.startedQueenTrade = queenTakenBy === color;
      queenTakenBy = move.color;
    } else {
      queenTakenBy = undefined;
    }

    if (ply === TRADES_MOVE * 2 - 1) {
      const pieces = chess.board().flat().filter(piece => piece && piece.type !== 'p' && piece.type !== 'k');
      facts.atTradesMove = {
        queens: pieces.filter(piece => piece?.type === 'q').length,
        piecesTraded: Math.max(0, PIECES_AT_START - pieces.length)
      };
    }
  });

  return facts;
}

function increment(counts: Map<string, number>, key: string): void {
  counts.set(key, (counts.get(key) ?? 0) + 1);
}

function ranked(counts: Map<string, number>): [string, number][] {
  return [...counts].sort((a, b) => b[1] - a[1]);
}

function moveGroup(counts: Map<string, number>, against?: string): MoveGroup {
  const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
  return { against, total, choices: ranked(counts).map(([move, count]) => ({ move, count, total })) };
}

class SideTally {
  private games = 0;
  private openingGames = 0;
  private readonly score = emptyScore();
  private readonly ownFirstMoves = new Map<string, number>();
  private readonly replies = new Map<string, Map<string, number>>();
  private readonly openings = new Map<string, { count: number; score: Score; variations: Map<string, number> }>();

  constructor(private readonly side: Side) {}

  addResult(result: Outcome): void {
    this.games++;
    addOutcome(this.score, result);
  }

  addOpening([first, second]: string[], opening: string, result: Outcome): void {
    if (this.side === 'white') {
      increment(this.ownFirstMoves, first);
    } else if (second) {
      if (!this.replies.has(first)) this.replies.set(first, new Map());
      increment(this.replies.get(first)!, second);
    }

    const [family, variation] = opening.split(': ');
    const stat = this.openings.get(family) ?? { count: 0, score: emptyScore(), variations: new Map() };
    this.openings.set(family, stat);
    this.openingGames++;
    stat.count++;
    addOutcome(stat.score, result);
    if (variation) increment(stat.variations, variation);
  }

  finish(): SideProfile {
    const firstMoves = this.side === 'white'
      ? [moveGroup(this.ownFirstMoves)]
      : [...this.replies].map(([against, counts]) => moveGroup(counts, against));
    return {
      games: this.games,
      score: this.score,
      firstMoves: firstMoves.filter(({ total }) => total).sort((a, b) => b.total - a.total),
      openings: [...this.openings]
        .map(([name, { count, score, variations }]) => ({
          name, count, total: this.openingGames, score, variations: ranked(variations).map(([v, n]) => ({ name: v, count: n }))
        }))
        .sort((a, b) => b.count - a.count)
    };
  }
}

export const buildProfile = remembered(async (games: ProfileGame[]): Promise<OpponentProfile> => {
  const sides = { white: new SideTally('white'), black: new SideTally('black') };
  const castlingMoves: number[] = [];
  const castled = { kingside: 0, queenside: 0 };
  let castlingGames = 0;
  let setUpGames = 0;
  const queenTrades: Share = { count: 0, total: 0 };
  const queensOff: Share = { count: 0, total: 0 };
  const piecesTraded: number[] = [];
  const lengths: Record<'all' | 'wins' | 'losses', number[]> = { all: [], wins: [], losses: [] };

  for (let i = 0; i < games.length; i++) {
    // Keeps the page responsive while hundreds of games are replayed.
    if (i % GAMES_PER_CHUNK === 0) await new Promise(resolve => setTimeout(resolve));

    const game = games[i];
    const result = outcome(game);
    const side = sides[game.opponentSide];
    side.addResult(result);
    if (game.startFen) {
      setUpGames++;
      continue;
    }

    const facts = replay(game);
    const length = Math.ceil(game.moves.length / 2);
    side.addOpening(game.moves, facts.opening, result);

    lengths.all.push(length);
    if (result === 'wins' || result === 'losses') lengths[result].push(length);

    if (length >= CASTLING_MOVES) {
      castlingGames++;
      if (facts.castled) {
        castled[facts.castled.side]++;
        castlingMoves.push(facts.castled.move);
      }
    }
    if (facts.startedQueenTrade !== undefined) {
      queenTrades.total++;
      if (facts.startedQueenTrade) queenTrades.count++;
    }
    if (facts.atTradesMove) {
      queensOff.total++;
      if (!facts.atTradesMove.queens) queensOff.count++;
      piecesTraded.push(facts.atTradesMove.piecesTraded);
    }
  }

  const castlingShare = (count: number): Share => ({ count, total: castlingGames });
  return {
    games: games.length,
    setUpGames,
    sides: { white: sides.white.finish(), black: sides.black.finish() },
    castling: {
      kingside: castlingShare(castled.kingside),
      queenside: castlingShare(castled.queenside),
      none: castlingShare(castlingGames - castled.kingside - castled.queenside),
      move: typical(castlingMoves)
    },
    queensOff,
    startsQueenTrade: queenTrades,
    piecesTraded: typical(piecesTraded),
    length: { all: typical(lengths.all), wins: typical(lengths.wins), losses: typical(lengths.losses) }
  };
});
