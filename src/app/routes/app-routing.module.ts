import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { signedIn, signedOut } from '../account/auth.guards';
import { HomeComponent } from '../pages/home.component';

// Paths have one segment, because the page loads its files relative to its own address.
const routes: Routes = [
  { path: '', redirectTo: '/home', pathMatch: 'full' },
  { path: 'home', component: HomeComponent, title: 'ChessNotes: REBORN' },
  {
    path: 'sign-in',
    canActivate: [signedOut],
    loadComponent: () => import('../account/sign-in.component').then(m => m.SignInComponent),
    title: 'Log in | ChessNotes: REBORN'
  },
  {
    path: 'account',
    canActivate: [signedIn],
    loadComponent: () => import('../account/account.component').then(m => m.AccountComponent),
    title: 'Your account | ChessNotes: REBORN'
  },
  {
    path: 'opponents',
    canActivate: [signedIn],
    loadComponent: () => import('../modules/opponents/opponents.component').then(m => m.OpponentsComponent),
    title: 'Opponents | ChessNotes: REBORN'
  },
  {
    path: 'add-opponent',
    canActivate: [signedIn],
    loadComponent: () => import('../modules/opponents/add-opponent.component').then(m => m.AddOpponentComponent),
    title: 'Add opponent | ChessNotes: REBORN'
  },
  {
    path: 'pgn',
    canActivate: [signedIn],
    loadComponent: () => import('../modules/opponents/add-opponent.component').then(m => m.AddOpponentComponent),
    data: { source: 'pgn' },
    title: 'PGN files | ChessNotes: REBORN'
  },
  {
    path: 'opponent',
    canActivate: [signedIn],
    loadComponent: () => import('../modules/opponents/opponent.component').then(m => m.OpponentComponent),
    title: 'Opponent | ChessNotes: REBORN'
  },
  {
    path: 'prep',
    canActivate: [signedIn],
    loadComponent: () => import('../pages/prep.component').then(m => m.PrepComponent),
    title: 'Prep sheet | ChessNotes: REBORN'
  },
  {
    path: 'tournaments',
    canActivate: [signedIn],
    loadComponent: () => import('../modules/tournaments/tournaments.component').then(m => m.TournamentsComponent),
    title: 'Tournaments | ChessNotes: REBORN'
  },
  {
    path: 'tournament',
    canActivate: [signedIn],
    loadComponent: () => import('../modules/tournaments/tournament.component').then(m => m.TournamentComponent),
    title: 'Tournament | ChessNotes: REBORN'
  },
  {
    path: 'grandmasters',
    canActivate: [signedIn],
    loadComponent: () => import('../pages/famous.component').then(m => m.FamousComponent),
    title: 'Grandmasters | ChessNotes: REBORN'
  },
  {
    path: 'game',
    canActivate: [signedIn],
    loadComponent: () => import('../pages/game.component').then(m => m.GameComponent),
    title: 'Game | ChessNotes: REBORN'
  },
  {
    // Open to everyone: people read it before they sign up.
    path: 'privacy',
    loadComponent: () => import('../pages/privacy.component').then(m => m.PrivacyComponent),
    title: 'Privacy | ChessNotes: REBORN'
  },
  { path: '**', redirectTo: '/home' }
];

@NgModule({
  imports: [RouterModule.forRoot(routes, { scrollPositionRestoration: 'enabled' })],
  exports: [RouterModule]
})
export class AppRoutingModule { }
