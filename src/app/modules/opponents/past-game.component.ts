import { CommonModule } from '@angular/common';
import { Component, HostListener, Input, OnChanges } from '@angular/core';
import { Chess } from 'chess.js';
import { MoveList } from 'src/app/chess-logic/models';
import { DiagramComponent } from '../chess-board/diagram.component';
import { MoveListComponent } from '../nav-menu/move-list.component';
import { StoredGame } from './opponent-store.service';

/** One saved game, to click through on a board. */
@Component({
  selector: 'app-past-game',
  standalone: true,
  imports: [CommonModule, DiagramComponent, MoveListComponent],
  template: `
    <div class="table">
      <ng-container *ngTemplateOutlet="player; context: { $implicit: flipped ? 'white' : 'black' }"></ng-container>
      <app-diagram [moves]="squares" [start]="game.startFen" [flipped]="flipped"></app-diagram>
      <ng-container *ngTemplateOutlet="player; context: { $implicit: flipped ? 'black' : 'white' }"></ng-container>
    </div>
    <div class="side">
      <p class="about"><b>{{ game.result === '*' ? 'No result' : game.result }}</b> {{ about }}</p>
      <app-move-list [moveList]="moveList" [gameHistoryPointer]="shown + offset" [gameHistoryLength]="moves.length + offset + 1"
        (showPreviousPositionEvent)="show($event - offset)"></app-move-list>
      <button type="button" (click)="flipped = !flipped">Flip board</button>
    </div>

    <ng-template #player let-side>
      <p class="player"><span class="name" [class.opponent]="side === game.opponentSide">{{ (side === 'white' ? game.white : game.black) || 'Unnamed' }}</span>
        {{ side === 'white' ? game.whiteElo : game.blackElo }}</p>
    </ng-template>
  `,
  styleUrls: ['./past-game.component.css']
})
export class PastGameComponent implements OnChanges {
  @Input({ required: true }) game!: StoredGame;

  /** Every move as squares: "e2e4". */
  moves: string[] = [];
  moveList: MoveList = [];
  /** 1 when Black moves first, so that the first cell of the sheet stays empty. */
  offset = 0;
  /** How many moves are on the board. */
  shown = 0;
  squares: string[] = [];
  flipped = false;

  ngOnChanges(): void {
    const chess = new Chess(this.game.startFen);
    this.offset = chess.turn() === 'b' ? 1 : 0;
    this.moves = this.game.moves.map(move => chess.move(move).lan);
    const cells = [...this.offset ? ['…'] : [], ...this.game.moves];
    this.moveList = [];
    for (let i = 0; i < cells.length; i += 2) this.moveList.push([cells[i], cells[i + 1]]);
    // The opponent sits across the board.
    this.flipped = this.game.opponentSide === 'white';
    this.show(0);
  }

  get about(): string {
    return [this.game.event, this.game.date].filter(Boolean).join(', ');
  }

  show(moves: number): void {
    this.shown = Math.min(this.moves.length, Math.max(0, moves));
    this.squares = this.moves.slice(0, this.shown);
  }

  @HostListener('document:keydown', ['$event'])
  onKey(event: KeyboardEvent): void {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    // Arrows already mean something in fields and radio buttons.
    if ((event.target as Element).closest?.('input, select, textarea')) return;
    event.preventDefault();
    this.show(this.shown + step);
  }
}
