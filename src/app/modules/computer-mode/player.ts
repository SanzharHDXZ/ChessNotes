import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class PlayerService {
  private _nickname = new BehaviorSubject<string>('');
  public nickname$ = this._nickname.asObservable();

  setNickname(nickname: string) {
    this._nickname.next(nickname);
  }

  getNickname(): string {
    return this._nickname.value;
  }
}