import { TestBed } from '@angular/core/testing';
import { OpponentStore } from './opponent-store.service';
import { OpponentsComponent } from './opponents.component';

describe('OpponentsComponent', () => {
  let store: jasmine.SpyObj<OpponentStore>;
  let component: OpponentsComponent;

  beforeEach(async () => {
    store = jasmine.createSpyObj<OpponentStore>('OpponentStore', ['list', 'save']);
    store.list.and.resolveTo([{ id: '1', name: 'Aidos', aliases: ['a. k'], games: 3 }]);
    store.save.and.resolveTo({ opponent: { id: '2', name: 'Dana', aliases: [] }, added: 1, alreadySaved: 0 });
    TestBed.configureTestingModule({ providers: [{ provide: OpponentStore, useValue: store }] });
    component = TestBed.createComponent(OpponentsComponent).componentInstance;
    await component.ngOnInit();
  });

  it('saves a single unnamed game without remembering the unnamed side', async () => {
    component.pgnText = '1. e4 e5 2. Nf3';
    await component.readText();
    expect(component.canSave).toBeFalse();
    component.togglePlayer('?black');
    component.onNameInput('Dana');
    await component.save();
    expect(store.save).toHaveBeenCalledOnceWith('Dana', [], [jasmine.objectContaining({ side: 'black' })]);
  });

  it('recognises a saved opponent by a known spelling', async () => {
    component.pgnText = '[White "K, A."]\n[Black "Zed"]\n\n1. e4 *';
    await component.readText();
    expect(component.opponentName).toBe('Aidos');
    expect(component.gamesAsWhite).toBe(1);
  });

  describe('from a site', () => {
    const games = (...pairs: [string, string][]) =>
      pairs.map(([white, black], i) => `[Event "x"]\n[White "${white}"]\n[Black "${black}"]\n[Date "2026.01.0${i + 1}"]\n\n1. e4 *`).join('\n\n');

    beforeEach(() => {
      component.site = 'lichess';
      component.username = 'https://lichess.org/@/Zed';
    });

    it('ticks the downloaded player even when a saved opponent is in the games', async () => {
      spyOn(globalThis, 'fetch').and.resolveTo(new Response(games(['Zed', 'K, A.'], ['K, A.', 'zed'])));
      await component.readFromSite();
      expect([...component.selectedKeys]).toEqual(['zed']);
      expect(component.opponentName).toBe('Zed');
      expect(component.selectedGames).toHaveSize(2);
    });

    it('says when there are no games', async () => {
      spyOn(globalThis, 'fetch').and.resolveTo(new Response(''));
      await component.readFromSite();
      expect(component.error).toBe('Zed has no rated games of this kind on Lichess.');
      expect(component.review).toBeNull();
    });

    it('returns quietly to the form when cancelled', async () => {
      spyOn(globalThis, 'fetch').and.callFake((_, init) => new Promise((_resolve, reject) =>
        init!.signal!.addEventListener('abort', () => reject(new DOMException('', 'AbortError')))));
      const reading = component.readFromSite();
      expect(component.progress).toContain('Lichess');
      component.download!.abort();
      await reading;
      expect([component.error, component.progress, component.download]).toEqual(['', null, null]);
    });
  });

  it('keeps the review open when saving fails', async () => {
    spyOn(console, 'error');
    store.save.and.rejectWith(new Error('full'));
    component.pgnText = '[White "Aidos"]\n\n1. e4 *';
    await component.readText();
    component.togglePlayer('aidos');
    component.onNameInput('Aidos');
    await component.save();
    expect(component.review).not.toBeNull();
    expect(component.error).toContain('Could not save');
  });
});
