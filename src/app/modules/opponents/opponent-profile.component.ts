import { CommonModule } from '@angular/common';
import { Component, Input, OnChanges } from '@angular/core';
import {
  CASTLING_MOVES, Confidence, MoveGroup, OpponentProfile, ProfileGame, Score, Share, SideProfile, TRADES_MOVE, Typical,
  buildProfile, confidence, points, typicalConfidence
} from './profile';

const CONFIDENCE_LABELS: Record<Confidence, string> = { solid: 'Solid', rough: 'Rough', few: 'Few games' };

interface Row {
  label: string;
  value: string;
  confidence: Confidence;
}

@Component({
  selector: 'app-opponent-profile',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './opponent-profile.component.html',
  styleUrls: ['./opponent-profile.component.css']
})
export class OpponentProfileComponent implements OnChanges {
  @Input({ required: true }) games: ProfileGame[] = [];

  // Template context variables are untyped, so the template looks labels up by plain string.
  readonly confidenceLabels: Record<string, string> = CONFIDENCE_LABELS;
  readonly confidence = confidence;
  readonly choicesShown = 4;
  readonly openingsShown = 6;

  profile: OpponentProfile | null = null;
  sides: { title: string; side: SideProfile }[] = [];
  habits: Row[] = [];
  failed = false;

  async ngOnChanges(): Promise<void> {
    const games = this.games;
    this.profile = null;
    this.failed = false;
    try {
      const profile = await buildProfile(games);
      // Another opponent may have been opened meanwhile.
      if (games !== this.games) return;
      this.profile = profile;
      this.sides = [
        { title: 'As White', side: profile.sides.white },
        { title: 'As Black', side: profile.sides.black }
      ];
      this.habits = this.describeHabits(profile);
    } catch (error) {
      console.error('Could not build the profile', error);
      if (games === this.games) this.failed = true;
    }
  }

  percent({ count, total }: Share): number {
    return total ? Math.round(count / total * 100) : 0;
  }

  scoreShare(score: Score): Share {
    return points(score);
  }

  groupTitle({ against }: MoveGroup): string {
    return against ? `Against 1. ${against}` : 'First move';
  }

  moveLabel(group: MoveGroup, move: string): string {
    return group.against ? `1… ${move}` : `1. ${move}`;
  }

  variationText(variations: { name: string; count: number }[]): string {
    return variations.slice(0, 3).map(({ name, count }) => `${name} ${count}`).join(', ');
  }

  private describeHabits({ castling, queensOff, startsQueenTrade, piecesTraded, length }: OpponentProfile): Row[] {
    const share = (label: string, value: Share): Row[] =>
      value.total ? [{ label, value: `${value.count} of ${value.total}`, confidence: confidence(value) }] : [];
    const typical = (label: string, value: Typical | undefined, text: (n: number) => string): Row[] =>
      value ? [{ label, value: text(value.value), confidence: typicalConfidence(value) }] : [];
    const moves = (n: number) => `${n} moves`;

    return [
      ...share('Castles kingside', castling.kingside),
      ...share('Castles queenside', castling.queenside),
      ...share(`Does not castle, in games of ${CASTLING_MOVES}+ moves`, castling.none),
      ...typical('Usual castling move', castling.move, n => `move ${n}`),
      ...share(`Queens off by move ${TRADES_MOVE}`, queensOff),
      ...share('Takes first when queens are traded', startsQueenTrade),
      ...typical(`Pieces off the board by move ${TRADES_MOVE}`, piecesTraded, n => `${n} of 14`),
      ...typical('Usual game length', length.all, moves),
      ...typical('Usual length of wins', length.wins, moves),
      ...typical('Usual length of losses', length.losses, moves)
    ];
  }
}
