import { CommonModule } from '@angular/common';
import { Component, ElementRef, EventEmitter, Input, OnChanges, Output, ViewChild } from '@angular/core';
import { MoveList } from 'src/app/chess-logic/models';

@Component({
  selector: 'app-move-list',
  templateUrl: './move-list.component.html',
  styleUrls: ['./move-list.component.css'],
  standalone: true,
  imports: [CommonModule]
})
export class MoveListComponent implements OnChanges {
  @Input({ required: true }) public moveList!: MoveList;
  @Input({ required: true }) public gameHistoryPointer: number = 0;
  @Input({ required: true }) public gameHistoryLength: number = 1;
  /** Numbers of the bot's moves that repeat the opponent's saved games, counted from 1. */
  @Input() public copiedMoves: ReadonlySet<number> = new Set();
  /** Numbers of the bot's moves in new positions that the opponent played with the same setup of their pieces. */
  @Input() public habitMoves: ReadonlySet<number> = new Set();
  @Output() public showPreviousPositionEvent = new EventEmitter<number>();
  @ViewChild('list') private list?: ElementRef<HTMLElement>;

  ngOnChanges(): void {
    // After the new move is drawn.
    setTimeout(() => this.showCurrentMove());
  }

  /** Scrolls the sheet only, never the page. */
  private showCurrentMove(): void {
    const list = this.list?.nativeElement;
    if (!list) return;
    const row = list.querySelector('.current-move')?.closest('.row')?.getBoundingClientRect();
    const { top, bottom } = list.getBoundingClientRect();
    if (!row) list.scrollTop = 0;
    else if (row.top < top) list.scrollTop -= top - row.top;
    else if (row.bottom > bottom) list.scrollTop += row.bottom - bottom;
  }

  public showPreviousPosition(moveIndex: number): void {
    this.showPreviousPositionEvent.emit(moveIndex);
  }
}
