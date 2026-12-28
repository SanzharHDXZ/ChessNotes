import { CommonModule } from '@angular/common';
import { Component, OnDestroy } from '@angular/core';
import { DiagramComponent } from '../modules/chess-board/diagram.component';

/** Notation, squares. White is the opponent's bot in this example. */
const MOVES: readonly (readonly [string, string])[] = [
  ['e4', 'e2e4'], ['e5', 'e7e5'], ['Nf3', 'g1f3'], ['Nc6', 'b8c6'], ['Bb5', 'f1b5'], ['a6', 'a7a6'],
  ['Ba4', 'b5a4'], ['Nf6', 'g8f6'], ['O-O', 'e1g1'], ['Be7', 'f8e7'], ['Re1', 'f1e1'], ['b5', 'b7b5'],
  ['Bb3', 'a4b3'], ['d6', 'd7d6'], ['c3', 'c2c3'], ['O-O', 'e8g8'], ['h3', 'h2h3'], ['Nb8', 'c6b8'],
  ['d4', 'd2d4'], ['Nbd7', 'b8d7'], ['Nbd2', 'b1d2'], ['Bb7', 'c8b7'], ['Bc2', 'b3c2'], ['Re8', 'f8e8']
];
/** White's moves up to here are shown as repeated from saved games, and the later ones as Maia's. */
const COPIED_UNTIL = 17;
const FIRST_SHOWN = 5;
const STEP_MS = 1300;

/** An example game on the home page: a board and the score sheet being filled in. */
@Component({
  selector: 'app-demo-game',
  standalone: true,
  imports: [CommonModule, DiagramComponent],
  template: `
    <app-diagram [moves]="squares"></app-diagram>
    <div class="sheet">
      <p class="top"><span>White <b>Opponent’s bot</b></span><span>Black <b>You</b></span></p>
      <ol>
        <li *ngFor="let row of rows; let i = index">
          <span class="number">{{ i + 1 }}</span>
          <ng-container *ngFor="let ply of row">
            <span class="cell"><span class="move" *ngIf="ply < shown" [class.copied]="isCopied(ply)" [class.now]="ply === shown - 1">{{ notation(ply) }}</span></span>
          </ng-container>
        </li>
      </ol>
    </div>
    <div class="note">
      <p><b>Example.</b> Moves marked in pink repeat the opponent’s saved games. Maia chooses the rest.</p>
      <button type="button" (click)="toggle()">{{ timer ? 'Pause' : shown === total ? 'Play again' : 'Play' }}</button>
    </div>
  `,
  styleUrls: ['./demo-game.component.css']
})
export class DemoGameComponent implements OnDestroy {
  readonly total = MOVES.length;
  readonly rows = Array.from({ length: MOVES.length / 2 }, (_, i) => [i * 2, i * 2 + 1]);
  shown = FIRST_SHOWN;
  squares: string[] = [];
  timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) this.shown = this.total;
    else this.toggle();
    this.update();
  }

  ngOnDestroy(): void {
    this.stop();
  }

  toggle(): void {
    if (this.timer) {
      this.stop();
      return;
    }
    if (this.shown === this.total) this.shown = 0;
    this.update();
    this.timer = setInterval(() => {
      this.shown++;
      this.update();
      if (this.shown === this.total) this.stop();
    }, STEP_MS);
  }

  notation(ply: number): string {
    return MOVES[ply][0];
  }

  isCopied(ply: number): boolean {
    return ply % 2 === 0 && ply < COPIED_UNTIL;
  }

  private stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  private update(): void {
    this.squares = MOVES.slice(0, this.shown).map(([, squares]) => squares);
  }
}
