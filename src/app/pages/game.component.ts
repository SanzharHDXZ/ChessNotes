import { CommonModule } from '@angular/common';
import { Component, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Color } from '../chess-logic/models';
import { ChessBoardComponent } from '../modules/chess-board/chess-board.component';
import { DiagramComponent } from '../modules/chess-board/diagram.component';
import { BotMove, DEFAULT_RATING, OpponentBot, PlayedMoves, collectPlayedMoves, estimateRating } from '../modules/opponents/bot';
import { MAX_RATING, MIN_RATING, MaiaService } from '../modules/opponents/maia.service';
import { OpponentBoardComponent } from '../modules/opponents/opponent-board.component';
import { OpponentStore } from '../modules/opponents/opponent-store.service';

/** One page for every game: a saved opponent, the computer, or a friend on the same device. */
@Component({
  selector: 'app-game',
  standalone: true,
  imports: [CommonModule, RouterLink, ChessBoardComponent, DiagramComponent, OpponentBoardComponent],
  templateUrl: './game.component.html',
  styleUrls: ['./game.component.css']
})
export class GameComponent implements OnInit {
  @ViewChild(OpponentBoardComponent) board?: OpponentBoardComponent;

  readonly opponentId = this.route.snapshot.queryParamMap.get('opponent');
  readonly withFriend = this.route.snapshot.queryParamMap.get('with') === 'friend';
  name = '';
  rating = DEFAULT_RATING;
  botColor = Color.Black;
  bot: OpponentBot | null = null;
  /** One entry per game; a new one makes Angular build a fresh board. */
  games = [0];

  status = '';
  /** Percent of Maia downloaded, or null when it is not known. */
  downloaded: number | null = null;
  lastMove = '';
  error = '';
  notFound = false;
  moveFailed = false;

  constructor(private route: ActivatedRoute, private store: OpponentStore, private maia: MaiaService) {}

  async ngOnInit(): Promise<void> {
    if (this.withFriend) {
      this.name = 'Play a friend';
      return;
    }
    const query = this.route.snapshot.queryParamMap;
    this.botColor = query.get('color') === 'black' ? Color.White : Color.Black;
    await this.prepare(Number(query.get('rating')));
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
    if (!this.opponentId) {
      this.lastMove = `${this.name} played ${move.san}.`;
    } else if (played) {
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

  private async prepare(asked: number): Promise<void> {
    this.error = '';
    const askedRating = asked >= MIN_RATING && asked <= MAX_RATING ? asked : undefined;
    let played: PlayedMoves = new Map();
    try {
      if (this.opponentId) {
        this.status = 'Loading saved games…';
        const [opponents, games] = await Promise.all([this.store.list(), this.store.games(this.opponentId)]);
        const opponent = opponents.find(({ id }) => id === this.opponentId);
        if (!opponent) {
          this.notFound = true;
          return;
        }
        this.name = opponent.name;
        this.rating = askedRating ?? estimateRating(games) ?? DEFAULT_RATING;
        played = await collectPlayedMoves(games);
      } else {
        this.name = 'Computer';
        this.rating = askedRating ?? DEFAULT_RATING;
      }
    } catch (error) {
      console.error('Could not load the saved games', error);
      this.error = 'Could not load the saved games. Check your connection and try again.';
      return;
    }
    try {
      this.status = 'Loading Maia…';
      await this.maia.load(fraction => {
        this.downloaded = Math.round(fraction * 100);
        this.status = `Downloading Maia… ${this.downloaded}%`;
      });
      this.status = '';
      this.bot = new OpponentBot(played, chess => this.maia.predict(chess, this.rating));
    } catch (error) {
      console.error('Could not load Maia', error);
      this.error = 'Could not load Maia. Check your connection and try again.';
    }
  }
}
