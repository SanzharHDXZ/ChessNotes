import { TestBed } from '@angular/core/testing';
import { ChessBoardComponent } from './chess-board.component';

describe('ChessBoardComponent', () => {
  beforeEach(() => spyOn(HTMLMediaElement.prototype, 'play').and.resolveTo());

  it('redraws only what a move changes, and animates a capture', () => {
    const fixture = TestBed.createComponent(ChessBoardComponent);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    const squares = () => Array.from(page.querySelectorAll('.square'));
    const pieces = () => Array.from(page.querySelectorAll('.piece'));
    const move = (...clicks: [number, number][]) => {
      for (const [x, y] of clicks) squares()[x * 8 + y].dispatchEvent(new Event('click'));
      fixture.detectChanges();
    };
    move([1, 4], [3, 4]);
    move([6, 3], [4, 3]);
    const [squaresBefore, piecesBefore] = [squares(), pieces()];

    move([3, 4], [4, 3]);
    expect(squares()).toEqual(squaresBefore);
    const captor = page.querySelector('.arriving')!;
    expect(captor.getAttribute('alt')).toBe('P');
    expect(pieces()).toHaveSize(31);
    expect(pieces().filter(piece => !piecesBefore.includes(piece))).toEqual([captor]);

    move([7, 3], [4, 3]);
    expect(page.querySelector('.arriving')!.getAttribute('alt')).toBe('q');
    expect(page.querySelector('.arriving')).not.toBe(captor);
  });
});
