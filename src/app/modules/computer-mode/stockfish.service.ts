import { HttpClient, HttpParams, HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { ChessMove, ComputerConfiguration, StockfishQueryParams, StockfishResponse, stockfishLevels } from './models';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { delay, switchMap, catchError, timeout } from 'rxjs/operators';
import { Color, FENChar } from 'src/app/chess-logic/models';

@Injectable({
  providedIn: 'root'
})
export class StockfishService {
  // Configurable API endpoint
  private readonly api: string = "https://stockfish.online/api/s/v2.php";

  // Debugging flags
  private debugMode = true;

  // Configuration and error tracking
  public computerConfiguration$ = new BehaviorSubject<ComputerConfiguration>({ 
    color: Color.Black, 
    level: 1 
  });

  constructor(private http: HttpClient) { }

  // Comprehensive logging method
  private log(message: string, data?: any) {
    if (this.debugMode) {
      console.group('StockfishService Debug');
      console.log(message);
      if (data) console.log('Additional Data:', data);
      console.groupEnd();
    }
  }

  // Fallback move generation
  private generateFallbackMove(fen: string): ChessMove {
    this.log('Generating fallback move', { fen });
    
    // Simple fallback: move a pawn forward
    return {
      prevX: 1,  // Second rank
      prevY: 0,  // First column
      newX: 2,   // Third rank
      newY: 0,   // Same column
      promotedPiece: null
    };
  }

  public getBestMove(fen: string): Observable<ChessMove> {
    this.log('Getting best move', { fen });

    // Validate FEN string
    if (!fen || fen.split(' ').length < 4) {
      this.log('Invalid FEN string', { fen });
      return of(this.generateFallbackMove(fen)).pipe(delay(1000));
    }

    const queryParams: StockfishQueryParams = {
      fen,
      depth: this.getRandomDepth(),
    };

    this.log('Query Parameters', { queryParams });

    let params = new HttpParams().appendAll(queryParams);

    return this.http.get<StockfishResponse>(this.api, { params }).pipe(
      // 10-second timeout
      timeout(10000),
      
      // Process Stockfish response
      switchMap(response => {
        this.log('Stockfish Response', { response });

        // Validate response
        if (!response || !response.bestmove) {
          this.log('Invalid Stockfish response', { response });
          throw new Error('Invalid Stockfish response');
        }

        // Extract and convert move
        const bestMove: string = response.bestmove.split(" ")[1];
        this.log('Best Move String', { bestMove });

        return of(this.moveFromStockfishString(bestMove));
      }),

      // Add 1-second delay
      delay(1000),

      // Error handling
      catchError((error: HttpErrorResponse | Error) => {
        this.log('Error in getBestMove', { error });

        // Detailed error logging
        if (error instanceof HttpErrorResponse) {
          console.error('HTTP Error:', {
            status: error.status,
            message: error.message,
            url: error.url
          });
        } else {
          console.error('Generic Error:', error.message);
        }

        // Return fallback move with 1-second delay
        return of(this.generateFallbackMove(fen)).pipe(delay(1000));
      })
    );
  }

  // Rest of the methods remain the same...
  private getRandomDepth(): number {
    const minDepth = 7;
    const maxDepth = 16;
    return Math.floor(Math.random() * (maxDepth - minDepth + 1)) + minDepth;
  }

  private convertColumnLetterToYCoord(string: string): number {
    return string.charCodeAt(0) - "a".charCodeAt(0);
  }

  private moveFromStockfishString(move: string): ChessMove {
    this.log('Converting Stockfish move', { move });
    try {
      const prevY: number = this.convertColumnLetterToYCoord(move[0]);
      const prevX: number = Number(move[1]) - 1;
      const newY: number = this.convertColumnLetterToYCoord(move[2]);
      const newX: number = Number(move[3]) - 1;
      const promotedPiece = this.promotedPiece(move[4]);
      
      return { prevX, prevY, newX, newY, promotedPiece };
    } catch (error) {
      this.log('Error converting move', { error, move });
      return this.generateFallbackMove('');
    }
  }

  private promotedPiece(piece: string | undefined): FENChar | null {
    if (!piece) return null;
    const computerColor: Color = this.computerConfiguration$.value.color;
    if (piece === "n") return computerColor === Color.White ? FENChar.WhiteKnight : FENChar.BlackKnight;
    if (piece === "b") return computerColor === Color.White ? FENChar.WhiteBishop : FENChar.BlackBishop;
    if (piece === "r") return computerColor === Color.White ? FENChar.WhiteRook : FENChar.BlackRook;
    return computerColor === Color.White ? FENChar.WhiteQueen : FENChar.BlackQueen;
  }
}