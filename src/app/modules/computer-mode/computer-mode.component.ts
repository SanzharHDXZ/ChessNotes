import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { ChessBoardComponent } from '../chess-board/chess-board.component';
import { ChessBoardService } from '../chess-board/chess-board.service';
import { Subscription, firstValueFrom } from 'rxjs';
import { Color, FENChar } from 'src/app/chess-logic/models';
import { MatDialog } from '@angular/material/dialog';

import { ChessUsernameDialogComponent } from '../nav-menu/chesscom-username-dialog';
import { PlayerService } from './player';
import { StockfishService } from './stockfish.service';

@Component({
  selector: 'app-computer-mode',
  templateUrl: '../chess-board/chess-board.component.html',
  styleUrls: ['../chess-board/chess-board.component.css']
})
export class ComputerModeComponent extends ChessBoardComponent implements OnInit, OnDestroy {
  private computerSubscriptions$ = new Subscription();
  private currentPlayerColor: Color = Color.White;

  constructor(
    private stockfishService: StockfishService,
    private dialog: MatDialog,
    private playerService: PlayerService
  ) {
    super(inject(ChessBoardService));
  }

  public override ngOnInit(): void {
    super.ngOnInit();

    const nickname = this.playerService.getNickname();
    if (nickname) {
      this.updatePlayer1Info(nickname, 'assets/images/chesscom.png');
    } else {
      this.openChessUsernameDialog();
    }

    // Subscribe to computer configuration changes
    const computerConfigSubscription$: Subscription = this.stockfishService.computerConfiguration$.subscribe({
      next: (computerConfiguration) => {
        // Store the player's color (opposite of computer's color)
        this.currentPlayerColor = computerConfiguration.color === Color.White ? Color.Black : Color.White;
        
        // Reset the board to initial position
        this.chessBoard.reset();
        
        // Update the board orientation based on player's color
        if (this.currentPlayerColor === Color.Black) {
          this.flipBoard();
        }
        
        // If computer plays as white, make its first move
        if (computerConfiguration.color === Color.White) {
          this.makeComputerMove(this.chessBoard.getFEN());
        }
      }
    });

    // Subscribe to board state changes
    const chessBoardStateSubscription$: Subscription = this.chessBoardService.chessBoardState$.subscribe({
      next: async (FEN: string) => {
        if (this.chessBoard.isGameOver) {
          chessBoardStateSubscription$.unsubscribe();
          return;
        }

        const currentTurn: Color = FEN.split(" ")[1] === "w" ? Color.White : Color.Black;
        
        // Make computer move if it's computer's turn
        if (currentTurn === this.stockfishService.computerConfiguration$.value.color) {
          this.makeComputerMove(FEN);
        }
      }
    });

    this.computerSubscriptions$.add(chessBoardStateSubscription$);
    this.computerSubscriptions$.add(computerConfigSubscription$);
  }

  private async makeComputerMove(FEN: string) {
    try {
      const { prevX, prevY, newX, newY, promotedPiece } = await firstValueFrom(this.stockfishService.getBestMove(FEN));
      this.updateBoard(prevX, prevY, newX, newY, promotedPiece);
    } catch (error) {
      console.error('Error making computer move:', error);
    }
  }

  private openChessUsernameDialog(): void {
    const dialogRef = this.dialog.open(ChessUsernameDialogComponent, {
      width: '400px',
      data: {
        opponent: 'computer',
        stockfishStrength: this.stockfishService.computerConfiguration$.value.level
      },
      disableClose: true
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.updatePlayer1Info(result.nickname, 'assets/images/chesscom.png');
        // Update Stockfish level if provided in the dialog result
        if (result.stockfishStrength) {
          this.stockfishService.computerConfiguration$.next({
            ...this.stockfishService.computerConfiguration$.value,
            level: result.stockfishStrength
          });
        }
      }
    });
  }

  public override updateBoard(prevX: number, prevY: number, newX: number, newY: number, promotedPiece: FENChar | null = null): void {
    super.updateBoard(prevX, prevY, newX, newY, promotedPiece);
  }

  public override move(x: number, y: number): void {
    super.move(x, y);
  }

  public override flipBoard(): void {
    super.flipBoard();
  }

  public override showPreviousPosition(index: number): void {
    super.showPreviousPosition(index);
  }

  public override closePawnPromotionDialog(): void {
    super.closePawnPromotionDialog();
  }

  public override ngOnDestroy(): void {
    super.ngOnDestroy();
    this.computerSubscriptions$.unsubscribe();
  }
}