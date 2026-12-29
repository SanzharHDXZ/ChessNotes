import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** What the site does with personal data. Change it together with the code it describes. */
@Component({
  selector: 'app-privacy',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './privacy.component.html',
  styleUrls: ['./privacy.component.css']
})
export class PrivacyComponent {}
