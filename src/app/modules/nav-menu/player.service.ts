import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export interface PlayerInfo {
  nickname: string;
  avatar: string;
  flag: string;
  chesscomUsername?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ChessPlayerService {
  private player1InfoSubject = new BehaviorSubject<PlayerInfo>({
    nickname: 'Player 1',
    avatar: 'assets/images/chesscom.png',
    flag: 'assets/images/kazakhstan1.jpeg'
  });
  
  private player2InfoSubject = new BehaviorSubject<PlayerInfo>({
    nickname: 'Player 2',
    avatar: 'assets/images/chesscom.png',
    flag: 'assets/images/kazakhstan1.jpeg'
  });

  public getPlayer1Info(): PlayerInfo | null {
    let player1Info: PlayerInfo | null = null;
    this.player1Info$.subscribe(info => {
      player1Info = info;
    }).unsubscribe();
    return player1Info;
  }
  
  player1Info$ = this.player1InfoSubject.asObservable();
  player2Info$ = this.player2InfoSubject.asObservable();
  
  updatePlayer1Info(playerInfo: Partial<PlayerInfo>) {
    this.player1InfoSubject.next({
      ...this.player1InfoSubject.value,
      ...playerInfo
    });
  }
  
  updatePlayer2Info(playerInfo: Partial<PlayerInfo>) {
    this.player2InfoSubject.next({
      ...this.player2InfoSubject.value,
      ...playerInfo
    });
  }
}