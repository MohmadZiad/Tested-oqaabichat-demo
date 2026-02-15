import { Component, input, inject, computed } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { ChatMessage } from '../../models/chat.model';
import { MessageStatusType } from '../../enums/message-status-type.enum';
import { SenderType } from '../../enums/sender-type.enum';
import { TypingIndicatorComponent } from '../typing-indicator/typing-indicator.component';
import { ChatService } from '../../services/chat.service';

@Component({
    selector: 'app-message',
    standalone: true,
    imports: [TypingIndicatorComponent],
    templateUrl: './message.component.html',
    styleUrl: './message.component.css',
})
export class MessageComponent {
    message = input.required<ChatMessage>();
    protected readonly MessageStatusType = MessageStatusType;
    protected readonly SenderType = SenderType;

    private sanitizer = inject(DomSanitizer);
    protected chatService = inject(ChatService);

    textDirection = computed(() => this.detectTextDirection(this.message().text));
    formattedText = computed(() => this.getFormattedText(this.message().text, false));
    streamingText = computed(() => this.getFormattedText(this.message().text, true));

    detectTextDirection(text: string): 'ltr' | 'rtl' {
        if (!text) return 'rtl';
        const arabicRegex = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
        const latinRegex = /[A-Za-z]/;
        for (const char of text) {
            if (arabicRegex.test(char)) return 'rtl';
            if (latinRegex.test(char)) return 'ltr';
        }
        return 'rtl';
    }

    onRetry(): void {
        this.chatService.retryLast();
    }

    onContentClick(event: Event): void {
        const link = (event.target as HTMLElement).closest('a.chat-img-link');
        if (!(link instanceof HTMLAnchorElement)) return;

        event.preventDefault();
        const url = link.getAttribute('href');
        if (url) this.chatService.openImageModal(url);
    }

    getFormattedText(text: string, skipImages = false): SafeHtml {
        if (!text) return '';

        const escapeHtml = (s: string) =>
            s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

        const isArabic = (s: string) => /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(s);
        const isLatin = (s: string) => /[A-Za-z]/.test(s);

        const firstScript = (s: string): 'ar' | 'lat' | 'none' => {
            for (const ch of s) {
                if (/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(ch)) return 'ar';
                if (/[A-Za-z]/.test(ch)) return 'lat';
            }
            return 'none';
        };

        const isWholeLatin = firstScript(text) === 'lat';

        const safeUrl = (url: string) => (/^https?:\/\//i.test(url) ? url : '');

        const isImageUrl = (url: string): boolean => {
            try {
                const pathname = new URL(url).pathname.toLowerCase();
                return /\.(jpg|jpeg|png|gif|webp|svg|bmp)(\?.*)?$/.test(pathname);
            } catch {
                return false;
            }
        };

        const buildImg = (href: string, alt: string) => {
            if (skipImages) {
                return `<div class="chat-img-wrapper chat-img-skeleton"><div class="skeleton-shimmer"></div></div>`;
            }
            const safeAlt = escapeHtml(alt || 'صورة');
            return `<div class="chat-img-wrapper">`
                + `<a href="${href}" class="chat-img-link" title="تكبير الصورة">`
                + `<img src="${href}" alt="${safeAlt}" class="chat-inline-img" />`
                + `</a></div>`;
        };

        const wrapLabel = (label: string) => {
            const clean = escapeHtml(label);
            if (!isArabic(label) && isLatin(label)) return `<span class="ltr">${clean}</span>`;
            return clean;
        };

        const formatInline = (s: string) => {
            const store: Record<string, string> = {};
            let i = 0;

            const token = (html: string) => {
                const k = `@@L${i++}@@`;
                store[k] = html;
                return k;
            };

            const labelForUrl = (u: string) => {
                try {
                    const host = new URL(u).hostname.replace(/^www\./, '');
                    if (/facebook\.com$/i.test(host)) return 'Facebook';
                    if (/instagram\.com$/i.test(host)) return 'Instagram';
                    if (/twitter\.com$/i.test(host) || /x\.com$/i.test(host)) return 'X';
                    if (/youtube\.com$/i.test(host) || /youtu\.be$/i.test(host)) return 'YouTube';
                    return host || 'الرابط';
                } catch {
                    return 'الرابط';
                }
            };

            let work = s;

            // Handle ![alt](url) markdown images first
            work = work.replace(/!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/g, (_m, alt, url) => {
                const href = safeUrl(url);
                if (!href) return escapeHtml(alt || '');
                return token(buildImg(href, alt));
            });

            work = work.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_m, label, url) => {
                const href = safeUrl(url);
                if (!href) return wrapLabel(label);
                if (isImageUrl(href)) {
                    return token(buildImg(href, label));
                }
                return token(
                    `<a href="${href}" target="_blank" rel="noopener noreferrer">${wrapLabel(label)}</a>`
                );
            });

            work = work.replace(/https?:\/\/[^\s<>"'\)\]]+/g, (url) => {
                const href = safeUrl(url);
                if (!href) return url;
                if (isImageUrl(href)) {
                    return token(buildImg(href, 'image'));
                }
                return token(
                    `<a href="${href}" target="_blank" rel="noopener noreferrer">${wrapLabel(labelForUrl(href))}</a>`
                );
            });

            work = escapeHtml(work);
            work = work.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

            for (const k of Object.keys(store)) {
                work = work.split(k).join(store[k]);
            }

            return work;
        };

