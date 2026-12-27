import { Component, Input, OnInit, ViewChild, ElementRef, Renderer2, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GeminiService} from 'src/app/services/gemini.service';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { environment } from 'src/environments/environment';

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
    <div class="chat-container" [class.open]="isOpen" [style.width.px]="width" [style.height.px]="height">
      <div class="chat-header" (mousedown)="startDrag($event)">
        <span>Chess Chat</span>
        <div class="header-controls">
          <button class="resize-btn" (click)="toggleResize()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"></path>
            </svg>
          </button>
          <button class="close-btn" (click)="closeChat()">×</button>
        </div>
      </div>
      <div class="chat-messages" #scrollContainer>
        <div *ngFor="let message of messages" 
             class="message" 
             [class.user]="message.sender === 'user'"
             [class.bot]="message.sender === 'bot'"
             [class.gemini]="message.sender === 'gemini'">
          <div class="message-bubble">
            <div class="message-content">{{ message.text }}</div>
            <div class="message-timestamp">{{ message.timestamp | date:'shortTime' }}</div>
          </div>
        </div>
      </div>
      <div class="chat-input">
        <input [(ngModel)]="newMessage" (keyup.enter)="sendMessage()" placeholder="Type a message..." />
        <button *ngIf="showUsernameInput" (click)="fetchPlayerProfile()" class="profile-btn">Get Profile</button>
        <button (click)="sendMessage()" class="send-btn" [disabled]="!newMessage.trim()">Send</button>
      </div>
      
      <!-- Resize handles -->
      <div *ngIf="isResizing" class="resize-handle resize-e" (mousedown)="startResize($event, 'e')"></div>
      <div *ngIf="isResizing" class="resize-handle resize-w" (mousedown)="startResize($event, 'w')"></div>
      <div *ngIf="isResizing" class="resize-handle resize-n" (mousedown)="startResize($event, 'n')"></div>
      <div *ngIf="isResizing" class="resize-handle resize-s" (mousedown)="startResize($event, 's')"></div>
      <div *ngIf="isResizing" class="resize-handle resize-ne" (mousedown)="startResize($event, 'ne')"></div>
      <div *ngIf="isResizing" class="resize-handle resize-nw" (mousedown)="startResize($event, 'nw')"></div>
      <div *ngIf="isResizing" class="resize-handle resize-se" (mousedown)="startResize($event, 'se')"></div>
      <div *ngIf="isResizing" class="resize-handle resize-sw" (mousedown)="startResize($event, 'sw')"></div>
    </div>
    
    <!-- Chat toggle button when chat is closed -->
    <button *ngIf="!isOpen" (click)="openChat()" class="chat-toggle-btn">
      Open Chat
    </button>
  `,
  styles: [`
    .chat-container {
      position: fixed;
      right: -400px;
      bottom: 20px;
      width: 350px;
      height: 500px;
      background: #fff;
      border-radius: 12px;
      box-shadow: 0 4px 15px rgba(0, 0, 0, 0.15);
      display: flex;
      flex-direction: column;
      transition: right 0.3s ease;
      z-index: 1000;
      overflow: hidden;
    }

    .chat-container.open {
      right: 20px;
    }

    .chat-toggle-btn {
      position: fixed;
      right: 20px;
      bottom: 20px;
      padding: 10px 20px;
      background: linear-gradient(to right, #0062cc, #007bff);
      color: white;
      border: none;
      border-radius: 24px;
      cursor: pointer;
      font-weight: 600;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
      z-index: 999;
      transition: transform 0.2s;
    }

    .chat-toggle-btn:hover {
      transform: scale(1.05);
      background: linear-gradient(to right, #005bb8, #0069d9);
    }

    .chat-header {
      background: linear-gradient(to right, #0062cc, #007bff);
      color: #fff;
      padding: 12px 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-radius: 12px 12px 0 0;
      font-weight: 600;
      cursor: move;
      user-select: none;
    }
    
    .header-controls {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .close-btn, .resize-btn {
      background: none;
      border: none;
      color: white;
      cursor: pointer;
      padding: 0 5px;
      transition: transform 0.2s;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .close-btn {
      font-size: 20px;
    }

    .close-btn:hover, .resize-btn:hover {
      transform: scale(1.1);
    }

    .chat-messages {
      flex: 1;
      padding: 16px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 10px;
      background-color: #f8f9fa;
    }

    .message {
      display: flex;
      width: 100%;
    }

    .message-bubble {
      padding: 10px 14px;
      border-radius: 16px;
      max-width: 85%;
      word-break: break-word;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);
      position: relative;
    }

    .message-content {
      margin-bottom: 4px;
      line-height: 1.4;
    }

    .message-timestamp {
      font-size: 0.75rem;
      opacity: 0.7;
      text-align: right;
    }

    .message.user {
      justify-content: flex-end;
    }

    .message.user .message-bubble {
      background: linear-gradient(to bottom right, #007bff, #0056b3);
      color: white;
      border-bottom-right-radius: 5px;
    }

    .message.bot .message-bubble {
      background: white;
      color: #212529;
      border-bottom-left-radius: 5px;
      border-left: 3px solid #007bff;
    }

    .message.gemini .message-bubble {
      background-color: #e0f7fa;
      color: #006064;
      border-bottom-left-radius: 5px;
      border-left: 4px solid #006064;
    }

    .chat-input {
      display: flex;
      padding: 12px 16px;
      gap: 8px;
      border-top: 1px solid #dee2e6;
      background-color: white;
    }

    .chat-input input {
      flex: 1;
      padding: 10px 14px;
      border: 1px solid #dee2e6;
      border-radius: 24px;
      outline: none;
      transition: border-color 0.2s;
    }

    .chat-input input:focus {
      border-color: #007bff;
      box-shadow: 0 0 0 2px rgba(0, 123, 255, 0.15);
    }

    .profile-btn, .send-btn {
      padding: 8px 16px;
      background: #007bff;
      color: white;
      border: none;
      border-radius: 24px;
      cursor: pointer;
      transition: background 0.2s;
      font-weight: 500;
    }

    .profile-btn {
      white-space: nowrap;
    }

    .chat-input button:disabled {
      background: #ccc;
      cursor: not-allowed;
    }

    .chat-input button:not(:disabled):hover {
      background: #0056b3;
    }
    
    /* Resize handles */
    .resize-handle {
      position: absolute;
      background: transparent;
      z-index: 1001;
    }
    
    .resize-e {
      top: 0;
      right: 0;
      width: 8px;
      height: 100%;
      cursor: e-resize;
    }
    
    .resize-w {
      top: 0;
      left: 0;
      width: 8px;
      height: 100%;
      cursor: w-resize;
    }
    
    .resize-n {
      top: 0;
      left: 0;
      width: 100%;
      height: 8px;
      cursor: n-resize;
    }
    
    .resize-s {
      bottom: 0;
      left: 0;
      width: 100%;
      height: 8px;
      cursor: s-resize;
    }
    
    .resize-ne {
      top: 0;
      right: 0;
      width: 12px;
      height: 12px;
      cursor: ne-resize;
    }
    
    .resize-nw {
      top: 0;
      left: 0;
      width: 12px;
      height: 12px;
      cursor: nw-resize;
    }
    
    .resize-se {
      bottom: 0;
      right: 0;
      width: 12px;
      height: 12px;
      cursor: se-resize;
    }
    
    .resize-sw {
      bottom: 0;
      left: 0;
      width: 12px;
      height: 12px;
      cursor: sw-resize;
    }
    
    @media (max-width: 768px) {
      .chat-container {
        width: 300px;
        height: 450px;
      }
    }
    
    @media (max-width: 576px) {
      .chat-container {
        width: 260px;
        height: 400px;
        bottom: 10px;
      }
      
      .chat-container.open {
        right: 10px;
      }
      
      .chat-toggle-btn {
        bottom: 10px;
        right: 10px;
      }
    }
  `]
})
export class ChatComponent implements OnInit, OnDestroy {
  @Input() isOpen = false;
  @ViewChild('scrollContainer') private scrollContainer!: ElementRef;
  
  messages: ChatMessage[] = [];
  newMessage = '';
  showUsernameInput = false;
  
  // Size properties
  width = 350;
  height = 500;
  isResizing = false;
  private resizeDirection: string | null = null;
  private startX: number = 0;
  private startY: number = 0;
  private startWidth: number = 0;
  private startHeight: number = 0;
  private startPosition = { x: 0, y: 0 };
  private minWidth = 260;
  private minHeight = 300;
  private maxWidth = 800;
  private maxHeight = 800;
  
  // Drag properties
  private isDragging = false;
  private chatPosition = { right: 20, bottom: 20 };
  
  private username = 'magnus';
  private apiKey = environment.firebase.chessStyleApiKey;
  private baseUrl = 'https://chess-com-play-style-api.onrender.com';
  private globalListeners: (() => void)[] = [];

  constructor(
    private geminiService: GeminiService,
    private http: HttpClient,
    private renderer: Renderer2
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
  
  ngOnDestroy(): void {
    // Clean up any remaining listeners
    this.cleanupListeners();
  }
  
  // Method to open the chat
  openChat(): void {
    this.isOpen = true;
    // After opening, scroll to the bottom to see latest messages
    setTimeout(() => this.scrollToBottom(), 300);
  }
  
  // Method to close the chat
  closeChat(): void {
    this.isOpen = false;
  }

  toggleResize(): void {
    this.isResizing = !this.isResizing;
  }

  startDrag(event: MouseEvent): void {
    // Don't start dragging if we're clicking on a button
    if ((event.target as HTMLElement).tagName === 'BUTTON' || 
        (event.target as HTMLElement).closest('button')) {
      return;
    }
    
    this.isDragging = true;
    this.startX = event.clientX;
    this.startY = event.clientY;
    this.startPosition = { 
      x: event.clientX, 
      y: event.clientY 
    };
    
    // Add global event listeners
    const mouseMoveListener = this.renderer.listen('document', 'mousemove', (e) => this.onDragMove(e));
    const mouseUpListener = this.renderer.listen('document', 'mouseup', () => this.onDragEnd());
    
    this.globalListeners.push(mouseMoveListener, mouseUpListener);
    
    // Prevent text selection during drag
    event.preventDefault();
  }

  onDragMove(event: MouseEvent): void {
    if (!this.isDragging) return;
    
    const dx = event.clientX - this.startX;
    const dy = event.clientY - this.startY;
    
    // Update position
    const containerElement = (event.target as HTMLElement).closest('.chat-container') as HTMLElement;
    if (containerElement) {
      const rect = containerElement.getBoundingClientRect();
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      
      // Calculate new position from right and bottom
      let newRight = this.chatPosition.right - dx;
      let newBottom = this.chatPosition.bottom - dy;
      
      // Boundary checks
      newRight = Math.max(10, Math.min(newRight, viewportWidth - 100));
      newBottom = Math.max(10, Math.min(newBottom, viewportHeight - 100));
      
      // Update position
      containerElement.style.right = `${newRight}px`;
      containerElement.style.bottom = `${newBottom}px`;
      
      // Store new position
      this.chatPosition = { right: newRight, bottom: newBottom };
    }
    
    // Update start position for next move
    this.startX = event.clientX;
    this.startY = event.clientY;
  }

  onDragEnd(): void {
    this.isDragging = false;
    this.cleanupListeners();
  }

  startResize(event: MouseEvent, direction: string): void {
    event.preventDefault();
    event.stopPropagation();
    
    this.resizeDirection = direction;
    this.startX = event.clientX;
    this.startY = event.clientY;
    this.startWidth = this.width;
    this.startHeight = this.height;
    
    // Add global event listeners
    const mouseMoveListener = this.renderer.listen('document', 'mousemove', (e) => this.onMouseMove(e));
    const mouseUpListener = this.renderer.listen('document', 'mouseup', () => this.onMouseUp());
    
    this.globalListeners.push(mouseMoveListener, mouseUpListener);
  }

  onMouseMove(event: MouseEvent): void {
    if (!this.resizeDirection) return;
    
    const dx = event.clientX - this.startX;
    const dy = event.clientY - this.startY;
    
    // Handle resize based on direction
    switch (this.resizeDirection) {
      case 'e':
        this.width = Math.min(Math.max(this.startWidth + dx, this.minWidth), this.maxWidth);
        break;
      case 'w':
        const newWidth = Math.min(Math.max(this.startWidth - dx, this.minWidth), this.maxWidth);
        if (newWidth !== this.width) {
          this.width = newWidth;
        }
        break;
      case 's':
        this.height = Math.min(Math.max(this.startHeight + dy, this.minHeight), this.maxHeight);
        break;
      case 'n':
        const newHeight = Math.min(Math.max(this.startHeight - dy, this.minHeight), this.maxHeight);
        if (newHeight !== this.height) {
          this.height = newHeight;
        }
        break;
      case 'se':
        this.width = Math.min(Math.max(this.startWidth + dx, this.minWidth), this.maxWidth);
        this.height = Math.min(Math.max(this.startHeight + dy, this.minHeight), this.maxHeight);
        break;
      case 'sw':
        const newWidthSW = Math.min(Math.max(this.startWidth - dx, this.minWidth), this.maxWidth);
        if (newWidthSW !== this.width) {
          this.width = newWidthSW;
        }
        this.height = Math.min(Math.max(this.startHeight + dy, this.minHeight), this.maxHeight);
        break;
      case 'ne':
        this.width = Math.min(Math.max(this.startWidth + dx, this.minWidth), this.maxWidth);
        const newHeightNE = Math.min(Math.max(this.startHeight - dy, this.minHeight), this.maxHeight);
        if (newHeightNE !== this.height) {
          this.height = newHeightNE;
        }
        break;
      case 'nw':
        const newWidthNW = Math.min(Math.max(this.startWidth - dx, this.minWidth), this.maxWidth);
        const newHeightNW = Math.min(Math.max(this.startHeight - dy, this.minHeight), this.maxHeight);
        if (newWidthNW !== this.width) {
          this.width = newWidthNW;
        }
        if (newHeightNW !== this.height) {
          this.height = newHeightNW;
        }
        break;
    }
    
    // Scroll to bottom of chat after resize
    this.scrollToBottom();
  }

  onMouseUp(): void {
    this.resizeDirection = null as string | null;
    this.cleanupListeners();
  }
  
  private cleanupListeners(): void {
    // Remove global event listeners
    this.globalListeners.forEach(unlisten => unlisten());
    this.globalListeners = [];
  }
  
  private scrollToBottom(): void {
    try {
      setTimeout(() => {
        if (this.scrollContainer) {
          this.scrollContainer.nativeElement.scrollTop = this.scrollContainer.nativeElement.scrollHeight;
        }
      }, 0);
    } catch (err) {
      console.error('Error scrolling to bottom:', err);
    }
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
    
    // Scroll to bottom when new message is added
    this.scrollToBottom();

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
        
        // Scroll to bottom when new profile is received
        this.scrollToBottom();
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
        
        // Scroll to bottom when error message is added
        this.scrollToBottom();
        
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
      
      // Scroll to bottom when user message is added
      this.scrollToBottom();
      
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
    
    // Scroll to bottom when user message is added
    this.scrollToBottom();
    
    // Request to Gemini
    this.geminiService.generateText(this.newMessage).subscribe({
      next: (response) => {
        const botMessage: ChatMessage = {
          text: response.candidates[0].content.parts[0].text,
          sender: 'gemini',
          timestamp: new Date(),
        };
        this.messages.push(botMessage);
        
        // Scroll to bottom when response is received
        this.scrollToBottom();
      },
      error: () => {
        const errorMessage: ChatMessage = {
          text: 'Failed to get responses from Gemini.',
          sender: 'gemini',
          timestamp: new Date(),
        };
        this.messages.push(errorMessage);
        
        // Scroll to bottom when error message is added
        this.scrollToBottom();
      },
    });

    this.newMessage = '';
  }
}