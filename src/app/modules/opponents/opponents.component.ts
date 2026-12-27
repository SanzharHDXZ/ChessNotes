import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { estimateRating } from './bot';
import { DownloadError, SITE_NAMES, Site, Speed, downloadGames, readUsername } from './game-download';
import { MAX_RATING, MIN_RATING } from './maia.service';
import { DEFAULT_RATING } from './opponent-game.component';
import { OpponentProfileComponent } from './opponent-profile.component';
import { OpponentStore, OpponentSummary, StoredGame } from './opponent-store.service';
import { OpponentGame, PgnImport, PlayerOption, decodePgn, importPgn, listPlayers, nameKey, pickOpponentGames } from './pgn-import';

const MAX_TOTAL_BYTES = 20 * 1024 * 1024;
const PLAYERS_SHOWN = 8;
const GAMES_SHOWN = 100;

/** Unnamed sides must not be remembered: they are a different person in every file. */
const isNamed = (key: string) => !key.startsWith('?');

type View = 'play' | 'profile' | 'games';

@Component({
  selector: 'app-opponents',
  standalone: true,
  imports: [CommonModule, FormsModule, OpponentProfileComponent],
  templateUrl: './opponents.component.html',
  styleUrls: ['./opponents.component.css']
})
export class OpponentsComponent implements OnInit, OnDestroy {
  readonly gamesShown = GAMES_SHOWN;
  readonly minRating = MIN_RATING;
  readonly maxRating = MAX_RATING;

  opponents: OpponentSummary[] = [];
  openOpponentId: string | null = null;
  openView: View = 'profile';
  playColor: 'white' | 'black' = 'white';
  playRating: number | null = DEFAULT_RATING;
  ratingKnown = false;
  openGames: StoredGame[] = [];
  confirmingDeleteId: string | null = null;

  site: Site = 'chesscom';
  username = '';
  speed: Speed = 'blitz-rapid';
  limit = 200;
  download: AbortController | null = null;

  pgnText = '';
  isDragging = false;
  progress: string | null = null;
  message = '';
  error = '';

  review: PgnImport | null = null;
  players: PlayerOption[] = [];
  showAllPlayers = false;
  selectedKeys = new Set<string>();
  selectedGames: OpponentGame[] = [];
  opponentName = '';
  private nameEdited = false;

  constructor(private store: OpponentStore, private router: Router) {}

  async ngOnInit(): Promise<void> {
    await this.attempt('Could not open the saved opponents. Private browsing may block storage.', () => this.refresh());
  }

  ngOnDestroy(): void {
    this.download?.abort();
  }

  get visiblePlayers(): PlayerOption[] {
    return this.showAllPlayers ? this.players : this.players.slice(0, PLAYERS_SHOWN);
  }

  get gamesAsWhite(): number {
    return this.selectedGames.filter(({ side }) => side === 'white').length;
  }

  get existingOpponent(): OpponentSummary | undefined {
    return this.opponents.find(o => nameKey(o.name) === nameKey(this.opponentName));
  }

  get canSave(): boolean {
    return !this.progress && this.selectedGames.length > 0 && !!nameKey(this.opponentName);
  }

  onFilesChosen(input: HTMLInputElement): void {
    const files = Array.from(input.files ?? []);
    // Lets the same file be chosen again.
    input.value = '';
    void this.readFiles(files);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDragging = false;
    void this.readFiles(Array.from(event.dataTransfer?.files ?? []));
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.isDragging = true;
  }

  async readFiles(files: File[]): Promise<void> {
    if (!files.length || this.progress) return;
    if (files.reduce((total, file) => total + file.size, 0) > MAX_TOTAL_BYTES) {
      this.error = 'These files are over 20 MB in total. Export only the games of your opponent.';
      return;
    }
    await this.read(async () => {
      const texts = await Promise.all(files.map(async file => decodePgn(await file.arrayBuffer())));
      return texts.join('\n\n');
    });
  }

  async readText(): Promise<void> {
    if (!this.pgnText.trim() || this.progress) return;
    await this.read(async () => this.pgnText);
  }

  async readFromSite(): Promise<void> {
    if (this.progress || !this.username.trim()) return;
    const { site, speed, limit } = this;
    const username = readUsername(this.username);
    if (!username) {
      this.message = '';
      this.error = 'Enter a nickname or a link to a profile.';
      return;
    }
    const download = this.download = new AbortController();
    await this.read(() => {
      this.progress = `Asking ${SITE_NAMES[site]}…`;
      return downloadGames({ site, username, speed, limit }, download.signal, games =>
        this.progress = `Downloaded ${this.count(games)} of up to ${limit}…`);
    }, { username, nothingFound: `${username} has no rated games of this kind on ${SITE_NAMES[site]}.` });
    this.download = null;
  }

  togglePlayer(key: string): void {
    if (!this.selectedKeys.delete(key)) this.selectedKeys.add(key);
    this.updateSelection();
  }

