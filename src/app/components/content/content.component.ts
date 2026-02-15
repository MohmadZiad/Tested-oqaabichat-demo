import { AfterViewInit, Component, ElementRef, inject, ViewChild } from '@angular/core';
import { ChatService } from '../../services/chat.service';
import { MessageComponent } from '../message/message.component';

@Component({
    selector: 'app-content',
    standalone: true,
    imports: [MessageComponent],
    templateUrl: './content.component.html',
    styleUrl: './content.component.css',
})
export class ContentComponent implements AfterViewInit {
    private chatService = inject(ChatService);
    chatMessages = this.chatService.messages;
    @ViewChild('chatContainer') chatContainer!: ElementRef;
    userInput = this.chatService.userInput;

    startQuestions = [
        'ما هي إجراءات تجديد جواز سفري؟',
        'كيف أتواصل مع السفارة السورية؟',
        'ما الوثائق المطلوبة لجواز السفر؟',
        'كيف أحصل على القيد المدني؟',
    ];

    ngAfterViewInit(): void {
        this.chatService.setContainerRef(this.chatContainer);
    }

    onQuestionClick(question: string) {
        this.userInput.set(question);
        this.chatService.sendMessage();
    }
}