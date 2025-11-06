import { Component, Input } from '@angular/core';
import { Message } from '../../../../../services/entity/message';

@Component({
  selector: 'app-chat-user-message',
  imports: [],
  templateUrl: './chat-user-message.html',
  styleUrl: './chat-user-message.scss'
})
export class ChatUserMessage {
  @Input() message!: Message;
}
