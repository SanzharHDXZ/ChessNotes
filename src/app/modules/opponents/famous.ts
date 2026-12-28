import { Injectable } from '@angular/core';
import { PlayedMoves } from './bot';

export interface FamousPlayer {
  id: string;
  name: string;
  /** The Lichess account the games come from. */
  account: string;
  games: number;
}

/** Their moves are in assets/famous; the README there says how the files were made. */
export const FAMOUS_PLAYERS: readonly FamousPlayer[] = [
  { id: 'carlsen', name: 'Magnus Carlsen', account: 'DrNykterstein', games: 10190 },
  { id: 'firouzja', name: 'Alireza Firouzja', account: 'alireza2003', games: 9707 },
  { id: 'sarin', name: 'Nihal Sarin', account: 'nihalsarin2004', games: 19923 }
];

/** Each line is a position, a bar, then every move played there with its count: "… w KQkq|e4 12 d4 3". */
export function readMoveTable(text: string): PlayedMoves {
  const played: PlayedMoves = new Map();
  for (const line of text.split('\n')) {
    if (!line) continue;
    const [position, list] = line.split('|');
    const words = list.split(' ');
    const counts = new Map<string, number>();
    for (let i = 0; i < words.length; i += 2) counts.set(words[i], Number(words[i + 1]));
    played.set(position, counts);
  }
  return played;
}

@Injectable({ providedIn: 'root' })
export class FamousMoves {
  async load(id: string): Promise<PlayedMoves> {
    const response = await fetch(new URL(`assets/famous/${id}.txt`, document.baseURI));
    if (!response.ok) throw new Error(`The moves of ${id} did not load: error ${response.status}`);
    return readMoveTable(await response.text());
  }
}
