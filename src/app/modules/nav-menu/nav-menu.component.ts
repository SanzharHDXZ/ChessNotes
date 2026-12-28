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
    <header>
      <nav aria-label="Main">
        <a class="brand" routerLink="/home">
          <img src="assets/images/chess-logo.webp" alt="" width="32" height="32">
          <span [class.collapses]="account()">ChessNotes</span>
        </a>

        <ng-container *ngIf="account() as person">
          <a routerLink="/opponents" routerLinkActive="active">Opponents</a>
          <a routerLink="/play" routerLinkActive="active">Play</a>
          <button *ngIf="chatEnabled" type="button" (click)="isChatOpen = !isChatOpen">Chat</button>
          <span class="name" [title]="person.name">{{ person.name }}</span>
          <button type="button" (click)="signOut()">Log out</button>
        </ng-container>

        <ng-container *ngIf="account() === null">
          <a class="end" routerLink="/sign-in">Log in</a>
          <a class="button primary" routerLink="/sign-in" [queryParams]="{ mode: 'signup' }">Sign up</a>
        </ng-container>
      </nav>
    </header>

    <app-chat *ngIf="chatEnabled" [isOpen]="isChatOpen"></app-chat>
    <router-outlet></router-outlet>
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
