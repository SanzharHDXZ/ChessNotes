import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnInit, Output, inject } from '@angular/core';
import { Chess } from 'chess.js';
import { Color, FENChar } from 'src/app/chess-logic/models';
import { ChessBoardComponent } from '../chess-board/chess-board.component';
import { ChessBoardService } from '../chess-board/chess-board.service';
import { MoveListComponent } from '../nav-menu/move-list.component';
import { BotMove, OpponentBot, thinkingMs } from './bot';

/** The usual board, with the opponent's bot playing one side. */
@Component({
  selector: 'app-opponent-board',
  standalone: true,
  imports: [CommonModule, MoveListComponent],
  templateUrl: '../chess-board/chess-board.component.html',
  styleUrls: ['../chess-board/chess-board.component.css']
})
export class OpponentBoardComponent extends ChessBoardComponent implements OnInit {
  @Input({ required: true }) bot!: OpponentBot;
  @Input({ required: true }) botColor!: Color;
  /** Moves already on the board when the game starts. */
  @Input() line: readonly string[] = [];
  /** The bot finds a move at once, but shows it only after this time. */
  pause = thinkingMs;

  @Output() thinking = new EventEmitter<boolean>();
  @Output() played = new EventEmitter<BotMove>();
  @Output() failed = new EventEmitter<unknown>();

  private destroyed = false;

  constructor() {
    super(inject(ChessBoardService));
  }

  override ngOnInit(): void {
    super.ngOnInit();
    if (this.botColor === Color.White) this.flipBoard();
    this.playLine();
    // Waits for the parent to finish rendering before it hears that the bot is thinking.
    void Promise.resolve().then(() => this.playBotMove());
  }

  private playLine(): void {
    if (!this.line.length) return;
    const chess = new Chess();
    for (const san of this.line) {
      const { from, to, promotion, color } = chess.move(san);
      this.chessBoard.move(rank(from), file(from), rank(to), file(to), promotedPiece(promotion, color));
      // The line comes from the opponent's games.
      if ((color === 'w') === (this.botColor === Color.White)) this.copiedMoves.add(this.gameHistory.length - 1);
    }
    this.showPreviousPosition(this.gameHistory.length - 1);
  }

  override ngOnDestroy(): void {
    this.destroyed = true;
    super.ngOnDestroy();
  }

  override move(x: number, y: number): void {
    const lookingBack = this.gameHistoryPointer !== this.gameHistory.length - 1;
    if (this.playerColor === this.botColor || lookingBack) return;
    super.move(x, y);
  }

  /** Also used to try again after a failure. */
  async playBotMove(): Promise<void> {
    if (this.destroyed || this.playerColor !== this.botColor || this.gameOverMessage !== undefined) return;
    this.thinking.emit(true);
    try {
      const start = performance.now();
      const choice = await this.bot.choose(this.chessBoard.boardAsFEN);
      const legalMoves = [...this.safeSquares.values()].reduce((sum, targets) => sum + targets.length, 0);
      const left = this.pause(choice.played > 0 || !!choice.habit, legalMoves) - (performance.now() - start);
      await new Promise(resolve => setTimeout(resolve, left));
      if (this.destroyed) return;
      const { from, to, promotion, color } = choice.move;
      // The player may be looking at an earlier position.
      this.gameHistoryPointer = this.gameHistory.length - 1;
      this.updateBoard(rank(from), file(from), rank(to), file(to), promotedPiece(promotion, color));
      if (choice.played) this.copiedMoves.add(this.gameHistory.length - 1);
      if (choice.habit) this.habitMoves.add(this.gameHistory.length - 1);
      this.played.emit(choice);
    } catch (error) {
      if (!this.destroyed) this.failed.emit(error);
    } finally {
      if (!this.destroyed) this.thinking.emit(false);
    }
  }

  protected override updateBoard(prevX: number, prevY: number, newX: number, newY: number, promotedPiece: FENChar | null): void {
    super.updateBoard(prevX, prevY, newX, newY, promotedPiece);
    void this.playBotMove();
  }
}

const promotedPiece = (type: string | undefined, color: 'w' | 'b') =>
  type ? (color === 'w' ? type.toUpperCase() : type) as FENChar : null;
const rank = (square: string) => Number(square[1]) - 1;
const file = (square: string) => square.charCodeAt(0) - 97;
