import { computed, ElementRef, inject, Injectable, signal } from '@angular/core';
import { SendMessageRequestDTO } from '../dto/send-message-request.dto';
import { ChatMessage, ChatMessages, IUnsubscribable } from '../models/chat.model';
import { generateUUID } from '../utils/uuid.util';
import { ApiService } from './api.service';
import { Subscription, timer, of, Subject, Observable } from 'rxjs';import { mergeMap, concatMap, repeat } from 'rxjs/operators';
import { PollMessagesResponseDTO, PollMessagesResponseMessage } from '../dto/poll-messages-response.dto';
import { SenderType } from '../enums/sender-type.enum';
import { MessageStatusType } from '../enums/message-status-type.enum';
import { environment } from '../../environments/environment';
import { MessageRatingType } from '../enums/message-rating-type.enum';
import { CHAT_POLLING_INTERVAL_MS, CHAT_SCROLL_DELAY_MS } from '../constants/chat.constants';
import { postMessageFeedbackRequestDTO } from '../dto/post-message-feedback-request.dto';

@Injectable({
    providedIn: 'root',
})
export class ChatService implements IUnsubscribable {
    userInput = signal<string>('');
    private isOpen = signal<boolean>(false);
    private chatMessages = signal<ChatMessages>([]);
    /** Exposed for template reactivity so streaming updates trigger re-renders. */
    readonly messages = computed(() => this.chatMessages());
    private headerName = signal<string>('Oqaabi Chatbot');
    private chatContainer = signal<ElementRef | null>(null);
    private sessionId = signal<string>('');
    private theme = signal<'white' | 'green'>('white');
    private isExpanded = signal<boolean>(false);

    private pollingSubscription: Subscription | null = null;
    private ws: WebSocket | null = null;
    private wsMessagesSubject = new Subject<{ type: string; content?: string }>();
    readonly wsMessages$: Observable<{ type: string; content?: string }> = this.wsMessagesSubject.asObservable();
    isLoading = signal<boolean>(false);

    private api = inject(ApiService);

    private lastUserInput = signal<string>('');
    lastInputLang = signal<'ar' | 'en'>('ar');
    imageModalUrl = signal<string | null>(null);

    private NO_DATA_TEXT = 'عذراً، لا تتوفر بيانات حالياً. حاول بكلمات مفتاحية مختلفة';
    private UNABLE_FETCH_TEXT = 'Unable to fetch data';

    getIsOpen(): boolean {
        return this.isOpen();
    }

    getChatMessages(): ChatMessages {
        return this.chatMessages();
    }

    getHeaderName(): string {
        return this.headerName();
    }

    getSessionId(): string {
        return this.sessionId();
    }

    getTheme(): 'white' | 'green' {
        return this.theme();
    }

    getIsExpanded(): boolean {
        return this.isExpanded();
    }

    toggleChat(): void {
        this.isOpen.update((prev) => !prev);
    }

    setIsOpen(value: boolean): void {
        this.isOpen.set(value);
    }

    toggleTheme(): void {
        this.theme.update((prev) => (prev === 'white' ? 'green' : 'white'));
    }

    toggleExpanded(): void {
        this.isExpanded.update((prev) => !prev);
    }

    startSession(): void {
        let sessionId = sessionStorage.getItem('sessionId');

        if (!sessionId) {
            sessionId = generateUUID();
            sessionStorage.setItem('sessionId', sessionId);
            this.api.createSession(sessionId).subscribe({
                next: (response) => console.log(response),
                error: (err) => console.log(err),
            });
        }

        this.sessionId.set(sessionId);
        this.initializeWebSocket(sessionId);
    }

    initializeWebSocket(sessionId: string): void {
        if (this.ws?.readyState === WebSocket.OPEN) {
            this.ws.close();
            this.ws = null;
        }
        this.api.getWebSocketToken(sessionId).subscribe({
            next: (res) => {
                const url = `${environment.wsUrl}?X-F2-Auth-Token=${res.token}`;
                this.ws = new WebSocket(url);
                this.ws.onmessage = (event) => this.handleWebSocketMessage(event);
                this.ws.onerror = (err) => console.error('WebSocket error:', err);
                this.ws.onclose = () => (this.ws = null);
            },
            error: (err) => console.error('Failed to get WebSocket token:', err),
        });
    }

