import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { Account, AuthService } from '../../account/auth.service';
import { NavMenuComponent } from './nav-menu.component';

describe('NavMenuComponent', () => {
  function textFor(account: Account | null | undefined): string {
    TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      providers: [{ provide: AuthService, useValue: { account: signal(account) } }]
    });
    const fixture = TestBed.createComponent(NavMenuComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-chat')).toBeNull();
    expect(fixture.nativeElement.querySelector('footer a[href="/privacy"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.name')?.getAttribute('href') ?? null).toBe(account ? '/account' : null);
    return fixture.nativeElement.textContent;
  }

  it('offers the pages only to people who are signed in', () => {
    const text = textFor({ id: '1', name: 'Dana' });
    for (const part of ['Opponents', 'Tournaments', 'PGN', 'Grandmasters', 'Dana', 'Log out']) expect(text).toContain(part);
    expect(text).not.toContain('Sign up');
  });

  it('offers to sign in otherwise', () => {
    const text = textFor(null);
    for (const part of ['Log in', 'Sign up']) expect(text).toContain(part);
    expect(text).not.toContain('Opponents');
  });

  it('shows neither while Firebase is still checking', () => {
    const text = textFor(undefined);
    expect(text).not.toContain('Log in');
    expect(text).not.toContain('Log out');
  });
});
