import { toPgn } from './pgn-export';
import { ParsedGame, importPgn } from './pgn-import';

describe('toPgn', () => {
  it('writes games that can be read back unchanged', async () => {
    const games: ParsedGame[] = [
      { white: 'Dana', black: 'Omar', whiteElo: 1810, blackElo: 1765, result: '1-0', date: '2026.03.01', event: 'City Open', timeControl: '180+2',
        startFen: undefined, moves: ['e4', 'e5', 'Nf3'] },
      { white: '', black: 'Omar', whiteElo: undefined, blackElo: undefined, result: '*', date: undefined, event: undefined, timeControl: undefined,
        startFen: '4k3/8/8/8/8/8/p7/4K3 b - - 0 12', moves: ['a1=Q+', 'Ke2', 'Qb2+'] }
    ];
    const read = await importPgn(games.map(toPgn).join('\n\n'));
    expect(read.skipped).toEqual([]);
    expect(read.games).toEqual(games);
    expect(toPgn(games[0])).toContain('\n\n1. e4 e5 2. Nf3 1-0');
    expect(toPgn(games[1])).toContain('\n\n12... a1=Q+ 13. Ke2 Qb2+ *');
  });

  it('keeps a quotation mark in a name from ending the tag', () => {
    expect(toPgn({ white: 'Dana "D" K', black: 'Omar', result: '*', moves: ['e4'] })).toContain(`[White "Dana 'D' K"]`);
  });
});
