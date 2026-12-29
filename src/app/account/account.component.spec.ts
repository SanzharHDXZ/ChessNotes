import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { OpponentStore, StoredGame } from '../modules/opponents/opponent-store.service';
import { TournamentStore } from '../modules/tournaments/tournament-store.service';
import { AccountComponent } from './account.component';
import { Account, AccountDetails, AuthService } from './auth.service';

describe('AccountComponent', () => {
  const game = (white: string): StoredGame => ({ white, black: 'Omar', opponentSide: 'white', result: '1-0', moves: ['e4', 'e5'] });
  let calls: string[];
  let auth: jasmine.SpyObj<AuthService>;
  let navigate: jasmine.Spy;

  async function open(details: Partial<AccountDetails> = {}) {
    calls = [];
    const log = (name: string) => async (...args: unknown[]) => { calls.push([name, ...args].join(' ')); };
    const account = signal<Account | null>({ id: '1', name: 'Dana' });
    auth = jasmine.createSpyObj<AuthService>('AuthService', ['details', 'rename', 'changePassword', 'confirmIdentity', 'deleteAccount'], { account });
    auth.details.and.returnValue({ email: 'dana@example.com', hasPassword: true, ...details });
    auth.rename.and.callFake(async name => account.set({ id: '1', name }));
    auth.changePassword.and.callFake(log('change'));
    auth.confirmIdentity.and.callFake(log('confirm'));
    auth.deleteAccount.and.callFake(log('delete account'));
    navigate = jasmine.createSpy();
    TestBed.configureTestingModule({ providers: [
      { provide: AuthService, useValue: auth },
      { provide: Router, useValue: { navigateByUrl: navigate } },
      { provide: OpponentStore, useValue: {
        list: async () => [{ id: 'a', name: 'A', aliases: [], games: 2, updated: 1 }, { id: 'b', name: 'B', aliases: [], games: 1, updated: 1 }],
        // The same game may be saved under both players.
        games: async (id: string) => id === 'a' ? [game('Aru'), game('Timur')] : [game('Aru')],
        remove: log('opponent')
      } },
      { provide: TournamentStore, useValue: { list: async () => [{ id: 't', name: 'T', players: [], rounds: [], updated: 1 }], remove: log('tournament') } }
    ] });
    const fixture = TestBed.createComponent(AccountComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    return { fixture, page, view: fixture.componentInstance };
  }

  it('shows what is saved and changes the name', async () => {
    const { page, view } = await open();
    expect(page.textContent).toContain('2 opponents, 3 games and 1 tournament saved.');
    expect(view.nameChanged).toBeFalse();
    view.name = '  Dana K ';
    await view.rename();
    expect(auth.rename).toHaveBeenCalledOnceWith('Dana K');
    expect([view.outcome!.text, view.nameChanged]).toEqual(['Name saved.', false]);
  });

  it('changes the password, or says that the current one is wrong', async () => {
    const { view } = await open();
    const form = { resetForm: jasmine.createSpy() };
    [view.currentPassword, view.newPassword] = ['old-one', 'new-one'];
    await view.changePassword(form);
    expect(calls).toEqual(['change old-one new-one']);
    expect(form.resetForm).toHaveBeenCalledTimes(1);

    spyOn(console, 'error');
    auth.changePassword.and.rejectWith({ code: 'auth/invalid-credential' });
    await view.changePassword(form);
    expect(view.outcome).toEqual({ section: 'password', text: 'Wrong password.', failed: true });
    expect(form.resetForm).toHaveBeenCalledTimes(1);
  });

  it('has no password form for people who log in through Google', async () => {
    const { page } = await open({ hasPassword: false, provider: 'Google' });
    expect(page.textContent).toContain('You log in with Google');
    expect(page.querySelector('#current')).toBeNull();
  });

  it('saves every game once in a file', async () => {
    const { view } = await open();
    const save = spyOn(view, 'saveFile');
    await view.download();
    expect(save.calls.mostRecent().args[0].match(/\[White "\w+"\]/g)).toEqual(['[White "Aru"]', '[White "Timur"]']);
    expect(view.outcome!.text).toBe('2 games saved to chessnotes-games.pgn.');
  });

  it('asks twice, then deletes the saved things before the account', async () => {
    const { fixture, page, view } = await open();
    page.querySelector<HTMLButtonElement>('.open-delete')!.click();
    fixture.detectChanges();
    expect(calls).toEqual([]);
    expect(page.querySelector<HTMLButtonElement>('.danger')!.disabled).toBeTrue();
    view.deletePassword = 'secret';
    await view.remove();
    expect(calls).toEqual(['confirm secret', 'opponent a', 'opponent b', 'tournament t', 'delete account']);
    expect(navigate).toHaveBeenCalledOnceWith('/home');
  });

  it('deletes nothing when the password is wrong or the window was closed', async () => {
    spyOn(console, 'error');
    const { view } = await open();
    auth.confirmIdentity.and.rejectWith({ code: 'auth/wrong-password' });
    await view.remove();
    expect(view.outcome!.text).toBe('Wrong password.');
    auth.confirmIdentity.and.rejectWith({ code: 'auth/popup-closed-by-user' });
    await view.remove();
    expect(view.outcome).toBeUndefined();
    expect(calls).toEqual([]);
  });

  it('keeps the account when something could not be deleted', async () => {
    spyOn(console, 'error');
    const { view } = await open();
    spyOn(TestBed.inject(TournamentStore), 'remove').and.rejectWith(new Error('offline'));
    await view.remove();
    expect(auth.deleteAccount).not.toHaveBeenCalled();
    expect(view.outcome!.text).toContain('Try again');
  });
});
