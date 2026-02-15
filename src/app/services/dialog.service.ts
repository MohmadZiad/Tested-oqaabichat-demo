import { Injectable, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { SessionFeedbackDialogComponent } from '../components/session-feedback-dialog/session-feedback-dialog.component';
import { Subscription, timer } from 'rxjs';
import { IUnsubscribable } from '../models/chat.model';
import { SESSION_FEEDBACK_DIALOG_TIMER } from '../constants/time.constants';
import { MessageFeedbackDialogComponent } from '../components/message-feedback-dialog/message-feedback-dialog.component';
import { MessageReportDialogComponent } from '../components/message-report-dialog/message-report-dialog.component';

@Injectable({
    providedIn: 'root',
})
export class DialogService implements IUnsubscribable {
    private isSessionFeedbackDialogReady = signal<boolean>(false);
    private sessionFeedbackTimerSubscription: Subscription | null = null;

    constructor(private dialog: MatDialog) {}

    shouldShowSessionFeedbackDialog(): boolean {
        return this.isSessionFeedbackDialogReady();
    }

    sessionFeedbackDialogCompleted() {
        this.isSessionFeedbackDialogReady.set(false);
        console.log('isSessionFeedbackDialogReady', this.isSessionFeedbackDialogReady()); // FIXME: remove console log after testing
    }

    setSessionFeedbackDialogTimer() {
        const source = timer(SESSION_FEEDBACK_DIALOG_TIMER);
        this.sessionFeedbackTimerSubscription = source.subscribe((_val) => {
            this.isSessionFeedbackDialogReady.set(true);
            console.log('isSessionFeedbackDialogReady', this.isSessionFeedbackDialogReady()); // FIXME: remove console log after testing
        });
    }

    openSessionFeedbackDialog() {
        return this.dialog.open(SessionFeedbackDialogComponent, {
            width: '500px',
        });
    }

    openMessageFeedbackDialog() {
        return this.dialog.open(MessageFeedbackDialogComponent, {
            width: '500px',
        });
    }

    openMessageReportDialog() {
        return this.dialog.open(MessageReportDialogComponent, {
            width: '500px',
        });
    }

    unsubscribeAll(): void {
        if (this.sessionFeedbackTimerSubscription) {
            this.sessionFeedbackTimerSubscription.unsubscribe();
        }
    }
}
