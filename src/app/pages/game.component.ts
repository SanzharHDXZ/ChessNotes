import { CommonModule } from '@angular/common';
import { Component, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Color } from '../chess-logic/models';
import { DiagramComponent } from '../modules/chess-board/diagram.component';
import { BotMove, DEFAULT_RATING, OpponentBot, PlayedMoves, collectPlayedMoves, estimateRating } from '../modules/opponents/bot';
import { PlayerPhotoComponent, chesscomNickname } from '../modules/opponents/chesscom-photo';
import { FAMOUS_PLAYERS, FamousMoves } from '../modules/opponents/famous';
import { MAX_RATING, MIN_RATING, MaiaService } from '../modules/opponents/maia.service';
import { OpponentBoardComponent } from '../modules/opponents/opponent-board.component';
import { OpponentStore } from '../modules/opponents/opponent-store.service';
import { moveText, readLine } from '../modules/opponents/weak-spots';
import { WeakSpotsService } from '../modules/opponents/weak-spots.service';

/** A practice game against the bot of a saved opponent or of a famous player. */
@Component({
  selector: 'app-game',
  standalone: true,
  imports: [CommonModule, RouterLink, DiagramComponent, OpponentBoardComponent, PlayerPhotoComponent],
  templateUrl: './game.component.html',
  styleUrls: ['./game.component.css']
})
export class GameComponent implements OnInit {
  @ViewChild(OpponentBoardComponent) board?: OpponentBoardComponent;

  readonly opponentId = this.route.snapshot.queryParamMap.get('opponent');
  readonly famous = FAMOUS_PLAYERS.find(({ id }) => id === this.route.snapshot.queryParamMap.get('famous'));
  name = '';
  nickname?: string;
  rating = DEFAULT_RATING;
  botColor = Color.Black;
  /** Moves already played when the game starts, to practise one position. */
  line = readLine(this.route.snapshot.queryParamMap.get('line'));
  bot: OpponentBot | null = null;
  /** One entry per game; a new one makes Angular build a fresh board. */
  games = [0];

  status = '';
  /** Percent of Maia downloaded, or null when it is not known. */
  downloaded: number | null = null;
  lastMove = '';
  hint = '';
  error = '';
  notFound = false;
  moveFailed = false;

  constructor(private route: ActivatedRoute, private store: OpponentStore, private famousMoves: FamousMoves, private maia: MaiaService,
    private weakSpots: WeakSpotsService, private router: Router) {}

  async ngOnInit(): Promise<void> {
    if (!this.opponentId && !this.famous) {
      this.notFound = true;
      return;
    }
    const query = this.route.snapshot.queryParamMap;
    this.botColor = query.get('color') === 'black' ? Color.White : Color.Black;
    await this.prepare(Number(query.get('rating')));
  }

  get title(): string {
    return this.famous ? `${this.name}’s openings` : this.name || 'Opponent';
  }

  get playerSide(): string {
    return this.botColor === Color.White ? 'Black' : 'White';
  }

  /** The move the game starts after: "5… g6". */
  get startMove(): string {
    return moveText(this.line.slice(-1), this.line.length - 1);
  }

  /** How to punish the mistake the game starts after, if the prep sheet was opened in this visit. */
  get answer(): string[] | undefined {
    return this.spots?.mistakes.find(({ line }) => line.join() === this.line.join())?.answer;
  }

  /** The next position from the prep sheet; after the last comes the first. */
  get nextLine(): string[] | undefined {
    const lines = [...this.spots?.mistakes ?? [], ...this.spots?.targets ?? []].map(({ line }) => line);
    const current = lines.findIndex(line => line.join() === this.line.join());
    return current < 0 || lines.length < 2 ? undefined : lines[(current + 1) % lines.length];
  }

  showHint(): void {
    this.hint = `Best here is ${moveText(this.answer!, this.line.length)}.`;
  }

  playNext(): void {
    this.line = this.nextLine!;
    void this.router.navigate([], { relativeTo: this.route, queryParams: { line: this.line.join(' ') }, queryParamsHandling: 'merge', replaceUrl: true });
    this.newGame();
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
    this.lastMove = this.hint = '';
    this.status = '';
    this.games = [this.games[0] + 1];
  }

  onThinking(thinking: boolean): void {
    this.status = thinking ? `${this.famous ? 'The bot' : this.name} is thinking…` : '';
  }

  onPlayed({ move, played, seen, habit }: BotMove): void {
    this.hint = '';
    const games = `${this.famous ? 'Lichess' : 'saved'} ${seen === 1 ? 'game' : 'games'}`;
    if (played) {
      this.lastMove = `${move.san}: played in ${played} of ${seen} ${games} from this position.`;
    } else if (habit) {
      this.lastMove = `${move.san}: in other positions with the same piece setup, ${this.name} played it ${habit.played} of ${habit.seen} ${habit.seen === 1 ? 'time' : 'times'}.`;
    } else if (seen) {
      this.lastMove = `${move.san}: chosen by Maia. ${this.name} played something else here in ${seen} ${games}.`;
    } else {
      // The famous players' files leave out positions met only once.
      this.lastMove = `${move.san}: chosen by Maia. ${this.famous ? 'This position is new or came up only once in the' : 'This position is not in the saved'} games.`;
    }
  }

  onFailed(error: unknown): void {
    console.error('The bot could not move', error);
    this.moveFailed = true;
    this.error = `${this.famous ? 'The bot' : this.name} could not move.`;
  }

  private get spots() {
    if (!this.line.length || !this.opponentId) return undefined;
    return this.weakSpots.known(this.opponentId, this.botColor === Color.White ? 'white' : 'black');
  }

  /** The moves the bot repeats, or null when there is no such opponent. */
  private async loadMoves(askedRating?: number): Promise<PlayedMoves | null> {
    if (this.famous) {
      this.name = this.famous.name;
      // They are all rated above the highest level Maia knows.
      this.rating = askedRating ?? MAX_RATING;
      return this.famousMoves.load(this.famous.id);
    }
    const [opponents, games] = await Promise.all([this.store.list(), this.store.games(this.opponentId!)]);
    const opponent = opponents.find(({ id }) => id === this.opponentId);
    if (!opponent) return null;
    this.name = opponent.name;
    this.nickname = chesscomNickname(opponent.aliases, games);
    this.rating = askedRating ?? estimateRating(games) ?? DEFAULT_RATING;
    return collectPlayedMoves(games);
  }

  private async prepare(asked: number): Promise<void> {
    this.error = '';
    const askedRating = asked >= MIN_RATING && asked <= MAX_RATING ? asked : undefined;
    let played: PlayedMoves | null;
    try {
      this.status = this.famous ? 'Loading their moves…' : 'Loading saved games…';
      played = await this.loadMoves(askedRating);
      if (!played) {
        this.notFound = true;
        return;
      }
    } catch (error) {
      console.error('Could not load the games', error);
      this.error = `Could not load ${this.famous ? 'their moves' : 'the saved games'}. Check your connection and try again.`;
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
