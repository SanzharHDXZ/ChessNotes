import { TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { of } from 'rxjs';
import { AuthService } from './auth.service';
import { NavMenuComponent } from './nav-menu.component';

describe('NavMenuComponent', () => {
  it('links to Opponents and keeps the chat hidden', () => {
    TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      providers: [{ provide: AuthService, useValue: { currentUser$: of(null) } }]
    });
    const fixture = TestBed.createComponent(NavMenuComponent);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    expect(page.querySelector('a[href="/opponents"]')).toBeTruthy();
    expect(page.querySelector('app-chat')).toBeNull();
    expect(page.textContent).not.toContain('Chat');
  });
});
