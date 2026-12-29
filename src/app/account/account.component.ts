import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { OpponentStore, OpponentSummary, StoredGame } from '../modules/opponents/opponent-store.service';
import { toPgn } from '../modules/opponents/pgn-export';
import { gameKey } from '../modules/opponents/pgn-import';
import { SavedTournament, TournamentStore } from '../modules/tournaments/tournament-store.service';
import { authErrorMessage } from './auth-errors';
import { AuthService } from './auth.service';

type Section = 'name' | 'password' | 'data' | 'delete';

const WRONG_PASSWORD = ['auth/invalid-credential', 'auth/wrong-password'];

/** The signed-in person's own page: their name, password and everything they have saved. */
@Component({
  selector: 'app-account',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './account.component.html',
  styleUrls: ['./account.component.css']
})
export class AccountComponent implements OnInit {
  readonly details = this.auth.details();
  name = this.auth.account()?.name ?? '';
  currentPassword = '';
  newPassword = '';
  showPasswords = false;

  /** Undefined until loaded. */
  opponents?: OpponentSummary[];
  tournaments?: SavedTournament[];

  confirmingDelete = false;
  deletePassword = '';

  busy?: Section;
  progress = '';
  /** The last thing that happened, and the section to show it in. */
  outcome?: { section: Section; text: string; failed: boolean };

  constructor(private auth: AuthService, private store: OpponentStore, private tournamentStore: TournamentStore, private router: Router) {}

  async ngOnInit(): Promise<void> {
    await this.attempt('data', 'Could not load what you have saved.', () => this.loadSaved());
  }

  get games(): number {
    return this.opponents?.reduce((sum, { games }) => sum + games, 0) ?? 0;
  }

  get nameChanged(): boolean {
    const name = this.name.trim();
    return !!name && name !== this.auth.account()?.name;
  }

  count(number: number, one: string): string {
    return `${number} ${one}${number === 1 ? '' : 's'}`;
  }

  rename(): Promise<void> {
    return this.attempt('name', 'Could not save the name.', async () => {
      this.name = this.name.trim();
      await this.auth.rename(this.name);
      return 'Name saved.';
    });
  }

  changePassword(form: { resetForm(): void }): Promise<void> {
    return this.attempt('password', 'Could not change the password.', async () => {
      await this.auth.changePassword(this.currentPassword, this.newPassword);
      form.resetForm();
      return 'Password changed.';
    });
  }

  /** All saved games as one PGN file. */
  download(): Promise<void> {
    return this.attempt('data', 'Could not collect your games.', async () => {
      const games = new Map<string, StoredGame>();
      for (const { id, name } of this.opponents ?? []) {
        this.progress = `Reading the games of ${name}…`;
        for (const game of await this.store.games(id)) games.set(gameKey(game), game);
      }
      this.saveFile([...games.values()].map(toPgn).join('\n\n') + '\n');
      return `${this.count(games.size, 'game')} saved to chessnotes-games.pgn.`;
    });
  }

  remove(): Promise<void> {
    return this.attempt('delete', 'Could not delete everything. Try again to delete the rest.', async () => {
      // First, so that a wrong password deletes nothing.
      await this.auth.confirmIdentity(this.deletePassword);
      this.progress = 'Deleting your games and tournaments…';
      // Read afresh: another device may have added something since the page was opened.
      await this.loadSaved();
      for (const { id } of this.opponents!) await this.store.remove(id);
      for (const { id } of this.tournaments!) await this.tournamentStore.remove(id);
      this.progress = 'Deleting your account…';
      await this.auth.deleteAccount();
      await this.router.navigateByUrl('/home');
    });
  }

  /** Separate, so that tests do not download anything. */
  saveFile(text: string): void {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text], { type: 'application/x-chess-pgn' }));
    link.download = 'chessnotes-games.pgn';
    link.click();
    // Some browsers read the address a moment after the click.
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  }

  private async loadSaved(): Promise<void> {
    [this.opponents, this.tournaments] = await Promise.all([this.store.list(), this.tournamentStore.list()]);
  }

  /** The action returns what to say when it is done. */
  private async attempt(section: Section, failure: string, action: () => Promise<string | void>): Promise<void> {
    if (this.busy) return;
    this.busy = section;
    this.outcome = undefined;
    try {
      const text = await action();
      if (text) this.outcome = { section, text, failed: false };
    } catch (error) {
      const code = (error as { code?: string } | null)?.code ?? '';
      const text = WRONG_PASSWORD.includes(code) ? 'Wrong password.' : authErrorMessage(error, failure);
      if (text) {
        console.error(failure, error);
        this.outcome = { section, text, failed: true };
      }
    } finally {
      this.busy = undefined;
      this.progress = '';
    }
  }
}
