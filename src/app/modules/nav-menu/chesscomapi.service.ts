import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, catchError, of } from 'rxjs';

export interface ChesscomPlayerData {
  username: string;
  avatar?: string;
  country?: string;
  countryCode?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ChesscomApiService {
  constructor(private http: HttpClient) {}

  getPlayerInfo(username: string): Observable<ChesscomPlayerData> {
    return this.http.get<any>(`https://api.chess.com/pub/player/${username}`)
      .pipe(
        map(response => {
          const countryCode = response.country ? 
            response.country.split('/').pop().toLowerCase() : null;
            
          return {
            username: response.username,
            avatar: response.avatar,
            country: response.country,
            countryCode: countryCode
          };
        }),
        catchError(error => {
          console.error('Error fetching player data:', error);
          return of({
            username: username,
            avatar: undefined,
            country: undefined,
            countryCode: undefined
          });
        })
      );
  }

  getCountryFlagUrl(countryCode: string): string {
    if (!countryCode) return '';
    return `https://flagcdn.com/w40/${countryCode.toLowerCase()}.png`;
  }
}