        // Handle both actual newlines and literal \n sequences from API
        const normalizedText = text
            .replace(/\\n/g, '\n')  // Convert literal \n to actual newlines
            .replace(/\r\n/g, '\n');
        const lines = normalizedText.split('\n');
        let html = '';
        let inUl = false;
        let inOl = false;

        const closeLists = () => {
            if (inUl) {
                html += '</ul>';
                inUl = false;
            }
            if (inOl) {
                html += '</ol>';
                inOl = false;
            }
        };

        const blockClass = (line: string) => (!isArabic(line) && isLatin(line) ? ' class="ltr-block"' : '');

        for (const raw of lines) {
            const line = raw.trim();

            if (!line) {
                closeLists();
                html += '<br/>';
                continue;
            }

            const h3 = /^###\s+(.*)$/.exec(line);
            const h2 = /^##\s+(.*)$/.exec(line);
            const h1 = /^#\s+(.*)$/.exec(line);

            if (h3) {
                closeLists();
                html += `<h3${blockClass(h3[1])}>${formatInline(h3[1])}</h3>`;
                continue;
            }

            if (h2) {
                closeLists();
                html += `<h2${blockClass(h2[1])}>${formatInline(h2[1])}</h2>`;
                continue;
            }

            if (h1) {
                closeLists();
                html += `<h1${blockClass(h1[1])}>${formatInline(h1[1])}</h1>`;
                continue;
            }

            const ulMatch = /^[-•]\s+(.*)$/.exec(line);
            if (ulMatch) {
                if (!inUl) {
                    closeLists();
                    html += '<ul>';
                    inUl = true;
                }
                html += `<li${blockClass(ulMatch[1])}>${formatInline(ulMatch[1])}</li>`;
                continue;
            }

            const olMatch = /^(\d+)[\.\)]\s+(.*)$/.exec(line);
            if (olMatch) {
                if (!inOl) {
                    closeLists();
                    html += '<ol>';
                    inOl = true;
                }
                html += `<li${blockClass(olMatch[2])}>${formatInline(olMatch[2])}</li>`;
                continue;
            }

            closeLists();
            html += `<p${blockClass(line)}>${formatInline(line)}</p>`;
        }

        closeLists();

        const finalHtml = isWholeLatin ? `<div class="pure-ltr" dir="ltr">${html}</div>` : html;
        return this.sanitizer.bypassSecurityTrustHtml(finalHtml);
    }
}
