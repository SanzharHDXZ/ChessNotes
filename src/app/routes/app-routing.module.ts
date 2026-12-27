import { NgModule } from "@angular/core";
import { RouterModule, Routes } from "@angular/router";
import { ChessBoardComponent } from "../modules/chess-board/chess-board.component";
import { ComputerModeComponent } from "../modules/computer-mode/computer-mode.component";
import { HomeComponent } from '../modules/nav-menu/home.component';
import { MimicPlayerModeComponent } from "../modules/mimic-move/mimicplayerdialog";

const routes: Routes = [
    { path: '', redirectTo: '/home', pathMatch: 'full' },
    { path: 'home', component: HomeComponent },
    { path: "against-friend", component: ChessBoardComponent, title: "Play against friend" },
    { path: "against-computer", component: ComputerModeComponent, title: "Play against computer" },
    { path: "play-against-style", component: MimicPlayerModeComponent, title: "Play against style" },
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
    { path: '**', redirectTo: '' },
    
];

@NgModule({
    imports: [RouterModule.forRoot(routes)],
    exports: [RouterModule]
})
export class AppRoutingModule { }