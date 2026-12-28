import { TestBed } from '@angular/core/testing';
import { ChesscomPhotos, PlayerPhotoComponent, chesscomNickname } from './chesscom-photo';
import { StoredGame } from './opponent-store.service';

describe('Chess.com photos', () => {
  const answer = (body: object, status = 200) => spyOn(globalThis, 'fetch').and.callFake(async () => new Response(JSON.stringify(body), { status }));

  it('finds the nickname only for someone who came from Chess.com', () => {
    const game = (event: string): StoredGame => ({ white: 'Bo', black: 'Zed', event, result: '*', moves: ['e4'], opponentSide: 'black' });
    expect(chesscomNickname(['zed', 'chess.com/zed'])).toBe('zed');
    expect(chesscomNickname(['zed'])).toBeUndefined();
    expect(chesscomNickname(['zed'], [game('Live Chess')])).toBe('zed');
    expect(chesscomNickname(['zed'], [game('rated blitz game')])).toBeUndefined();
  });

  it('asks once for each player', async () => {
    const fetch = answer({ avatar: 'https://images.example/zed.png' });
    const photos = new ChesscomPhotos();
    expect(await photos.of('zed')).toBe('https://images.example/zed.png');
    await photos.of('zed');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('manages without a photo', async () => {
    answer({}, 404);
    expect(await new ChesscomPhotos().of('nobody')).toBeUndefined();
  });

  it('shows the first letter until there is a photo, and does not ask without a nickname', async () => {
    const fetch = answer({ avatar: 'data:,' });
    const fixture = TestBed.createComponent(PlayerPhotoComponent);
    fixture.componentRef.setInput('name', 'dana');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fetch).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent.trim()).toBe('D');
    fixture.componentRef.setInput('nickname', 'dana');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
  });
});
