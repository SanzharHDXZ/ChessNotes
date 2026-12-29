import { TestBed } from '@angular/core/testing';
import { Color, FENChar } from 'src/app/chess-logic/models';
import { BotMove, OpponentBot } from './bot';
import { MaiaService } from './maia.service';
import { OpponentBoardComponent } from './opponent-board.component';

describe('OpponentBoardComponent', () => {
  const maia = new MaiaService();
  beforeAll(() => maia.load(), 30_000);
  beforeEach(() => spyOn(HTMLMediaElement.prototype, 'play').and.resolveTo());

  function setUp(botColor: Color, bot = new OpponentBot(new Map(), chess => maia.predict(chess, 1500))) {
    const board = TestBed.createComponent(OpponentBoardComponent).componentInstance;
    Object.assign(board, { bot, botColor, pause: () => 0 });
    const failures: unknown[] = [];
    board.failed.subscribe(error => failures.push(error));
    return { board, failures };
  }

  const settled = async (board: OpponentBoardComponent, botColor: Color) => {
    for (let i = 0; i < 400 && board.playerColor === botColor && !board.gameOverMessage; i++) {
      await new Promise(resolve => setTimeout(resolve, 5));
    }
  };

  /** Plays any move for the person, through the same clicks as the page. */
  function playAnything(board: OpponentBoardComponent): void {
    const [from, targets] = [...board.safeSquares][Math.floor(Math.random() * board.safeSquares.size)];
    const [x, y] = from.split(',').map(Number);
    const target = targets[Math.floor(Math.random() * targets.length)];
    board.move(x, y);
    board.move(target.x, target.y);
    if (board.isPromotionActive) board.promotePiece(board.playerColor === Color.White ? FENChar.WhiteQueen : FENChar.BlackQueen);
  }

  for (const botColor of [Color.White, Color.Black]) {
    it(`plays whole games as ${Color[botColor]} without an illegal move`, async () => {
      for (let games = 0; games < 3; games++) {
        const { board, failures } = setUp(botColor);
        board.ngOnInit();
        for (let turn = 0; turn < 100 && !board.gameOverMessage; turn++) {
          await settled(board, botColor);
          if (board.gameOverMessage) break;
          expect(board.playerColor).not.toBe(botColor);
          playAnything(board);
        }
        await settled(board, botColor);
        expect(failures).toEqual([]);
        // The random player may be mated early; otherwise all 100 turns must have been played.
        expect(!!board.gameOverMessage || board.gameHistory.length > 200).toBeTrue();
        expect(board.gameHistoryPointer).toBe(board.gameHistory.length - 1);
        board.ngOnDestroy();
      }
    }, 60_000);
  }

  it('does not let the player move the bot\'s pieces or move from an earlier position', async () => {
    const { board } = setUp(Color.Black);
    board.ngOnInit();
    board.move(1, 4);
    board.move(3, 4);
    board.move(6, 4);
    expect(board.isSquareSelected(6, 4)).toBeFalse();
    await settled(board, Color.Black);
    board.showPreviousPosition(0);
    board.move(1, 3);
    expect(board.isSquareSelected(1, 3)).toBeFalse();
    board.ngOnDestroy();
  });

  it('marks the moves that come from saved games', async () => {
    const move = (san: string, from: string, to: string, played: number, habit?: BotMove['habit']) =>
      ({ move: { san, from, to, color: 'w' }, played, seen: played, habit });
    const choose = jasmine.createSpy().and.returnValues(
      Promise.resolve(move('e4', 'e2', 'e4', 3)), Promise.resolve(move('Nf3', 'g1', 'f3', 0)),
      Promise.resolve(move('Bc4', 'f1', 'c4', 0, { played: 2, seen: 3 })));
    const { board } = setUp(Color.White, { choose } as unknown as OpponentBot);
    board.ngOnInit();
    await settled(board, Color.White);
    expect(board.arrivedFrom(3, 4)).toContain('0% ');
    expect(board.arrivedFrom(1, 4)).toBeNull();
    board.move(6, 4);
    board.move(4, 4);
    await settled(board, Color.White);
    expect(board.gameHistory).toHaveSize(4);
    expect([[...board.copiedMoves], [...board.habitMoves]]).toEqual([[1], []]);
    board.move(6, 0);
    board.move(5, 0);
    await settled(board, Color.White);
    expect([[...board.copiedMoves], [...board.habitMoves]]).toEqual([[1], [5]]);
    board.ngOnDestroy();
  });

  it('starts after a given line, with the opponent’s moves marked', async () => {
    const { board, failures } = setUp(Color.Black);
    // En passant, castling and a promotion on the way.
    board.line = 'e4 a6 e5 d5 exd6 Nf6 dxc7 g6 cxb8=Q Bg7 Nf3 O-O'.split(' ');
    board.ngOnInit();
    expect(board.gameHistory).toHaveSize(13);
    expect(board.gameHistoryPointer).toBe(12);
    expect(board.chessBoardView[7][1]).toBe(FENChar.WhiteQueen);
    expect(board.chessBoardView[7][6]).toBe(FENChar.BlackKing);
    expect([...board.copiedMoves]).toEqual([2, 4, 6, 8, 10, 12]);
    expect(board.playerColor).toBe(Color.White);
    board.move(1, 0);
    board.move(2, 0);
    await settled(board, Color.Black);
    expect(failures).toEqual([]);
    expect(board.gameHistory).toHaveSize(15);
    board.ngOnDestroy();
  });

  it('waits before it shows the move, and says that it is thinking', async () => {
    const { board } = setUp(Color.White);
    const pause = jasmine.createSpy().and.returnValue(300);
    const thinking: boolean[] = [];
    board.pause = pause;
    board.thinking.subscribe(value => thinking.push(value));
    const start = performance.now();
    board.ngOnInit();
    await settled(board, Color.White);
    expect(performance.now() - start).toBeGreaterThanOrEqual(295);
    expect(pause).toHaveBeenCalledOnceWith(false, 20);
    await Promise.resolve();
    expect(thinking).toEqual([true, false]);
    board.ngOnDestroy();
  });

  it('reports a failure and can try again', async () => {
    const choose = jasmine.createSpy().and.rejectWith(new Error('no model'));
    const { board, failures } = setUp(Color.White, { choose } as unknown as OpponentBot);
    board.ngOnInit();
    await new Promise(resolve => setTimeout(resolve, 20));
    expect(failures).toHaveSize(1);
    choose.and.callFake((fen: string) => new OpponentBot(new Map(), chess => maia.predict(chess, 1500)).choose(fen));
    await board.playBotMove();
    expect(board.playerColor).toBe(Color.Black);
    board.ngOnDestroy();
  });
});
