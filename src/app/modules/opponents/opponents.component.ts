import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PlayerPhotoComponent, chesscomNickname } from './chesscom-photo';
import { LocalOpponents } from './local-opponents.service';
import { OpponentStore, OpponentSummary } from './opponent-store.service';

@Component({
  selector: 'app-opponents',
  standalone: true,
  imports: [CommonModule, RouterLink, PlayerPhotoComponent],
  templateUrl: './opponents.component.html',
  styleUrls: ['./opponents.component.css']
})
export class OpponentsComponent implements OnInit {
  readonly nickname = chesscomNickname;
  opponents: OpponentSummary[] | null = null;
  /** Opponents saved in this browser before accounts existed. */
  onlyHere = 0;
  moving = false;
  error = '';
  message = '';

  constructor(private store: OpponentStore, private local: LocalOpponents) {}

  async ngOnInit(): Promise<void> {
    await Promise.all([this.load(), this.countLocal()]);
  }

  async load(): Promise<void> {
    this.error = '';
    try {
      this.opponents = await this.store.list();
    } catch (error) {
      console.error('Could not load the opponents', error);
      this.error = 'Could not load your opponents. Check your connection and try again.';
    }
  }

  async moveToAccount(): Promise<void> {
    if (this.moving) return;
    this.moving = true;
    this.error = this.message = '';
    try {
      const opponents = await this.local.list();
      for (const { id, name, aliases } of opponents) {
        const games = (await this.local.games(id)).map(({ id: _id, opponentId: _opponentId, opponentSide: side, ...game }) => ({ game, side }));
        await this.store.save(name, aliases, games);
        // Removed here only after the account has the games.
        await this.local.remove(id);
      }
      this.message = `${this.countOf(opponents.length, 'opponent')} moved to your account.`;
      await this.load();
    } catch (error) {
      console.error('Could not move the opponents', error);
      this.error = 'Could not move every opponent. The rest are still in this browser: try again.';
    }
    await this.countLocal();
    this.moving = false;
  }

  countOf(amount: number, noun: string): string {
    return `${amount} ${noun}${amount === 1 ? '' : 's'}`;
  }

  private async countLocal(): Promise<void> {
    // Private browsing may block this storage, and then there is nothing to move.
    this.onlyHere = await this.local.list().then(list => list.length, () => 0);
  }
}
