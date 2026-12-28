import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { OpponentStore, StoredGame } from '../modules/opponents/opponent-store.service';
import { WeakSpots } from '../modules/opponents/weak-spots';
import { WeakSpotsService } from '../modules/opponents/weak-spots.service';
import { PrepComponent } from './prep.component';

describe('PrepComponent', () => {
  const game = (opponentSide: 'white' | 'black', result: string, moves: string): StoredGame =>
    ({ white: '', black: '', opponentSide, result, moves: moves.split(' ') });
  const games = [
    ...Array.from({ length: 6 }, () => game('black', '1-0', 'd4 d5 c4 e6')),
    ...Array.from({ length: 10 }, () => game('black', '0-1', 'e4 c5 Nf3 d6')),
    game('white', '1-0', 'e4 e5')
  ];
  const spots: WeakSpots = {
    mistakes: [{ line: ['e4', 'e5', 'Nf3', 'f6'], played: 2, seen: 3, last: '2026.03.01', better: 'Nc6', answer: ['Nxe5', 'fxe5', 'Qh5+'], cost: 20 }],
    targets: [{ line: ['d4'], score: { wins: 0, draws: 0, losses: 6 }, reply: { move: 'd5', count: 6 } }]
  };

  async function open(query: Record<string, string>, find = async () => spots) {
    const weakSpots = jasmine.createSpyObj<WeakSpotsService>('WeakSpotsService', ['find']);
    weakSpots.find.and.callFake(find);
    TestBed.configureTestingModule({ providers: [
      provideRouter([]),
      { provide: OpponentStore, useValue: { list: async () => [{ id: '1', name: 'Dana', aliases: [], games: 17, updated: 1 }], games: async () => games } },
      { provide: WeakSpotsService, useValue: weakSpots },
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(query) } } }
    ] });
    const fixture = TestBed.createComponent(PrepComponent);
    const page = fixture.componentInstance;
    await page.ngOnInit();
    return { fixture, page, weakSpots };
  }

  it('looks at the games they played with the other color', async () => {
    const { page, weakSpots } = await open({ opponent: '1', color: 'white' });
    expect(weakSpots.find.calls.mostRecent().args[2]).toBe('black');
    expect([page.side!.games, page.losing.map(({ name }) => name)]).toEqual([16, ["Queen's Gambit"]]);
    page.choose('black');
    await page.fill();
    expect(weakSpots.find.calls.mostRecent().args[2]).toBe('white');
    expect(page.side!.games).toBe(1);
  });

  it('shows the mistake on the board and gives a message for the coach', async () => {
    const { page } = await open({ opponent: '1' });
    expect(page.mistakes![0].position).toContain('rnbqkbnr/pppp2pp/5p2/4p3/4P3/5N2');
    expect(page.mistakes![0].move).toBe('f7f6');
    expect(page.practice(spots.mistakes[0].line)).toEqual({ opponent: '1', color: 'white', rating: 1500, line: 'e4 e5 Nf3 f6' });
    expect([page.dateText('2026.03.01'), page.dateText('2026.??.??')]).toEqual(['1 Mar 2026', '2026.??.??']);
    const text = page.asText();
    expect(text).toContain('Dana: you play White');
    expect(text).toContain('- 1. e4 e5 2. Nf3 f6? in 2 of 3. Better was Nc6. You play 3. Nxe5 fxe5 4. Qh5+');
  });

  it('keeps the rest of the sheet when Stockfish cannot start', async () => {
    spyOn(console, 'error');
    const { fixture, page } = await open({ opponent: '1' }, async () => { throw new Error('no engine'); });
    fixture.detectChanges();
    expect(page.engineError).toContain('Could not check');
    expect(page.side!.games).toBe(16);
  });

  it('says when the opponent is not in the account', async () => {
    const { page, weakSpots } = await open({ opponent: 'gone' });
    expect(page.notFound).toBeTrue();
    expect(weakSpots.find).not.toHaveBeenCalled();
  });
});
