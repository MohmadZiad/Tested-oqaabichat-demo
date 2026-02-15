export interface PollMessagesResponseDTO {
    message?: string;
    messages: PollMessagesResponseMessage[];
}

export interface PollMessagesResponseMessage {
    text: string;
    from: string;
    messageId: string;
}
