import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ChatUserMessage } from './chat-user-message';

describe('ChatUserMessage', () => {
  let component: ChatUserMessage;
  let fixture: ComponentFixture<ChatUserMessage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChatUserMessage]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ChatUserMessage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
