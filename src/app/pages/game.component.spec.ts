import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { MaiaService } from '../modules/opponents/maia.service';
import { OpponentStore } from '../modules/opponents/opponent-store.service';
import { GameComponent } from './game.component';

describe('GameComponent', () => {
  async function open(query: Record<string, string>) {
    const store = jasmine.createSpyObj<OpponentStore>('OpponentStore', ['list', 'games']);
    store.list.and.resolveTo([{ id: '1', name: 'Dana', aliases: [], games: 0, updated: 1 }]);
    store.games.and.resolveTo([]);
    const maia = jasmine.createSpyObj<MaiaService>('MaiaService', ['load', 'predict']);
    maia.load.and.resolveTo();
    TestBed.configureTestingModule({ providers: [
      provideRouter([]),
      { provide: OpponentStore, useValue: store },
      { provide: MaiaService, useValue: maia },
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(query) } } }
    ] });
    const page = TestBed.createComponent(GameComponent).componentInstance;
    await page.ngOnInit();
    return { page, maia };
  }

  it('starts a game against a saved opponent', async () => {
    const { page } = await open({ opponent: '1', color: 'black', rating: '1800' });
    expect([page.name, page.rating, page.playerSide, page.notFound]).toEqual(['Dana', 1800, 'Black', false]);
    expect(page.bot).not.toBeNull();
  });

  it('does not start without a saved opponent', async () => {
    for (const query of [{}, { with: 'friend' }, { opponent: 'gone' }]) {
      const { page, maia } = await open(query as Record<string, string>);
      expect(page.notFound).toBeTrue();
      expect(maia.load).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
    }
  });
});