    private handleWebSocketMessage(event: MessageEvent): void {
        try {
            const data = JSON.parse(event.data as string) as { type?: string; content?: string };
            // Emit to subject for observable pattern
            this.wsMessagesSubject.next({ type: data.type ?? '', content: data.content });
            
            if (data.type === 'stream' && data.content != null) {
                this.chatMessages.update((prev) => {
                    const next = [...prev];
                    const last = next[next.length - 1];
                    if (last?.sender === SenderType.Bot) {
                        next[next.length - 1] = { ...last, text: last.text + data.content };
                    } else {
                        next.push({
                            id: generateUUID(),
                            text: data.content ?? '',
                            sender: SenderType.Bot,
                            status: MessageStatusType.Pending,
                            time: new Date(),
                        });
                    }
                    return next;
                });
                setTimeout(() => this.scrollToBottom(), CHAT_SCROLL_DELAY_MS);
            } else if (data.type === 'done') {
                this.chatMessages.update((prev) => {
                    const next = [...prev];
                    const last = next[next.length - 1];
                    if (last?.sender === SenderType.Bot && last.status === MessageStatusType.Pending) {
                        next[next.length - 1] = { ...last, status: MessageStatusType.Received };
                    }
                    return next;
                });
                console.log('Stream finished');
            }
        } catch (e) {
            console.error('WebSocket message parse error:', e);
        }
    }

    postMessageRating(messageId: string, rating: MessageRatingType): void {
        this.api.postMessageRating(messageId, rating).subscribe({
            next: () => {},
            error: (err) => console.error('Error posting message rating:', err),
        });
    }

    updateMessageRating(messageId: string, rating: MessageRatingType): void {
        this.api.updateMessageRating(messageId, rating).subscribe({
            next: () => {},
            error: (err) => console.error('Error updating message rating:', err),
        });
    }

    deleteMessageRating(messageId: string): void {
        this.api.deleteMessageRating(messageId).subscribe({
            next: () => {},
            error: (err) => console.error('Error deleting message rating:', err),
        });
    }

    postSessionRating(sessionId: string, rating: number): void {
        this.api.postSessionRating(sessionId, rating).subscribe({
            next: () => {},
            error: (err) => console.error('Error posting session rating:', err),
        });
    }

    postSessionFeedback(sessionId: string, feedback: string): void {
        this.api.postSessionFeedback(sessionId, feedback).subscribe({
            next: () => {},
            error: (err) => console.error('Error posting session feedback:', err),
        });
    }

    postMessageFeedback(data: postMessageFeedbackRequestDTO): void {
        this.api.postMessageFeedback(data).subscribe({
            next: () => {},
            error: (err) => console.error('Error posting message feedback:', err),
        });
    }

    postMessageReport(data: PostMessageReportRequestDTO): void {
        this.api.postMessageReport(data).subscribe({
            next: () => {},
            error: (err) => console.error('Error posting message report:', err),
        });
    }

    sendMessage(): void {
        const input = this.userInput().trim();
        if (!input) {
            return;
        }

        this.userInput.set('');

        this.lastUserInput.set(input);
        this.lastInputLang.set(this.detectLang(input));

        this.sendMessageInternal(input, true);
    }

    retryLast(): void {
        const input = this.lastUserInput().trim();
        if (!input) return;

        const reusedBotId = this.prepareRetryBotMessage();
        this.sendMessageInternal(input, false, reusedBotId);
    }

