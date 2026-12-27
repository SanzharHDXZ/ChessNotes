import { Chess } from 'chess.js';

export type Side = 'white' | 'black';

export interface ParsedGame {
  /** Empty when the PGN does not name the player. */
  white: string;
  black: string;
  whiteElo?: number;
  blackElo?: number;
  result: string;
  date?: string;
  event?: string;
  timeControl?: string;
  /** Set only when the game does not begin from the usual starting position. */
  startFen?: string;
  /** Moves in standard algebraic notation. */
  moves: string[];
}

export interface SkippedGame {
  label: string;
  reason: string;
}

export interface PgnImport {
  games: ParsedGame[];
  skipped: SkippedGame[];
  duplicates: number;
  /** Games whose players were named only in the title of a Lichess study chapter. */
  namesFromTitle: number;
}

export interface PlayerOption {
  key: string;
  name: string;
  games: number;
}

export interface OpponentGame {
  game: ParsedGame;
  side: Side;
}

const TAG = /\[\s*(\w+)\s+"([^"\n]*)"\s*\]/y;
const RESULT = /(?:1-0|0-1|1\/2-1\/2|\*)(?=\s|$)/y;
const GAMES_PER_CHUNK = 25;

function matchAt(pattern: RegExp, text: string, index: number): RegExpExecArray | null {
  pattern.lastIndex = index;
  return pattern.exec(text);
}

/** Rewrites harmless spellings that chess.js rejects. */
function normalizePgn(text: string): string {
  return text
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .replace(/\u00A0/g, ' ')
    .replace(/^%.*$/gm, '')
    .replace(/\\"/g, "'")
    .replace(/½\s*[-–—]\s*½/g, '1/2-1/2')
    .replace(/(^|\s)(1|0|1\/2)[–—](0|1|1\/2)(?=\s|$)/g, '$1$2-$3');
}

/** Splits a file into single games, ignoring anything that looks like a boundary inside a comment. */
export function splitPgn(source: string): string[] {
  const text = normalizePgn(source);
  const games: string[] = [];
  let start = 0;
  let hasTags = false;
  let hasMoves = false;
  let inComment = false;
  let variationDepth = 0;

  const finish = (end: number) => {
    if (hasTags || hasMoves) games.push(text.slice(start, end).trim());
    start = end;
    hasTags = hasMoves = inComment = false;
    variationDepth = 0;
  };

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (inComment) {
      // An unclosed comment must not swallow the games that follow it.
      if (char === '[' && text.slice(i - 2, i) === '\n\n' && matchAt(TAG, text, i)?.[1] === 'Event') {
        finish(i);
        i--;
      } else if (char === '}') {
        inComment = false;
      }
      continue;
    }

    if (/\s/.test(char)) continue;

    if (char === '{') {
      inComment = true;
      continue;
    }
    if (char === ';') {
      const lineEnd = text.indexOf('\n', i);
      i = lineEnd === -1 ? text.length : lineEnd;
      continue;
    }

    const tag = char === '[' ? matchAt(TAG, text, i) : null;
    if (tag) {
      if (hasMoves) finish(i);
      if (!hasTags) start = i;
      hasTags = true;
      i += tag[0].length - 1;
      continue;
    }

    if (char === '(') variationDepth++;
    if (char === ')') variationDepth = Math.max(0, variationDepth - 1);

    const result = variationDepth === 0 && (i === 0 || /[\s})\]]/.test(text[i - 1]))
      ? matchAt(RESULT, text, i)
      : null;
    if (result) {
      finish(i + result[0].length);
      i = start - 1;
      continue;
    }

    hasMoves = true;
  }

  finish(text.length);
  return games;
}

/**
 * Leaves only the tags and the moves that were played. Analysis is not needed here, and chess.js
 * rejects some of it, such as the two comments in a row that Lichess writes after a mistake.
 */
function withoutAnalysis(pgn: string): string {
  let kept = '';
  let depth = 0;
  for (let i = 0; i < pgn.length; i++) {
    const char = pgn[i];
    const tag = char === '[' ? matchAt(TAG, pgn, i) : null;
    if (tag) {
      if (!depth) kept += tag[0];
      i += tag[0].length - 1;
    } else if (char === '{' || char === ';') {
      const end = pgn.indexOf(char === '{' ? '}' : '\n', i);
      // Moves may be lost inside an unclosed comment, so the game must be reported, not cut short.
      if (end === -1 && char === '{') return pgn;
      i = end === -1 ? pgn.length : end;
      kept += ' ';
    } else if (char === '(') {
      depth++;
    } else if (char === ')') {
      if (!depth--) return pgn;
      kept += ' ';
    } else if (!depth) {
      kept += char;
    }
  }
  return depth ? pgn : kept;
}

/** Lichess studies have no player tags; people usually title a chapter "White - Black". */
function namesInTitle(tags: Record<string, string>): [string, string] | undefined {
  const title = tags['ChapterName']
    ?? (/\/study\//.test(tags['Site'] ?? '') ? tags['Event']?.replace(/^.*?: /, '') : undefined);
  if (!title || /\d/.test(title)) return undefined;
  const spaced = title.split(/\s+(?:vs?\.?|против|[-–—])\s+/i);
  if (spaced.length === 2 && spaced.every(name => /\p{L}/u.test(name))) return [spaced[0].trim(), spaced[1].trim()];
  // Without spaces a hyphen may belong to a name or an opening, so both sides must be full names.
  const tight = title.split(/[-–—]/).map(name => name.trim());
  return tight.length === 2 && tight.every(name => /\p{L}\s+\p{L}/u.test(name)) ? [tight[0], tight[1]] : undefined;
}

/** Studies often leave the result tag as "*" and write the real result in the last comment. */
function readResult(pgn: string, chess: Chess): string {
  const tagged = chess.getHeaders()['Result'];
  if (tagged && tagged !== '*') return tagged;
  const noted = /\{\s*(1-0|0-1|1\/2-1\/2)(?=[\s.}])[^}]*\}\s*\*?\s*$/.exec(pgn)?.[1];
  return noted ?? (chess.isCheckmate() ? (chess.turn() === 'w' ? '0-1' : '1-0') : '*');
}

