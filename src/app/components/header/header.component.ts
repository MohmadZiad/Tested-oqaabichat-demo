import { Component, computed, inject } from '@angular/core';
import { ChatService } from '../../services/chat.service';

@Component({
    selector: 'app-header',
    standalone: true,
    templateUrl: './header.component.html',
    styleUrl: './header.component.css',
    imports: [],
})
export class HeaderComponent {
    private chatService = inject(ChatService);
    headerName = computed(() => this.chatService.getHeaderName());
    isGreenTheme = computed(() => this.chatService.getTheme() === 'green');
    isExpanded = computed(() => this.chatService.getIsExpanded());

    onToggleChat() {
        this.chatService.toggleChat();
    }

    onToggleTheme() {
        this.chatService.toggleTheme();
    }

    onToggleExpand() {
        this.chatService.toggleExpanded();
    }
}