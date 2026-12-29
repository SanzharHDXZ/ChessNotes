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
  { id: 'sarin', name: 'Nihal Sarin', account: 'nihalsarin2004', games: 19923 },
  { id: 'sindarov', name: 'Javokhir Sindarov', account: 'SindarovGM', games: 3957 },
  { id: 'keymer', name: 'Vincent Keymer', account: 'VincentKeymer2004', games: 4002 },
  { id: 'giri', name: 'Anish Giri', account: 'AnishGiri', games: 2578 },
  { id: 'erigaisi', name: 'Arjun Erigaisi', account: 'Inventing_Invention', games: 4004 },
  { id: 'blubaum', name: 'Matthias Blübaum', account: 'msb2', games: 3987 },
  { id: 'fedoseev', name: 'Vladimir Fedoseev', account: 'Feokl1995', games: 3269 },
  { id: 'martirosyan', name: 'Haik Martirosyan', account: 'ARM-777777', games: 4010 },
  { id: 'sarana', name: 'Aleksei Sarana', account: 'may6enexttime', games: 3993 },
  { id: 'andreikin', name: 'Dmitry Andreikin', account: 'Vladimirovich9000', games: 3983 },
  { id: 'abasov', name: 'Nijat Abasov', account: 'AbasovN', games: 3992 },
  { id: 'artemiev', name: 'Vladislav Artemiev', account: 'Konevlad', games: 2679 },
  { id: 'murzin', name: 'Volodar Murzin', account: 'V_M', games: 3939 },
  { id: 'navara', name: 'David Navara', account: 'RealDavidNavara', games: 2291 },
  { id: 'martinez', name: 'José Martínez Alcántara', account: 'KontraJaKO', games: 3982 },
  { id: 'bortnyk', name: 'Oleksandr Bortnyk', account: 'Night-King96', games: 3987 },
  { id: 'tang', name: 'Andrew Tang', account: 'penguingim1', games: 3978 },
  { id: 'zhigalko', name: 'Sergei Zhigalko', account: 'Zhigalko_Sergei', games: 3992 }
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
