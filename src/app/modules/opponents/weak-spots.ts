import { Chess } from 'chess.js';
import { openingAt, positionKey } from './openings';
import { Side } from './pgn-import';
import { ProfileGame, Score, points } from './profile';
import { Evaluate } from './stockfish.service';

/** A mistake the opponent has made more than once in the same position. */
export interface Mistake {
  /** The moves from the start of the game, the mistake last. */
  line: string[];
  /** Games in which they played it, out of the games that reached the position. */
  played: number;
  seen: number;
  /** Date of the latest game with it, as in PGN. */
  last?: string;
  /** What Stockfish would have played instead. */
  better: string;
  /** How to punish it: your move, their reply, your next move. */
  answer: string[];
  /** Points out of 100 the move costs. */
  cost: number;
}

/** A position you can choose in which the opponent scores less than usual. */
export interface Target {
  /** The moves from the start of the game, yours last. */
  line: string[];
  opening?: string;
  score: Score;
  /** Their usual next move and in how many of these games they played it. */
  reply?: { move: string; count: number };
}

export interface WeakSpots {
  mistakes: Mistake[];
  targets: Target[];
}

type DatedGame = ProfileGame & { date?: string };

interface Turn {
  line: string[];
  fen: string;
  seen: number;
  moves: Map<string, { count: number; last?: string }>;
}

interface Choice {
  line: string[];
  fen: string;
  games: number;
  score: Score;
  replies: Map<string, number>;
}

/** Repeated positions are rare later on, and preparation seldom reaches further. */
const MISTAKE_PLIES = 30;
const TARGET_PLIES = 16;
const MIN_TARGET_GAMES = 5;
/** A result in a few games is pulled towards the usual one, as if this many ordinary games were added. */
const ORDINARY_GAMES = 10;
/** How far below the usual score a position must be, after that. */
const MIN_DROP = 0.05;
/** Lichess calls a move a mistake when it costs 10 points of expected score. */
const MIN_COST = 10;
/** Your own side must not be worse than this in a position the sheet recommends. */
const MIN_OWN_CHANCE = 45;
const QUICK_NODES = 30_000;
const THOROUGH_NODES = 400_000;
const MAX_POSITIONS = 150;
export const MISTAKES_SHOWN = 4;
export const TARGETS_SHOWN = 3;
const GAMES_PER_CHUNK = 10;

/** Below their usual score by this much, on a scale of 0 to 1. Few games count for less. */
export function drop(score: Score, usual: Score): number {
  const [here, all] = [points(score), points(usual)];
  if (!all.total) return 0;
  return (here.total * all.count / all.total - here.count) / (here.total + ORDINARY_GAMES);
}

function addResult(score: Score, { result }: ProfileGame, side: Side): void {
  if (result === '1/2-1/2') score.draws++;
  else if (result === '1-0' || result === '0-1') score[(result === '1-0') === (side === 'white') ? 'wins' : 'losses']++;
}

/** Everything the opponent met while playing this side: their turns, and the positions others gave them. */
async function readGames(games: DatedGame[], side: Side) {
  const turns = new Map<string, Turn>();
  const choices = new Map<string, Choice>();
  const usual: Score = { wins: 0, draws: 0, losses: 0 };
  const theirs = side === 'white' ? 'w' : 'b';

  const played = games.filter(game => game.opponentSide === side && !game.startFen);
  for (let i = 0; i < played.length; i++) {
    if (i % GAMES_PER_CHUNK === 0) await new Promise(resolve => setTimeout(resolve));
    const game = played[i];
    addResult(usual, game, side);
    const chess = new Chess();
    const visited = new Set<string>();
    for (let ply = 0; ply < Math.min(game.moves.length, MISTAKE_PLIES); ply++) {
      const san = game.moves[ply];
      if (chess.turn() === theirs) {
        const key = positionKey(chess);
        // A repeated position counts once per game.
        if (!visited.has(key)) {
          visited.add(key);
          const line = game.moves.slice(0, ply);
          const turn = turns.get(key) ?? { line, fen: chess.fen(), seen: 0, moves: new Map() };
          turns.set(key, turn);
          turn.seen++;
          const move = turn.moves.get(san) ?? { count: 0 };
          turn.moves.set(san, move);
          move.count++;
          if (game.date && game.date > (move.last ?? '')) move.last = game.date;

          if (ply && ply <= TARGET_PLIES) {
            const choice = choices.get(key) ?? { line, fen: chess.fen(), games: 0, score: { wins: 0, draws: 0, losses: 0 }, replies: new Map() };
            choices.set(key, choice);
            choice.games++;
            addResult(choice.score, game, side);
            choice.replies.set(san, (choice.replies.get(san) ?? 0) + 1);
          }
        }
      }
      chess.move(san);
    }
  }
  return { turns: [...turns.values()], choices: [...choices.values()], usual };
}

/** Translates engine moves such as "g1f3" into "Nf3". */
function toSan(fen: string, moves: string[]): string[] {
  const chess = new Chess(fen);
  return moves.map(move => chess.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] }).san);
}

