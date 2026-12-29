import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { Chess } from 'chess.js';
import { FamousMoves } from '../modules/opponents/famous';
import { MaiaService } from '../modules/opponents/maia.service';
import { OpponentStore } from '../modules/opponents/opponent-store.service';
import { WeakSpotsService } from '../modules/opponents/weak-spots.service';
import { GameComponent } from './game.component';

describe('GameComponent', () => {
  async function open(query: Record<string, string>, spots?: ReturnType<WeakSpotsService['known']>) {
    const store = jasmine.createSpyObj<OpponentStore>('OpponentStore', ['list', 'games']);
    store.list.and.resolveTo([{ id: '1', name: 'Dana', aliases: [], games: 0, updated: 1 }]);
    store.games.and.resolveTo([]);
    const maia = jasmine.createSpyObj<MaiaService>('MaiaService', ['load', 'predict']);
    maia.load.and.resolveTo();
    const famous = jasmine.createSpyObj<FamousMoves>('FamousMoves', ['load']);
    famous.load.and.resolveTo(new Map());
    TestBed.configureTestingModule({ providers: [
      provideRouter([]),
      { provide: OpponentStore, useValue: store },
      { provide: MaiaService, useValue: maia },
      { provide: FamousMoves, useValue: famous },
      { provide: WeakSpotsService, useValue: { known: () => spots } },
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(query) } } }
    ] });
    const page = TestBed.createComponent(GameComponent).componentInstance;
    await page.ngOnInit();
    return { page, maia, store, famous };
  }

  it('starts a game against a saved opponent', async () => {
    const { page } = await open({ opponent: '1', color: 'black', rating: '1800' });
    expect([page.name, page.rating, page.playerSide, page.notFound]).toEqual(['Dana', 1800, 'Black', false]);
    expect(page.bot).not.toBeNull();
  });

  it('does not start without a saved opponent', async () => {
    for (const query of [{}, { with: 'friend' }, { opponent: 'gone' }, { famous: 'nobody' }]) {
      const { page, maia } = await open(query as Record<string, string>);
      expect(page.notFound).toBeTrue();
      expect(maia.load).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
    }
  });

  it('starts a game against a famous player without reading the account', async () => {
    const { page, store, famous } = await open({ famous: 'carlsen', color: 'white' });
    expect(famous.load).toHaveBeenCalledOnceWith('carlsen');
    expect(store.list).not.toHaveBeenCalled();
    expect([page.title, page.rating, page.playerSide, page.notFound]).toEqual(['Magnus Carlsen’s openings', 2600, 'White', false]);
    expect(page.bot).not.toBeNull();
  });

  it('practises the weak spots one after another', async () => {
    const mistake = { line: ['f3', 'e5', 'g4'], played: 2, seen: 2, better: 'e4', answer: ['Qh4#'], cost: 90 };
    const target = { line: ['e4', 'e5'], score: { wins: 0, draws: 0, losses: 5 } };
    const { page } = await open({ opponent: '1', color: 'black', line: 'f3 e5 g4' }, { mistakes: [mistake], targets: [target] });
    expect([page.startMove, page.answer]).toEqual(['2. g4', ['Qh4#']]);
    page.showHint();
    expect(page.hint).toBe('Best here is 2… Qh4#.');
    page.playNext();
    expect([page.line, page.answer, page.hint]).toEqual([['e4', 'e5'], undefined, '']);
    page.playNext();
    expect(page.line).toEqual(mistake.line);
  });

  it('starts from the beginning when the line makes no sense', async () => {
    const { page } = await open({ opponent: '1', line: 'e4 Qxh7' });
    expect([page.line, page.nextLine]).toEqual([[], undefined]);
    expect(page.bot).not.toBeNull();
  });

  it('says where a famous player’s move came from', async () => {
    const { page } = await open({ famous: 'carlsen', rating: '1500' });
    expect(page.rating).toBe(1500);
    const move = new Chess().move('e4');
    page.onPlayed({ move, played: 3, seen: 5 });
    expect(page.lastMove).toBe('e4: played in 3 of 5 Lichess games from this position.');
    page.onPlayed({ move, played: 0, seen: 0 });
    expect(page.lastMove).toContain('chosen by Maia');
    page.onPlayed({ move, played: 0, seen: 0, habit: { played: 3, seen: 5 } });
    expect(page.lastMove).toBe('e4: in other positions with the same piece setup, Magnus Carlsen played it 3 of 5 times.');
  });
});
