import QRCode from 'qrcode';
import { orderItems } from './items.js';

/**
 * Compartir la lista: enlace, código QR y exportación como texto.
 * Se mezcla en `listApp` con `compose()`; `this` es el componente.
 * @returns {object}
 */
export function shareMixin() {
    return {
        // Native share sheet on mobile; on a browser without it, copy to the
        // clipboard; with neither, show the URL to copy by hand. All
        // client-side — no API call, works offline.
        async shareList() {
            const url = window.location.href;
            clearTimeout(this.shareNoticeTimer);
            this.shareNotice = '';
            this.shareUrl = '';

            if (navigator.share) {
                try {
                    await navigator.share({ title: this.listName, url });
                } catch (e) {
                    // cancelled sheet (AbortError) or a share that fell through:
                    // nothing useful to tell the user
                }

                return;
            }

            try {
                await navigator.clipboard.writeText(url);
                this.shareNotice = 'Enlace copiado. Pégalo donde quieras compartirlo.';
                // Auto-dismiss: an unclosed "copied" confirmation would otherwise sit on
                // screen through later, unrelated actions and push the list down.
                this.shareNoticeTimer = setTimeout(() => { this.shareNotice = ''; }, 5000);
            } catch (e) {
                this.shareUrl = url; // last resort: let them select and copy it
            }
        },

        // QR of the list's absolute URL, generated in the client with the
        // `qrcode` library (browser build) on a <canvas> — no API call, works
        // offline. Shown so another phone can scan it instead of typing the
        // slug. Same client-side boundary as shareList().
        renderQr() {
            const canvas = this.$refs.qrCanvas;

            if (!canvas) {
                return;
            }

            const url = `${window.location.origin}/l/${this.slug}`;

            canvas.dataset.qrEncoded = url;
            // How many times the code has been drawn; lets an e2e test tell a
            // regeneration from a code that was simply already on screen (the
            // pixels are identical when only the name changed).
            canvas.dataset.qrRenders = String((Number(canvas.dataset.qrRenders) || 0) + 1);

            QRCode.toCanvas(canvas, url, {
                errorCorrectionLevel: 'M',
                margin: 4,
                scale: 6,
            }).catch(() => {
                // URL too long to encode: leave the container empty rather than
                // show a broken code
            });
        },

        toggleQr() {
            this.qrOpen = !this.qrOpen;

            if (this.qrOpen) {
                this.$nextTick(() => this.renderQr());
            }
        },

        // Plain-text copy of the list, in the order the view shows it. Prices
        // go bare (the symbol only rides on the total) and use the same
        // formatter as the screen so both always agree.
        exportText() {
            const oneLine = (value) => String(value).replace(/\s*[\r\n]+\s*/g, ' ');
            const lines = [oneLine(this.listName)];

            for (const item of orderItems(this.items)) {
                let line = `- [${item.is_purchased ? 'x' : ' '}] ${oneLine(item.name)}`;
                if (item.quantity != null && item.quantity !== '') {
                    line += ` (${oneLine(item.quantity)})`;
                }
                if (item.price != null) {
                    line += ` — ${this.formatPrice(item.price)}`;
                }
                lines.push(line);
            }

            if (this.hasPendingPrice) {
                lines.push(`Total pendiente: ${this.currency} ${this.formattedPendingTotal}`);
            }

            return lines.join('\n');
        },

        // Clipboard first; when the browser refuses (or has none), show the
        // text in a readonly field, already selected, to copy by hand.
        async copyAsText() {
            const text = this.exportText();
            clearTimeout(this.exportNoticeTimer);
            this.exportNotice = '';
            this.exportFallback = '';

            try {
                await navigator.clipboard.writeText(text);
                this.exportNotice = 'Lista copiada. Pégala donde quieras compartirla.';
                this.exportNoticeTimer = setTimeout(() => { this.exportNotice = ''; }, 5000);
            } catch (e) {
                this.exportFallback = text;
                this.$nextTick(() => this.$refs.exportFallback?.select());
            }
        },
    };
}
