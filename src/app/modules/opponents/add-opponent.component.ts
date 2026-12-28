import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PlayerPhotoComponent, chesscomAlias } from './chesscom-photo';
import { DEFAULT_LIMIT, DEFAULT_SPEED, DownloadError, GAME_LIMITS, SITE_NAMES, SPEED_NAMES, Site, Speed, downloadGames, readUsername } from './game-download';
import { OpponentStore, OpponentSummary } from './opponent-store.service';
import { OpponentGame, PgnImport, PlayerOption, decodePgn, importPgn, listPlayers, nameKey, pickOpponentGames } from './pgn-import';

const MAX_TOTAL_BYTES = 20 * 1024 * 1024;
const PLAYERS_SHOWN = 8;
const GAMES_SHOWN = 100;

/** Unnamed sides must not be remembered: they are a different person in every file. */
const isNamed = (key: string) => !key.startsWith('?');

@Component({
  selector: 'app-add-opponent',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, PlayerPhotoComponent],
  templateUrl: './add-opponent.component.html',
  styleUrls: ['./add-opponent.component.css']
})
export class AddOpponentComponent implements OnInit, OnDestroy {
  readonly gamesShown = GAMES_SHOWN;
  readonly limits = GAME_LIMITS;
  readonly speeds = Object.entries(SPEED_NAMES);

  opponents: OpponentSummary[] = [];
  site: Site = 'chesscom';
  username = '';
  speed = DEFAULT_SPEED;
  limit = DEFAULT_LIMIT;
  download: AbortController | null = null;

  /** The same page serves two addresses: one for nicknames, one for PGN. */
  readonly source: 'site' | 'pgn' = this.route.snapshot.data['source'] ?? 'site';
  /** Set when the page was opened to add games to someone already saved. */
  addingTo = '';

  pgnText = '';
  isDragging = false;
  progress: string | null = null;
  error = '';

  review: PgnImport | null = null;
  players: PlayerOption[] = [];
  showAllPlayers = false;
  selectedKeys = new Set<string>();
  selectedGames: OpponentGame[] = [];
  opponentName = '';
  private nameEdited = false;
  /** The Chess.com account the games on review came from. */
  chesscom?: string;

  constructor(private store: OpponentStore, private router: Router, private route: ActivatedRoute) {}

  async ngOnInit(): Promise<void> {
    const query = this.route.snapshot.queryParamMap;
    this.addingTo = query.get('to') ?? '';
    await this.attempt('Could not load your opponents. Check your connection and reload the page.', async () => {
      this.opponents = await this.store.list();
    });
    const username = query.get('username');
    if (!username || this.error) return;
    this.site = query.get('site') === 'lichess' ? 'lichess' : 'chesscom';
    this.username = username;
    const speed = query.get('speed') as Speed;
    if (speed in SPEED_NAMES) this.speed = speed;
    const limit = Number(query.get('limit'));
    if (GAME_LIMITS.includes(limit)) this.limit = limit;
    await this.readFromSite();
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
    if (this.review && site === 'chesscom') this.chesscom = username;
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
    await this.attempt('Could not save the games. Check your connection and try again.', async () => {
      const aliases = [...this.selectedKeys].filter(isNamed);
      if (this.chesscom && this.selectedKeys.has(nameKey(this.chesscom))) aliases.push(chesscomAlias(this.chesscom));
      const { opponent, added, alreadySaved } = await this.store.save(this.opponentName, aliases, this.selectedGames);
      const message = `${this.count(added)} saved.` + (alreadySaved ? ` ${this.count(alreadySaved)} already there.` : '');
      await this.router.navigate(['/opponent'], { queryParams: { id: opponent.id }, state: { message } });
    });
    this.progress = null;
  }

  closeReview(): void {
    this.review = null;
    this.chesscom = undefined;
    this.players = [];
    this.selectedKeys.clear();
    this.selectedGames = [];
    this.opponentName = '';
    this.nameEdited = false;
    this.showAllPlayers = false;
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
    const saved = this.opponents.find(o => this.addingTo
      ? nameKey(o.name) === nameKey(this.addingTo)
      : candidates.some(({ key }) => o.aliases.includes(key)));
    if (saved) {
      this.players.filter(({ key }) => saved.aliases.includes(key)).forEach(({ key }) => this.selectedKeys.add(key));
      if (downloaded) this.selectedKeys.add(downloaded.key);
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

  private async attempt(failure: string, action: () => Promise<void>): Promise<void> {
    this.error = '';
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
