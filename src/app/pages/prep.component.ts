import { CommonModule, formatDate } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Chess } from 'chess.js';
import { DiagramComponent } from '../modules/chess-board/diagram.component';
import { DEFAULT_RATING, estimateRating } from '../modules/opponents/bot';
import { PlayerPhotoComponent, chesscomNickname } from '../modules/opponents/chesscom-photo';
import { MAX_RATING, MIN_RATING } from '../modules/opponents/maia.service';
import { OpponentStore, OpponentSummary, StoredGame } from '../modules/opponents/opponent-store.service';
import { Side } from '../modules/opponents/pgn-import';
import { Confidence, MoveGroup, OpeningStat, Score, Share, SideProfile, buildProfile, confidence, points } from '../modules/opponents/profile';
import { Mistake, Target, WeakSpots, drop, moveText } from '../modules/opponents/weak-spots';
import { Cancelled, WeakSpotsService } from '../modules/opponents/weak-spots.service';

const MIN_OPENING_GAMES = 5;
const MIN_OPENING_DROP = 0.03;
const CONFIDENCE_LABELS: Record<Confidence, string> = { solid: 'Solid', rough: 'Rough', few: 'Few games' };

interface MistakeView extends Mistake {
  position: string;
  /** The mistake as "e2e4". */
  move: string;
}

/** One page to read before the game: what they play, where they do worse, what to play against them. */
@Component({
  selector: 'app-prep',
  standalone: true,
  imports: [CommonModule, RouterLink, DiagramComponent, PlayerPhotoComponent],
  templateUrl: './prep.component.html',
  styleUrls: ['./prep.component.css']
})
export class PrepComponent implements OnInit, OnDestroy {
  // Template context variables are untyped, so the template looks labels up by plain string.
  readonly confidenceLabels: Record<string, string> = CONFIDENCE_LABELS;
  readonly confidence = confidence;
  readonly points = points;
  readonly moveText = moveText;
  readonly today = new Date();

  opponent?: OpponentSummary;
  nickname?: string;
  rating?: number;
  /** The side you play. */
  color: Side = 'white';
  side?: SideProfile;
  losing: OpeningStat[] = [];
  mistakes: MistakeView[] | null = null;
  targets: Target[] | null = null;

  /** Positions checked by Stockfish so far. */
  checked = { done: 0, total: 0 };
  notFound = false;
  error = '';
  engineError = '';
  copied = '';

  private games: StoredGame[] = [];
  private checking?: AbortController;

  constructor(
    private store: OpponentStore, private weakSpots: WeakSpotsService, private route: ActivatedRoute, private router: Router
  ) {}

  async ngOnInit(): Promise<void> {
    const query = this.route.snapshot.queryParamMap;
    const id = query.get('opponent') ?? '';
    this.color = query.get('color') === 'black' ? 'black' : 'white';
    this.error = '';
    try {
      const [opponents, games] = await Promise.all([this.store.list(), id ? this.store.games(id) : []]);
      const opponent = opponents.find(o => o.id === id);
      this.notFound = !opponent;
      if (!opponent) return;
      this.games = games;
      this.nickname = chesscomNickname(opponent.aliases, games);
      this.rating = estimateRating(games);
      this.opponent = opponent;
    } catch (error) {
      console.error('Could not load the opponent', error);
      this.error = 'Could not load this opponent. Check your connection and try again.';
      return;
    }
    await this.fill();
  }

  ngOnDestroy(): void {
    this.checking?.abort();
  }

  get theirSide(): Side {
    return this.color === 'white' ? 'black' : 'white';
  }

  get botRating(): number {
    return Math.min(MAX_RATING, Math.max(MIN_RATING, this.rating ?? DEFAULT_RATING));
  }

  choose(color: Side): void {
    if (color === this.color) return;
    this.color = color;
    void this.router.navigate([], { relativeTo: this.route, queryParams: { color }, queryParamsHandling: 'merge', replaceUrl: true });
    void this.fill();
  }

