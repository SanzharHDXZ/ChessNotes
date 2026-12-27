import { DownloadRequest, downloadGames, readUsername } from './game-download';
import { importPgn } from './pgn-import';

const game = (white: string, extra = {}) =>
  ({ pgn: `[White "${white}"]\n[Black "B"]\n\n1. e4 e5 *`, rated: true, rules: 'chess', time_class: 'blitz', ...extra });
const json = (body: unknown) => new Response(JSON.stringify(body));

describe('game download', () => {
  let fetchSpy: jasmine.Spy;
  const run = (download: Partial<DownloadRequest>, signal = new AbortController().signal, onProgress = (_: number) => {}) =>
    downloadGames({ site: 'chesscom', username: 'Rival', speed: 'any', limit: 100, ...download }, signal, onProgress);
  const requested = () => fetchSpy.calls.allArgs().map(([url]) => String(url));

  beforeEach(() => fetchSpy = spyOn(globalThis, 'fetch'));

  it('reads nicknames and profile links', () => {
    expect(['  Rival_1 ', '@rival', 'https://lichess.org/@/Rival-2/', 'https://www.chess.com/member/rival?x=1'].map(readUsername))
      .toEqual(['Rival_1', 'rival', 'Rival-2', 'rival']);
    expect(['', 'a', 'two words', 'x'.repeat(31)].map(readUsername)).toEqual([undefined, undefined, undefined, undefined]);
  });

  it('takes the newest suitable Chess.com games and stops at the limit', async () => {
    fetchSpy.and.returnValues(
      Promise.resolve(json({ archives: ['month/1', 'month/2', 'month/3'] })),
      Promise.resolve(json({ games: [game('Old'), game('Casual', { rated: false }), game('960', { rules: 'chess960' }), game('New')] })),
      Promise.resolve(json({ games: [game('Skipped'), game('Earlier')] }))
    );
    const progress: number[] = [];
    const { games } = await importPgn(await run({ limit: 3 }, undefined, n => progress.push(n)));
    expect(games.map(g => g.white)).toEqual(['New', 'Old', 'Earlier']);
    expect(requested()).toEqual(['https://api.chess.com/pub/player/rival/games/archives', 'month/3', 'month/2']);
    expect(progress).toEqual([2, 3]);
  });

  it('filters Chess.com games by speed', async () => {
    fetchSpy.and.returnValues(
      Promise.resolve(json({ archives: ['month/1'] })),
      Promise.resolve(json({ games: [game('Blitz'), game('Rapid', { time_class: 'rapid' }), game('Bullet', { time_class: 'bullet' })] }))
    );
    const { games } = await importPgn(await run({ speed: 'blitz-rapid' }));
    expect(games.map(g => g.white)).toEqual(['Rapid', 'Blitz']);
  });

  it('asks Lichess for rated games and counts them even when a chunk splits a header', async () => {
    const parts = ['[Event "a"]\n[White "A"]\n\n1. e4 *\n\n\n[Eve', 'nt "b"]\n[White "Б"]\n\n1. d4 *\n'];
    fetchSpy.and.resolveTo(new Response(new ReadableStream({
      start(controller) {
        parts.forEach(part => controller.enqueue(new TextEncoder().encode(part)));
        controller.close();
      }
    })));
    const progress: number[] = [];
    const { games } = await importPgn(await run({ site: 'lichess', speed: 'rapid', limit: 50 }, undefined, n => progress.push(n)));
    expect(games.map(g => g.white)).toEqual(['A', 'Б']);
    expect(progress.at(-1)).toBe(2);
    const url = new URL(requested()[0]);
    expect(url.pathname).toBe('/api/games/user/Rival');
    expect(['max', 'rated', 'perfType'].map(key => url.searchParams.get(key))).toEqual(['50', 'true', 'rapid']);
  });

  it('explains a missing player, a rate limit and a lost connection', async () => {
    fetchSpy.and.resolveTo(new Response('', { status: 404 }));
    await expectAsync(run({})).toBeRejectedWithError(/Chess\.com has no player called Rival/);
    fetchSpy.and.resolveTo(new Response('', { status: 429 }));
    await expectAsync(run({ site: 'lichess' })).toBeRejectedWithError(/Wait a minute/);
    fetchSpy.and.rejectWith(new TypeError('Failed to fetch'));
    await expectAsync(run({})).toBeRejectedWithError(/Could not reach Chess\.com/);
  });
});
