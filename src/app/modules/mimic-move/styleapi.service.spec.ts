import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FENChar } from 'src/app/chess-logic/models';
import { ChessMove } from '../computer-mode/models';
import { ChessStyleApiService } from './styleapi.service';

describe('ChessStyleApiService promotion', () => {
  function promote(fen: string, move: string): ChessMove | undefined {
    TestBed.configureTestingModule({ imports: [HttpClientTestingModule] });
    let result: ChessMove | undefined;
    TestBed.inject(ChessStyleApiService).getMimicMove('someone', fen).subscribe(m => result = m);
    TestBed.inject(HttpTestingController).expectOne(r => r.url.endsWith('/player/mimic-move/someone')).flush({ move });
    return result;
  }

  it('gives Black a black piece', () => {
    expect(promote('4k3/8/8/8/8/8/p7/4K3 b - - 0 1', 'a2a1q')?.promotedPiece).toBe(FENChar.BlackQueen);
  });

  it('gives White a white piece', () => {
    expect(promote('4k3/P7/8/8/8/8/8/4K3 w - - 0 1', 'a7a8n')?.promotedPiece).toBe(FENChar.WhiteKnight);
  });
});
