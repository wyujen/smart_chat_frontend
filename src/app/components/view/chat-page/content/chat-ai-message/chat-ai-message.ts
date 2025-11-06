import { Component, Input } from '@angular/core';
import { Message } from '../../../../../services/entity/message';

@Component({
  selector: 'app-chat-ai-message',
  imports: [],
  templateUrl: './chat-ai-message.html',
  styleUrl: './chat-ai-message.scss'
})
export class ChatAiMessage {
  @Input() message!: Message;
}
