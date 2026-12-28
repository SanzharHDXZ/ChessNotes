import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LocalOpponents } from './local-opponents.service';
import { OpponentStore } from './opponent-store.service';
import { OpponentsComponent } from './opponents.component';

describe('OpponentsComponent', () => {
  const game = (id: string) => ({ id, opponentId: 'x', opponentSide: 'black' as const, white: 'A', black: 'B', result: '*', moves: ['e4'] });
  let store: jasmine.SpyObj<OpponentStore>;
  let saved: { id: string; name: string; aliases: string[]; games: number }[];
  let local: Pick<LocalOpponents, 'list' | 'games' | 'remove'>;
  let component: OpponentsComponent;

  beforeEach(async () => {
    saved = [{ id: '1', name: 'Aidos', aliases: ['b'], games: 1 }, { id: '2', name: 'Dana', aliases: [], games: 1 }];
    local = {
      list: async () => [...saved],
      games: async id => [game(id)],
      remove: async id => { saved = saved.filter(o => o.id !== id); }
    };
    store = jasmine.createSpyObj<OpponentStore>('OpponentStore', ['list', 'save']);
    store.list.and.resolveTo([]);
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: OpponentStore, useValue: store }, { provide: LocalOpponents, useValue: local }]
    });
    component = TestBed.createComponent(OpponentsComponent).componentInstance;
    await component.ngOnInit();
  });

  it('moves opponents from this browser to the account', async () => {
    expect(component.onlyHere).toBe(2);
    await component.moveToAccount();
    expect(store.save.calls.first().args).toEqual(['Aidos', ['b'], [{ side: 'black', game: { white: 'A', black: 'B', result: '*', moves: ['e4'] } }]]);
    expect([component.onlyHere, component.message]).toEqual([0, '2 opponents moved to your account.']);
  });

  it('keeps an opponent in the browser when the account could not save it', async () => {
    spyOn(console, 'error');
    store.save.and.returnValues(Promise.resolve(null!), Promise.reject(new Error('offline')));
    await component.moveToAccount();
    expect(saved.map(o => o.name)).toEqual(['Dana']);
    expect(component.onlyHere).toBe(1);
    expect(component.error).toContain('still in this browser');
  });
});
