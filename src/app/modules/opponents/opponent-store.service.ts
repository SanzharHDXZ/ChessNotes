import { Injectable } from '@angular/core';
import { OpponentGame, ParsedGame, Side, gameKey, nameKey } from './pgn-import';

export interface Opponent {
  id: string;
  name: string;
  /** Player keys from the PGN files that mean this opponent. */
  aliases: string[];
}

export interface OpponentSummary extends Opponent {
  games: number;
}

export interface StoredGame extends ParsedGame {
  id: string;
  opponentId: string;
  opponentSide: Side;
}

export interface SaveResult {
  opponent: Opponent;
  added: number;
  alreadySaved: number;
}

function done<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function committed(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = transaction.onerror = () => reject(transaction.error);
  });
}

/** crypto.randomUUID is missing on plain http, which is how a phone opens a local test server. */
function newId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
}

/** Keeps opponents and their games in this browser (IndexedDB). */
@Injectable({ providedIn: 'root' })
export class OpponentStore {
  private readonly databaseName: string = 'chessnotes-opponents';
  private database?: Promise<IDBDatabase>;

  async list(): Promise<OpponentSummary[]> {
    const transaction = (await this.open()).transaction(['opponents', 'games']);
    const byOpponent = transaction.objectStore('games').index('opponentId');
    const opponents: Opponent[] = await done(transaction.objectStore('opponents').getAll());
    const counts = await Promise.all(opponents.map(({ id }) => done(byOpponent.count(id))));
    return opponents
      .map((opponent, i) => ({ ...opponent, games: counts[i] }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async games(opponentId: string): Promise<StoredGame[]> {
    const transaction = (await this.open()).transaction('games');
    const games: StoredGame[] = await done(transaction.objectStore('games').index('opponentId').getAll(opponentId));
    return games.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  }

  /** Adds games to the opponent with this name, creating the opponent if needed. */
  async save(name: string, aliases: string[], games: OpponentGame[]): Promise<SaveResult> {
    const transaction = (await this.open()).transaction(['opponents', 'games'], 'readwrite');
    const finished = committed(transaction);
    // Handled below; this keeps an early failure from also surfacing as an unhandled rejection.
    finished.catch(() => {});

    const opponents = transaction.objectStore('opponents');
    const gameStore = transaction.objectStore('games');
    const existing = (await done<Opponent[]>(opponents.getAll())).find(o => nameKey(o.name) === nameKey(name));
    const opponent: Opponent = {
      id: existing?.id ?? newId(),
      name: existing?.name ?? name.trim(),
      aliases: [...new Set([...(existing?.aliases ?? []), ...aliases])]
    };
    const savedIds = new Set(await done(gameStore.index('opponentId').getAllKeys(opponent.id)));

    opponents.put(opponent);
    let added = 0;
    for (const { game, side } of games) {
      const id = `${opponent.id}|${gameKey(game)}`;
      if (savedIds.has(id)) continue;
      const stored: StoredGame = { ...game, id, opponentId: opponent.id, opponentSide: side };
      gameStore.put(stored);
      savedIds.add(id);
      added++;
    }

    await finished;
    return { opponent, added, alreadySaved: games.length - added };
  }

  async remove(opponentId: string): Promise<void> {
    const transaction = (await this.open()).transaction(['opponents', 'games'], 'readwrite');
    const finished = committed(transaction);
    finished.catch(() => {});
    const games = transaction.objectStore('games');
    for (const id of await done(games.index('opponentId').getAllKeys(opponentId))) games.delete(id);
    transaction.objectStore('opponents').delete(opponentId);
    await finished;
  }

  private open(): Promise<IDBDatabase> {
    if (!this.database) {
      const request = indexedDB.open(this.databaseName, 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('opponents', { keyPath: 'id' });
        request.result.createObjectStore('games', { keyPath: 'id' }).createIndex('opponentId', 'opponentId');
      };
      this.database = done(request);
      this.database.catch(() => this.database = undefined);
    }
    return this.database;
  }
}
