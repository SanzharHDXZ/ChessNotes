import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../account/auth.service';
import { ChatComponent } from './chat.component';

@Component({
  selector: 'app-nav-menu',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, RouterOutlet, ChatComponent],
  template: `
    <header class="band">
      <nav aria-label="Main">
        <a class="brand" routerLink="/home" aria-label="ChessNotes: REBORN, home">
          <svg viewBox="3 3 193 193" aria-hidden="true">
            <path d="M140 140 180 180" fill="none" stroke="currentColor" stroke-width="30" stroke-linecap="round"/>
            <circle cx="84" cy="84" r="80" fill="currentColor"/>
            <path class="ink" d="M84 18a66 66 0 0 0 0 132z"/>
            <path class="glass" d="M84 18a66 66 0 0 1 0 132z"/>
            <path class="paper" d="M84 28H77V38H67V51H77V60C57 58 42 65 42 81 42 97 56 102 60 115H84ZM84 121H55L48 136H84Z"/>
            <path class="ink" d="M84 28H91V38H101V51H91V60C111 58 126 65 126 81 126 97 112 102 108 115H84ZM84 121H113L120 136H84Z"/>
          </svg>
          <span class="wordmark">ChessNotes <small>REBORN</small></span>
        </a>

        <ng-container *ngIf="account() as person">
          <div class="pages">
            <a class="page" routerLink="/opponents" routerLinkActive="active">Opponents</a>
            <a class="page" routerLink="/tournaments" routerLinkActive="active">Tournaments</a>
            <a class="page" routerLink="/pgn" routerLinkActive="active">PGN</a>
            <a class="page" routerLink="/grandmasters" routerLinkActive="active">Grandmasters</a>
          </div>
          <button *ngIf="chatEnabled" type="button" (click)="isChatOpen = !isChatOpen">Chat</button>
          <a class="name" routerLink="/account" title="Your account">{{ person.name }}</a>
          <button type="button" class="link" (click)="signOut()">Log out</button>
        </ng-container>

        <ng-container *ngIf="account() === null">
          <a class="page end" routerLink="/sign-in">Log in</a>
          <a class="button primary" routerLink="/sign-in" [queryParams]="{ mode: 'signup' }">Sign up</a>
        </ng-container>
      </nav>
    </header>

    <app-chat *ngIf="chatEnabled" [isOpen]="isChatOpen"></app-chat>
    <div class="content"><router-outlet></router-outlet></div>

    <footer class="band">
      <p>ChessNotes: REBORN is open source under AGPL-3.0. <a href="https://github.com/SanzharHDXZ/ChessNotes" target="_blank" rel="noopener">Source code</a>. Not affiliated with Chess.com or Lichess. <a routerLink="/privacy">Privacy</a></p>
      <p>New positions are played by <a href="https://github.com/CSSLab/maia3" target="_blank" rel="noopener">Maia-3</a> by CSSLab, University of Toronto, also under AGPL-3.0. Mistakes are found by <a href="https://github.com/nmrugg/stockfish.js" target="_blank" rel="noopener">Stockfish</a>, under GPL-3.0.</p>
    </footer>
  `,
  styleUrls: ['./nav-menu.component.css']
})
export class NavMenuComponent {
  readonly account = this.auth.account;
  isChatOpen = false;
  /** The chat needs a Gemini key kept on a server, so it stays hidden until there is one. */
  readonly chatEnabled: boolean = false;

  constructor(private auth: AuthService, private router: Router) {}

  async signOut(): Promise<void> {
    await this.auth.signOut();
    await this.router.navigateByUrl('/home');
  }
}
