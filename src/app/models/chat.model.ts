import { SenderType } from '../enums/sender-type.enum';
import { MessageStatusType } from '../enums/message-status-type.enum';

export interface ChatMessage {
    id: string;
    text: string;
    sender: SenderType;
    status: MessageStatusType;
    time: Date;
}

export type ChatMessages = ChatMessage[];

export interface IUnsubscribable {
    unsubscribeAll(): void;
}
