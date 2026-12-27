import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { BehaviorSubject, Observable, map } from 'rxjs';

import { Color, FENChar } from 'src/app/chess-logic/models';
import { ComputerConfiguration, ChessMove } from '../modules/computer-mode/models';

@Injectable({
  providedIn: 'root',
})
export class GeminiService {
  private baseUrl = 'https://generativelanguage.googleapis.com/v1beta';
  private apiKey = '';

  public computerConfiguration$ = new BehaviorSubject<ComputerConfiguration>({ 
    color: Color.Black, 
    level: 1 
  });

  constructor(private http: HttpClient) {}

  private getHeaders(): HttpHeaders {
    return new HttpHeaders({
      'Content-Type': 'application/json',
    });
  }

  private createChessPrompt(fen: string): string {
    const level = this.computerConfiguration$.value.level;
    const difficultyDescriptions = {
      1: "beginner level, making simple moves",
      2: "intermediate level, with basic strategy",
      3: "advanced level, with good tactical awareness",
      4: "expert level, with strong strategic planning",
      5: "master level, playing the most optimal moves"
    };

    return `You are a chess engine playing at ${difficultyDescriptions[level as keyof typeof difficultyDescriptions]}. 
    Analyze this chess position in FEN notation: ${fen}
    Provide only the best move in this exact format: e2e4 (or e7e8q for pawn promotion to queen).
    No other text or explanation, just the move.`;
  }

  private convertColumnLetterToYCoord(string: string): number {
    return string.charCodeAt(0) - "a".charCodeAt(0);
  }

  private promotedPiece(piece: string | undefined): FENChar | null {
    if (!piece) return null;
    const computerColor: Color = this.computerConfiguration$.value.color;
    
    const pieceMap = {
      'n': computerColor === Color.White ? FENChar.WhiteKnight : FENChar.BlackKnight,
      'b': computerColor === Color.White ? FENChar.WhiteBishop : FENChar.BlackBishop,
      'r': computerColor === Color.White ? FENChar.WhiteRook : FENChar.BlackRook,
      'q': computerColor === Color.White ? FENChar.WhiteQueen : FENChar.BlackQueen
    };
    
    return pieceMap[piece as keyof typeof pieceMap] || null;
  }

  private moveFromAlgebraicNotation(move: string): ChessMove {
    const prevY: number = this.convertColumnLetterToYCoord(move[0]);
    const prevX: number = Number(move[1]) - 1;
    const newY: number = this.convertColumnLetterToYCoord(move[2]);
    const newX: number = Number(move[3]) - 1;
    const promotedPiece = this.promotedPiece(move[4]);
    
    return { prevX, prevY, newX, newY, promotedPiece };
  }

  // Keep your existing methods
  generateText(prompt: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/models/gemini-pro:generateContent`, 
      {
        contents: [{ 
          parts: [{ 
            text: prompt 
          }] 
        }]
      },
      {
        headers: this.getHeaders(),
        params: { key: this.apiKey }
      }
    );
  }

  generateTextWithImage(prompt: string, base64Image: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/models/gemini-pro-vision:generateContent`, 
      {
        contents: [{ 
          parts: [
            { text: prompt },
            { 
              inlineData: { 
                mimeType: 'image/jpeg',
                data: base64Image 
              } 
            }
          ] 
        }]
      },
      {
        headers: this.getHeaders(),
        params: { key: this.apiKey }
      }
    );
  }

  // New method for chess moves
  getBestMove(fen: string): Observable<ChessMove> {
    const prompt = this.createChessPrompt(fen);
    
    return this.generateText(prompt).pipe(
      map((response: any) => {
        const move = response.candidates[0].content.parts[0].text.trim();
        return this.moveFromAlgebraicNotation(move);
      })
    );
  }
}