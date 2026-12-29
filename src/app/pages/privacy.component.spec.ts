import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PrivacyComponent } from './privacy.component';

describe('PrivacyComponent', () => {
  it('says where the data is, how to delete it and whom to ask', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(PrivacyComponent);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    for (const part of ['Firebase', 'Chess.com', 'Lichess', 'Google']) expect(page.textContent).toContain(part);
    expect(page.querySelector('a[href="/account"]')).not.toBeNull();
    expect(page.querySelector('a[href^="mailto:"]')!.textContent).toMatch(/^\S+@\S+$/);
  });
});
