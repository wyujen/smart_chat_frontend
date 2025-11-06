import { Component, inject } from '@angular/core';
import { MessageService } from '../../../../../services/entity/message';

@Component({
  selector: 'app-test',
  imports: [],
  templateUrl: './test.html',
  styleUrl: './test.scss'
})
export class Test {
  private messageService = inject(MessageService);

  addTestUserMessage() {
    this.messageService.sendUserMessage('這是一條測試用戶消息！');
  }

  addTestAiMessage() {
    this.messageService.sendBotMessage('這是一條測試AI消息！');
  }

  clearAllMessages() {
    this.messageService.clearAll();
  }
}
