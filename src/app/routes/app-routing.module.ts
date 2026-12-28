import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { signedIn, signedOut } from '../account/auth.guards';
import { HomeComponent } from '../pages/home.component';

// Paths have one segment, because the page loads its files relative to its own address.
const routes: Routes = [
  { path: '', redirectTo: '/home', pathMatch: 'full' },
  { path: 'home', component: HomeComponent, title: 'ChessNotes' },
  {
    path: 'sign-in',
    canActivate: [signedOut],
    loadComponent: () => import('../account/sign-in.component').then(m => m.SignInComponent),
    title: 'Log in | ChessNotes'
  },
  {
    path: 'opponents',
    canActivate: [signedIn],
    loadComponent: () => import('../modules/opponents/opponents.component').then(m => m.OpponentsComponent),
    title: 'Opponents | ChessNotes'
  },
  {
    path: 'add-opponent',
    canActivate: [signedIn],
    loadComponent: () => import('../modules/opponents/add-opponent.component').then(m => m.AddOpponentComponent),
    title: 'Add opponent | ChessNotes'
  },
  {
    path: 'opponent',
    canActivate: [signedIn],
    loadComponent: () => import('../modules/opponents/opponent.component').then(m => m.OpponentComponent),
    title: 'Opponent | ChessNotes'
  },
  {
    path: 'play',
    canActivate: [signedIn],
    loadComponent: () => import('../pages/play.component').then(m => m.PlayComponent),
    title: 'Play | ChessNotes'
  },
  {
    path: 'game',
    canActivate: [signedIn],
    loadComponent: () => import('../pages/game.component').then(m => m.GameComponent),
    title: 'Game | ChessNotes'
  },
  { path: '**', redirectTo: '/home' }
];

@NgModule({
  imports: [RouterModule.forRoot(routes, { scrollPositionRestoration: 'enabled' })],
  exports: [RouterModule]
})
export class AppRoutingModule { }