  onNameInput(name: string): void {
    this.opponentName = name;
    this.nameEdited = !!name;
  }

  async save(): Promise<void> {
    if (!this.canSave) return;
    this.progress = 'Saving…';
    await this.attempt('Could not save the games. Your browser may be out of storage space.', async () => {
      const { opponent, added, alreadySaved } =
        await this.store.save(this.opponentName, [...this.selectedKeys].filter(isNamed), this.selectedGames);
      this.closeReview();
      this.pgnText = '';
      this.username = '';
      this.message = `${this.count(added)} saved for ${opponent.name}.`
        + (alreadySaved ? ` ${this.count(alreadySaved)} already there.` : '');
      this.openOpponentId = null;
      await this.refresh();
      // Asks the browser not to clear the games when it runs low on space.
      void navigator.storage?.persist?.();
    });
    this.progress = null;
  }

  closeReview(): void {
    this.review = null;
    this.players = [];
    this.selectedKeys.clear();
    this.selectedGames = [];
    this.opponentName = '';
    this.nameEdited = false;
    this.showAllPlayers = false;
  }

  get canPlay(): boolean {
    return this.playRating !== null && this.playRating >= MIN_RATING && this.playRating <= MAX_RATING;
  }

  play(opponentId: string): void {
    if (!this.canPlay) return;
    void this.router.navigate(['/play-opponent'], {
      queryParams: { opponent: opponentId, color: this.playColor, rating: this.playRating }
    });
  }

  isOpen(opponentId: string, view: View): boolean {
    return this.openOpponentId === opponentId && this.openView === view;
  }

  async toggle(opponentId: string, view: View): Promise<void> {
    if (this.isOpen(opponentId, view)) {
      this.openOpponentId = null;
      return;
    }
    await this.attempt('Could not load the games.', async () => {
      this.openGames = await this.store.games(opponentId);
      this.openOpponentId = opponentId;
      this.openView = view;
      const rating = estimateRating(this.openGames);
      this.ratingKnown = rating !== undefined;
      this.playRating = Math.min(MAX_RATING, Math.max(MIN_RATING, rating ?? DEFAULT_RATING));
    });
  }

  async remove(opponent: OpponentSummary): Promise<void> {
    this.confirmingDeleteId = null;
    await this.attempt(`Could not delete ${opponent.name}.`, async () => {
      await this.store.remove(opponent.id);
      this.message = `${opponent.name} deleted.`;
      await this.refresh();
    });
  }

  count(games: number): string {
    return `${games} ${games === 1 ? 'game' : 'games'}`;
  }

  private async read(
    source: () => Promise<string>,
    { username, nothingFound = 'No games found. Paste or choose a PGN with at least one move.' }:
      { username?: string; nothingFound?: string } = {}
  ): Promise<void> {
    this.closeReview();
    this.progress = 'Reading games…';
    await this.attempt('Could not read these games.', async () => {
      const pgn = await source();
      this.download = null;
      const result = await importPgn(pgn, (done, total) => {
        this.progress = `Reading games… ${done} of ${total}`;
      });
      if (!result.games.length && !result.skipped.length) {
        this.error = nothingFound;
        return;
      }
      this.review = result;
      this.players = listPlayers(result.games);
      this.preselect(username);
    });
    this.progress = null;
  }

  /** Picks the downloaded player, a saved opponent's known names, or the one player who appears most often. */
  private preselect(username?: string): void {
    const downloaded = this.players.find(({ key }) => username && key === nameKey(username));
    // Someone else saved may also appear in these games, so a download only looks for its own player.
    const candidates = downloaded ? [downloaded] : this.players;
    const saved = this.opponents.find(o => candidates.some(({ key }) => o.aliases.includes(key)));
    if (saved) {
      this.players.filter(({ key }) => saved.aliases.includes(key)).forEach(({ key }) => this.selectedKeys.add(key));
      this.opponentName = saved.name;
      this.nameEdited = true;
    } else if (downloaded) {
      this.selectedKeys.add(downloaded.key);
    } else if (this.players.length && this.players[0].games > (this.players[1]?.games ?? 0)) {
      this.selectedKeys.add(this.players[0].key);
    }
    this.updateSelection();
  }

  private updateSelection(): void {
    this.selectedGames = pickOpponentGames(this.review?.games ?? [], this.selectedKeys);
    if (this.nameEdited) return;
    const first = this.players.find(({ key }) => this.selectedKeys.has(key) && isNamed(key));
    this.opponentName = first?.name ?? '';
  }

  private async refresh(): Promise<void> {
    this.opponents = await this.store.list();
  }

  private async attempt(failure: string, action: () => Promise<void>): Promise<void> {
    this.error = '';
    this.message = '';
    try {
      await action();
    } catch (error) {
      // Cancelling is the person's own choice, not a failure.
      if (error instanceof DOMException && error.name === 'AbortError') return;
      console.error(failure, error);
      this.error = error instanceof DownloadError ? error.message : failure;
    }
  }
}
