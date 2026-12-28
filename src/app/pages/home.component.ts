import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../account/auth.service';
import { Site } from '../modules/opponents/game-download';
import { OpponentStore, OpponentSummary } from '../modules/opponents/opponent-store.service';

const RECENT_SHOWN = 4;

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css']
})
export class HomeComponent implements OnInit {
  readonly account = this.auth.account;
  site: Site = 'chesscom';
  username = '';
  recent: OpponentSummary[] = [];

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
    if (username) void this.router.navigate(['/add-opponent'], { queryParams: { site: this.site, username } });
  }
}
