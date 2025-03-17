import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { PlayerService } from '../computer-mode/player';


@Component({
  selector: 'app-chess-username-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule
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
        
        <div class="button-container">
          <button 
            mat-raised-button 
            color="primary" 
            type="submit" 
            [disabled]="chessUsernameForm.invalid"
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
  `]
})
export class ChessUsernameDialogComponent {
  chessUsernameForm: FormGroup;

  constructor(
    private fb: FormBuilder,
    private dialogRef: MatDialogRef<ChessUsernameDialogComponent>,
    private playerService: PlayerService,
    @Inject(MAT_DIALOG_DATA) public data: { 
      opponent: 'friend' | 'computer',
      stockfishStrength: number 
    }
  ) {
    this.chessUsernameForm = this.fb.group({
      nickname: ['', [Validators.required, Validators.minLength(2)]]
    });
  }

  onSubmit() {
    if (this.chessUsernameForm.valid) {
      const formValue = this.chessUsernameForm.value;
      this.playerService.setNickname(formValue.nickname);
      this.dialogRef.close({
        nickname: formValue.nickname,
        opponent: this.data.opponent,
        stockfishStrength: this.data.stockfishStrength
      });
    }
  }
}