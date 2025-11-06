import { AfterViewInit, ChangeDetectorRef, Component, effect, ElementRef, signal, ViewChild } from '@angular/core';
import { ChatInput } from "./content/chat-input/chat-input";
import { ChatAiMessage } from './content/chat-ai-message/chat-ai-message';
import { ChatUserMessage } from './content/chat-user-message/chat-user-message';
import { ChatUiService } from './chat-ui.service';
import { ScrollService } from '../../../services/scroll/scroll.service';
import { MessageService } from '../../../services/entity/message';

@Component({
  selector: 'app-chat-page',
  imports: [
    ChatInput,
    ChatAiMessage,
    ChatUserMessage
  ],
  providers: [
    ChatUiService,
    ScrollService
  ],
  templateUrl: './chat-page.html',
  styleUrl: './chat-page.scss',
})
export class ChatPage implements AfterViewInit {
  // private cdr = inject(ChangeDetectorRef);

  @ViewChild("chatView") chatView?: ElementRef<HTMLDivElement>;
  @ViewChild("chatContent") chatContent?: ElementRef<HTMLDivElement>;
  readonly showJumpBtn = signal(false);
  private _prevTotalLen = 0;      // 上一次的「總項目數」（含 loading）
  isUserScrolling = false;
  private scrollTimer: any;

  constructor(
    public chatUi: ChatUiService,
    public scrollS: ScrollService,
    public messageS: MessageService,
    public cdr: ChangeDetectorRef,
  ) {

    effect(() => {
      // 1) 讀取正式訊息數量
      const listLen = this.messageS.messageListSignal().length;
      const loadingMessageLen = ((this.messageS.loadingMessage()?.meta || []).length)
      // 4) 計算「總數」
      const totalLen = listLen + loadingMessageLen
      if (totalLen !== this._prevTotalLen) {
        this.autoSetScrollToBottom();
        this._prevTotalLen = totalLen;
      }
    });

    // 只要使用者自己滾回底部，就隱藏按鈕
    effect(() => {
      const _isBottom = this.scrollS.isBottomSignal();
      if (_isBottom) {
        this.showJumpBtn.set(false)
      } else {
        this.showJumpBtn.set(true)

      }
    });


  }

  ngAfterViewInit(): void {
    // console.log(this.chatView);
    if (!!this.chatView?.nativeElement)
      this.scrollS.setEl(this.chatView?.nativeElement);

    if (!!this.chatContent?.nativeElement)
      this.scrollS.watchScrollContent(this.chatContent?.nativeElement);

    if (!!this.chatView?.nativeElement) {
      const el = this.chatView.nativeElement;

      const markUserScroll = () => {
        this.isUserScrolling = true;

        // 重設計時器，200ms 內沒有動作就當作滾動結束
        clearTimeout(this.scrollTimer);
        this.scrollTimer = setTimeout(() => {
          this.isUserScrolling = false;
        }, 200);
      };

      el.addEventListener('wheel', markUserScroll, { passive: true });
      el.addEventListener('touchmove', markUserScroll, { passive: true });
      el.addEventListener('pointerdown', markUserScroll, { passive: true });

      // 補上真正的 scroll 事件（避免偵測到輸入但沒滾動）
      el.addEventListener('scroll', markUserScroll, { passive: true });

    }

  }

  autoSetScrollToBottom() {
    setTimeout(() => {
      if (this.scrollS.isBottomSignal()) {
        this.setScrollToBottom();
      } else {
        // this.showJumpBtn.set(true);
      }
    }, 100);
  }

  setScrollToBottom() {
    if (this.isUserScrolling) return;
    // this.showJumpBtn.set(false);
    setTimeout(() => {
      this.scrollS.scrollToBottom(this.chatView?.nativeElement!);
    }, 100);

  }

  onSendMessage(msg: string) {
    this.messageS.sendUserMessage(msg);
    this.setScrollToBottom();
  }











}

