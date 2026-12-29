import { Chess, Move } from 'chess.js';
import { MoveChances } from './maia.service';
import { positionKey } from './openings';
import { ProfileGame, remembered } from './profile';

/** For each position the opponent has met: how often they played each move. */
/** For opponents whose games carry no ratings. */
export const DEFAULT_RATING = 1500;

export type PlayedMoves = Map<string, Map<string, number>>;

export interface BotMove {
  move: Move;
  /** Saved games in which the opponent played this move here. */
  played: number;
  /** Saved games that reached this position with the opponent to move. */
  seen: number;
  /** Set when the position is new, but the opponent played this move elsewhere with the same setup of their pieces. */
  habit?: { played: number; seen: number };
}

/**
 * A move played three times as often as another is chosen nine times as often. Rare moves lead out of the
 * saved games sooner, so this keeps the bot in the opponent's openings longer while they still vary.
 */
const POPULARITY = 2;
/** The bot repeats only this many of the opponent's most popular moves in a position. */
const TOP_MOVES = 3;
/** After this move the setup of one side's pieces hardly ever repeats. */
const HABIT_MOVES = 12;
/**
 * How a habit is mixed with Maia: its share of the games with this setup, times Maia's chance. Maia's own opinion
 * counts as this many games. With both numbers the bot played grandmasters' real moves in 57% of new positions with
 * a familiar setup, against 46% for Maia alone and 51% when Maia only ruled out unlikely habits.
 */
const MAIA_GAMES = 0.3;
const HABIT_LEAD = 1.5;
/** Maia gives every legal move some chance; rarer ones than this would look like random blunders. */
const RAREST_MOVE = 0.02;
const GAMES_PER_CHUNK = 10;

export const collectPlayedMoves = remembered(async (games: ProfileGame[]): Promise<PlayedMoves> => {
  const played: PlayedMoves = new Map();
  for (let i = 0; i < games.length; i++) {
    if (i % GAMES_PER_CHUNK === 0) await new Promise(resolve => setTimeout(resolve));
    const { moves, opponentSide, startFen } = games[i];
    const chess = new Chess(startFen);
    const color = opponentSide === 'white' ? 'w' : 'b';
    for (const san of moves) {
      if (chess.turn() === color) {
        const key = positionKey(chess);
        const counts = played.get(key) ?? new Map<string, number>();
        played.set(key, counts);
        counts.set(san, (counts.get(san) ?? 0) + 1);
      }
      chess.move(san);
    }
  }
  return played;
});

export function withoutRareMoves(chances: MoveChances): MoveChances {
  const best = Math.max(...chances.values());
  const kept = [...chances].filter(([, chance]) => chance >= RAREST_MOVE || chance === best);
  const total = kept.reduce((sum, [, chance]) => sum + chance, 0);
  return new Map(kept.map(([san, chance]) => [san, chance / total]));
}

/** How likely the bot is to play each of the top moves: the leading ones get an extra lead. */
export function repeatChances(played: ReadonlyMap<string, number>, lead = POPULARITY): MoveChances {
  const weights = [...played]
    .sort(([, a], [, b]) => b - a)
    .slice(0, TOP_MOVES)
    .map(([san, count]) => [san, count ** lead] as const);
  const all = weights.reduce((sum, [, weight]) => sum + weight, 0);
  return new Map(weights.map(([san, weight]) => [san, weight / all]));
}

/** Where the pieces of the side to move stand, whatever the other side has done. */
function setupOf(position: string): string {
  const [placement, turn] = position.split(' ', 2);
  const theirs = turn === 'w' ? /[a-z]/g : /[A-Z]/g;
  return turn + placement.replace(/\d/g, empty => '.'.repeat(Number(empty))).replace(theirs, '.');
}

/** The same move may give check in one position and not in another. */
const withoutCheck = (san: string) => san.replace(/[+#]$/, '');

function collectHabits(played: PlayedMoves): PlayedMoves {
  const habits: PlayedMoves = new Map();
  for (const [position, moves] of played) {
    const setup = setupOf(position);
    const counts = habits.get(setup) ?? new Map<string, number>();
    habits.set(setup, counts);
    for (const [san, count] of moves) counts.set(withoutCheck(san), (counts.get(withoutCheck(san)) ?? 0) + count);
  }
  return habits;
}

/** What the opponent would play in a new position, from their habits with this setup and Maia's view of the whole board. */
export function habitChances(setup: ReadonlyMap<string, number>, maia: MoveChances): MoveChances {
  const weights = [...withoutRareMoves(maia)].map(([san, chance]) =>
    [san, chance * ((setup.get(withoutCheck(san)) ?? 0) + MAIA_GAMES * chance) / (total(setup) + MAIA_GAMES)] as const);
  return repeatChances(new Map(weights), HABIT_LEAD);
}

const total = (counts: ReadonlyMap<string, number>) => [...counts.values()].reduce((sum, count) => sum + count, 0);

export function pickMove(chances: MoveChances, random: number): string {
  let left = random;
  let last = '';
  for (const [san, chance] of chances) {
    last = san;
    left -= chance;
    if (left < 0) break;
  }
  return last;
}

/**
 * How long the bot takes over a move, in milliseconds. Like a person, it answers sooner
 * when it knows the position or has no choice, and never takes the same time twice.
 */
export function thinkingMs(knowsTheMove: boolean, legalMoves: number, random = Math.random()): number {
  const [least, most] = knowsTheMove || legalMoves === 1 ? [700, 1500] : [1200, 2800];
  return least + (most - least) * random;
}

export class OpponentBot {
  private habits?: PlayedMoves;

  constructor(
    private readonly played: PlayedMoves,
    private readonly predict: (chess: Chess) => Promise<MoveChances>,
    private readonly random: () => number = Math.random
  ) {}

  async choose(fen: string): Promise<BotMove> {
    // The board has already checked the position; its FEN need not satisfy chess.js in every detail.
    const chess = new Chess(fen, { skipValidation: true });
    const counts = this.played.get(positionKey(chess)) ?? new Map<string, number>();
    // Positions are matched without en passant, so a move from a saved game may not be legal here.
    const legal = new Set(chess.moves());
    const known = new Map([...counts].filter(([san]) => legal.has(san)));
    const seen = total(counts);
    if (known.size) {
      const san = pickMove(repeatChances(known), this.random());
      return { move: chess.move(san), played: counts.get(san) ?? 0, seen };
    }

    const maia = await this.predict(chess);
    const setup = this.habitsAt(chess);
    const san = pickMove(setup.size ? habitChances(setup, maia) : withoutRareMoves(maia), this.random());
    const times = setup.get(withoutCheck(san));
    return { move: chess.move(san), played: 0, seen, habit: times ? { played: times, seen: total(setup) } : undefined };
  }

  private habitsAt(chess: Chess): ReadonlyMap<string, number> {
    if (chess.moveNumber() > HABIT_MOVES) return new Map();
    this.habits ??= collectHabits(this.played);
    return this.habits.get(setupOf(positionKey(chess))) ?? new Map();
  }
}

/** The opponent's usual rating, from their ten latest rated games. Expects the newest games first. */
export function estimateRating(games: (ProfileGame & { whiteElo?: number; blackElo?: number })[]): number | undefined {
  const ratings = games
    .map(game => game.opponentSide === 'white' ? game.whiteElo : game.blackElo)
    .filter((rating): rating is number => rating !== undefined)
    .slice(0, 10)
    .sort((a, b) => a - b);
  return ratings[ratings.length >> 1];
}
