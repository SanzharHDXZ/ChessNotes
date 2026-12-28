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
        <a class="brand" routerLink="/home" aria-label="ChessNotes, home">
          <svg viewBox="12 3 72 91" aria-hidden="true">
            <path d="M75 79C81 48 73 22 49 17L43 6l-8 13C28 27 23 36 17 47c-4 8 0 17 9 16 7-1 9-7 17-8 4 0 7-1 10-3-1 11-19 13-23 27zM21 91v-5c0-4 3-7 7-7h44c4 0 7 3 7 7v5zM36.5 32a3.5 3.5 0 1 0 7 0 3.5 3.5 0 0 0-7 0" fill="currentColor" fill-rule="evenodd"/>
          </svg>
          <span [class.collapses]="account()">ChessNotes</span>
        </a>

        <ng-container *ngIf="account() as person">
          <a class="page" routerLink="/opponents" routerLinkActive="active">Opponents</a>
          <a class="page" routerLink="/play" routerLinkActive="active">Play</a>
          <button *ngIf="chatEnabled" type="button" (click)="isChatOpen = !isChatOpen">Chat</button>
          <span class="name" [title]="person.name">{{ person.name }}</span>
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
      <p>ChessNotes is open source under AGPL-3.0. <a href="https://github.com/SanzharHDXZ/ChessNotes" target="_blank" rel="noopener">Source code</a></p>
      <p>The computer’s moves and new positions are played by <a href="https://github.com/CSSLab/maia3" target="_blank" rel="noopener">Maia-3</a> by CSSLab, University of Toronto, also under AGPL-3.0.</p>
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
