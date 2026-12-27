import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from 'src/environments/environment';
import { ChatComponent } from './chat.component';

describe('ChatComponent', () => {
  it('sends the configured style API key', () => {
    TestBed.configureTestingModule({ imports: [HttpClientTestingModule] });
    const chat = TestBed.createComponent(ChatComponent).componentInstance;
    chat.newMessage = 'rival';
    chat.fetchPlayerProfile();
    const { request } = TestBed.inject(HttpTestingController).expectOne(r => r.url.endsWith('/player/style/rival'));
    // Compared without printing, so a failure never puts the key in a log.
    expect(request.headers.get('X-API-Key') === environment.firebase.chessStyleApiKey).toBeTrue();
  });
});