    private sendMessageInternal(input: string, addUserMessage: boolean, reuseBotMessageId?: string): void {
        // 1. Setup Flags
        let hasReceivedStream = false;
        this.isLoading.set(true);

        if (addUserMessage) {
            const userChatMessage: ChatMessage = {
                id: generateUUID(),
                text: input,
                sender: SenderType.User,
                status: MessageStatusType.Received,
                time: new Date(),
            };
            this.chatMessages.update((prev) => [...prev, userChatMessage]);
        }

        let botMessageId = reuseBotMessageId;
        if (!botMessageId) {
            const botChatMessage: ChatMessage = {
                id: generateUUID(),
                text: '',
                sender: SenderType.Bot,
                status: MessageStatusType.Pending,
                time: new Date(),
            };
            botMessageId = botChatMessage.id;
            this.chatMessages.update((prev) => [...prev, botChatMessage]);
        }

        setTimeout(() => this.scrollToBottom(), CHAT_SCROLL_DELAY_MS);

        const data: SendMessageRequestDTO = {
            sessionId: this.sessionId(),
            channelId: environment.channelId,
            input: input,
            responseMessageId: botMessageId,
        };

        // 2. Subscribe to WebSocket (The Stream Pipe)
        const streamSub = this.wsMessages$.subscribe((wsData: any) => {
            //  If we get ANY data from socket, mark flag as true
            if (wsData.type === 'stream' || wsData.type === 'chunk') {
                hasReceivedStream = true;
                this.isLoading.set(false); // Hide spinner immediately

                // ... Logic to append text to the chat window ...
                this.updateLastMessage(wsData.content, botMessageId);
            }
        });

        // 3. Call HTTP API (The Polling Pipe)
        this.api.sendMessage(data).subscribe({
            next: (httpResponse: any) => {
                // THE FIX: Check the flag before using this data!
                if (hasReceivedStream) {
                    // Case A: We already got the answer via WebSocket.
                    // IGNORE this HTTP body completely. Do not push to array.
                    console.log('Stream finished. Ignoring HTTP fallback.');
                } else {
                    // Case B: WebSocket was silent (Polling Mode).
                    // We MUST use this HTTP response.
                    if (httpResponse.body) {
                        this.chatMessages.update((prev) =>
                            prev.map((m) =>
                                m.id === botMessageId
                                    ? { ...m, text: httpResponse.body ?? m.text, status: MessageStatusType.Received }
                                    : m
                            )
                        );
                        setTimeout(() => this.scrollToBottom(), CHAT_SCROLL_DELAY_MS);
                    }
                }

                // Cleanup
                this.isLoading.set(false);
                streamSub.unsubscribe(); // Stop listening to this specific stream
            },
            error: (err) => {
                this.isLoading.set(false);
                streamSub.unsubscribe();
                this.resolvePendingAsError(this.UNABLE_FETCH_TEXT);
            },
        });
    }

    private updateLastMessage(content: string | undefined, botMessageId: string): void {
        if (!content) return;

        this.chatMessages.update((prev) => {
            const next = [...prev];
            const lastIndex = next.findIndex((m) => m.id === botMessageId);
            if (lastIndex !== -1) {
                const last = next[lastIndex];
                next[lastIndex] = { ...last, text: last.text + (content ?? '') };
            } else {
                // If message not found, create new one
                next.push({
                    id: botMessageId,
                    text: content ?? '',
                    sender: SenderType.Bot,
                    status: MessageStatusType.Pending,
                    time: new Date(),
                });
            }
            return next;
        });
        setTimeout(() => this.scrollToBottom(), CHAT_SCROLL_DELAY_MS);
    }

    startPollingMessages(): void {
        if (this.pollingSubscription) {
            return;
        }

        const data = {
            sessionId: this.sessionId(),
        };

        this.pollingSubscription = of(null)
            .pipe(
                mergeMap(() => this.api.pollMessages(data)),
                concatMap((response) => {
                    const delay = this.isOpen() ? CHAT_POLLING_INTERVAL_MS : 15000;
                    return timer(delay).pipe(mergeMap(() => of(response)));
                }),
                repeat()
            )
            .subscribe({
                next: (response: PollMessagesResponseDTO) => {
                    const messages = response.messages || [];

                    messages.forEach((msg: PollMessagesResponseMessage) => {
                        this.chatMessages.update((currentMessages) => this.processSingleMessage(currentMessages, msg));
                    });

                    if (messages.length > 0) {
                        setTimeout(() => this.scrollToBottom(), CHAT_SCROLL_DELAY_MS);
                    }
                },
                error: () => {
                    this.resolvePendingAsError(this.UNABLE_FETCH_TEXT);
                },
            });
    }

    stopPollingMessages(sessionId: string): void {
        if (this.pollingSubscription) {
            this.pollingSubscription.unsubscribe();
            this.pollingSubscription = null;
        }
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
    }

