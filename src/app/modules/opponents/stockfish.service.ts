import { Injectable } from '@angular/core';

export interface Evaluation {
  /** The expected score of the side to move, from 0 to 100. */
  chance: number;
  /** The best moves from here, written as "e2e4" or "e7e8q". */
  moves: string[];
}

export type Evaluate = (fen: string, nodes: number) => Promise<Evaluation>;

const ENGINE_URL = 'assets/stockfish/stockfish-19-lite-single.js';

/** Turns centipawns into an expected score, with the curve Lichess fitted to games between people. */
export function winningChance(centipawns: number): number {
  return 100 / (1 + Math.exp(-0.00368208 * centipawns));
}

/** Reads one "info" line; undefined when it carries no usable score. */
export function readInfo(line: string): Evaluation | undefined {
  // A bound says only that the score is higher or lower than this.
  const found = /^info .*\bscore (cp|mate) (-?\d+)\b(?! (?:lower|upper)bound).*? pv (.+)$/.exec(line);
  if (!found) return undefined;
  const value = Number(found[2]);
  const chance = found[1] === 'cp' ? winningChance(value) : value > 0 ? 100 : 0;
  return { chance, moves: found[3].trim().split(' ') };
}

/** Runs Stockfish in a background thread of the browser, one position at a time. */
@Injectable({ providedIn: 'root' })
export class StockfishService {
  private worker?: Worker;
  private last: Promise<unknown> = Promise.resolve();

  /** Looks at a position until about this many nodes are searched. The game must not be over in it. */
  evaluate(fen: string, nodes: number): Promise<Evaluation> {
    const result = this.last.then(() => this.search(fen, nodes));
    this.last = result.catch(() => {});
    return result;
  }

  private search(fen: string, nodes: number): Promise<Evaluation> {
    const worker = this.worker ??= new Worker(new URL(ENGINE_URL, document.baseURI));
    return new Promise((resolve, reject) => {
      let best: Evaluation | undefined;
      const fail = (reason: string) => {
        // A new one is started next time.
        worker.terminate();
        this.worker = undefined;
        reject(new Error(reason));
      };
      worker.onerror = event => fail(`Stockfish stopped: ${event.message || 'could not be loaded'}`);
      worker.onmessage = ({ data }) => {
        const line = String(data);
        best = readInfo(line) ?? best;
        if (!line.startsWith('bestmove')) return;
        if (best) resolve(best);
        else fail('Stockfish gave no score');
      };
      // Forgets the previous position, so the same games always give the same sheet.
      worker.postMessage('ucinewgame');
      worker.postMessage(`position fen ${fen}`);
      worker.postMessage(`go nodes ${nodes}`);
    });
  }
}
