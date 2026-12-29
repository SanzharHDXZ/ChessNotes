import { ParsedGame } from './pgn-import';

/** Writes one game so that this site and other chess programs can read it back. */
export function toPgn(game: ParsedGame): string {
  const tags: [string, string | number | undefined][] = [
    ['Event', game.event ?? '?'], ['Site', '?'], ['Date', game.date ?? '????.??.??'], ['Round', '?'],
    ['White', game.white || '?'], ['Black', game.black || '?'], ['Result', game.result],
    ['WhiteElo', game.whiteElo], ['BlackElo', game.blackElo], ['TimeControl', game.timeControl],
    ['SetUp', game.startFen && 1], ['FEN', game.startFen]
  ];
  const [, turn = 'w', , , , firstNumber = '1'] = game.startFen?.split(' ') ?? [];
  const firstPly = (Number(firstNumber) - 1) * 2 + (turn === 'b' ? 1 : 0);
  const moves = game.moves.map((move, i) => {
    const ply = firstPly + i;
    const number = (ply >> 1) + 1;
    return ply % 2 === 0 ? `${number}. ${move}` : i === 0 ? `${number}... ${move}` : move;
  });
  return [
    ...tags.filter(([, value]) => value).map(([name, value]) => `[${name} "${String(value).replace(/"/g, "'")}"]`),
    '',
    [...moves, game.result].join(' ')
  ].join('\n');
}