    unsubscribeAll(): void {
        if (this.pollingSubscription) {
            this.pollingSubscription.unsubscribe();
            this.pollingSubscription = null;
        }
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
    }

    private processSingleMessage(currentMessages: ChatMessage[], newMsg: PollMessagesResponseMessage): ChatMessage[] {
        const updatedMessages = [...currentMessages];
        const pendingIndex = this.findPendingMessageIndex(updatedMessages);

        const safeText = this.normalizeBotText(newMsg?.text);

        if (pendingIndex !== -1) {
            this.updateExistingMessage(updatedMessages, pendingIndex, { ...newMsg, text: safeText });
        } else {
            this.addNewMessage(updatedMessages, { ...newMsg, text: safeText });
        }

        return updatedMessages;
    }

    private normalizeBotText(text?: string | null): string {
        const t = (text ?? '').trim();
        if (!t) return this.NO_DATA_TEXT;
        return text ?? '';
    }

    private findPendingMessageIndex(messages: ChatMessage[]): number {
        return messages.findIndex((msg) => msg.status === MessageStatusType.Pending);
    }

    private updateExistingMessage(messages: ChatMessage[], index: number, newMsg: PollMessagesResponseMessage): void {
        messages[index] = {
            ...messages[index],
            text: newMsg.text,
            status: MessageStatusType.Received,
            time: new Date(),
        };
    }

    private addNewMessage(messages: ChatMessage[], newMsg: PollMessagesResponseMessage): void {
        messages.push({
            id: generateUUID(),
            text: newMsg.text,
            sender: SenderType.Bot,
            status: MessageStatusType.Received,
            time: new Date(),
        });
    }

    private resolvePendingAsError(text: string): void {
        this.chatMessages.update((msgs) => {
            const updated = [...msgs];
            const idx = this.findPendingMessageIndex(updated);
            if (idx !== -1) {
                updated[idx] = {
                    ...updated[idx],
                    text,
                    status: MessageStatusType.Error,
                    time: new Date(),
                };
            } else {
                updated.push({
                    id: generateUUID(),
                    text,
                    sender: SenderType.Bot,
                    status: MessageStatusType.Error,
                    time: new Date(),
                });
            }
            return updated;
        });
    }

    private prepareRetryBotMessage(): string {
        let reusedId = '';

        this.chatMessages.update((msgs) => {
            const updated = [...msgs];
            const lastErrorIndex = this.findLastErrorBotMessageIndex(updated);

            if (lastErrorIndex !== -1) {
                reusedId = updated[lastErrorIndex].id;
                updated[lastErrorIndex] = {
                    ...updated[lastErrorIndex],
                    text: '',
                    status: MessageStatusType.Pending,
                    time: new Date(),
                };
            }

            return updated;
        });

        if (reusedId) return reusedId;

        const botChatMessage: ChatMessage = {
            id: generateUUID(),
            text: '',
            sender: SenderType.Bot,
            status: MessageStatusType.Pending,
            time: new Date(),
        };
        this.chatMessages.update((prev) => [...prev, botChatMessage]);
        return botChatMessage.id;
    }

    private findLastErrorBotMessageIndex(messages: ChatMessage[]): number {
        for (let i = messages.length - 1; i >= 0; i--) {
            const m = messages[i];
            if (m.sender === SenderType.Bot && m.status === MessageStatusType.Error) {
                return i;
            }
        }
        return -1;
    }

    private detectLang(text: string): 'ar' | 'en' {
        for (const ch of text) {
            if (/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(ch)) return 'ar';
            if (/[A-Za-z]/.test(ch)) return 'en';
        }
        return 'ar';
    }

    openImageModal(url: string): void {
        this.imageModalUrl.set(url);
    }

    closeImageModal(): void {
        this.imageModalUrl.set(null);
    }

    setContainerRef(container: ElementRef): void {
        this.chatContainer.set(container);
    }

    scrollToBottom(): void {
        const container = this.chatContainer();
        if (container?.nativeElement) {
            container.nativeElement.scroll({
                top: container.nativeElement.scrollHeight,
                behavior: 'smooth',
            });
        }
    }
}
