import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ChatAiMessage } from './chat-ai-message';

describe('ChatAiMessage', () => {
  let component: ChatAiMessage;
  let fixture: ComponentFixture<ChatAiMessage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChatAiMessage]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ChatAiMessage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
