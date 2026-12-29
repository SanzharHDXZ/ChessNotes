export type Site = 'chesscom' | 'lichess';
export type Speed = 'any' | 'blitz-rapid' | 'bullet' | 'blitz' | 'rapid';

export const SPEED_NAMES: Record<Speed, string> = {
  'blitz-rapid': 'Blitz and rapid', rapid: 'Rapid', blitz: 'Blitz', bullet: 'Bullet', any: 'All speeds'
};
/** Reading the games takes some seconds per thousand, so there is a ceiling. */
export const GAME_LIMITS: readonly number[] = [50, 100, 200, 500, 1000, 2000, 3000];
/** What the forms offer first. */
export const DEFAULT_SPEED: Speed = 'blitz-rapid';
export const DEFAULT_LIMIT = 500;

export const SITE_NAMES: Record<Site, string> = { chesscom: 'Chess.com', lichess: 'Lichess' };

export interface DownloadRequest {
  site: Site;
  username: string;
  speed: Speed;
  /** The most recent rated games, at most this many. */
  limit: number;
}

/** A failure with a message that can be shown to the person as it is. */
export class DownloadError extends Error {}

const SPEEDS: Record<Speed, string[]> = {
  any: [],
  'blitz-rapid': ['blitz', 'rapid'],
  bullet: ['bullet'],
  blitz: ['blitz'],
  rapid: ['rapid']
};

/** Accepts a nickname or a link to a profile; returns undefined when it cannot be either. */
export function readUsername(text: string): string | undefined {
  const name = text.trim().replace(/[?#].*$/, '').replace(/\/+$/, '').split('/').pop()!.replace(/^@/, '');
  return /^[\w-]{2,30}$/.test(name) ? name : undefined;
}

async function request(url: string, { site, username }: DownloadRequest, signal: AbortSignal, accept: string): Promise<Response> {
  const name = SITE_NAMES[site];
  let response: Response;
  try {
    response = await fetch(url, { signal, headers: { Accept: accept } });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new DownloadError(`Could not reach ${name}. Check your connection and try again.`);
  }
  if (response.status === 404) throw new DownloadError(`${name} has no player called ${username}.`);
  if (response.status === 429) throw new DownloadError(`${name} is limiting requests. Wait a minute and try again.`);
  if (!response.ok) throw new DownloadError(`${name} did not send the games (error ${response.status}). Try again later.`);
  return response;
}

async function downloadLichess(download: DownloadRequest, signal: AbortSignal, onProgress: (games: number) => void): Promise<string> {
  const query = new URLSearchParams({
    max: String(download.limit), rated: 'true', clocks: 'false', evals: 'false', opening: 'false'
  });
  if (SPEEDS[download.speed].length) query.set('perfType', SPEEDS[download.speed].join(','));
  const url = `https://lichess.org/api/games/user/${encodeURIComponent(download.username)}?${query}`;
  const response = await request(url, download, signal, 'application/x-chess-pgn');

  // Lichess sends games one by one, so the count can grow as they arrive.
  const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
  let pgn = '';
  let games = 0;
  let counted = 0;
  try {
    for (let part = await reader.read(); !part.done; part = await reader.read()) {
      pgn += part.value;
      for (let next = pgn.indexOf('[Event "', counted); next !== -1; next = pgn.indexOf('[Event "', counted)) {
        games++;
        counted = next + 1;
      }
      onProgress(games);
    }
  } catch (error) {
    if (signal.aborted) throw error;
    throw new DownloadError('The connection to Lichess was lost. Try again.');
  }
  return pgn;
}

interface ChesscomGame {
  pgn?: string;
  rated: boolean;
  rules: string;
  time_class: string;
}

async function downloadChesscom(download: DownloadRequest, signal: AbortSignal, onProgress: (games: number) => void): Promise<string> {
  const player = `https://api.chess.com/pub/player/${encodeURIComponent(download.username.toLowerCase())}`;
  const speeds = SPEEDS[download.speed];
  const { archives } = await (await request(`${player}/games/archives`, download, signal, 'application/json')).json() as { archives: string[] };

  // Chess.com keeps one file per month, oldest first. It asks for one request at a time.
  const picked: string[] = [];
  for (const month of [...archives].reverse()) {
    const { games } = await (await request(month, download, signal, 'application/json')).json() as { games: ChesscomGame[] };
    for (const game of games.reverse()) {
      if (picked.length === download.limit) break;
      if (game.pgn && game.rated && game.rules === 'chess' && (!speeds.length || speeds.includes(game.time_class))) picked.push(game.pgn);
    }
    onProgress(picked.length);
    if (picked.length === download.limit) break;
  }
  return picked.join('\n\n');
}

/** Fetches a player's latest rated games as PGN, straight from the site's public API. */
export function downloadGames(download: DownloadRequest, signal: AbortSignal, onProgress: (games: number) => void): Promise<string> {
  return (download.site === 'lichess' ? downloadLichess : downloadChesscom)(download, signal, onProgress);
}
