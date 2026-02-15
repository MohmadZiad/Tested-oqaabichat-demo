import { Component, computed, inject } from '@angular/core';
import { ChatService } from '../../services/chat.service';
import { DialogService } from '../../services/dialog.service';

@Component({
    selector: 'app-chat-toggle',
    standalone: true,
    imports: [],
    templateUrl: './chat-toggle.component.html',
    styleUrl: './chat-toggle.component.css',
})
export class ChatToggleComponent {
    private chatService = inject(ChatService);
    private dialogService = inject(DialogService);
    isGreenTheme = computed(() => this.chatService.getTheme() === 'green');

    onToggleChat() {
        if (!this.chatService.getSessionId()) {
            // Start the timer for the session feedback dialog.
            this.dialogService.setSessionFeedbackDialogTimer();

            // Initialize session and start polling
            this.chatService.startSession();
            this.chatService.startPollingMessages();
        }

        this.chatService.toggleChat();
    }
}
