import { Component, input, OnInit, OnDestroy, signal } from '@angular/core';

@Component({
  selector: 'app-typing-indicator',
  imports: [],
  templateUrl: './typing-indicator.component.html',
  styleUrl: './typing-indicator.component.css'
})
export class TypingIndicatorComponent implements OnInit, OnDestroy {
    /** 'ar' for Arabic hints, 'en' for English */
    lang = input<'ar' | 'en'>('ar');

    private readonly AR_HINTS = [
        'جارٍ التفكير…',
        'لحظة من فضلك…',
        'جارٍ تجهيز الإجابة…',
    ];

    private readonly EN_HINTS = [
        'Thinking…',
        'Just a moment…',
        'Preparing your answer…',
    ];

    displayText = signal<string>('');
    private intervalId: ReturnType<typeof setInterval> | null = null;
    private hintIndex = 0;

    ngOnInit(): void {
        const hints = this.lang() === 'en' ? this.EN_HINTS : this.AR_HINTS;
        this.displayText.set(hints[0]);
        this.hintIndex = 0;

        this.intervalId = setInterval(() => {
            this.hintIndex = (this.hintIndex + 1) % hints.length;
            this.displayText.set(hints[this.hintIndex]);
        }, 3000);
    }

    ngOnDestroy(): void {
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }
    }
}