  async fill(): Promise<void> {
    this.checking?.abort();
    const checking = this.checking = new AbortController();
    const theirs = this.theirSide;
    this.side = undefined;
    this.targets = this.mistakes = null;
    this.losing = [];
    this.copied = this.engineError = '';
    this.checked = { done: 0, total: 0 };

    try {
      const { sides } = await buildProfile(this.games);
      if (checking.signal.aborted) return;
      this.side = sides[theirs];
      this.losing = this.side.openings
        .filter(({ score }) => points(score).total >= MIN_OPENING_GAMES && drop(score, this.side!.score) >= MIN_OPENING_DROP)
        .sort((a, b) => drop(b.score, this.side!.score) - drop(a.score, this.side!.score))
        .slice(0, 3);
    } catch (error) {
      console.error('Could not read the games', error);
      this.error = 'Could not build the sheet from these games.';
      return;
    }

    try {
      const spots = await this.weakSpots.find(this.opponent!.id, this.games, theirs, checking.signal,
        (done, total) => { if (!checking.signal.aborted) this.checked = { done, total }; });
      if (!checking.signal.aborted) this.show(spots);
    } catch (error) {
      if (error instanceof Cancelled || checking.signal.aborted) return;
      console.error('Could not check the games', error);
      this.engineError = 'Could not check their moves with Stockfish. Check your connection and try again.';
    }
  }

  percent({ count, total }: Share): number {
    return total ? Math.round(count / total * 100) : 0;
  }

  /** "e4 60%, d4 30%" */
  choicesText({ choices }: MoveGroup): string {
    return choices.slice(0, 3).map(choice => `${choice.move} ${this.percent(choice)}%`).join(', ');
  }

  results({ wins, draws, losses }: Score): string {
    return `${wins} won, ${draws} drawn, ${losses} lost`;
  }

  /** The mistake with its number: "5… g6". */
  lastMove(line: string[]): string {
    return moveText(line.slice(-1), line.length - 1);
  }

  practice(line: string[]): Record<string, string | number> {
    return { opponent: this.opponent!.id, color: this.color, rating: this.botRating, line: line.join(' ') };
  }

  print(): void {
    window.print();
  }

  async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.asText());
      this.copied = 'Copied. Paste it into a message to your coach.';
    } catch {
      this.copied = 'Your browser did not allow copying. Print the page or save it as PDF instead.';
    }
  }

  /** PGN writes dates as "2026.12.24" and unknown parts as "??". */
  dateText(date: string): string {
    return /^\d{4}\.\d\d\.\d\d$/.test(date) ? formatDate(date.replace(/\./g, '-'), 'd MMM y', 'en-US') : date;
  }

  /** The sheet as a plain message. */
  asText(): string {
    const { name } = this.opponent!;
    const side = this.side!;
    const section = (title: string, lines: string[]) => lines.length ? ['', title, ...lines.map(line => `- ${line}`)] : [];
    return [
      `${name}: you play ${this.color === 'white' ? 'White' : 'Black'}`,
      `${this.countOf(side.games)} as ${this.theirSide === 'white' ? 'White' : 'Black'}: ${this.results(side.score)}`,
      ...section('What to expect', [
        ...side.firstMoves.slice(0, 3).map(group => `${group.against ? `Against 1. ${group.against}` : 'First move'}: ${this.choicesText(group)}`),
        ...side.openings.slice(0, 4).map(opening => `${opening.name}, ${opening.count} of ${opening.total}`)
      ]),
      ...section('Where they do worse', this.losing.map(({ name: opening, score }) => `${opening}: ${this.results(score)}`)),
      ...section('What to play', (this.targets ?? []).map(({ line, score }) => `${moveText(line)} (${this.results(score)})`)),
      ...section('Mistakes they repeat', (this.mistakes ?? []).map(({ line, played, seen, better, answer }) =>
        `${moveText(line)}? in ${played} of ${seen}. Better was ${better}. You play ${moveText(answer, line.length)}`)),
      '', 'Made with ChessNotes: REBORN from saved games. Mistakes checked by Stockfish.'
    ].join('\n');
  }

  countOf(games: number): string {
    return `${games} ${games === 1 ? 'game' : 'games'}`;
  }

  private show({ mistakes, targets }: WeakSpots): void {
    this.targets = targets;
    this.mistakes = mistakes.map(mistake => {
      const chess = new Chess();
      mistake.line.forEach(san => chess.move(san));
      const { from, to } = chess.history({ verbose: true }).pop()!;
      return { ...mistake, position: chess.fen(), move: from + to };
    });
  }
}
