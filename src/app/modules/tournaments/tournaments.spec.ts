import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { AuthService } from '../../account/auth.service';
import { OpponentStore } from '../opponents/opponent-store.service';
import { SavedTournament, TournamentDb, TournamentStore, explain } from './tournament-store.service';
import { TournamentComponent } from './tournament.component';

function memoryDb(): TournamentDb {
  const saved = new Map<string, SavedTournament>();
  let time = 0;
  return {
    list: async accountId => [...saved].filter(([key]) => key.startsWith(`${accountId}/`)).map(([, t]) => structuredClone(t)),
    save: async (accountId, tournament) => void saved.set(`${accountId}/${tournament.id}`, { ...structuredClone(tournament), updated: ++time }),
    remove: async (accountId, id) => void saved.delete(`${accountId}/${id}`)
  };
}

const storeFor = (db: TournamentDb, id: string | null) =>
  new TournamentStore({ account: () => id && { id, name: id } } as unknown as AuthService, async () => db);

describe('tournaments', () => {
  it('are kept apart for each account, the latest first', async () => {
    const db = memoryDb();
    const mine = storeFor(db, 'me');
    const open = await mine.create(' City Open ');
    await mine.create('Club Cup');
    await mine.save(open);
    expect((await mine.list()).map(({ name }) => name)).toEqual(['City Open', 'Club Cup']);
    expect(await storeFor(db, 'other').list()).toEqual([]);
    await expectAsync(storeFor(db, null).list()).toBeRejected();
    await mine.remove(open.id);
    expect(await mine.list()).toHaveSize(1);
  });

  it('do not blame the connection when the database refuses', () => {
    expect(explain({ code: 'permission-denied' }, 'Could not load.')).toBe('Tournaments are not switched on for this site yet.');
    expect(explain(new Error('offline'), 'Could not load.')).toBe('Could not load. Check your connection and try again.');
  });

  describe('page', () => {
    let store: TournamentStore;
    let page: TournamentComponent;
    const saved = async () => {
      await page.save();
      return (await store.list())[0];
    };

    beforeEach(async () => {
      store = storeFor(memoryDb(), 'me');
      const { id } = await store.create('City Open');
      const opponent = (key: string, name: string) => ({ id: key, name, aliases: [], games: 3, updated: 1 });
      TestBed.configureTestingModule({ providers: [
        provideRouter([]),
        { provide: TournamentStore, useValue: store },
        { provide: OpponentStore, useValue: { list: async () => [opponent('a', 'Aidos'), opponent('d', 'Dana')] } },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({ id }) } } }
      ] });
      const fixture = TestBed.createComponent(TournamentComponent);
      page = fixture.componentInstance;
      await page.ngOnInit();
      page.adding = 'd';
      page.addPlayer();
      page.addRound();
      page.pair(page.tournament!.rounds[0], { opponentId: 'd', color: 'black' });
      page.setReady(page.tournament!.rounds[0], true);
    });

    it('saves opponents and pairings', async () => {
      expect(await saved()).toEqual(jasmine.objectContaining({ players: ['d'], rounds: [{ opponentId: 'd', color: 'black', ready: true }] }));
      expect([page.players.map(p => p.name), page.others.map(p => p.name), page.prepared]).toEqual([['Dana'], ['Aidos'], 1]);
    });

    it('asks to prepare again when the pairing changes', async () => {
      page.pair(page.tournament!.rounds[0], { color: 'white' });
      expect((await saved()).rounds).toEqual([{ opponentId: 'd', color: 'white', ready: false }]);
    });

    it('clears the pairing when the opponent leaves the tournament', async () => {
      page.removePlayer('d');
      expect(await saved()).toEqual(jasmine.objectContaining({ players: [], rounds: [{ opponentId: '', color: 'black', ready: false }] }));
    });

    it('says when a change is not saved, and saves it on the next try', async () => {
      spyOn(console, 'error');
      const save = spyOn(store, 'save').and.rejectWith(new Error('offline'));
      page.addRound();
      await page.save();
      expect([page.saveFailed, page.saving]).toEqual([true, false]);
      save.and.callThrough();
      expect((await saved()).rounds).toHaveSize(2);
      expect(page.saveFailed).toBeFalse();
    });
  });
});
