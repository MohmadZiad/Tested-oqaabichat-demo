interface SessionFeedbackDialogResult {
    rating: number;
    feedback: string;
}

interface MessageFeedbackDialogResult {
    feedbackText: string;
    feedbackReason: string;
}

interface MessageReportDialogResult {
    reportReason: string;
    reportDetails: string;
}
