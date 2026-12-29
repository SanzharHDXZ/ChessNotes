import { TestBed } from '@angular/core/testing';
import { StoredGame } from './opponent-store.service';
import { PastGameComponent } from './past-game.component';

describe('PastGameComponent', () => {
  const game: StoredGame = {
    white: 'Dana', black: 'Omar', whiteElo: 1810, result: '1-0', date: '2026.03.01', event: 'City Open',
    opponentSide: 'white', moves: ['e4', 'd5', 'exd5', 'Qxd5']
  };

  function open(shown: StoredGame) {
    const fixture = TestBed.createComponent(PastGameComponent);
    fixture.componentRef.setInput('game', shown);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    const click = (label: string) => {
      page.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!.click();
      fixture.detectChanges();
    };
    const key = (name: string, target: EventTarget = document) => {
      target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }));
      fixture.detectChanges();
    };
    return { fixture, page, click, key, view: fixture.componentInstance };
  }

  it('starts before the first move, with the opponent across the board', () => {
    const { page, view } = open(game);
    expect([view.shown, view.flipped]).toEqual([0, true]);
    expect(Array.from(page.querySelectorAll('.player')).map(line => line.textContent!.trim().replace(/\s+/g, ' '))).toEqual(['Dana 1810', 'Omar']);
    expect(page.querySelector('.opponent')!.textContent).toBe('Dana');
    expect(page.querySelector('.about')!.textContent).toContain('1-0 City Open, 2026.03.01');
    expect(open({ ...game, opponentSide: 'black' }).view.flipped).toBeFalse();
  });

  it('steps through the moves with the buttons and stops at both ends', () => {
    const { page, view, click } = open(game);
    click('Next move');
    expect(view.squares).toEqual(['e2e4']);
    click('Latest position');
    expect(page.querySelectorAll('app-diagram img')).toHaveSize(30);
    expect(page.querySelector('.current-move')!.textContent).toBe('Qxd5');
    view.show(99);
    expect(view.shown).toBe(4);
    click('First position');
    expect(view.shown).toBe(0);
  });

  it('opens the position after a clicked move', () => {
    const { page, view } = open(game);
    Array.from(page.querySelectorAll<HTMLButtonElement>('.move')).find(move => move.textContent === 'exd5')!.click();
    expect(view.squares).toEqual(['e2e4', 'd7d5', 'e4d5']);
  });

  it('steps with the arrow keys, but not while typing in a field', () => {
    const { view, key } = open(game);
    key('ArrowRight');
    key('ArrowRight');
    key('ArrowLeft');
    expect(view.shown).toBe(1);
    const field = document.body.appendChild(document.createElement('input'));
    key('ArrowRight', field);
    field.remove();
    expect(view.shown).toBe(1);
  });

  it('goes back to the start when another game is chosen', () => {
    const { fixture, view, click } = open(game);
    click('Latest position');
    fixture.componentRef.setInput('game', { ...game, moves: ['d4'] });
    fixture.detectChanges();
    expect([view.shown, view.moveList]).toEqual([0, [['d4', undefined]]]);
  });

  it('reads a game that begins from another position with Black to move', () => {
    const { page, view, click } = open({ ...game, startFen: '4k3/8/8/8/8/8/p7/4K3 b - - 0 1', moves: ['a1=Q+', 'Ke2'] });
    expect(view.moveList).toEqual([['…', 'a1=Q+'], ['Ke2', undefined]]);
    click('Next move');
    expect(page.querySelector('.current-move')!.textContent).toBe('a1=Q+');
    expect(Array.from(page.querySelectorAll('app-diagram img')).map(piece => piece.getAttribute('src'))).toContain('assets/pieces/black queen.svg');
    click('First position');
    expect(view.shown).toBe(0);
  });
});
