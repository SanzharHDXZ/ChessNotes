import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, catchError, map, of, throwError } from 'rxjs';
import { ChessMove } from '../computer-mode/models';
import { environment } from 'src/environments/environment';
import { Color, FENChar } from 'src/app/chess-logic/models';

// Define interface for the mimic move response
export interface MimicMoveResponse {
  username: string;
  original_fen: string;
  move: string;
  new_fen: string;
  reasoning: string;
}

// Define interface for style analysis
export interface StyleAnalysisResponse {
  username: string;
  style_analysis: string;
  games_period: string;
}

@Injectable({
  providedIn: 'root'
})
export class ChessStyleApiService {
  private apiUrl = environment.firebase.chessStyleApiUrl;
  private apiKey = environment.firebase.chessStyleApiKey;
  private retryAttempts = 2;

  constructor(private http: HttpClient) { }

  /**
   * Get a player's style analysis
   */
  getPlayerStyle(username: string): Observable<StyleAnalysisResponse> {
    const headers = new HttpHeaders().set('X-API-Key', this.apiKey);
    
    return this.http.get<StyleAnalysisResponse>(
      `${this.apiUrl}/player/style/${username}`, 
      { headers }
    ).pipe(
      catchError(error => {
        console.error('Error fetching player style:', error);
        return throwError(() => new Error(`Failed to fetch player style for ${username}: ${error.message || 'Unknown error'}`));
      })
    );
  }

  /**
   * Get a move that mimics the style of the specified player
   */
  getMimicMove(username: string, fen: string): Observable<ChessMove> {
    const headers = new HttpHeaders().set('X-API-Key', this.apiKey);
    
    return this.http.post<MimicMoveResponse>(
      `${this.apiUrl}/player/mimic-move/${username}`,
      { fen },
      { headers }
    ).pipe(
      catchError(error => {
        console.error('Error getting mimic move:', error);
        if (error.status === 504 || error.status === 408) {
          // Timeout error - could retry
          return throwError(() => new Error('Request timed out. The server took too long to respond.'));
        }
        return throwError(() => new Error(`Failed to get mimic move: ${error.message || 'Unknown error'}`));
      }),
      // Convert API response to ChessMove format
      map((response: MimicMoveResponse) => {
        if (!response || !response.move) {
          throw new Error('Invalid response from API: Missing move data');
        }
        return this.convertMoveToCoordinates(response.move);
      })
    );
  }

  /**
   * Convert algebraic notation move to coordinates
   * Example: convert 'e2e4' to { prevX: 1, prevY: 4, newX: 3, newY: 4, promotedPiece: null }
   */
  private convertMoveToCoordinates(move: string): ChessMove {
    try {
      if (!move || move.length < 4) {
        throw new Error(`Invalid move format: ${move}`);
      }
      
      // Parse move in format like 'e2e4' or 'a7a8q' (promotion)
      const prevY = this.convertColumnLetterToYCoord(move[0]);
      const prevX = Number(move[1]) - 1;
      const newY = this.convertColumnLetterToYCoord(move[2]);
      const newX = Number(move[3]) - 1;
      
      // Check for promotion piece
      let promotedPiece = null;
      if (move.length > 4) {
        // Convert promotion piece character to FENChar
        promotedPiece = this.getPromotedPiece(move[4]);
      }
      
      return { prevX, prevY, newX, newY, promotedPiece };
    } catch (error) {
      console.error('Error converting move:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      throw new Error(`Failed to convert move "${move}": ${errorMessage}`);
    }
  }

  private convertColumnLetterToYCoord(letter: string): number {
    if (!letter || !letter.match(/[a-h]/i)) {
      throw new Error(`Invalid column letter: ${letter}`);
    }
    return letter.toLowerCase().charCodeAt(0) - "a".charCodeAt(0);
  }

  private getPromotedPiece(piece: string): any {
    if (!piece) return null;
    
    // Determine the color based on the move
    // For this implementation, we need to know which color is making the move
    // Assuming white for simplicity, but in a real implementation this should be determined from the game state
    const pieceColor = Color.White;
    
    switch(piece.toLowerCase()) {
      case 'q': return pieceColor === Color.White ? FENChar.WhiteQueen : FENChar.BlackQueen;
      case 'r': return pieceColor === Color.White ? FENChar.WhiteRook : FENChar.BlackRook;
      case 'b': return pieceColor === Color.White ? FENChar.WhiteBishop : FENChar.BlackBishop;
      case 'n': return pieceColor === Color.White ? FENChar.WhiteKnight : FENChar.BlackKnight;
      default: return null;
    }
  }
}