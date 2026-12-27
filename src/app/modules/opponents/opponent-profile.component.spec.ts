import { TestBed } from '@angular/core/testing';
import { OpponentProfileComponent } from './opponent-profile.component';
import { ProfileGame } from './profile';

const games = (count: number): ProfileGame[] =>
  Array.from({ length: count }, () => ({ opponentSide: 'white', result: '1-0', moves: ['e4', 'c5'] }));

describe('OpponentProfileComponent', () => {
  async function render(input: ProfileGame[]): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(OpponentProfileComponent);
    fixture.componentInstance.games = input;
    await fixture.componentInstance.ngOnChanges();
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  it('labels one game as few games and still shows it', async () => {
    const page = await render(games(1));
    const text = page.innerText;
    expect(text).toContain('Sicilian Defense');
    expect(text).toContain('1 of 1');
    expect(text).toContain('No games yet.');
    const labels = Array.from(page.querySelectorAll('.badge'), badge => badge.textContent);
    expect(new Set(labels)).toEqual(new Set(['Few games']));
  });

  it('labels a well supported first move as solid', async () => {
    expect((await render(games(20))).querySelector('.group .badge')?.textContent).toBe('Solid');
  });

  it('says so when a game cannot be replayed', async () => {
    spyOn(console, 'error');
    expect((await render([{ opponentSide: 'white', result: '1-0', moves: ['e5'] }])).innerText).toContain('Could not build');
  });
});
