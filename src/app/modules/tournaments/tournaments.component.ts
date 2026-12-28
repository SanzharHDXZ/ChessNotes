import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MAX_NAME, SavedTournament, TournamentStore, explain } from './tournament-store.service';

@Component({
  selector: 'app-tournaments',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './tournaments.component.html',
  styleUrls: ['./tournaments.component.css']
})
export class TournamentsComponent implements OnInit {
  readonly maxName = MAX_NAME;
  tournaments: SavedTournament[] | null = null;
  name = '';
  creating = false;
  error = '';

  constructor(private store: TournamentStore, private router: Router) {}

  async ngOnInit(): Promise<void> {
    this.error = '';
    try {
      this.tournaments = await this.store.list();
    } catch (error) {
      console.error('Could not load the tournaments', error);
      this.error = explain(error, 'Could not load your tournaments.');
    }
  }

  async create(): Promise<void> {
    if (!this.name.trim() || this.creating) return;
    this.creating = true;
    this.error = '';
    try {
      const { id } = await this.store.create(this.name);
      await this.router.navigate(['/tournament'], { queryParams: { id } });
    } catch (error) {
      console.error('Could not create the tournament', error);
      this.error = explain(error, 'Could not create the tournament.');
    }
    this.creating = false;
  }

  countOf(amount: number, noun: string): string {
    return `${amount} ${noun}${amount === 1 ? '' : 's'}`;
  }
}
