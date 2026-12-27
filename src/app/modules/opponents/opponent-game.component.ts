import { CommonModule } from '@angular/common';
import { Component, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Color } from 'src/app/chess-logic/models';
import { BotMove, OpponentBot, collectPlayedMoves, estimateRating } from './bot';
import { MAX_RATING, MIN_RATING, MaiaService } from './maia.service';
import { OpponentBoardComponent } from './opponent-board.component';
import { OpponentStore } from './opponent-store.service';

export const DEFAULT_RATING = 1500;

@Component({
  selector: 'app-opponent-game',
  standalone: true,
  imports: [CommonModule, RouterLink, OpponentBoardComponent],
  templateUrl: './opponent-game.component.html',
  styleUrls: ['./opponent-game.component.css']
})
export class OpponentGameComponent implements OnInit {
  @ViewChild(OpponentBoardComponent) board?: OpponentBoardComponent;

  name = '';
  rating = DEFAULT_RATING;
  botColor = Color.Black;
  bot: OpponentBot | null = null;
  /** One entry per game; a new one makes Angular build a fresh board. */
  games = [0];

  status = '';
  lastMove = '';
  error = '';
  notFound = false;
  moveFailed = false;

  constructor(
    private route: ActivatedRoute,
    private store: OpponentStore,
    private maia: MaiaService
  ) {}

  async ngOnInit(): Promise<void> {
    const query = this.route.snapshot.queryParamMap;
    this.botColor = query.get('color') === 'black' ? Color.White : Color.Black;
    await this.prepare(query.get('opponent') ?? '', Number(query.get('rating')));
  }

  get playerSide(): string {
    return this.botColor === Color.White ? 'Black' : 'White';
  }

  retryLoading(): Promise<void> {
    return this.ngOnInit();
  }

  retryMove(): void {
    this.moveFailed = false;
    this.error = '';
    void this.board?.playBotMove();
  }

  newGame(): void {
    this.moveFailed = false;
    this.error = '';
    this.lastMove = '';
    this.status = '';
    this.games = [this.games[0] + 1];
  }

  onThinking(thinking: boolean): void {
    this.status = thinking ? `${this.name} is thinking…` : '';
  }

  onPlayed({ move, played, seen }: BotMove): void {
    if (played) {
      this.lastMove = `${move.san}: played in ${played} of ${seen} saved ${seen === 1 ? 'game' : 'games'} from this position.`;
    } else {
      this.lastMove = seen
        ? `${move.san}: chosen by Maia. ${this.name} played something else here in ${seen} saved ${seen === 1 ? 'game' : 'games'}.`
        : `${move.san}: chosen by Maia. This position is not in the saved games.`;
    }
  }

  onFailed(error: unknown): void {
    console.error('The bot could not move', error);
    this.moveFailed = true;
    this.error = `${this.name} could not move.`;
  }

  private async prepare(opponentId: string, rating: number): Promise<void> {
    this.error = '';
    this.status = 'Loading saved games…';
    try {
      const opponent = (await this.store.list()).find(({ id }) => id === opponentId);
      if (!opponent) {
        this.notFound = true;
        this.status = '';
        return;
      }
      this.name = opponent.name;
      const games = await this.store.games(opponentId);
      this.rating = rating >= MIN_RATING && rating <= MAX_RATING ? rating : estimateRating(games) ?? DEFAULT_RATING;

      this.status = 'Loading Maia…';
      const [played] = await Promise.all([
        collectPlayedMoves(games),
        this.maia.load(fraction => this.status = `Downloading Maia… ${Math.round(fraction * 100)}%`)
      ]);
      this.status = '';
      this.bot = new OpponentBot(played, chess => this.maia.predict(chess, this.rating));
    } catch (error) {
      console.error('Could not prepare the game', error);
      this.status = '';
      this.error = 'Could not load Maia. Check your connection and try again.';
    }
  }
}
