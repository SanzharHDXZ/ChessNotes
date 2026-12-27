import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { GeminiService } from 'src/app/services/gemini.service';
import { ChatComponent } from './chat.component';

describe('ChatComponent', () => {
  it('sends every message to Gemini, including single words', () => {
    const generateText = jasmine.createSpy().and.returnValue(of({ candidates: [{ content: { parts: [{ text: 'A gambit.' }] } }] }));
    TestBed.configureTestingModule({ providers: [{ provide: GeminiService, useValue: { generateText } }] });
    const chat = TestBed.createComponent(ChatComponent).componentInstance;
    chat.newMessage = 'player';
    chat.sendMessage();
    expect(generateText).toHaveBeenCalledOnceWith('player');
    expect(chat.messages.map(message => message.text)).toEqual(['player', 'A gambit.']);
  });
});
