import { Component } from '@angular/core';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { AuthService } from './auth.service';
import { ChessUsernameDialogComponent } from './chesscom-username-dialog';
import { ChessPlayerService } from './player.service';

@Component({
  selector: 'app-play-options-dialog',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatDialogModule],
  template: `
    <h2 mat-dialog-title>Choose Your Opponent</h2>
    <mat-dialog-content>
      <div class="opponent-options">
        <button mat-raised-button color="primary" (click)="selectOpponent('computer')">
          Play against computer
        </button>
      </div>
    </mat-dialog-content>
  `,
  styles: [`
    .opponent-options {
      display: flex;
      flex-direction: column;
      gap: 1rem;
      padding: 1rem;
    }

    button {
      width: 100%;
      padding: 1rem;
    }
  `]
})
export class PlayOptionsDialogComponent {
  constructor(
    private dialogRef: MatDialogRef<PlayOptionsDialogComponent>,
    private authService: AuthService,
    private dialog: MatDialog,
    private playerService: ChessPlayerService
  ) {}

  selectOpponent(opponent: 'friend' | 'computer') {
    this.dialogRef.close();
    
    const dialogRef = this.dialog.open(ChessUsernameDialogComponent, {
      width: '400px',
      disableClose: true,
      data: { 
        opponent: opponent,
        stockfishStrength: 10 // Default value, can be adjusted
      }
    });
  
    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        // No need to find the ChessBoardComponent manually
        // The PlayerService takes care of updating player info
        
        // Handle any other game setup logic here...
      }
    });
  }
}
