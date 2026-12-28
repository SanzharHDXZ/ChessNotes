import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../account/auth.service';
import { PlayerPhotoComponent, chesscomNickname } from '../modules/opponents/chesscom-photo';
import { DEFAULT_LIMIT, DEFAULT_SPEED, GAME_LIMITS, SPEED_NAMES, Site } from '../modules/opponents/game-download';
import { OpponentStore, OpponentSummary } from '../modules/opponents/opponent-store.service';
import { DemoGameComponent } from './demo-game.component';

const RECENT_SHOWN = 4;

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, DemoGameComponent, PlayerPhotoComponent],
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css']
})
export class HomeComponent implements OnInit {
  readonly account = this.auth.account;
  readonly moveNumbers = Array.from({ length: 20 }, (_, i) => i + 1);
  site: Site = 'chesscom';
  username = '';
  speed = DEFAULT_SPEED;
  limit = DEFAULT_LIMIT;
  readonly speeds = Object.entries(SPEED_NAMES);
  readonly limits = GAME_LIMITS;
  readonly nickname = chesscomNickname;
  /** Null while loading, or when loading failed. */
  recent: OpponentSummary[] | null = null;

  constructor(private auth: AuthService, private store: OpponentStore, private router: Router) {}

  async ngOnInit(): Promise<void> {
    await this.auth.ready;
    if (!this.account()) return;
    try {
      this.recent = (await this.store.list()).sort((a, b) => b.updated - a.updated).slice(0, RECENT_SHOWN);
    } catch (error) {
      // The list is a shortcut here; the Opponents page reports the problem.
      console.error('Could not load recent opponents', error);
    }
  }

  prepare(): void {
    const username = this.username.trim();
    if (username) void this.router.navigate(['/add-opponent'], { queryParams: { site: this.site, username, speed: this.speed, limit: this.limit } });
  }
}
