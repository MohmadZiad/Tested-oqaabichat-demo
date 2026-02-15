import * as CryptoJS from 'crypto-js';

export function generateUUID(): string {
    const raw = CryptoJS.lib.WordArray.random(16).toString();
    return [
        raw.substring(0, 8),
        raw.substring(8, 12),
        raw.substring(12, 16),
        raw.substring(16, 20),
        raw.substring(20, 32),
    ].join('-');
}
