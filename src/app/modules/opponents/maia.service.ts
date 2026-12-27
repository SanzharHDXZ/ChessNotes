import { Injectable } from '@angular/core';
import { Chess, Move, Square } from 'chess.js';
import type { InferenceSession, Tensor } from 'onnxruntime-web';

type Runtime = Pick<typeof import('onnxruntime-web'), 'InferenceSession' | 'Tensor' | 'env'>;

/** The chance that a human plays each legal move, keyed by its algebraic notation. */
export type MoveChances = Map<string, number>;

export const MIN_RATING = 600;
export const MAX_RATING = 2600;

const MODEL_URL = 'assets/maia/maia3-5m.fp16.onnx';
const MODEL_BYTES = 10_755_531;
/** Change the name when the model file changes, so browsers fetch the new one. */
const MODEL_CACHE = 'chessnotes-maia3-5m-v1';
const RUNTIME_URL = 'assets/ort/';

const PIECES = 'PNBRQKpnbrqk';
const PROMOTIONS = 'qrbn';

const absolute = (path: string) => new URL(path, document.baseURI).href;
const fileIndex = (square: string) => square.charCodeAt(0) - 97;
const squareIndex = (square: string) => (Number(square[1]) - 1) * 8 + fileIndex(square);

/** Maia always sees the board from the side to move, so Black's squares are turned over. */
function fromMoversSide(square: Square, blackToMove: boolean): string {
  return blackToMove ? square[0] + (9 - Number(square[1])) : square;
}

function encodeBoard(chess: Chess): Float32Array {
  const board = new Float32Array(64 * PIECES.length);
  const mover = chess.turn();
  for (const piece of chess.board().flat()) {
    if (!piece) continue;
    const symbol = piece.color === mover ? piece.type.toUpperCase() : piece.type;
    board[squareIndex(fromMoversSide(piece.square, mover === 'b')) * PIECES.length + PIECES.indexOf(symbol)] = 1;
  }
  return board;
}

function moveIndex({ from, to, promotion, color }: Move): number {
  const start = fromMoversSide(from, color === 'b');
  const end = fromMoversSide(to, color === 'b');
  return promotion
    ? 4096 + fileIndex(start) * 32 + fileIndex(end) * 4 + PROMOTIONS.indexOf(promotion)
    : squareIndex(start) * 64 + squareIndex(end);
}

/** Runs Maia-3 in the browser. The model and runtime are fetched only when a game starts. */
@Injectable({ providedIn: 'root' })
export class MaiaService {
  private ready?: Promise<{ runtime: Runtime; session: InferenceSession }>;

  /** Safe to call again: a loaded model is reused and a failed load is retried. */
  async load(onProgress: (fraction: number) => void = () => {}): Promise<void> {
    this.ready ??= this.start(onProgress);
    try {
      await this.ready;
    } catch (error) {
      this.ready = undefined;
      throw error;
    }
  }

  async predict(chess: Chess, rating: number): Promise<MoveChances> {
    await this.load();
    const { runtime, session } = await this.ready!;
    const elo = Math.min(MAX_RATING, Math.max(MIN_RATING, rating));
    const input = (data: Float32Array, shape: number[]): Tensor => new runtime.Tensor('float32', data, shape);
    const output = await session.run({
      tokens: input(encodeBoard(chess), [1, 64, PIECES.length]),
      elo_self: input(Float32Array.of(elo), [1]),
      elo_oppo: input(Float32Array.of(elo), [1])
    });
    const scores = output['logits_move'].data as Float32Array;

    // The model also scores impossible moves, so only legal ones share the probability.
    const moves = chess.moves({ verbose: true });
    const legal = moves.map(move => scores[moveIndex(move)]);
    const highest = Math.max(...legal);
    const weights = legal.map(score => Math.exp(score - highest));
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    return new Map(moves.map((move, i) => [move.san, weights[i] / total]));
  }

  private async start(onProgress: (fraction: number) => void): Promise<{ runtime: Runtime; session: InferenceSession }> {
    const [runtime, model] = await Promise.all([
      // Served as a static file: bundling it would pull every backend into the app.
      import(/* webpackIgnore: true */ absolute(`${RUNTIME_URL}ort.wasm.min.mjs`)) as Promise<Runtime>,
      this.fetchModel(onProgress)
    ]);
    runtime.env.wasm.wasmPaths = absolute(RUNTIME_URL);
    // More threads need special hosting headers, and one is fast enough.
    runtime.env.wasm.numThreads = 1;
    const session = await runtime.InferenceSession.create(model, {
      executionProviders: ['wasm'],
      // Higher levels fail on this half-precision model.
      graphOptimizationLevel: 'basic'
    });
    return { runtime, session };
  }

  private async fetchModel(onProgress: (fraction: number) => void): Promise<Uint8Array> {
    const url = absolute(MODEL_URL);
    // Unavailable in private windows and on plain http.
    const cache = await globalThis.caches?.open(MODEL_CACHE).catch(() => undefined);
    const saved = await cache?.match(url);
    if (saved) {
      const model = new Uint8Array(await saved.arrayBuffer());
      if (model.length === MODEL_BYTES) return model;
    }

    const response = await fetch(url);
    if (!response.ok || !response.body) throw new Error(`Maia download failed with status ${response.status}`);
    const model = new Uint8Array(MODEL_BYTES);
    let received = 0;
    const reader = response.body.getReader();
    for (let part = await reader.read(); !part.done; part = await reader.read()) {
      // A host may answer a missing file with a web page instead of an error.
      if (received + part.value.length > MODEL_BYTES) throw new Error('Maia download is not the expected file');
      model.set(part.value, received);
      received += part.value.length;
      onProgress(received / MODEL_BYTES);
    }
    if (received !== MODEL_BYTES) throw new Error('Maia download is incomplete');
    // Saving is only an optimisation, so a full disk must not stop the game.
    await cache?.put(url, new Response(model)).catch(() => {});
    return model;
  }
}
