import { NgModule } from "@angular/core";
import { RouterModule, Routes } from "@angular/router";
import { ChessBoardComponent } from "../modules/chess-board/chess-board.component";
import { ComputerModeComponent } from "../modules/computer-mode/computer-mode.component";
import { HomeComponent } from '../modules/nav-menu/home.component';

const routes: Routes = [
    { path: '', redirectTo: '/home', pathMatch: 'full' },
    { path: 'home', component: HomeComponent },
    { path: "against-friend", component: ChessBoardComponent, title: "Play against friend" },
    { path: "against-computer", component: ComputerModeComponent, title: "Play against computer" },
    {
        path: 'opponents',
        loadComponent: () => import('../modules/opponents/opponents.component').then(m => m.OpponentsComponent),
        title: 'Opponents'
    },
    {
        path: 'play-opponent',
        loadComponent: () => import('../modules/opponents/opponent-game.component').then(m => m.OpponentGameComponent),
        title: 'Play opponent'
    },
    { path: 'computer-mode', component: ComputerModeComponent },
    { path: '**', redirectTo: '/home' },
    
];

@NgModule({
    imports: [RouterModule.forRoot(routes)],
    exports: [RouterModule]
})
export class AppRoutingModule { }