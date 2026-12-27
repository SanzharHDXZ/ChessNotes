import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatRadioModule } from '@angular/material/radio';
import { finalize } from 'rxjs';
import { Color } from 'src/app/chess-logic/models';
import { PlayerService } from '../computer-mode/player';
import { ChesscomApiService } from '../nav-menu/chesscomapi.service';
import { ChessPlayerService } from '../nav-menu/player.service';
import { ChessStyleApiService } from './styleapi.service';

@Component({
  selector: 'app-mimic-player-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    MatRadioModule
  ],
  template: `
    <h2 mat-dialog-title>Play Against Chess.com Player Style</h2>
    <mat-dialog-content>
      <form [formGroup]="mimicPlayerForm" (ngSubmit)="onSubmit()">
        <!-- Your nickname -->
        <mat-form-field appearance="outline">
          <mat-label>Your Nickname</mat-label>
          <input 
            matInput 
            formControlName="nickname" 
            placeholder="Enter your nickname"
          >
          <mat-error *ngIf="mimicPlayerForm.get('nickname')?.invalid">
            Nickname is required
          </mat-error>
        </mat-form-field>
        
        <!-- Chess.com player to mimic -->
        <mat-form-field appearance="outline">
          <mat-label>Chess.com Username to Mimic</mat-label>
          <input 
            matInput 
            formControlName="mimicUsername" 
            placeholder="Enter a Chess.com username to play against"
          >
          <mat-error *ngIf="mimicPlayerForm.get('mimicUsername')?.invalid">
            Chess.com username is required
          </mat-error>
        </mat-form-field>
        
        <!-- Color selection -->
        <div class="color-selection">
          <label>Your Color:</label>
          <mat-radio-group formControlName="playerColor">
            <mat-radio-button [value]="'white'">White</mat-radio-button>
            <mat-radio-button [value]="'black'">Black</mat-radio-button>
          </mat-radio-group>
        </div>
        
        <!-- Show fetched player info -->
        <div *ngIf="mimicPlayerInfo" class="player-info">
          <h3>Player Style</h3>
          <p>{{mimicPlayerInfo.style_analysis}}</p>
        </div>

        <!-- Show error message if any -->
        <div *ngIf="errorMessage" class="error-message">
          {{errorMessage}}
        </div>
        
        <div class="button-container">
          <button 
            *ngIf="!mimicPlayerInfo"
            mat-raised-button 
            color="primary"
            type="button"
            [disabled]="mimicPlayerForm.get('mimicUsername')?.invalid || isLoading"
            (click)="fetchPlayerStyle()"
          >
            <span *ngIf="!isLoading">Fetch Player Style</span>
            <mat-spinner *ngIf="isLoading" diameter="24"></mat-spinner>
          </button>

          <button 
            *ngIf="mimicPlayerInfo"
            mat-raised-button 
            color="primary" 
            type="submit" 
            [disabled]="mimicPlayerForm.invalid || isLoading"
          >
            Start Game
          </button>
        </div>
      </form>
    </mat-dialog-content>
  `,
  styles: [`
    mat-form-field {
      width: 100%;
      margin-bottom: 16px;
    }
    .button-container {
      display: flex;
      justify-content: center;
      margin-top: 16px;
    }
    mat-spinner {
      margin: 0 auto;
    }
    .color-selection {
      margin-bottom: 16px;
    }
    .color-selection mat-radio-button {
      margin-right: 16px;
      margin-left: 8px;
    }
    .player-info {
      margin-top: 16px;
      padding: 16px;
      background-color: #f5f5f5;
      border-radius: 4px;
    }
    .error-message {
      color: #f44336;
      margin: 16px 0;
    }
  `]
})
export class MimicPlayerDialogComponent {
  mimicPlayerForm: FormGroup;
  isLoading = false;
  mimicPlayerInfo: any = null;
  errorMessage = '';

  constructor(
    private fb: FormBuilder,
    private dialogRef: MatDialogRef<MimicPlayerDialogComponent>,
    private playerService: PlayerService,
    private chessPlayerService: ChessPlayerService,
    private chesscomApiService: ChesscomApiService,
    private chessStyleApiService: ChessStyleApiService
  ) {
    this.mimicPlayerForm = this.fb.group({
      nickname: ['', [Validators.required, Validators.minLength(2)]],
      mimicUsername: ['', [Validators.required, Validators.minLength(2)]],
      playerColor: ['white'] // Default to white
    });
  }

  fetchPlayerStyle() {
    if (this.mimicPlayerForm.get('mimicUsername')?.valid) {
      const username = this.mimicPlayerForm.get('mimicUsername')?.value;
      this.isLoading = true;
      this.errorMessage = '';
      
      this.chessStyleApiService.getPlayerStyle(username)
        .pipe(finalize(() => this.isLoading = false))
        .subscribe({
          next: (styleData) => {
            this.mimicPlayerInfo = styleData;
          },
          error: (error) => {
            console.error('Error fetching player style:', error);
            this.errorMessage = `Failed to get player style for ${username}. Make sure the username exists on Chess.com.`;
          }
        });
    }
  }

  onSubmit() {
    if (this.mimicPlayerForm.valid && this.mimicPlayerInfo) {
      const formValue = this.mimicPlayerForm.value;
      const nickname = formValue.nickname;
      const mimicUsername = formValue.mimicUsername;
      const playerColor = formValue.playerColor === 'white' ? Color.White : Color.Black;
      const mimicColor = playerColor === Color.White ? Color.Black : Color.White;
      
      // Set the player's nickname
      this.playerService.setNickname(nickname);
      
      // Get the Chess.com player info for display
      this.chesscomApiService.getPlayerInfo(mimicUsername)
        .pipe(finalize(() => this.isLoading = false))
        .subscribe({
          next: (playerData) => {
            const avatar = playerData.avatar || 'assets/images/chesscom.png';
            const countryCode = playerData.countryCode || '';
            const flagUrl = countryCode ? 
              this.chesscomApiService.getCountryFlagUrl(countryCode) : 'assets/images/default-flag.png';
            
            // Set up player 1 (user)
            this.chessPlayerService.updatePlayer1Info({
              nickname: nickname,
              // Add avatar and flag if you have them for the user
            });
            
            // Set up player 2 (mimicked player)
            this.chessPlayerService.updatePlayer2Info({
              nickname: mimicUsername,
              avatar: avatar,
              flag: flagUrl,
              chesscomUsername: mimicUsername
            });
            
            // Close dialog with all necessary data
            this.dialogRef.close({
              nickname: nickname,
              mimicUsername: mimicUsername,
              playerColor: playerColor,
              mimicColor: mimicColor,
              styleAnalysis: this.mimicPlayerInfo.style_analysis,
              playerAvatar: avatar,
              playerFlag: flagUrl
            });
          },
          error: (error) => {
            console.error('Error fetching player details:', error);
            // Close with basic info if we can't get the details
            this.dialogRef.close({
              nickname: nickname,
              mimicUsername: mimicUsername,
              playerColor: playerColor,
              mimicColor: mimicColor,
              styleAnalysis: this.mimicPlayerInfo.style_analysis
            });
          }
        });
    }
  }
}