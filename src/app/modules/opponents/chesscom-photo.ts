import { CommonModule } from '@angular/common';
import { Component, Injectable, Input, OnChanges } from '@angular/core';
import { StoredGame } from './opponent-store.service';
import { nameKey } from './pgn-import';

const ACCOUNT = 'chess.com/';

/** Saved among an opponent's aliases, so the photo can never be a namesake's from another site. */
export const chesscomAlias = (nickname: string) => ACCOUNT + nickname.toLowerCase();

/** The opponent's Chess.com nickname, or undefined when their games did not come from there. */
export function chesscomNickname(aliases: readonly string[], games: readonly StoredGame[] = []): string | undefined {
  const saved = aliases.find(alias => alias.startsWith(ACCOUNT));
  if (saved) return saved.slice(ACCOUNT.length);
  // Opponents saved before the nickname was kept: Chess.com names its own games "Live Chess".
  const game = games.find(({ event, ...rest }) => event === 'Live Chess' && aliases.includes(nameKey(rest[rest.opponentSide])));
  return game && game[game.opponentSide].toLowerCase();
}

@Injectable({ providedIn: 'root' })
export class ChesscomPhotos {
  private asked = new Map<string, Promise<string | undefined>>();

  /** The address of the photo, or undefined when the player has none or the site does not answer. */
  of(nickname: string): Promise<string | undefined> {
    let photo = this.asked.get(nickname);
    if (!photo) {
      photo = this.ask(nickname).catch(() => undefined);
      this.asked.set(nickname, photo);
    }
    return photo;
  }

  private async ask(nickname: string): Promise<string | undefined> {
    const response = await fetch(`https://api.chess.com/pub/player/${encodeURIComponent(nickname)}`);
    if (!response.ok) return undefined;
    const { avatar } = await response.json() as { avatar?: string };
    return avatar?.startsWith('https://') ? avatar : undefined;
  }
}

/** The player's Chess.com photo, or the first letter of their name. Always shown next to the name itself. */
@Component({
  selector: 'app-player-photo',
  standalone: true,
  imports: [CommonModule],
  template: `
    <img *ngIf="photo; else letter" [src]="photo" alt="" referrerpolicy="no-referrer" (error)="photo = undefined">
    <ng-template #letter><span aria-hidden="true">{{ name.trim().charAt(0).toUpperCase() }}</span></ng-template>
  `,
  styles: [`
    :host { flex: none; display: block; width: var(--photo, 3rem); height: var(--photo, 3rem); border-radius: 4px; overflow: hidden; }
    img { display: block; width: 100%; height: 100%; object-fit: cover; }
    span { display: grid; place-items: center; width: 100%; height: 100%; background: var(--tint); color: var(--ink); font: 700 calc(var(--photo, 3rem) * 0.6)/1 var(--tall); }
  `]
})
export class PlayerPhotoComponent implements OnChanges {
  @Input({ required: true }) name!: string;
  @Input() nickname?: string;
  photo?: string;

  constructor(private photos: ChesscomPhotos) {}

  async ngOnChanges(): Promise<void> {
    const { nickname } = this;
    this.photo = undefined;
    const photo = nickname ? await this.photos.of(nickname) : undefined;
    if (nickname === this.nickname) this.photo = photo;
  }
}
