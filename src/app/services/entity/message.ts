import { computed, Injectable, signal } from '@angular/core';
import { ChatSSEService, ConversationSSEResponse } from '../chat/chat-sse.service';

export type MessageStatus = 'pending' | 'sent' | 'error' | 'read';

export interface Message {
  id: string;          // 訊息 id
  isUserMessage: boolean; // 是否為使用者訊息，預設為 false（機器人）
  text: string;     // 文字內容
  createdAt: number;   // Date.now()
  type?:string
  status?: MessageStatus;
  meta?: ConversationSSEResponse[]
}
export const ACTION_MAP: Record<string, string> = {
  DBSearch: '🔍 正在查詢資料庫',
  DataRetrieval: '📑 正在擷取相關資料',
  IntentionDetection: '🤔 正在分析您的意圖',
  PromptRectify: '✏️ 正在修正輸入內容',
  PromptGuard: '🛡️ 正在檢查安全性',
};

@Injectable({
  providedIn: 'root'
})
export class MessageService {
  private readonly _messagesMap = signal<Map<string, Message>>(new Map());
  private readonly _order = signal<string[]>([]);

  isLoading = signal(false);

  loadingMessage = signal<any>(null)

  currentSessionId = signal<string>(this.safeUuid())


  // msgWS = signal('');


  constructor(
    public chatSseS: ChatSSEService

  ) {
    this.sendBotMessage('您好，歡迎使用系統助理！我能協助您查詢系統相關資訊，請隨時提出您的問題。')
  }

  /** 供 UI 使用：有順序的訊息陣列 */
  readonly messageListSignal = computed(() => {
    const map = this._messagesMap();
    return this._order().map(id => map.get(id)!).filter(Boolean);
  });

  addMessage(msg: Message) {
    this._messagesMap.update(curr => {
      const next = new Map(curr);
      next.set(msg.id, msg);
      return next;
    });
    this._order.update(curr => [...curr, msg.id]);
    console.log('Added message', msg);
    console.log('Current messages', Array.from(this._messagesMap().values()));
    console.log('Current order', this.messageListSignal());
  }

  /** 若存在就更新，不存在就新增並加入順序 */
  upsertMessage(msg: Message) {
    const exists = this._messagesMap().has(msg.id);
    this._messagesMap.update(curr => {
      const next = new Map(curr);
      const prev = next.get(msg.id);
      next.set(msg.id, prev ? { ...prev, ...msg } : msg);
      return next;
    });
    if (!exists) {
      this._order.update(curr => [...curr, msg.id]);
    }
  }

  updateMessageStatus(id: string, status: Message['status']) {
    this._messagesMap.update(curr => {
      const next = new Map(curr);
      const prev = next.get(id);
      if (prev) next.set(id, { ...prev, status });
      return next;
    });
  }

  clearAll() {
    this._messagesMap.set(new Map());
    this._order.set([]);
  }

  sendUserMessage(text: string) {
    const id = this.safeUuid();
    const msg: Message = {
      id,
      isUserMessage: true,
      text: text,
      createdAt: Date.now(),
      status: 'pending',
    };

    this.addMessage(msg);
    this.sse(text);

  }

  sendBotMessage(text: string, meta: ConversationSSEResponse[] = []) {
    const msg: Message = {
      id: this.safeUuid(),
      isUserMessage: false,
      text: text,
      createdAt: Date.now(),
      status: 'sent',
      meta: meta
    };
    this.addMessage(msg);
  }

  safeUuid() {
    return (globalThis.crypto && 'randomUUID' in globalThis.crypto)
      ? globalThis.crypto.randomUUID()
      : 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
  }

  sse(msg: string) {
    this.isLoading.set(true);
    const payload = {
      model: 'gpt-4o',
      messages: [{ role: 'user', content: msg }],
      stream: true,
      sessionId: this.currentSessionId() //每次對話都要不一樣
    };

    this.chatSseS.sendMsg(payload)
      .subscribe(
        (msg) => {
          // console.log('msg----> ', msg);
          this.parseMsgSignal(msg);
        },
        (err) => {
          console.warn('err----> ', err);
        },
        () => {
          console.log('complete----> ');
        }
      );
  }
  parseMsgSignal(msg: any) {
    if (!msg) {
      console.warn('No message to parse');
      return;
    }
    // console.log('parseMsgSignal', msg);

    const current = this.loadingMessage();

    switch (`${msg.progress}:${msg.type}`) {
      case 'IN_PROGRESS:action': {
        const meta = (current?.meta ?? []).slice();
        meta.push(msg);
        const label = ACTION_MAP[msg.text] ?? `${msg.text}`;

        this.loadingMessage.set({
          ...msg,
          text: label,
          meta,
        });
        break;
      }
      case 'IN_PROGRESS:attach': {
        const meta = (current?.meta ?? []).slice();
        meta.push(msg);

        this.loadingMessage.set({
          ...msg,
          text:'📎 系統生成回應中',
          meta,
        });
        break;
      }

      case 'IN_PROGRESS:text': {
        const baseText =
          current?.type === 'text' ? (current?.text ?? '') : '';
        const meta = (current?.meta ?? []).slice();
        meta.push(msg);

        this.loadingMessage.set({
          ...msg,
          text: `${baseText}${msg.text ?? ''}`,
          meta,
        });
        break;
      }

      // case 'action:DONE':
      case 'DONE:text': {
        const message = current;
        const meta = (current?.meta ?? []).slice();
        meta.push(msg);

        this.sendBotMessage(message?.text ?? '', meta ?? []);
        this.loadingMessage.set(null);
        this.isLoading.set(false);
        break;
      }

      default: {
        console.warn('Unhandled event:', `${msg.progress}:${msg.type}`, '--------msg:', msg);
        break;
      }
    }
  }

  // parseMsgSignal(msg: ConversationSSEResponse) {
  //   // console.log('parseMsgSignal', msg);
  //   if (!msg) return;

  //   if (msg.type == 'action' && msg.progress == 'IN_PROGRESS') {
  //     const meta = this.loadingMessage()?.meta || [];
  //     meta.push(msg);
  //     this.loadingMessage.set({
  //       ...msg,
  //       meta: meta
  //     })
  //   }



  //   if (msg.type == 'text' && msg.progress == 'IN_PROGRESS') {
  //     let text = ''
  //     if(this.loadingMessage().type == 'text') {
  //       text = this.loadingMessage()?.text || '';
  //     }

  //     const meta = this.loadingMessage()?.meta || [];
  //     meta.push(msg);

  //     this.loadingMessage.set({
  //       ...msg,
  //       text: `${text}${msg.text}`,
  //       meta: meta
  //     })
  //   }
  //   if (msg.progress == 'DONE') {
  //     const message = this.loadingMessage();
  //     this.sendBotMessage(message.text || '', message.meta || []);
  //     this.loadingMessage.set(null);
  //     this.isLoading.set(false);
  //   }
  // }

  //   {
  //   context:null
  //   id:"test-session-bill-1"
  //   metadata:null
  //   model:null
  //   progress:"IN_PROGRESS"
  //   text:"IntentionDetection"
  //   type:"action"
  // }

  // {
  //   context: null
  //   id: "test-session-bill-1"
  //   metadata: null
  //   model: null
  //   progress: "DONE"
  //   text: ""
  //   type: "text"
  // }


}
