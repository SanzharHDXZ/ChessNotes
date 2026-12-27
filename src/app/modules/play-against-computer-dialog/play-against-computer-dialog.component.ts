import { CommonModule } from '@angular/common';
import { Component, Inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from "@angular/material/dialog";
import { StockfishService } from '../computer-mode/stockfish.service';
import { Color } from 'src/app/chess-logic/models';
import { Router } from '@angular/router';
import { AuthService } from '../nav-menu/auth.service';
import { AuthDialogComponent } from '../nav-menu/auth-dialog.component';

@Component({
  selector: 'app-play-against-computer-dialog',
  templateUrl: './play-against-computer-dialog.component.html',
  styleUrls: ['./play-against-computer-dialog.component.css'],
  standalone: true,
  imports: [MatDialogModule, MatButtonModule, CommonModule]
})
export class PlayAgainstComputerDialogComponent {
  public stockfishLevels: readonly number[] = [];
  public stockfishLevel: number = 1;

  constructor(
    private stockfishService: StockfishService,
    private dialog: MatDialog,
    private router: Router,
    private authService: AuthService,
    @Inject(MAT_DIALOG_DATA) public data: { 
      chessUsername?: string,
      stockfishStrength?: number
    } = {}
  ) {
    // Initialize stockfish level from the data if available
    if (data && data.stockfishStrength) {
      this.stockfishLevel = data.stockfishStrength;
    }
    
    // Populate stockfish levels
    this.stockfishLevels = Array.from({length: 20}, (_, i) => i + 1);
  }
  
  ngOnInit() {
    // Use injected stockfish level if available
    if (this.data && this.data.stockfishStrength) {
      this.selectStockfishLevel(this.data.stockfishStrength);
    }
  }
  
  public selectStockfishLevel(level: number): void {
    this.stockfishLevel = level;
  }
  
  public play(color: "w" | "b"): void {
    //if (!this.authService.isLoggedIn()) {
      //const dialogRef = this.dialog.open(AuthDialogComponent, {
        //width: '400px',
        //data: { isLogin: true }
      //});
  
      //dialogRef.afterClosed().subscribe(result => {
        //if (result) {
          //this.startGame(color);
        //}
      //});
    //} else {
      this.startGame(color);
    //}
  }
  
  private startGame(color: "w" | "b"): void {
    this.dialog.closeAll();
    this.stockfishService.computerConfiguration$.next({
      color: color === "w" ? Color.Black : Color.White,
      level: this.stockfishLevel
    });
    this.router.navigate(["against-computer"]);
  }
}