import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { OpponentProfileComponent } from './opponent-profile.component';
import { OpponentStore, OpponentSummary, StoredGame } from './opponent-store.service';
import { OpponentGame, PgnImport, PlayerOption, decodePgn, importPgn, listPlayers, nameKey, pickOpponentGames } from './pgn-import';

const MAX_TOTAL_BYTES = 20 * 1024 * 1024;
const PLAYERS_SHOWN = 8;
const GAMES_SHOWN = 100;

/** Unnamed sides must not be remembered: they are a different person in every file. */
const isNamed = (key: string) => !key.startsWith('?');

@Component({
  selector: 'app-opponents',
  standalone: true,
  imports: [CommonModule, FormsModule, OpponentProfileComponent],
  templateUrl: './opponents.component.html',
  styleUrls: ['./opponents.component.css']
})
export class OpponentsComponent implements OnInit {
  readonly gamesShown = GAMES_SHOWN;

  opponents: OpponentSummary[] = [];
  openOpponentId: string | null = null;
  openView: 'profile' | 'games' = 'profile';
  openGames: StoredGame[] = [];
  confirmingDeleteId: string | null = null;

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

  constructor(private store: OpponentStore) {}

  async ngOnInit(): Promise<void> {
    await this.attempt('Could not open the saved opponents. Private browsing may block storage.', () => this.refresh());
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

  isOpen(opponentId: string, view: 'profile' | 'games'): boolean {
    return this.openOpponentId === opponentId && this.openView === view;
  }

  async toggle(opponentId: string, view: 'profile' | 'games'): Promise<void> {
    if (this.isOpen(opponentId, view)) {
      this.openOpponentId = null;
      return;
    }
    await this.attempt('Could not load the games.', async () => {
      this.openGames = await this.store.games(opponentId);
      this.openOpponentId = opponentId;
      this.openView = view;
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

  private async read(source: () => Promise<string>): Promise<void> {
    this.closeReview();
    this.progress = 'Reading games…';
    await this.attempt('Could not read these games.', async () => {
      const result = await importPgn(await source(), (done, total) => {
        this.progress = `Reading games… ${done} of ${total}`;
      });
      if (!result.games.length && !result.skipped.length) {
        this.error = 'No games found. Paste or choose a PGN with at least one move.';
        return;
      }
      this.review = result;
      this.players = listPlayers(result.games);
      this.preselect();
    });
    this.progress = null;
  }

  /** Picks a saved opponent's known names, or the one player who appears most often. */
  private preselect(): void {
    const saved = this.opponents.find(o => this.players.some(({ key }) => o.aliases.includes(key)));
    if (saved) {
      this.players.filter(({ key }) => saved.aliases.includes(key)).forEach(({ key }) => this.selectedKeys.add(key));
      this.opponentName = saved.name;
      this.nameEdited = true;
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
      console.error(failure, error);
      this.error = failure;
    }
  }
}
