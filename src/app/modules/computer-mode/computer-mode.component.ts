import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { ChessBoardComponent } from '../chess-board/chess-board.component';
import { StockfishService } from './stockfish.service';
import { ChessBoardService } from '../chess-board/chess-board.service';
import { Subscription, firstValueFrom, timer } from 'rxjs';
import { Color } from 'src/app/chess-logic/models';
import { ChessPlayerService } from '../nav-menu/player.service';
import { take } from 'rxjs/operators';

@Component({
  selector: 'app-computer-mode',
  templateUrl: '../chess-board/chess-board.component.html',
  styleUrls: ['../chess-board/chess-board.component.css']
})
export class ComputerModeComponent extends ChessBoardComponent implements OnInit, OnDestroy {
  private computerSubscriptions$ = new Subscription();
  private moveTimeout: any;
  private MAX_MOVE_WAIT_TIME = 5000; // 5 seconds timeout for move

  constructor(private stockfishService: StockfishService) {
    super(inject(ChessBoardService), inject(ChessPlayerService));
  }

  public override ngOnInit(): void {
    super.ngOnInit();

    // Reset any previous subscriptions
    this.computerSubscriptions$.unsubscribe();
    this.computerSubscriptions$ = new Subscription();

    const computerConfigSubscription$ = this.stockfishService.computerConfiguration$.subscribe({
      next: (computerConfiguration) => {
        if (computerConfiguration.color === Color.White) this.flipBoard();
      }
    });

    const chessBoardStateSubscription$ = this.chessBoardService.chessBoardState$.subscribe({
      next: async (FEN: string) => {
        // Clear any previous move timeout
        if (this.moveTimeout) {
          clearTimeout(this.moveTimeout);
        }

        // Check game over condition
        if (this.chessBoard.isGameOver) {
          chessBoardStateSubscription$.unsubscribe();
          return;
        }

        const player: Color = FEN.split(" ")[1] === "w" ? Color.White : Color.Black;
        
        // Only process if it's computer's turn
        if (player !== this.stockfishService.computerConfiguration$.value.color) return;

        // Set a timeout to prevent indefinite waiting
        const movePromise = new Promise<void>((_, reject) => {
          this.moveTimeout = setTimeout(() => {
            console.error('Move calculation timed out');
            reject(new Error('Move calculation timed out'));
          }, this.MAX_MOVE_WAIT_TIME);
        });

        try {
          // Race between move calculation and timeout
          await Promise.race([
            this.calculateComputerMove(FEN),
            movePromise
          ]);
        } catch (error) {
          console.error('Error in computer move:', error);
          // Optionally, implement a fallback move strategy
        }
      }
    });

    this.computerSubscriptions$.add(chessBoardStateSubscription$);
    this.computerSubscriptions$.add(computerConfigSubscription$);
  }

  private async calculateComputerMove(FEN: string): Promise<void> {
    const { prevX, prevY, newX, newY, promotedPiece } = await firstValueFrom(
      this.stockfishService.getBestMove(FEN).pipe(take(1))
    );
    
    // Clear the timeout
    if (this.moveTimeout) {
      clearTimeout(this.moveTimeout);
    }

    // Update the board
    this.updateBoard(prevX, prevY, newX, newY, promotedPiece);
  }

  public override ngOnDestroy(): void {
    super.ngOnDestroy();
    
    // Clear any pending timeout
    if (this.moveTimeout) {
      clearTimeout(this.moveTimeout);
    }

    // Ensure all subscriptions are cleaned up
    this.computerSubscriptions$.unsubscribe();
  }
}