import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { finalize } from 'rxjs';
import { ChesscomApiService } from './chesscomapi.service';
import { PlayerService } from '../computer-mode/player';
import { ChessPlayerService } from './player.service';

@Component({
  selector: 'app-chess-username-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatProgressSpinnerModule
  ],
  template: `
    <h2 mat-dialog-title>Enter Your Nickname</h2>
    <mat-dialog-content>
      <form [formGroup]="chessUsernameForm" (ngSubmit)="onSubmit()">
        <mat-form-field appearance="outline">
          <mat-label>Your Nickname</mat-label>
          <input 
            matInput 
            formControlName="nickname" 
            placeholder="Enter your nickname"
          >
          <mat-error *ngIf="chessUsernameForm.get('nickname')?.invalid">
            Nickname is required
          </mat-error>
        </mat-form-field>
        
        <mat-form-field appearance="outline">
          <mat-label>Chess.com Username (optional)</mat-label>
          <input 
            matInput 
            formControlName="chesscomUsername" 
            placeholder="Enter your Chess.com username"
          >
        </mat-form-field>
        
        <div class="button-container">
          <button 
            mat-raised-button 
            color="primary" 
            type="submit" 
            [disabled]="chessUsernameForm.invalid || isLoading"
          >
            <span *ngIf="!isLoading">Start Game</span>
            <mat-spinner *ngIf="isLoading" diameter="24"></mat-spinner>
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
  `]
})
export class ChessUsernameDialogComponent {
  chessUsernameForm: FormGroup;
  isLoading = false;

  constructor(
    private fb: FormBuilder,
    private dialogRef: MatDialogRef<ChessUsernameDialogComponent>,
    private playerService: PlayerService,
    private chessPlayerService: ChessPlayerService,
    private chesscomApiService: ChesscomApiService,
    @Inject(MAT_DIALOG_DATA) public data: { 
      opponent: 'friend' | 'computer',
      stockfishStrength: number 
    }
  ) {
    this.chessUsernameForm = this.fb.group({
      nickname: ['', [Validators.required, Validators.minLength(2)]],
      chesscomUsername: ['']
    });
  }

  onSubmit() {
    if (this.chessUsernameForm.valid) {
      const formValue = this.chessUsernameForm.value;
      const nickname = formValue.nickname;
      const chesscomUsername = formValue.chesscomUsername;
      
      // Always set the nickname in the PlayerService
      this.playerService.setNickname(nickname);
      
      if (chesscomUsername) {
        this.isLoading = true;
        this.chesscomApiService.getPlayerInfo(chesscomUsername)
          .pipe(finalize(() => this.isLoading = false))
          .subscribe(playerData => {
            const avatar = playerData.avatar || 'assets/images/chesscom.png';
            const countryCode = playerData.countryCode || '';
            const flagUrl = countryCode ? 
              this.chesscomApiService.getCountryFlagUrl(countryCode) : 'assets/images/kazakhstan1.jpeg';
            
            // Update the ChessPlayerService with Chess.com data
            this.chessPlayerService.updatePlayer1Info({
              nickname: nickname,
              avatar: avatar,
              flag: flagUrl,
              chesscomUsername: chesscomUsername
            });
            
            // Return the player data to the component that opened the dialog
            this.dialogRef.close({
              nickname: nickname,
              opponent: this.data.opponent,
              stockfishStrength: this.data.stockfishStrength,
              avatar: avatar,
              flag: flagUrl,
              chesscomUsername: chesscomUsername
            });
          });
      } else {
        // If no Chess.com username is provided, just update with the basic info
        this.chessPlayerService.updatePlayer1Info({
          nickname: nickname
        });
        
        this.dialogRef.close({
          nickname: nickname,
          opponent: this.data.opponent,
          stockfishStrength: this.data.stockfishStrength
        });
      }
    }
  }
}