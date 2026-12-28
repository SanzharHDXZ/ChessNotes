import { Injectable } from '@angular/core';
import { StoredGame } from './opponent-store.service';
import { Side } from './pgn-import';
import { StockfishService } from './stockfish.service';
import { WeakSpots, findWeakSpots } from './weak-spots';

/** Thrown when the person leaves before the games are checked. */
export class Cancelled extends Error {}

/** Checks an opponent's games once per visit, because it takes some seconds. */
@Injectable({ providedIn: 'root' })
export class WeakSpotsService {
  /** By opponent and side; replaced when games are added. */
  private found = new Map<string, { games: StoredGame[]; spots: WeakSpots }>();

  constructor(private stockfish: StockfishService) {}

  /** What was already found in this visit. */
  known(opponentId: string, side: Side): WeakSpots | undefined {
    return this.found.get(`${opponentId}/${side}`)?.spots;
  }

  async find(
    opponentId: string, games: StoredGame[], side: Side, signal: AbortSignal, onProgress: (done: number, total: number) => void
  ): Promise<WeakSpots> {
    const key = `${opponentId}/${side}`;
    const known = this.found.get(key);
    if (known?.games === games) return known.spots;
    const spots = await findWeakSpots(games, side, (fen, nodes) => {
      if (signal.aborted) throw new Cancelled();
      return this.stockfish.evaluate(fen, nodes);
    }, onProgress);
    this.found.set(key, { games, spots });
    return spots;
  }
}
