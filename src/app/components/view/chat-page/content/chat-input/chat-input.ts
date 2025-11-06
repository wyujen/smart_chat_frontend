import { AfterViewInit, Component, ElementRef, EventEmitter, inject, Input, Output, ViewChild } from '@angular/core';
import { ChatUiService } from '../../chat-ui.service';

@Component({
  selector: 'app-chat-input',
  imports: [],
  templateUrl: './chat-input.html',
  styleUrl: './chat-input.scss'
})
export class ChatInput implements AfterViewInit {
  draft = '';
  @Output() sendMessage = new EventEmitter<string>();
  @Input() isDisable = false
  @ViewChild('ta') taRef!: ElementRef<HTMLTextAreaElement>;

  ngAfterViewInit() { queueMicrotask(() => this.autoGrow()); }

  onInput(e: Event) {
    this.draft = (e.target as HTMLTextAreaElement).value;
    this.autoGrow();
  }

  onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      this.submit();
    }
  }

  private autoGrow() {
    const ta = this.taRef?.nativeElement;
    if (!ta) return;

    // 先設為 0 再量 scrollHeight，縮得回去（比 'auto' 更穩）
    ta.style.height = '0px';

    const styles = getComputedStyle(ta);
    const lineHeight = parseFloat(styles.lineHeight || '20') || 20;
    const paddingY =
      parseFloat(styles.paddingTop || '0') + parseFloat(styles.paddingBottom || '0');

    const maxRows = 4; // 你原本的上限
    const maxHeight = maxRows * lineHeight + paddingY;

    const newHeight = Math.min(ta.scrollHeight, maxHeight);
    ta.style.height = newHeight + 'px';
    ta.style.overflowY = ta.scrollHeight > maxHeight ? 'auto' : 'hidden';
  }

  submit() {
    const text = this.draft.trim();
    if (!text) return;

    this.sendMessage.emit(text);

    // 清空並確保高度縮回一行
    this.draft = '';

    const ta = this.taRef?.nativeElement;
    if (ta) {
      // 先移除之前設定的高度，回到 CSS 初始狀態
      ta.style.removeProperty('height');
      ta.style.overflowY = 'hidden';
    }

    // 下一個 frame 再重新跑一次自動高度，確保渲染後尺寸正確
    requestAnimationFrame(() => this.autoGrow());
  }

}
