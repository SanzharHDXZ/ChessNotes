import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { ChessBoardComponent } from '../chess-board/chess-board.component';
import { ChessBoardService } from '../chess-board/chess-board.service';
import { Subscription, firstValueFrom, timer } from 'rxjs';
import { Color } from 'src/app/chess-logic/models';
import { ChessPlayerService } from '../nav-menu/player.service';
import { take } from 'rxjs/operators';

import { BehaviorSubject } from 'rxjs';
import { ChessStyleApiService } from './styleapi.service';

@Component({
  selector: 'app-mimic-player-mode',
  templateUrl: '../chess-board/chess-board.component.html',
  styleUrls: ['../chess-board/chess-board.component.css']
})
export class MimicPlayerModeComponent extends ChessBoardComponent implements OnInit, OnDestroy {
  private mimicSubscriptions$ = new Subscription();
  private moveTimeout: any;
  private MAX_MOVE_WAIT_TIME = 10000; // 10 seconds timeout for move
  
  // Configuration for the mimicked player
  public mimicConfiguration$ = new BehaviorSubject<{
    username: string;
    color: Color;
  }>({ 
    username: '', 
    color: Color.Black 
  });
  
  // Status message for loading/errors
  public statusMessage = '';
  public isProcessing = false;

  constructor(
    private chessStyleApiService: ChessStyleApiService,
    chessBoardService: ChessBoardService,
    chessPlayerService: ChessPlayerService
  ) {
    super(chessBoardService, chessPlayerService);
  }

  public override ngOnInit(): void {
    super.ngOnInit();

    // Reset any previous subscriptions
    this.mimicSubscriptions$.unsubscribe();
    this.mimicSubscriptions$ = new Subscription();

    const mimicConfigSubscription$ = this.mimicConfiguration$.subscribe({
      next: (config) => {
        if (config.color === Color.White) this.flipBoard();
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
        const mimicConfig = this.mimicConfiguration$.value;
        
        // Only process if it's mimicked player's turn and we have a username
        if (player !== mimicConfig.color || !mimicConfig.username) return;

        this.isProcessing = true;
        this.statusMessage = `${mimicConfig.username} is thinking...`;

        // Set a timeout to prevent indefinite waiting
        const movePromise = new Promise<void>((_, reject) => {
          this.moveTimeout = setTimeout(() => {
            console.error('Move calculation timed out');
            this.statusMessage = 'Move calculation timed out, try again';
            this.isProcessing = false;
            reject(new Error('Move calculation timed out'));
          }, this.MAX_MOVE_WAIT_TIME);
        });

        try {
          // Race between move calculation and timeout
          await Promise.race([
            this.calculateMimicMove(FEN),
            movePromise
          ]);
        } catch (error) {
          console.error('Error in mimic move:', error);
          this.statusMessage = 'Error getting move, try again';
          this.isProcessing = false;
        }
      }
    });

    this.mimicSubscriptions$.add(chessBoardStateSubscription$);
    this.mimicSubscriptions$.add(mimicConfigSubscription$);
  }

  private async calculateMimicMove(FEN: string): Promise<void> {
    try {
      const username = this.mimicConfiguration$.value.username;
      
      const move = await firstValueFrom(
        this.chessStyleApiService.getMimicMove(username, FEN).pipe(take(1))
      );
      
      // Clear the timeout
      if (this.moveTimeout) {
        clearTimeout(this.moveTimeout);
      }

      // Update the board
      this.updateBoard(move.prevX, move.prevY, move.newX, move.newY, move.promotedPiece);
      
      this.statusMessage = ''; // Clear status message
      this.isProcessing = false;
    } catch (error) {
      console.error('Failed to get mimic move:', error);
      this.statusMessage = 'Failed to calculate move';
      this.isProcessing = false;
      throw error; // Re-throw to trigger timeout handling
    }
  }

  /**
   * Set the username of the player to mimic
   */
  public setMimicUsername(username: string, color: Color = Color.Black): void {
    this.mimicConfiguration$.next({ username, color });
  }

  public override ngOnDestroy(): void {
    super.ngOnDestroy();
    
    // Clear any pending timeout
    if (this.moveTimeout) {
      clearTimeout(this.moveTimeout);
    }

    // Ensure all subscriptions are cleaned up
    this.mimicSubscriptions$.unsubscribe();
  }
}