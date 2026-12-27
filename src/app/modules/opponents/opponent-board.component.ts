import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnInit, Output, inject } from '@angular/core';
import { Color, FENChar } from 'src/app/chess-logic/models';
import { ChessBoardComponent } from '../chess-board/chess-board.component';
import { ChessBoardService } from '../chess-board/chess-board.service';
import { MoveListComponent } from '../nav-menu/move-list.component';
import { ChessPlayerService } from '../nav-menu/player.service';
import { BotMove, OpponentBot } from './bot';

/** The usual board, with the opponent's bot playing one side. */
@Component({
  selector: 'app-opponent-board',
  standalone: true,
  imports: [CommonModule, MoveListComponent],
  templateUrl: '../chess-board/chess-board.component.html',
  styleUrls: ['../chess-board/chess-board.component.css', './opponent-board.component.css']
})
export class OpponentBoardComponent extends ChessBoardComponent implements OnInit {
  @Input({ required: true }) bot!: OpponentBot;
  @Input({ required: true }) botColor!: Color;
  /** Pause before each bot move, so replies do not feel instant. */
  @Input() pauseMs = 600;

  @Output() thinking = new EventEmitter<boolean>();
  @Output() played = new EventEmitter<BotMove>();
  @Output() failed = new EventEmitter<unknown>();

  private destroyed = false;

  constructor() {
    super(inject(ChessBoardService), inject(ChessPlayerService));
  }

  override ngOnInit(): void {
    super.ngOnInit();
    if (this.botColor === Color.White) this.flipBoard();
    // Waits for the parent to finish rendering before it hears that the bot is thinking.
    void Promise.resolve().then(() => this.playBotMove());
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
      const [choice] = await Promise.all([
        this.bot.choose(this.chessBoard.boardAsFEN),
        new Promise(resolve => setTimeout(resolve, this.pauseMs))
      ]);
      if (this.destroyed) return;
      const { from, to, promotion, color } = choice.move;
      const promoted = promotion && (color === 'w' ? promotion.toUpperCase() : promotion) as FENChar;
      // The player may be looking at an earlier position.
      this.gameHistoryPointer = this.gameHistory.length - 1;
      this.updateBoard(rank(from), file(from), rank(to), file(to), promoted ?? null);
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

const rank = (square: string) => Number(square[1]) - 1;
const file = (square: string) => square.charCodeAt(0) - 97;
