import { Component, computed, HostListener, inject, OnDestroy, OnInit } from '@angular/core';
import { ChatToggleComponent } from '../chat-toggle/chat-toggle.component';
import { ChatService } from '../../services/chat.service';
import { HeaderComponent } from '../header/header.component';
import { FooterComponent } from '../footer/footer.component';
import { ContentComponent } from '../content/content.component';
import { version } from '../../../../package.json';
import { MatCard } from '@angular/material/card';
@Component({
    selector: 'app-container',
    standalone: true,
    imports: [
        ChatToggleComponent,
        HeaderComponent,
        FooterComponent,
        ContentComponent,
        MatCard,
    ],
    templateUrl: './container.component.html',
    styleUrl: './container.component.css',
})
export class ContainerComponent implements OnInit, OnDestroy {
    protected chatService = inject(ChatService);
    isOpen = computed(() => this.chatService.getIsOpen());
    isGreenTheme = computed(() => this.chatService.getTheme() === 'green');
    isExpanded = computed(() => this.chatService.getIsExpanded());

    @HostListener('document:keydown.escape')
    onEscape(): void {
        this.chatService.closeImageModal();
    }

    ngOnInit(): void {
        // FIXME: maybe move to logger service this code
        console.group('Application Info');
        console.log('version:', version);
        console.groupEnd();
        // Initialize session and start polling
        this.chatService.startSession();
        this.chatService.startPollingMessages();

        // Auto-open chat on page load for better mobile UX
        if (!this.chatService.getIsOpen()) {
            this.chatService.setIsOpen(true);
        }
    }

    ngOnDestroy(): void {
        this.chatService.stopPollingMessages(this.chatService.getSessionId());
    }
}