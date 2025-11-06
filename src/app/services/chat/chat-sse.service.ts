import { inject, Injectable, NgZone, OnDestroy, signal } from '@angular/core';
import { Observable, Subscriber } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface Message {
  role: 'system' | 'user' | 'assistant' | string;
  content: string;
}

export interface SSEContext {
  conversationId?: string;
  cursor?: string;
}

export interface ConversationSSERequest {
  model: 'gpt-4o' | string;
  messages: Message[];
  stream: boolean;
  sessionId: string;
  clientId?: string;
  temperature?: number;
  maxTokens?: number;
  sourceLanguage?: string;
}

export interface SSEResponseMetadata {
  searchResults?: any;
  attachments?: any;
}

export enum ConversationResponseProgressEnum {
  IN_PROGRESS = 'IN_PROGRESS',
  DONE = 'DONE',
  ERROR = 'ERROR',
}

export interface ConversationSSEResponse {
  id: string;
  type: 'text' | 'meta' | 'done' | string;
  model?: string;
  text?: string;
  progress: ConversationResponseProgressEnum;
  context?: SSEContext;
  metadata?: SSEResponseMetadata;
}

@Injectable({
  providedIn: 'root',
})
export class ChatSSEService implements OnDestroy {
  private abortController?: AbortController;

  private ngZone = inject(NgZone);

  constructor() {}

  // private async _parseSSEData(res: Response, ob: Subscriber<ConversationSSEResponse>) {
  //   if (!res?.body) {
  //     this.ngZone.run(() => ob.error(new Error('No response body (SSE not supported?)')));
  //     return;
  //   }

  //   const reader = res?.body?.getReader();
  //   const decoder = new TextDecoder();
  //   let buffer = '';

  //   try {
  //     while (true) {
  //       const { value, done } = await reader.read();

  //       if (done) break;
  //       buffer += decoder.decode(value, { stream: true });
  //       const parts = buffer.split('\n\n');
  //       buffer = parts.pop() || '';
  //       for (const part of parts) {
  //         const lines = part.split('\n');
  //         const dataLine = lines.find((line) => line.startsWith('data: '));
  //         if (dataLine) {
  //           try {
  //             const json = JSON.parse(dataLine.slice(6));
  //             this.ngZone.run(() => {
  //               console.log('SSE message', json);
  //               ob.next(json as ConversationSSEResponse);
  //             });

  //             if (json?.progress == ConversationResponseProgressEnum.DONE) {
  //               this.ngZone.run(() => ob.complete());
  //               this.disconnect();
  //             }
  //           } catch (e) {
  //             this.ngZone.run(() => ob.error(e as Error));
  //           }
  //         }
  //       }
  //     }
  //   } catch (err) {
  //     this.ngZone.run(() => ob.error(err as Error));
  //   }
  // }

  private _escapeTextForHtml = (raw: string): string => {
    // 1) 先做 HTML 轉義（避免 XSS）
    let s = raw
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

    // 2) 換行 -> <br/>
    s = s.replace(/\r\n|\r|\n/g, '<br/>');

    // 3) tab -> 4 個不斷行空白
    s = s.replace(/\t/g, '&nbsp;&nbsp;&nbsp;&nbsp;');

    // 4) 連續空白保留（把第2個之後的空白改成 &nbsp;）
    //    例如 "hello␠␠world" -> "hello␠&nbsp;world"
    s = s.replace(/ {2,}/g, (m) => ' ' + '&nbsp;'.repeat(m.length - 1));

    return s;
  };

  private async _parseSSEData(res: Response, ob: Subscriber<ConversationSSEResponse>) {
    if (!res?.body) {
      this.ngZone.run(() => ob.error(new Error('No response body (SSE not supported?)')));
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        const parts = buffer.split('\n\n');
        buffer = parts.pop() || '';

        for (const part of parts) {
          const lines = part.split('\n');

          // 同時容忍 'data:' 與 'data: '
          const dataLines = lines
            .filter((l) => l.startsWith('data:'))
            .map((l) => l.replace(/^data:\s?/, ''));

          if (!dataLines.length) continue;

          const data = dataLines.join('\n');

          if (data === '[DONE]') {
            this.ngZone.run(() => ob.complete());
            return;
          }

          try {
            const json = JSON.parse(data) as ConversationSSEResponse;

            // ★★ 把要放進 innerHTML 的欄位先轉換 ★★
            if (typeof (json as any).text === 'string') {
              (json as any).text = this._escapeTextForHtml((json as any).text);
            }
            // 若有其他欄位也要 innerHTML，照樣處理：
            // if (typeof json.title === 'string') json.title = this._escapeTextForHtml(json.title);

            this.ngZone.run(() => ob.next(json));

            if (json?.progress === ConversationResponseProgressEnum.DONE) {
              this.ngZone.run(() => ob.complete());
              this.disconnect();
              return;
            }
          } catch (e) {
            this.ngZone.run(() => ob.error(e as Error));
            return;
          }
        }
      }

      // 收尾：如果 buffer 還有殘留
      if (buffer.trim()) {
        try {
          const lines = buffer.split('\n');
          const dataLines = lines
            .filter((l) => l.startsWith('data:'))
            .map((l) => l.replace(/^data:\s?/, ''));
          if (dataLines.length) {
            const json = JSON.parse(dataLines.join('\n')) as ConversationSSEResponse;
            if (typeof (json as any).text === 'string') {
              (json as any).text = this._escapeTextForHtml((json as any).text);
            }
            this.ngZone.run(() => ob.next(json));
          }
        } catch (e) {
          this.ngZone.run(() => ob.error(e as Error));
          return;
        }
      }

      this.ngZone.run(() => ob.complete());
    } catch (err) {
      this.ngZone.run(() => ob.error(err as Error));
    }
  }

  sendMsg(payload: ConversationSSERequest): Observable<ConversationSSEResponse> {
    const url = `${environment.chatPath}/chat/completions`;

    return new Observable((ob: Subscriber<ConversationSSEResponse>) => {
      // 確保只有一條連線
      this.disconnect();
      this.abortController = new AbortController();

      (async () => {
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'text/event-stream',
          },
          body: JSON.stringify(payload),
        });
        // console.log('SSE connected ', res);
        this._parseSSEData(res, ob);
      })();
    });
  }

  disconnect() {
    if (!this.abortController) return;
    this.abortController.abort();
    this.abortController = undefined;
  }

  ngOnDestroy(): void {
    this.disconnect();
  }
}
