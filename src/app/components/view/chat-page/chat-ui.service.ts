import { Injectable } from '@angular/core';
import { MessageService } from '../../../services/entity/message';
import { ChatSSEService, ConversationSSEResponse } from '../../../services/chat/chat-sse.service';

@Injectable({
  providedIn: 'root'
})
export class ChatUiService {

  constructor(
    public messageS: MessageService
  ) { }
  sendUserMessage(msg: any) {
    // console.log('chat ui service send message', msg);
    this.messageS.sendUserMessage(msg);
  }



}