function openingOf(line: string[]): string | undefined {
  const chess = new Chess();
  let name: string | undefined;
  for (const move of line) {
    chess.move(move);
    name = openingAt(positionKey(chess)) ?? name;
  }
  return name;
}

async function findMistakes(turns: Turn[], evaluate: Evaluate, onProgress: (done: number, total: number) => void): Promise<Mistake[]> {
  const repeated = (turn: Turn) => Math.max(...[...turn.moves.values()].map(({ count }) => count));
  const candidates = turns.filter(turn => repeated(turn) > 1).sort((a, b) => repeated(b) - repeated(a)).slice(0, MAX_POSITIONS);

  /** What a move costs, or undefined when it ends the game. */
  const judge = async ({ fen }: Turn, san: string, nodes: number) => {
    const best = await evaluate(fen, nodes);
    const chess = new Chess(fen);
    const { from, to, promotion } = chess.move(san);
    if (best.moves[0] === from + to + (promotion ?? '') || chess.isGameOver()) return undefined;
    const after = await evaluate(chess.fen(), nodes);
    return { cost: best.chance - (100 - after.chance), better: best.moves[0], answer: after.moves, fenAfter: chess.fen() };
  };

  const suspects: { turn: Turn; san: string; count: number; last?: string; weight: number }[] = [];
  for (let i = 0; i < candidates.length; i++) {
    onProgress(i, candidates.length);
    for (const [san, { count, last }] of candidates[i].moves) {
      if (count < 2) continue;
      const verdict = await judge(candidates[i], san, QUICK_NODES);
      // A quick look is rough, so near misses get a second one too.
      if (verdict && verdict.cost >= MIN_COST * 0.7) {
        suspects.push({ turn: candidates[i], san, count, last, weight: count * verdict.cost });
      }
    }
  }

  const mistakes: Mistake[] = [];
  suspects.sort((a, b) => b.weight - a.weight);
  for (const { turn, san, count, last } of suspects) {
    if (mistakes.length === MISTAKES_SHOWN) break;
    const verdict = await judge(turn, san, THOROUGH_NODES);
    if (!verdict || verdict.cost < MIN_COST) continue;
    mistakes.push({
      line: [...turn.line, san], played: count, seen: turn.seen, last,
      better: toSan(turn.fen, [verdict.better])[0],
      answer: toSan(verdict.fenAfter, verdict.answer.slice(0, 3)),
      cost: Math.round(verdict.cost)
    });
  }
  return mistakes;
}

const startsWith = (line: string[], start: string[]) => start.every((move, i) => line[i] === move);

async function findTargets(choices: Choice[], usual: Score, evaluate: Evaluate): Promise<Target[]> {
  const ranked = choices
    .map(choice => ({ choice, drop: drop(choice.score, usual) }))
    .filter(({ choice, drop }) => points(choice.score).total >= MIN_TARGET_GAMES && drop >= MIN_DROP)
    // The same games often pass through several positions; the earliest is the one to aim for.
    .sort((a, b) => b.drop - a.drop || a.choice.line.length - b.choice.line.length);

  const targets: Target[] = [];
  for (const { choice: { line, fen, score, replies } } of ranked) {
    if (targets.length === TARGETS_SHOWN) break;
    // Positions along the same line would be the same advice twice.
    if (targets.some(target => startsWith(line, target.line) || startsWith(target.line, line))) continue;
    // Good results do not make a bad move worth copying.
    if (100 - (await evaluate(fen, QUICK_NODES)).chance < MIN_OWN_CHANCE) continue;
    const [reply] = [...replies].sort((a, b) => b[1] - a[1]);
    targets.push({ line, opening: openingOf(line), score, reply: reply && { move: reply[0], count: reply[1] } });
  }
  return targets;
}

/** Where to press this opponent when they play the given side. */
export async function findWeakSpots(
  games: DatedGame[], side: Side, evaluate: Evaluate, onProgress: (done: number, total: number) => void = () => {}
): Promise<WeakSpots> {
  const { turns, choices, usual } = await readGames(games, side);
  const targets = await findTargets(choices, usual, evaluate);
  return { targets, mistakes: await findMistakes(turns, evaluate, onProgress) };
}

/** Reads moves written with spaces between them, as in the address of a game; empty when any of them is impossible. */
export function readLine(text: string | null): string[] {
  const chess = new Chess();
  try {
    return (text ?? '').split(' ').filter(Boolean).map(san => chess.move(san).san);
  } catch {
    return [];
  }
}

/** "1. e4 c5 2. Nf3", or "3… Bg4" when it starts with Black's move. */
export function moveText(moves: readonly string[], firstPly = 0): string {
  return moves.map((san, i) => {
    const ply = firstPly + i;
    const number = (ply >> 1) + 1;
    return ply % 2 === 0 ? `${number}. ${san}` : i === 0 ? `${number}… ${san}` : san;
  }).join(' ');
}
