import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { signedIn, signedOut } from './auth.guards';
import { Account, AuthService } from './auth.service';
import { SignInComponent } from './sign-in.component';

@Component({ standalone: true, template: 'private page' })
class PrivatePage {}

@Component({ standalone: true, template: 'home page' })
class HomePage {}

describe('signing in', () => {
  const account = signal<Account | null>(null);
  let signIn: jasmine.Spy;
  let harness: RouterTestingHarness;
  const text = () => harness.routeNativeElement!.textContent;

  beforeEach(async () => {
    account.set(null);
    signIn = jasmine.createSpy().and.callFake(async () => account.set({ id: '1', name: 'Dana' }));
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { account, ready: Promise.resolve(), signIn, signUp: signIn, signInWithGoogle: signIn } },
        provideRouter([
          { path: 'home', component: HomePage },
          { path: 'opponent', component: PrivatePage, canActivate: [signedIn] },
          { path: 'sign-in', component: SignInComponent, canActivate: [signedOut] }
        ])
      ]
    });
    harness = await RouterTestingHarness.create();
  });

  it('returns to the page that asked for an account', async () => {
    const page = await harness.navigateByUrl('/opponent?id=7', SignInComponent);
    page.email = ' dana@example.com ';
    page.password = 'secret1';
    await page.submit();
    harness.detectChanges();
    expect(signIn).toHaveBeenCalledOnceWith('dana@example.com', 'secret1');
    expect(text()).toContain('private page');
  });

  it('does not show the sign-in page to someone already signed in', async () => {
    account.set({ id: '1', name: 'Dana' });
    await harness.navigateByUrl('/sign-in');
    expect(text()).toContain('home page');
  });

  it('switches to sign-up from the menu while the page is open', async () => {
    const page = await harness.navigateByUrl('/sign-in', SignInComponent);
    await harness.navigateByUrl('/sign-in?mode=signup');
    expect(page.title).toBe('Create your account');
    harness.detectChanges();
    expect(harness.routeNativeElement!.querySelector('a[href="/privacy"]')).not.toBeNull();
    expect(Array.from(harness.routeNativeElement!.querySelectorAll('.providers button')).map(button => button.textContent!.trim())).toEqual(['Continue with Google']);
  });

  it('explains a failure and stays quiet when the window was closed', async () => {
    spyOn(console, 'error');
    const page = await harness.navigateByUrl('/sign-in', SignInComponent);
    const failWith = async (code: string) => {
      signIn.and.rejectWith({ code });
      await page.google();
      return page.error;
    };
    expect(await failWith('auth/account-exists-with-different-credential')).toContain('Log in the way you did the first time');
    expect(await failWith('auth/api-key-not-valid.-please-pass-a-valid-api-key.')).toContain('not set up');
    expect(await failWith('auth/something-new')).toContain('Try again');
    expect(await failWith('auth/popup-closed-by-user')).toBe('');
    expect(page.busy).toBeFalse();
  });
});