function readTags(pgn: string): Record<string, string> {
  const tags: Record<string, string> = {};
  for (const [, name, value] of pgn.matchAll(new RegExp(TAG.source, 'g'))) {
    tags[name] ??= value.trim();
  }
  return tags;
}

/** PGN writes unknown values as "?", "-" or "????.??.??". */
function known(value: string | undefined): string | undefined {
  return value && /[^?.\-\s]/.test(value) ? value : undefined;
}

function rating(value: string | undefined): number | undefined {
  const parsed = Number.parseInt(value ?? '', 10);
  return parsed > 0 ? parsed : undefined;
}

function parseGame(pgn: string): { game: ParsedGame; namesFromTitle: boolean } | SkippedGame {
  const tags = readTags(pgn);
  let white = known(tags['White']) ?? '';
  let black = known(tags['Black']) ?? '';
  const titleNames = white || black ? undefined : namesInTitle(tags);
  if (titleNames) [white, black] = titleNames;
  const label = white || black
    ? `${white || 'Unnamed'} – ${black || 'Unnamed'}`
    : known(tags['ChapterName']) ?? known(tags['Event']) ?? pgn.replace(/\s+/g, ' ').slice(0, 40);

  const variant = known(tags['Variant']);
  if (variant && !/^(standard|chess|from position)$/i.test(variant)) {
    return { label, reason: `${variant} games are not supported` };
  }

  const chess = new Chess();
  try {
    chess.loadPgn(withoutAnalysis(pgn));
  } catch (error) {
    const move = /Invalid move in PGN: (.+)/.exec(error instanceof Error ? error.message : '')?.[1];
    return { label, reason: move ? `Illegal or unreadable move: ${move}` : 'Could not read the moves' };
  }

  const moves = chess.history();
  if (!moves.length) return { label, reason: 'No moves' };

  const game: ParsedGame = {
    white,
    black,
    whiteElo: rating(tags['WhiteElo']),
    blackElo: rating(tags['BlackElo']),
    result: readResult(pgn, chess),
    date: known(tags['Date']) ?? known(tags['UTCDate']),
    event: known(tags['Event']),
    timeControl: known(tags['TimeControl']),
    startFen: known(tags['FEN']),
    moves
  };
  return { game, namesFromTitle: !!titleNames };
}

/** Treats "Carlsen, Magnus" and "magnus carlsen" as the same player. */
export function nameKey(name: string): string {
  return name.toLowerCase().split(/[\s,]+/).filter(Boolean).sort().join(' ');
}

function playerKey(game: ParsedGame, side: Side): string {
  return nameKey(game[side]) || `?${side}`;
}

/** Identifies the same game even when it comes from another file. */
export function gameKey(game: ParsedGame): string {
  return [nameKey(game.white), nameKey(game.black), game.date ?? '', game.startFen ?? '', game.moves.join(' ')].join('|');
}

/** Reads every game it can and reports the rest instead of failing the whole file. */
export async function importPgn(
  source: string,
  onProgress: (done: number, total: number) => void = () => {}
): Promise<PgnImport> {
  const chunks = splitPgn(source);
  const games = new Map<string, ParsedGame>();
  const skipped: SkippedGame[] = [];
  let duplicates = 0;
  let namesFromTitle = 0;

  for (let i = 0; i < chunks.length; i++) {
    if (i % GAMES_PER_CHUNK === 0) {
      onProgress(i, chunks.length);
      await new Promise(resolve => setTimeout(resolve));
    }
    const parsed = parseGame(chunks[i]);
    if ('reason' in parsed) {
      skipped.push(parsed);
      continue;
    }
    const key = gameKey(parsed.game);
    if (games.has(key)) {
      duplicates++;
      continue;
    }
    games.set(key, parsed.game);
    if (parsed.namesFromTitle) namesFromTitle++;
  }

  return { games: [...games.values()], skipped, duplicates, namesFromTitle };
}

/** Everyone who appears in the games, most frequent first. */
export function listPlayers(games: ParsedGame[]): PlayerOption[] {
  const players = new Map<string, PlayerOption>();
  for (const game of games) {
    for (const side of ['white', 'black'] as const) {
      const key = playerKey(game, side);
      const player = players.get(key);
      if (player) player.games++;
      else players.set(key, { key, name: game[side] || (side === 'white' ? 'Unnamed (White)' : 'Unnamed (Black)'), games: 1 });
    }
  }
  return [...players.values()].sort((a, b) => b.games - a.games);
}

/** Keeps the games where exactly one side is the opponent; both sides matching is ambiguous. */
export function pickOpponentGames(games: ParsedGame[], keys: ReadonlySet<string>): OpponentGame[] {
  return games.flatMap((game): OpponentGame[] => {
    const white = keys.has(playerKey(game, 'white'));
    const black = keys.has(playerKey(game, 'black'));
    return white === black ? [] : [{ game, side: white ? 'white' : 'black' }];
  });
}

/** Older chess programs save Cyrillic names in Windows-1251 rather than UTF-8. */
export function decodePgn(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1251').decode(bytes);
  }
}
