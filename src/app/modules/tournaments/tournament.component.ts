import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PlayerPhotoComponent, chesscomNickname } from '../opponents/chesscom-photo';
import { OpponentStore, OpponentSummary } from '../opponents/opponent-store.service';
import { MAX_ROUNDS, Round, Tournament, TournamentStore, explain } from './tournament-store.service';

/** One tournament: who may come up, and the preparation for each round. Every change is saved at once. */
@Component({
  selector: 'app-tournament',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, PlayerPhotoComponent],
  templateUrl: './tournament.component.html',
  styleUrls: ['./tournament.component.css']
})
export class TournamentComponent implements OnInit {
  readonly nickname = chesscomNickname;
  readonly maxRounds = MAX_ROUNDS;

  tournament: Tournament | null = null;
  /** Everyone saved in the account, by name. */
  opponents: OpponentSummary[] = [];
  adding = '';
  notFound = false;
  confirmingDelete = false;
  deleting = false;
  error = '';
  saveFailed = false;
  saving = false;
  private lastSave: Promise<void> = Promise.resolve();
  private changes = 0;

  constructor(
    private store: TournamentStore, private opponentStore: OpponentStore, private route: ActivatedRoute, private router: Router
  ) {}

  async ngOnInit(): Promise<void> {
    const id = this.route.snapshot.queryParamMap.get('id');
    this.error = '';
    try {
      const [tournaments, opponents] = await Promise.all([this.store.list(), this.opponentStore.list()]);
      this.opponents = opponents;
      this.tournament = tournaments.find(tournament => tournament.id === id) ?? null;
      this.notFound = !this.tournament;
    } catch (error) {
      console.error('Could not load the tournament', error);
      this.error = explain(error, 'Could not load this tournament.');
    }
  }

  /** Those in the tournament. An opponent deleted from the account is left out. */
  get players(): OpponentSummary[] {
    return this.opponents.filter(({ id }) => this.tournament?.players.includes(id));
  }

  get others(): OpponentSummary[] {
    return this.opponents.filter(({ id }) => !this.tournament?.players.includes(id));
  }

  get prepared(): number {
    return this.tournament?.rounds.filter(({ ready }) => ready).length ?? 0;
  }

  playerOf({ opponentId }: Round): OpponentSummary | undefined {
    return this.players.find(({ id }) => id === opponentId);
  }

  addPlayer(): void {
    if (!this.adding) return;
    this.tournament!.players.push(this.adding);
    this.adding = '';
    void this.save();
  }

  removePlayer(id: string): void {
    const tournament = this.tournament!;
    tournament.players = tournament.players.filter(player => player !== id);
    for (const round of tournament.rounds) {
      if (round.opponentId === id) Object.assign(round, { opponentId: '', ready: false });
    }
    void this.save();
  }

  addRound(): void {
    if (this.tournament!.rounds.length >= MAX_ROUNDS) return;
    this.tournament!.rounds.push({ opponentId: '', color: '', ready: false });
    void this.save();
  }

  removeLastRound(): void {
    this.tournament!.rounds.pop();
    void this.save();
  }

  /** A new pairing needs new preparation. */
  pair(round: Round, change: Partial<Round>): void {
    Object.assign(round, change, { ready: false });
    void this.save();
  }

  setReady(round: Round, ready: boolean): void {
    round.ready = ready;
    void this.save();
  }

  /** Saves after any earlier save, so the latest change is the one that stays. */
  save(): Promise<void> {
    const change = ++this.changes;
    this.saving = true;
    this.lastSave = this.lastSave.then(async () => {
      if (change !== this.changes) return;
      try {
        await this.store.save(this.tournament!);
        this.saveFailed = false;
      } catch (error) {
        console.error('Could not save the tournament', error);
        this.saveFailed = true;
      }
      if (change === this.changes) this.saving = false;
    });
    return this.lastSave;
  }

  async remove(): Promise<void> {
    if (this.deleting) return;
    this.deleting = true;
    this.error = '';
    try {
      await this.lastSave;
      await this.store.remove(this.tournament!.id);
      await this.router.navigateByUrl('/tournaments');
    } catch (error) {
      console.error('Could not delete the tournament', error);
      this.error = explain(error, 'Could not delete the tournament.');
    }
    this.deleting = false;
  }

  countOf(amount: number, noun: string): string {
    return `${amount} ${noun}${amount === 1 ? '' : 's'}`;
  }
}
