import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FAMOUS_PLAYERS } from '../modules/opponents/famous';
import { FamousComponent } from './famous.component';

describe('FamousComponent', () => {
  it('offers both sides against every player, at the chosen rating', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(FamousComponent);
    fixture.componentInstance.rating = 1500;
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const links = Array.from(page.querySelectorAll('.sides a')).map(link => link.getAttribute('href'));
    expect(links.length).toBe(FAMOUS_PLAYERS.length * 2);
    expect(links[1]).toBe('/game?famous=carlsen&color=black&rating=1500');
    expect(page.textContent).toContain('not affiliated');
  });
});
