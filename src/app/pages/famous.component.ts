import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { FAMOUS_PLAYERS } from '../modules/opponents/famous';
import { MAX_RATING, MIN_RATING } from '../modules/opponents/maia.service';

/** Ready-made bots that open like well-known players. */
@Component({
  selector: 'app-famous',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './famous.component.html',
  styleUrls: ['./famous.component.css']
})
export class FamousComponent {
  readonly players = FAMOUS_PLAYERS;
  readonly sides = ['White', 'Black'];
  readonly minRating = MIN_RATING;
  readonly maxRating = MAX_RATING;
  rating: number | null = MAX_RATING;
}
