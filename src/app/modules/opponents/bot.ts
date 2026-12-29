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
}

/**
 * How many saved games Maia's opinion is worth. A move seen once already outweighs Maia four to one.
 * Of the weights tried on 15 Lichess players, this one best predicted moves in their later games.
 */
const MAIA_WEIGHT = 0.25;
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

function withoutRareMoves(chances: MoveChances): MoveChances {
  const best = Math.max(...chances.values());
  const kept = [...chances].filter(([, chance]) => chance >= RAREST_MOVE || chance === best);
  const total = kept.reduce((sum, [, chance]) => sum + chance, 0);
  return new Map(kept.map(([san, chance]) => [san, chance / total]));
}

/** Mixes the opponent's own moves with Maia's; the more games reached the position, the less Maia counts. */
export function mixChances(played: ReadonlyMap<string, number>, maia: MoveChances): MoveChances {
  const human = withoutRareMoves(maia);
  // Positions are matched without en passant, so a move from a saved game may not be legal here.
  const known = [...played].filter(([san]) => maia.has(san));
  const seen = known.reduce((sum, [, count]) => sum + count, 0);
  const mixed: MoveChances = new Map([...human].map(([san, chance]) => [san, chance * MAIA_WEIGHT / (seen + MAIA_WEIGHT)]));
  for (const [san, count] of known) mixed.set(san, (mixed.get(san) ?? 0) + count / (seen + MAIA_WEIGHT));
  return mixed;
}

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
  constructor(
    private readonly played: PlayedMoves,
    private readonly predict: (chess: Chess) => Promise<MoveChances>,
    private readonly random: () => number = Math.random
  ) {}

  async choose(fen: string): Promise<BotMove> {
    // The board has already checked the position; its FEN need not satisfy chess.js in every detail.
    const chess = new Chess(fen, { skipValidation: true });
    const counts = this.played.get(positionKey(chess)) ?? new Map<string, number>();
    const san = pickMove(mixChances(counts, await this.predict(chess)), this.random());
    return {
      move: chess.move(san),
      played: counts.get(san) ?? 0,
      seen: [...counts.values()].reduce((sum, count) => sum + count, 0)
    };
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
