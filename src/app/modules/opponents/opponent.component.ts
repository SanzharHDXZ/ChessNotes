import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DEFAULT_RATING, estimateRating } from './bot';
import { PlayerPhotoComponent, chesscomNickname } from './chesscom-photo';
import { MAX_RATING, MIN_RATING } from './maia.service';
import { OpponentProfileComponent } from './opponent-profile.component';
import { OpponentStore, OpponentSummary, StoredGame } from './opponent-store.service';
import { PastGameComponent } from './past-game.component';

@Component({
  selector: 'app-opponent',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, OpponentProfileComponent, PastGameComponent, PlayerPhotoComponent],
  templateUrl: './opponent.component.html',
  styleUrls: ['./opponent.component.css']
})
export class OpponentComponent implements OnInit {
  readonly gamesStep = 100;
  readonly minRating = MIN_RATING;
  readonly maxRating = MAX_RATING;

  opponent: OpponentSummary | null = null;
  games: StoredGame[] = [];
  gamesShown = this.gamesStep;
  /** The saved game on the board. */
  shownGame?: StoredGame;
  nickname?: string;
  notFound = false;
  tab: 'profile' | 'games' = 'profile';
  color: 'white' | 'black' = 'white';
  rating: number | null = DEFAULT_RATING;
  ratingKnown = false;
  confirmingDelete = false;
  deleting = false;
  error = '';
  /** Left by the page that saved the games. */
  readonly message: string;

  constructor(private store: OpponentStore, private route: ActivatedRoute, private router: Router) {
    this.message = router.getCurrentNavigation()?.extras.state?.['message'] ?? '';
  }

  async ngOnInit(): Promise<void> {
    const id = this.route.snapshot.queryParamMap.get('id') ?? '';
    this.error = '';
    try {
      const [opponents, games] = await Promise.all([this.store.list(), id ? this.store.games(id) : []]);
      this.opponent = opponents.find(o => o.id === id) ?? null;
      this.notFound = !this.opponent;
      this.games = games;
      this.shownGame = games[0];
      this.nickname = chesscomNickname(this.opponent?.aliases ?? [], games);
      const rating = estimateRating(games);
      this.ratingKnown = rating !== undefined;
      this.rating = Math.min(MAX_RATING, Math.max(MIN_RATING, rating ?? DEFAULT_RATING));
    } catch (error) {
      console.error('Could not load the opponent', error);
      this.error = 'Could not load this opponent. Check your connection and try again.';
    }
  }

  showGame(game: StoredGame, board: HTMLElement): void {
    this.shownGame = game;
    // On narrow screens the board is above the list and may be out of sight.
    if (board.getBoundingClientRect().top < 0) board.scrollIntoView();
  }

  get canPlay(): boolean {
    return this.rating !== null && this.rating >= MIN_RATING && this.rating <= MAX_RATING;
  }

  play(): void {
    if (!this.canPlay || !this.opponent) return;
    void this.router.navigate(['/game'], { queryParams: { opponent: this.opponent.id, color: this.color, rating: this.rating } });
  }

  async remove(): Promise<void> {
    if (!this.opponent || this.deleting) return;
    this.deleting = true;
    this.error = '';
    try {
      await this.store.remove(this.opponent.id);
      await this.router.navigateByUrl('/opponents');
    } catch (error) {
      console.error('Could not delete the opponent', error);
      this.error = `Could not delete ${this.opponent.name}. Check your connection and try again.`;
    }
    this.deleting = false;
  }
}
