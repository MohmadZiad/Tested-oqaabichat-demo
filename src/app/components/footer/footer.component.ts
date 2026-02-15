import { Component, inject, ElementRef, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatMiniFabButton } from '@angular/material/button';
import { ChatService } from '../../services/chat.service';

@Component({
    selector: 'app-footer',
    standalone: true,
    imports: [FormsModule, MatMiniFabButton],
    templateUrl: './footer.component.html',
    styleUrl: './footer.component.css',
})
export class FooterComponent {
    private chatService = inject(ChatService);

    @ViewChild('messageInput') messageInput!: ElementRef<HTMLTextAreaElement>;

    userInput = this.chatService.userInput;

    onClick(): void {
        this.chatService.sendMessage();
        this.resetTextarea();
    }

    onKeydown(event: KeyboardEvent): void {
        if (event.key === 'Enter' && !event.shiftKey) {
            // Enter alone = send message
            event.preventDefault();
            this.chatService.sendMessage();
            this.resetTextarea();
        }
        // Shift+Enter = new line (default textarea behavior, no prevention needed)
    }

    autoResize(event: Event): void {
        const textarea = event.target as HTMLTextAreaElement;
        textarea.style.height = 'auto';
        textarea.style.height = Math.min(textarea.scrollHeight, 120) + 'px';
    }

    private resetTextarea(): void {
        if (this.messageInput?.nativeElement) {
            this.messageInput.nativeElement.style.height = 'auto';
        }
    }
}
