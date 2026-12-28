import { Inject, Injectable, InjectionToken } from '@angular/core';
import { AuthService } from '../../account/auth.service';
import { OpponentGame, ParsedGame, Side, gameKey, nameKey } from './pgn-import';

export interface Opponent {
  id: string;
  name: string;
  /** Player keys from the PGN files that mean this opponent, and their Chess.com account if known. */
  aliases: string[];
}

export interface OpponentSummary extends Opponent {
  games: number;
  /** When games were last added, in milliseconds. */
  updated: number;
}

export interface StoredGame extends ParsedGame {
  opponentSide: Side;
}

export interface SaveResult {
  opponent: Opponent;
  added: number;
  alreadySaved: number;
}

/** The database calls the store needs, so tests can run without a server. */
export interface CloudDb {
  opponents(accountId: string): Promise<OpponentSummary[]>;
  /** Each batch is a JSON list of games. */
  batches(accountId: string, opponentId: string): Promise<string[]>;
  /** Creates the opponent if needed. An empty batch only updates the opponent. */
  add(accountId: string, opponent: Opponent, batch: string, count: number): Promise<void>;
  remove(accountId: string, opponentId: string): Promise<void>;
}

/** Loaded only when first needed, because the database code is large. */
export const CLOUD_DB = new InjectionToken<() => Promise<CloudDb>>('CLOUD_DB', {
  providedIn: 'root',
  factory: () => () => import('../../account/cloud-db').then(module => module.cloudDb)
});

/** Firestore allows 1 MB in one document; this leaves room for the rest of it. */
const MAX_BATCH_BYTES = 700_000;

/** crypto.randomUUID is missing on plain http, which is how a phone opens a local test server. */
export function newId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
}

/** Many games fit in one document, so opening an opponent costs a few reads instead of hundreds. */
export function packGames(games: StoredGame[], maxBytes = MAX_BATCH_BYTES): { json: string; count: number }[] {
  const encoder = new TextEncoder();
  const batches: string[][] = [];
  let size = Infinity;
  for (const game of games) {
    const json = JSON.stringify(game);
    const bytes = encoder.encode(json).length + 1;
    if (size + bytes > maxBytes) {
      batches.push([]);
      size = 2;
    }
    batches[batches.length - 1].push(json);
    size += bytes;
  }
  return batches.map(batch => ({ json: `[${batch.join(',')}]`, count: batch.length }));
}

/** Keeps opponents and their games in the signed-in person's account. */
@Injectable({ providedIn: 'root' })
export class OpponentStore {
  /** Games already read, so moving between the profile and a game does not read them again. */
  private loaded = new Map<string, Promise<StoredGame[]>>();

  constructor(private auth: AuthService, @Inject(CLOUD_DB) private loadDb: () => Promise<CloudDb>) {}

  async list(): Promise<OpponentSummary[]> {
    const opponents = await (await this.loadDb()).opponents(this.accountId());
    return opponents.sort((a, b) => a.name.localeCompare(b.name));
  }

  /** Newest first. */
  games(opponentId: string): Promise<StoredGame[]> {
    const key = `${this.accountId()}/${opponentId}`;
    let games = this.loaded.get(key);
    if (!games) {
      games = this.readGames(opponentId);
      this.loaded.set(key, games);
      games.catch(() => this.loaded.delete(key));
    }
    return games;
  }

  /** Adds games to the opponent with this name, creating the opponent if needed. */
  async save(name: string, aliases: string[], games: OpponentGame[]): Promise<SaveResult> {
    const accountId = this.accountId();
    const db = await this.loadDb();
    const existing = (await db.opponents(accountId)).find(o => nameKey(o.name) === nameKey(name));
    const opponent: Opponent = {
      id: existing?.id ?? newId(),
      name: existing?.name ?? name.trim(),
      aliases: [...new Set([...(existing?.aliases ?? []), ...aliases])]
    };

    // Read afresh: another device may have added games since this page was opened.
    const known = new Set((existing ? await this.readGames(opponent.id) : []).map(gameKey));
    const added: StoredGame[] = [];
    for (const { game, side } of games) {
      const key = gameKey(game);
      if (known.has(key)) continue;
      known.add(key);
      added.push({ ...game, opponentSide: side });
    }

    try {
      const batches = packGames(added);
      if (!batches.length) await db.add(accountId, opponent, '', 0);
      for (const { json, count } of batches) await db.add(accountId, opponent, json, count);
    } finally {
      this.loaded.delete(`${accountId}/${opponent.id}`);
    }
    return { opponent, added: added.length, alreadySaved: games.length - added.length };
  }

  async remove(opponentId: string): Promise<void> {
    const accountId = this.accountId();
    await (await this.loadDb()).remove(accountId, opponentId);
    this.loaded.delete(`${accountId}/${opponentId}`);
  }

  private async readGames(opponentId: string): Promise<StoredGame[]> {
    const batches = await (await this.loadDb()).batches(this.accountId(), opponentId);
    const games = new Map<string, StoredGame>();
    // Two devices saving at once can store the same game twice.
    for (const game of batches.flatMap((batch): StoredGame[] => JSON.parse(batch))) games.set(gameKey(game), game);
    return [...games.values()].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  }

  private accountId(): string {
    const account = this.auth.account();
    if (!account) throw new Error('Opponents are saved only for people who are signed in');
    return account.id;
  }
}
