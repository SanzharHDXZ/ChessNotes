import { CommonModule } from '@angular/common';
import { Component, ElementRef, EventEmitter, Input, OnChanges, Output, SimpleChanges, ViewChild } from '@angular/core';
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
  @Output() public showPreviousPositionEvent = new EventEmitter<number>();
  @ViewChild('list') private list?: ElementRef<HTMLElement>;

  ngOnChanges({ gameHistoryLength }: SimpleChanges): void {
    if (!gameHistoryLength) return;
    // After the new move is drawn.
    setTimeout(() => this.list?.nativeElement.scrollTo({ top: this.list.nativeElement.scrollHeight }));
  }

  public showPreviousPosition(moveIndex: number): void {
    this.showPreviousPositionEvent.emit(moveIndex);
  }
}
