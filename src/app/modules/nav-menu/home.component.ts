import { Component, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ChessUsernameDialogComponent } from './chesscom-username-dialog';
import { Router } from '@angular/router';
import { AuthDialogComponent } from './auth-dialog.component';
import { AuthService } from './auth.service';
import { PlayAgainstComputerDialogComponent } from '../play-against-computer-dialog/play-against-computer-dialog.component';
import { PlayerInfo, ChessPlayerService } from './player.service';

@Component({
  selector: 'app-home',
  template: `
    <div class="home-container">
      <!-- Hero Section -->
      <section class="hero">
        <div class="hero-content">
          <h1>Elevate Your Chess Game</h1>
          <p>Challenge world champions, learn players' styles, and improve your skills with our AI-powered chess platform. Well, are you ready to play against Magnus Carlsen's AI clone?</p>
          <button class="cta-button" (click)="startPlaying()">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polygon points="5 3 19 12 5 21 5 3"></polygon>
            </svg>
            Start Playing
          </button>
          
          <div class="stats-bar">
            <div class="stat-item">
              <div class="stat-value">1000+</div>
              <div class="stat-label">Analyzed profiles</div>
            </div>
            <div class="stat-item">
              <div class="stat-value">5000+</div>
              <div class="stat-label">Moves made</div>
            </div>
            <div class="stat-item">
              <div class="stat-value">∞+</div>
              <div class="stat-label">AI Opponents</div>
            </div>
          </div>
        </div>
      </section>

      <!-- Features Section -->
      <section class="features">
        <div class="feature-card">
          <i class="fas fa-chess"></i>
          <h3>Play Online</h3>
          <p>Challenge unlimited player clones from all over the world, improving your practical skills.</p>
        </div>

        <div class="feature-card">
          <i class="fas fa-brain"></i>
          <h3>Read about you</h3>
          <p>A minimalist chat that analyzes players' strengths and weaknesses based on their games.</p>
        </div>

        <div class="feature-card">
          <i class="fas fa-chart-line"></i>
          <h3>Track your moves</h3>
          <p>The move list allows the user to view a replay of the game up to 500 moves.</p>
        </div>
      </section>

      <!-- Testimonials Section -->
      <section class="testimonials">
        <h2 class="section-title">What Players Say</h2>
        <div class="testimonials-grid">
          <div class="testimonial-card">
            <div class="testimonial-content">
            "I am not a professional player, but chess is my hobby. Chessnotes gave me the opportunity to play with elite chess players, and most importantly, it increased my interest in chess! Thanks to Chessnotes, I no longer sit 24/7 in Lichess, monitoring strong chess players. Thank you very much!"
            </div>
            <div class="testimonial-author">
              <div class="author-avatar">ZA</div>
              <div class="author-details">
                <h4>Zhalgasbayev Arman</h4>
                <p>website user</p>
              </div>
            </div>
          </div>
          
          <div class="testimonial-card">
            <div class="testimonial-content">
            "As an active tournament player, I constantly prepare for them and ChessNotes has become an indispensable tool for me. Before the start of a tournament, I use this website to study the style of my future opponent. I like that I do not need to analyze a lot of data, but practice. This saves a lot of time and makes preparation more interesting!"
            </div>
            <div class="testimonial-author">
              <div class="author-avatar">BM</div>
              <div class="author-details">
                <h4>Bakhytzhan Madiyar</h4>
                <p>Rating: 1945</p>
              </div>
            </div>
          </div>
        </div>
      </section>
        <div class="copyright">
          © 2025 ChessNotes. All rights reserved.
        </div>
  `,
  styles: [`
    /* Global Styles */
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    
    /* Home Layout */
    .home-container {
      max-width: 1200px;
      margin: 0 auto;
      padding: 2rem;
    }
    
    /* Hero Section */
    .hero {
      text-align: center;
      padding: 4rem 2rem;
      background: linear-gradient(135deg, rgba(0,0,0,0.8), rgba(0,0,0,0.9)),
                  url('/assets/images/chess-bg.webp');
      background-size: cover;
      background-position: center;
      border-radius: 12px;
      color: white;
      margin-bottom: 3rem;
      position: relative;
      overflow: hidden;
      box-shadow: 0 10px 30px rgba(0,0,0,0.3);
    }
    
    .hero::before {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: linear-gradient(45deg, rgba(0, 123, 255, 0.2), transparent);
      z-index: 1;
    }
    
    .hero-content {
      position: relative;
      z-index: 2;
    }
    
    .hero h1 {
      font-size: 3.5rem;
      margin-bottom: 1.5rem;
      background: linear-gradient(90deg, #ffffff, #007bff);
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
      display: inline-block;
    }
    
    .hero p {
      font-size: 1.3rem;
      margin-bottom: 2.5rem;
      max-width: 700px;
      margin-left: auto;
      margin-right: auto;
      color: #e0e0e0;
    }
    
    .cta-button {
      padding: 1rem 2.5rem;
      font-size: 1.1rem;
      background: #007bff;
      color: white;
      border: none;
      border-radius: 30px;
      cursor: pointer;
      transition: all 0.3s ease;
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      box-shadow: 0 4px 15px rgba(0, 123, 255, 0.5);
    }
    
    .cta-button:hover {
      background: #0056b3;
      transform: translateY(-2px);
      box-shadow: 0 6px 20px rgba(0, 123, 255, 0.6);
    }

    .stats-bar {
      display: flex;
      justify-content: center;
      gap: 4rem;
      margin-top: 3rem;
    }

    .stat-item {
      text-align: center;
    }

    .stat-value {
      font-size: 2rem;
      font-weight: bold;
      color: #007bff;
      margin-bottom: 0.5rem;
    }

    .stat-label {
      font-size: 0.9rem;
      color: #b0b0b0;
    }
    
    /* Features Section */
    .features {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 2rem;
      padding: 2rem 0;
    }
    
    .feature-card {
      text-align: center;
      padding: 2.5rem;
      background: #1e1e1e;
      border-radius: 12px;
      box-shadow: 0 4px 15px rgba(0,0,0,0.2);
      transition: all 0.3s ease;
      border: 1px solid #2d2d2d;
      position: relative;
      overflow: hidden;
    }
    
    .feature-card::before {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 4px;
      background: #007bff;
      transform: scaleX(0);
      transform-origin: left;
      transition: transform 0.3s ease;
    }
    
    .feature-card:hover {
      transform: translateY(-10px);
      box-shadow: 0 10px 25px rgba(0,0,0,0.3);
    }
    
    .feature-card:hover::before {
      transform: scaleX(1);
    }
    
    .feature-card i {
      font-size: 2.5rem;
      color: #007bff;
      margin-bottom: 1.5rem;
      transition: all 0.3s ease;
    }
    
    .feature-card:hover i {
      transform: scale(1.1);
    }
    
    .feature-card h3 {
      margin-bottom: 1rem;
      font-size: 1.5rem;
      color: white;
    }
    
    .feature-card p {
      color: #b0b0b0;
      font-size: 0.95rem;
    }

    /* Testimonials Section */
    .testimonials {
      margin: 4rem 0;
    }

    .section-title {
      text-align: center;
      font-size: 2.2rem;
      margin-bottom: 3rem;
      position: relative;
      color: white;
    }

    .section-title::after {
      content: '';
      position: absolute;
      bottom: -15px;
      left: 50%;
      transform: translateX(-50%);
      width: 100px;
      height: 3px;
      background: #007bff;
    }

    .testimonials-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 2rem;
    }

    .testimonial-card {
      background: #1e1e1e;
      border-radius: 12px;
      padding: 2rem;
      box-shadow: 0 4px 15px rgba(0,0,0,0.2);
      border: 1px solid #2d2d2d;
      position: relative;
    }

    .testimonial-content {
      font-style: italic;
      margin-bottom: 1.5rem;
      color: #e0e0e0;
      position: relative;
    }

    .testimonial-content::before {
      content: '"';
      font-size: 4rem;
      position: absolute;
      top: -20px;
      left: -15px;
      color: rgba(0, 123, 255, 0.2);
      z-index: -1;
    }

    .testimonial-author {
      display: flex;
      align-items: center;
      gap: 1rem;
    }

    .author-avatar {
      width: 50px;
      height: 50px;
      border-radius: 50%;
      background: #2d2d2d;
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      font-weight: bold;
    }

    .author-details h4 {
      color: white;
      font-size: 1.1rem;
      margin-bottom: 0.2rem;
    }

    .author-details p {
      color: #b0b0b0;
      font-size: 0.9rem;
    }

    /* Leaderboard Section */
    .leaderboard {
      margin: 4rem 0;
    }

    .leaderboard-table {
      width: 100%;
      border-collapse: collapse;
      background: #1e1e1e;
      border-radius: 12px;
      overflow: hidden;
      box-shadow: 0 4px 15px rgba(0,0,0,0.2);
    }

    .leaderboard-table th, .leaderboard-table td {
      padding: 1rem;
      text-align: left;
      border-bottom: 1px solid #2d2d2d;
    }

    .leaderboard-table th {
      background: #262626;
      color: white;
      text-transform: uppercase;
      font-size: 0.9rem;
      letter-spacing: 1px;
    }

    .leaderboard-table tr:last-child td {
      border-bottom: none;
    }

    .leaderboard-table tr:hover td {
      background: #262626;
    }

    .rank {
      font-weight: bold;
      color: #007bff;
    }

    .player {
      display: flex;
      align-items: center;
      gap: 1rem;
    }

    .player-avatar {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: #2d2d2d;
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      font-size: 1rem;
      font-weight: bold;
    }

    .rating {
      font-weight: bold;
      color: #e0e0e0;
    }

    /* Footer */
    .footer {
      background: #1a1a1a;
      padding: 3rem 0;
      margin-top: 4rem;
      border-top: 1px solid #2d2d2d;
    }

    .footer-content {
      display: grid;
      grid-template-columns: 2fr 1fr 1fr 1fr;
      gap: 3rem;
    }

    .footer-about h3 {
      font-size: 1.5rem;
      margin-bottom: 1.5rem;
      color: white;
    }

    .footer-about .highlight {
      color: #007bff;
    }

    .footer-about p {
      color: #b0b0b0;
      margin-bottom: 1.5rem;
    }

    .social-links {
      display: flex;
      gap: 1rem;
    }

    .social-link {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: #262626;
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      transition: all 0.3s ease;
      cursor: pointer;
    }

    .social-link:hover {
      background: #007bff;
      transform: translateY(-3px);
    }

    .footer-links h4 {
      font-size: 1.2rem;
      margin-bottom: 1.5rem;
      color: white;
      
    }

    .footer-links ul {
      list-style: none;
    }

    .footer-links li {
      margin-bottom: 0.8rem;
    }

    .footer-links a {
      color: #b0b0b0;
      text-decoration: none;
      transition: all 0.3s ease;
      cursor: pointer;
    }

    .footer-links a:hover {
      color: #007bff;
      padding-left: 5px;
    }

    .copyright {
      text-align: center;
      padding: 1.5rem 0;
      color: #666;
      background: #151515;
      font-size: 0.9rem;
      margin-top: 3rem;
    }

    /* Responsive Design */
    @media (max-width: 992px) {
      .features {
        grid-template-columns: repeat(2, 1fr);
      }
      
      .testimonials-grid {
        grid-template-columns: 1fr;
      }
      
      .footer-content {
        grid-template-columns: 1fr 1fr;
      }
    }
    
    @media (max-width: 768px) {
      .hero h1 {
        font-size: 2.5rem;
      }
      
      .hero p {
        font-size: 1.1rem;
      }
      
      .features {
        grid-template-columns: 1fr;
      }
      
      .stats-bar {
        flex-direction: column;
        gap: 2rem;
      }
      
      .footer-content {
        grid-template-columns: 1fr;
      }
    }
  `]
})
export class HomeComponent implements OnInit {
  playerInfo: any = null;

  constructor(
    private dialog: MatDialog,
    private authService: AuthService,
    private chessPlayerService: ChessPlayerService
  ) {}

    ngOnInit(): void {
      this.chessPlayerService.player1Info$.subscribe(info => {
        this.playerInfo = info;
      });
    }

  public openAuthDialog(mode: 'login' | 'signup'): void {
    const dialogRef = this.dialog.open(AuthDialogComponent, {
      width: '400px',
      data: { isLogin: mode === 'login' },
      panelClass: 'dark-theme-dialog'
    });
    
    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        console.log('Authentication successful');
      }
    });
  }
  
  startPlaying() {
    //if (!this.authService.isLoggedIn()) {
      //this.openAuthDialog('login');
      //return;
    //}
  
    const dialogRef = this.dialog.open(ChessUsernameDialogComponent, {
      width: '400px',
      data: { opponent: 'computer', stockfishStrength: 1 }
    });
  
    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.dialog.open(PlayAgainstComputerDialogComponent, {
          width: '400px',
          data: { 
            // Use the same property name as in nav-menu.component.ts
            chessUsername: result.nickname,
            stockfishStrength: result.stockfishStrength || 1 
          }
        });
      }
    });
  }
}