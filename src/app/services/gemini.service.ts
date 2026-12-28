import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class GeminiService {
  private baseUrl = 'https://generativelanguage.googleapis.com/v1beta';
  /** Never put a real key here: this file is public. The chat is hidden until a server can hold the key. */
  private apiKey = '';

  constructor(private http: HttpClient) {}

  generateText(prompt: string): Observable<any> {
    return this.http.post(
      `${this.baseUrl}/models/gemini-pro:generateContent`,
      { contents: [{ parts: [{ text: prompt }] }] },
      { params: { key: this.apiKey } }
    );
  }
}
