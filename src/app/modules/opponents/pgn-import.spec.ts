import { ParsedGame, decodePgn, importPgn, listPlayers, pickOpponentGames, splitPgn } from './pgn-import';

const pgn = (white: string, black: string, moves = '1. e4 e5 2. Nf3 Nc6 1-0', extra = '') =>
  `[Event "Test"]\n[White "${white}"]\n[Black "${black}"]\n${extra}\n${moves}\n`;

const read = async (text: string) => (await importPgn(text)).games;

describe('PGN import', () => {
  it('reads one game with its details', async () => {
    const [game] = await read(pgn('Aidos', 'Dana', '1. e4 {[%clk 0:03:00]} e5 (1... c5 2. Nf3) 2. Nf3 $1 1-0',
      '[Date "2026.05.01"]\n[WhiteElo "1850"]\n[BlackElo "?"]\n'));
    expect(game).toEqual(jasmine.objectContaining({
      white: 'Aidos', black: 'Dana', whiteElo: 1850, blackElo: undefined, date: '2026.05.01', result: '1-0', moves: ['e4', 'e5', 'Nf3']
    }));
  });

  it('reads games that have no headers, one after another', async () => {
    const games = await read('1. e4 e5 1-0\n\n1. d4 d5 0-1 1. c4 *');
    expect(games.map(g => g.moves[0])).toEqual(['e4', 'd4', 'c4']);
  });

  it('does not split inside comments or variations', () => {
    expect(splitPgn(pgn('A', 'B', '1. e4 {drawn 1/2-1/2 or 1-0 [Event "no"]} e5 (1... c5 1-0) 1-0'))).toHaveSize(1);
  });

  it('ignores a comment between games', async () => {
    expect(await read(`${pgn('A', 'B')}{note}\n${pgn('C', 'D')}`)).toHaveSize(2);
  });

  it('keeps later games when a comment is never closed', async () => {
    const result = await importPgn(`${pgn('A', 'B', '1. e4 {oops e5 1-0')}\n${pgn('C', 'D')}`);
    expect(result.games.map(g => g.white)).toEqual(['C']);
    expect(result.skipped.map(g => g.label)).toEqual(['A – B']);
  });

  it('accepts Windows line endings, zero castling, ½-½, escaped quotes and % lines', async () => {
    const [game] = await read(`\uFEFF% exported\n${pgn('Ann \\"Ace\\" B', 'C', '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. 0-0 ½-½')}`.replace(/\n/g, '\r\n'));
    expect(game.white).toBe(`Ann 'Ace' B`);
    expect(game.moves[6]).toBe('O-O');
    expect(game.result).toBe('1/2-1/2');
  });

  it('skips bad games with a reason and keeps the good ones', async () => {
    const result = await importPgn([
      pgn('A', 'B', '1. e4 e5 2. Ke3 1-0'), pgn('C', 'D', '1-0'), pgn('E', 'F', '1. e4 *', '[Variant "Chess960"]\n'), pgn('G', 'H')
    ].join('\n'));
    expect(result.games.map(g => g.white)).toEqual(['G']);
    expect(result.skipped.map(g => g.reason)).toEqual([
      'Illegal or unreadable move: Ke3', 'No moves', 'Chess960 games are not supported'
    ]);
  });

  it('reads an annotated Lichess study chapter like its plain version', async () => {
    const tags = '[Event "Club: Ann Bee-Cid Dow"]\n[Result "*"]\n[ChapterName "Ann Bee-Cid Dow"]\n\n';
    const annotated = `${tags}1. f3 { [%eval -0.7] } 1... e5 { [%eval -0.8] } (1... d5 2. e4 (2. d4 { [%csl Gd6] })) `
      + '2. g4?? { [%eval #-1] } { Blunder. d4 was best. } (2. d4) 2... Qh4# { 0-1 } *';
    const result = await importPgn(`${annotated}\n\n${tags}1. f3 e5 2. g4 Qh4# *`);
    expect(result.games).toEqual([jasmine.objectContaining({
      white: 'Ann Bee', black: 'Cid Dow', result: '0-1', moves: ['f3', 'e5', 'g4', 'Qh4#']
    })]);
    expect([result.duplicates, result.namesFromTitle, result.skipped.length]).toEqual([1, 1, 0]);
  });

  it('takes names only from titles that look like two players', async () => {
    const titles = ['Ann vs Bob', 'Иванов – Петров', 'Caro-Kann Defense', 'Chapter 1 - Intro', 'Endgames'];
    const games = await read(titles.map(title => `[ChapterName "${title}"]\n\n1. e4 *`).join('\n\n'));
    expect(games.map(g => [g.white, g.black])).toEqual([['Ann', 'Bob'], ['Иванов', 'Петров'], ['', '']]);
  });

  it('keeps brackets in tags and reports a variation that is never closed', async () => {
    const result = await importPgn(`${pgn('Ann (USA)', 'B {x}; y')}\n${pgn('C', 'D', '1. e4 (1. d4 d5 1-0')}`);
    expect(result.games.map(g => [g.white, g.black])).toEqual([['Ann (USA)', 'B {x}; y']]);
    expect(result.skipped.map(g => g.label)).toEqual(['C – D']);
  });

  it('counts repeated games once', async () => {
    const result = await importPgn(pgn('Carlsen, Magnus', 'B') + pgn('Magnus Carlsen', 'B') + pgn('C', 'B'));
    expect(result.games).toHaveSize(2);
    expect(result.duplicates).toBe(1);
  });

  it('finds nothing in empty text', async () => {
    expect(await importPgn(' \n ')).toEqual({ games: [], skipped: [], duplicates: 0, namesFromTitle: 0 });
  });

  it('decodes UTF-8 and Windows-1251 names', () => {
    expect(decodePgn(new TextEncoder().encode('Иван').buffer as ArrayBuffer)).toBe('Иван');
    expect(decodePgn(new Uint8Array([0xc8, 0xe2, 0xe0, 0xed]).buffer)).toBe('Иван');
  });
});

describe('choosing the opponent', () => {
  let games: ParsedGame[];
  beforeEach(async () => games = await read(pgn('Carlsen, Magnus', 'B') + pgn('C', 'magnus carlsen') + pgn('M. Carlsen', 'D') + '1. d4 *'));

  it('groups word order and case, most frequent first', () => {
    expect(listPlayers(games)[0]).toEqual({ key: 'carlsen magnus', name: 'Carlsen, Magnus', games: 2 });
  });

  it('works out the side in each game across spellings', () => {
    expect(pickOpponentGames(games, new Set(['carlsen magnus', 'carlsen m.'])).map(g => g.side)).toEqual(['white', 'black', 'white']);
  });

  it('lets an unnamed side be the opponent', () => {
    expect(pickOpponentGames(games, new Set(['?black'])).map(g => g.game.moves[0])).toEqual(['d4']);
  });

  it('leaves out games where both sides are ticked', () => {
    expect(pickOpponentGames(games, new Set(['carlsen magnus', 'b'])).map(g => g.side)).toEqual(['black']);
  });
});
