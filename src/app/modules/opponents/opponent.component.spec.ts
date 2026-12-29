import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { OpponentComponent } from './opponent.component';
import { OpponentStore, StoredGame } from './opponent-store.service';

describe('OpponentComponent', () => {
  async function open(games: StoredGame[]) {
    TestBed.configureTestingModule({ providers: [
      provideRouter([]),
      { provide: OpponentStore, useValue: { list: async () => [{ id: '1', name: 'Dana', aliases: [], games: games.length, updated: 1 }], games: async () => games } },
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({ id: '1' }) } } }
    ] });
    const fixture = TestBed.createComponent(OpponentComponent);
    await fixture.componentInstance.ngOnInit();
    fixture.componentInstance.tab = 'games';
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    return { fixture, page, rows: () => Array.from(page.querySelectorAll<HTMLButtonElement>('.game')) };
  }
  const against = (black: string, moves: string): StoredGame =>
    ({ white: 'Dana', black, opponentSide: 'white', result: '1-0', moves: moves.split(' ') });

  it('shows a saved game on the board when it is clicked', async () => {
    const { fixture, page, rows } = await open([against('Omar', 'e4 e5'), against('Aru', 'd4 d5')]);
    const onBoard = () => [page.querySelector('.game[aria-current="true"] .names')!.textContent, page.querySelector('.move')!.textContent];
    expect(onBoard()).toEqual(['Dana – Omar', 'e4']);
    rows()[1].click();
    fixture.detectChanges();
    expect(onBoard()).toEqual(['Dana – Aru', 'd4']);
  });

  it('shows more games when asked', async () => {
    const { fixture, page, rows } = await open(Array.from({ length: 130 }, (_, i) => against(`Player ${i}`, 'e4')));
    expect(rows()).toHaveSize(100);
    page.querySelector<HTMLButtonElement>('.more')!.click();
    fixture.detectChanges();
    expect(rows()).toHaveSize(130);
    expect(page.querySelector('.more')).toBeNull();
  });
});
