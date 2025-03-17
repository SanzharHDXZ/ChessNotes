import { Component, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GeminiService} from 'src/app/services/gemini.service';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';

interface ChatMessage {
  text: string;
  sender: 'user' | 'bot' | 'gemini';
  timestamp: Date;
}

interface PlayerProfile {
  username?: string;
  rating?: number;
  wins?: number;
  losses?: number;
  draws?: number;
  favoriteOpenings?: string[];
  playStyle?: string;
  // Add other properties as needed
}

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="chat-container" [class.open]="isOpen">
      <div class="chat-header">
        <span>Chess Chat</span>
        <button class="close-btn" (click)="isOpen = false">×</button>
      </div>
      <div class="chat-messages" #scrollContainer>
        <div *ngFor="let message of messages" 
             class="message" 
             [class.user]="message.sender === 'user'"
             [class.bot]="message.sender === 'bot'"
             [class.kaggle]="message.sender === 'gemini'">
          <div class="message-content">{{ message.text }}</div>
          <div class="message-timestamp">{{ message.timestamp | date:'shortTime' }}</div>
        </div>
      </div>
      <div class="chat-input">
        <input [(ngModel)]="newMessage" (keyup.enter)="sendMessage()" placeholder="Type a message..." />
        <button *ngIf="showUsernameInput" (click)="fetchPlayerProfile()">Get Profile</button>
      </div>
    </div>
  `,
  styles: [`
    .chat-container {
      position: fixed;
      right: -820px;
      bottom: 160px;
      width: 500px;
      height: 540px;
      background: #fff;
      border-radius: 8px;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
      display: flex;
      flex-direction: column;
      transition: right 0.3s ease;
      z-index: 1000;
    }

    .chat-container.open {
      right: 20px;
    }

    .chat-header {
      background: #007bff;
      color: #fff;
      padding: 10px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-radius: 8px 8px 0 0;
    }

    .close-btn {
      background: none;
      border: none;
      color: white;
      font-size: 20px;
      cursor: pointer;
      padding: 0 5px;
    }

    .chat-messages {
      flex: 1;
      padding: 10px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .message {
      padding: 8px 12px;
      border-radius: 15px;
      max-width: 80%;
      word-break: break-word;
    }

    .message-content {
      margin-bottom: 4px;
    }

    .message-timestamp {
      font-size: 0.75rem;
      opacity: 0.7;
    }

    .message.user {
      background: #007bff;
      color: white;
      align-self: flex-end;
      border-bottom-right-radius: 5px;
    }

    .message.bot {
      background: #e9ecef;
      color: #212529;
      align-self: flex-start;
      border-bottom-left-radius: 5px;
    }

    .chat-input {
      display: flex;
      padding: 10px;
      gap: 8px;
      border-top: 1px solid #dee2e6;
    }

    .chat-input input {
      flex: 1;
      padding: 8px;
      border: 1px solid #dee2e6;
      border-radius: 4px;
      outline: none;
    }

    .chat-input button {
      padding: 8px 16px;
      background: #007bff;
      color: white;
      border: none;
      border-radius: 4px;
      cursor: pointer;
    }

    .chat-input button:disabled {
      background: #ccc;
      cursor: not-allowed;
    }

    .chat-input button:not(:disabled):hover {
      background: #0056b3;
    }

    .message.kaggle {
      background-color: #e0f7fa;
      color: #006064;
      border-left: 4px solid #006064;
    }
  `]
})
export class ChatComponent implements OnInit {
  @Input() isOpen = true;
  messages: ChatMessage[] = [];
  newMessage = '';
  showUsernameInput = false;
  
  private username = 'magnus';
  private apiKey = '6221fca81bcb52d369bab7fc0c411d22';
  private baseUrl = 'http://localhost:5010';

  constructor(
    private geminiService: GeminiService,
    private http: HttpClient
  ) {}

  ngOnInit(): void {
    const welcomeMessage: ChatMessage = {
      text: 'Welcome to the Chess Chat! I can help you get information about player profiles.',
      sender: 'bot',
      timestamp: new Date(),
    };
    this.messages.push(welcomeMessage);
    
    const instructionMessage: ChatMessage = {
      text: 'Type a username to see their profile, or just click "Get Profile" to see a default profile.',
      sender: 'bot',
      timestamp: new Date(),
    };
    this.messages.push(instructionMessage);
    
    this.showUsernameInput = true;
  }

  fetchPlayerProfile(): void {
    if (this.newMessage.trim()) {
      this.username = this.newMessage.trim();
      this.newMessage = '';
    }
    
    const loadingMessage: ChatMessage = {
      text: `Fetching profile for player: ${this.username}...`,
      sender: 'bot',
      timestamp: new Date(),
    };
    this.messages.push(loadingMessage);

    // Create headers with API key
    const headers = new HttpHeaders().set('X-API-Key', this.apiKey);

    // Make the HTTP request with headers
    this.http.get<PlayerProfile>(
      `${this.baseUrl}/api/player/style/${this.username}`,
      { headers: headers }
    ).subscribe({
      next: (profile) => {
        let profileText = `📊 **Player Profile: ${profile.username || this.username}**\n\n`;
        
        if (profile.rating !== undefined) {
          profileText += `Rating: ${profile.rating}\n`;
        }
        
        if (profile.wins !== undefined || profile.losses !== undefined || profile.draws !== undefined) {
          profileText += `Record: ${profile.wins || 0}W / ${profile.losses || 0}L / ${profile.draws || 0}D\n`;
        }
        
        if (profile.playStyle) {
          profileText += `Play Style: ${profile.playStyle}\n`;
        }
        
        if (profile.favoriteOpenings && profile.favoriteOpenings.length > 0) {
          profileText += `Favorite Openings: ${profile.favoriteOpenings.join(', ')}\n`;
        }
        
        const otherProperties = Object.keys(profile).filter(key => 
          !['username', 'rating', 'wins', 'losses', 'draws', 'favoriteOpenings', 'playStyle'].includes(key)
        );
        
        if (otherProperties.length > 0) {
          profileText += '\nAdditional Information:\n';
          otherProperties.forEach(key => {
            profileText += `${key}: ${JSON.stringify((profile as any)[key])}\n`;
          });
        }
        
        const profileMessage: ChatMessage = {
          text: profileText,
          sender: 'bot',
          timestamp: new Date(),
        };
        this.messages.push(profileMessage);
      },
      error: (error: HttpErrorResponse) => {
        let errorMsg = `Failed to fetch profile for ${this.username}. `;
        
        if (error.status === 401) {
          errorMsg += `Invalid API key. Please check your API key and try again.`;
        } else if (error.status === 404) {
          errorMsg += `Player not found. Please check the username and try again.`;
        } else if (error.status === 0) {
          errorMsg += `Please make sure the API is running at ${this.baseUrl} and proxy is configured correctly.`;
        } else {
          errorMsg += `Error ${error.status}: ${error.statusText}`;
        }
        
        const errorMessage: ChatMessage = {
          text: errorMsg,
          sender: 'bot',
          timestamp: new Date(),
        };
        this.messages.push(errorMessage);
        
        console.error('Error details:', error);
      }
    });
  }

  sendMessage(): void {
    if (!this.newMessage.trim()) return;

    // If the message looks like a username request
    if (this.newMessage.toLowerCase().includes('profile') || 
        this.newMessage.toLowerCase().includes('player') || 
        this.newMessage.trim().split(' ').length === 1) {
      
      // Store the username from the message if it's just a single word
      if (this.newMessage.trim().split(' ').length === 1) {
        this.username = this.newMessage.trim();
      }
      
      const userMessage: ChatMessage = {
        text: this.newMessage,
        sender: 'user',
        timestamp: new Date(),
      };
      this.messages.push(userMessage);
      
      this.fetchPlayerProfile();
      return;
    }

    // Regular message handling
    const userMessage: ChatMessage = {
      text: this.newMessage,
      sender: 'user',
      timestamp: new Date(),
    };
    this.messages.push(userMessage);

    // Request to Gemini
    this.geminiService.generateText(this.newMessage).subscribe({
      next: (response) => {
        const botMessage: ChatMessage = {
          text: response.candidates[0].content.parts[0].text,
          sender: 'gemini',
          timestamp: new Date(),
        };
        this.messages.push(botMessage);
      },
      error: () => {
        const errorMessage: ChatMessage = {
          text: 'Failed to get responses from Gemini.',
          sender: 'gemini',
          timestamp: new Date(),
        };
        this.messages.push(errorMessage);
      },
    });

    this.newMessage = '';
  }
}