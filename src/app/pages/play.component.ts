import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { OpponentStore, OpponentSummary } from '../modules/opponents/opponent-store.service';

@Component({
  selector: 'app-play',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './play.component.html',
  styleUrls: ['./play.component.css']
})
export class PlayComponent implements OnInit {
  readonly levels = [
    { name: 'Beginner', piece: 'pawn', rating: 800 },
    { name: 'Casual', piece: 'knight', rating: 1200 },
    { name: 'Club player', piece: 'bishop', rating: 1600 },
    { name: 'Strong', piece: 'rook', rating: 2000 },
    { name: 'Expert', piece: 'queen', rating: 2500 }
  ];

  opponents: OpponentSummary[] | null = null;
  failed = false;
  color: 'white' | 'black' = 'white';
  rating = 1200;

  constructor(private store: OpponentStore, private router: Router) {}

  async ngOnInit(): Promise<void> {
    this.failed = false;
    try {
      this.opponents = await this.store.list();
    } catch (error) {
      console.error('Could not load the opponents', error);
      this.failed = true;
    }
  }

  playComputer(): void {
    void this.router.navigate(['/game'], { queryParams: { with: 'computer', color: this.color, rating: this.rating } });
  }
}
