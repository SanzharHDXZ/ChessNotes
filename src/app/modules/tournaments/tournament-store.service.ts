import { Inject, Injectable, InjectionToken } from '@angular/core';
import { AuthService } from '../../account/auth.service';
import { newId } from '../opponents/opponent-store.service';
import { Side } from '../opponents/pgn-import';

export interface Round {
  /** Empty until the pairing is known. */
  opponentId: string;
  /** The side you play; empty until the pairing is known. */
  color: Side | '';
  ready: boolean;
}

export interface Tournament {
  id: string;
  name: string;
  /** Ids of the saved opponents you may meet. */
  players: string[];
  rounds: Round[];
}

export interface SavedTournament extends Tournament {
  /** In milliseconds. */
  updated: number;
}

/** The database calls the store needs, so tests can run without a server. */
export interface TournamentDb {
  list(accountId: string): Promise<SavedTournament[]>;
  save(accountId: string, tournament: Tournament): Promise<void>;
  remove(accountId: string, id: string): Promise<void>;
}

/** Loaded only when first needed, because the database code is large. */
export const TOURNAMENT_DB = new InjectionToken<() => Promise<TournamentDb>>('TOURNAMENT_DB', {
  providedIn: 'root',
  factory: () => () => import('../../account/cloud-db').then(module => module.tournamentDb)
});

/** The limits set in firestore.rules. */
export const MAX_ROUNDS = 50;
export const MAX_NAME = 200;

/** What to tell the person. A refusal means firestore.rules were not published, which no retry can fix. */
export function explain(error: unknown, failure: string): string {
  return (error as { code?: string } | null)?.code === 'permission-denied'
    ? 'Tournaments are not switched on for this site yet.'
    : `${failure} Check your connection and try again.`;
}

/** Keeps tournaments in the signed-in person's account. */
@Injectable({ providedIn: 'root' })
export class TournamentStore {
  constructor(private auth: AuthService, @Inject(TOURNAMENT_DB) private loadDb: () => Promise<TournamentDb>) {}

  /** The latest changed first. */
  async list(): Promise<SavedTournament[]> {
    return (await (await this.loadDb()).list(this.accountId())).sort((a, b) => b.updated - a.updated);
  }

  async create(name: string): Promise<Tournament> {
    const tournament: Tournament = { id: newId(), name: name.trim().slice(0, MAX_NAME), players: [], rounds: [] };
    await this.save(tournament);
    return tournament;
  }

  async save(tournament: Tournament): Promise<void> {
    await (await this.loadDb()).save(this.accountId(), tournament);
  }

  async remove(id: string): Promise<void> {
    await (await this.loadDb()).remove(this.accountId(), id);
  }

  private accountId(): string {
    const account = this.auth.account();
    if (!account) throw new Error('Tournaments are saved only for people who are signed in');
    return account.id;
  }
}
