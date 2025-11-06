import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ChatPage } from "./components/view/chat-page/chat-page";

@Component({
  selector: 'app-root',
  imports: [ChatPage],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  protected readonly title = signal('smart-chat-frontend-tmp');
}
