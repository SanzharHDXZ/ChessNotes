import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { OpponentStore } from './opponent-store.service';
import { AddOpponentComponent } from './add-opponent.component';

describe('AddOpponentComponent', () => {
  let store: jasmine.SpyObj<OpponentStore>;
  let component: AddOpponentComponent;
  let navigate: jasmine.Spy;

  /** Opens the page the way a link with these query parameters would. */
  async function open(query: Record<string, string> = {}, data = {}): Promise<void> {
    store = jasmine.createSpyObj<OpponentStore>('OpponentStore', ['list', 'save']);
    store.list.and.resolveTo([{ id: '1', name: 'Aidos', aliases: ['a. k'], games: 3, updated: 1 }]);
    store.save.and.resolveTo({ opponent: { id: '2', name: 'Dana', aliases: [] }, added: 1, alreadySaved: 0 });
    TestBed.configureTestingModule({ providers: [
      { provide: OpponentStore, useValue: store },
      { provide: ActivatedRoute, useValue: { snapshot: { data, queryParamMap: convertToParamMap(query) } } }
    ] });
    navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    component = TestBed.createComponent(AddOpponentComponent).componentInstance;
    await component.ngOnInit();
  }

  beforeEach(async () => {
    await open();
  });

  it('saves a single unnamed game without remembering the unnamed side', async () => {
    component.pgnText = '1. e4 e5 2. Nf3';
    await component.readText();
    expect(component.canSave).toBeFalse();
    component.togglePlayer('?black');
    component.onNameInput('Dana');
    await component.save();
    expect(store.save).toHaveBeenCalledOnceWith('Dana', [], [jasmine.objectContaining({ side: 'black' })]);
    expect(navigate).toHaveBeenCalledOnceWith(['/opponent'], { queryParams: { id: '2' }, state: { message: '1 game saved.' } });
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

    it('remembers a Chess.com account, but not one from Lichess', async () => {
      const month = 'https://api.chess.com/pub/player/zed/games/2026/01';
      const game = { pgn: games(['Zed', 'Bo']), rated: true, rules: 'chess', time_class: 'blitz' };
      spyOn(globalThis, 'fetch').and.callFake(async url =>
        new Response(String(url).includes('lichess') ? game.pgn : JSON.stringify(url === month ? { games: [game] } : { archives: [month] })));
      await component.readFromSite();
      await component.save();
      expect(store.save.calls.mostRecent().args[1]).toEqual(['zed']);
      component.site = 'chesscom';
      component.username = 'Zed';
      await component.readFromSite();
      await component.save();
      expect(store.save.calls.mostRecent().args[1]).toEqual(['zed', 'chess.com/zed']);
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

  describe('opened from another page', () => {
    const lichess = '[Event "x"]\n[White "Zed"]\n[Black "K, A."]\n\n1. e4 *';
    beforeEach(() => {
      TestBed.resetTestingModule();
      spyOn(globalThis, 'fetch').and.callFake(async () => new Response(lichess));
    });

    it('downloads the nickname entered on the home page', async () => {
      await open({ site: 'lichess', username: 'zed' });
      expect([component.opponentName, component.selectedGames.length]).toEqual(['Zed', 1]);
    });

    it('downloads as many games, at the speed, as the home page asked', async () => {
      await open({ site: 'lichess', username: 'zed', speed: 'bullet', limit: '1000' });
      expect(globalThis.fetch).toHaveBeenCalledOnceWith(jasmine.stringMatching(/max=1000&.*perfType=bullet$/), jasmine.anything());
      expect([component.speed, component.limit]).toEqual(['bullet', 1000]);
    });

    it('ignores an amount or a speed it does not offer', async () => {
      await open({ site: 'lichess', username: 'zed', speed: 'fast', limit: '99999' });
      expect([component.speed, component.limit]).toEqual(['blitz-rapid', 200]);
    });

    it('starts with PGN on its own page', async () => {
      await open({}, { source: 'pgn' });
      expect(component.source).toBe('pgn');
      expect(globalThis.fetch).not.toHaveBeenCalled();
    });

    it('adds a new account to the opponent it was opened for', async () => {
      await open({ to: 'Aidos' });
      component.site = 'lichess';
      component.username = 'zed';
      await component.readFromSite();
      expect(component.opponentName).toBe('Aidos');
      expect(component.selectedKeys.has('zed')).toBeTrue();
    });
  });
});
