import { OFFLINE_MESSAGE } from './messages.js';
import { orderItems, normalize } from './items.js';

/**
 * Sincronización con el servidor: sondeo, reconexión y delta por versión.
 * Se mezcla en `listApp` con `compose()`; `this` es el componente.
 * @returns {object}
 */
export function pollingMixin() {
    return {
        // Back online: the last known list stayed on screen; pull the real
        // state right away instead of waiting for the next poll tick.
        goOnline() {
            this.offline = false;

            if (this.error === OFFLINE_MESSAGE) {
                this.error = '';
            }

            if (!this.pollStopped) {
                clearTimeout(this.pollTimer);
                this.poll();
            }
        },

        // --- Cross-device sync by polling ---

        startPolling() {
            this.pollStopped = false;
            this.visibilityHandler = () => this.onVisibilityChange();
            document.addEventListener('visibilitychange', this.visibilityHandler);
            this.schedulePoll();
        },

        stopPolling() {
            this.pollStopped = true;
            clearTimeout(this.pollTimer);
            this.pollTimer = null;
            document.removeEventListener('visibilitychange', this.visibilityHandler);
        },

        schedulePoll() {
            if (this.pollStopped || document.hidden) {
                return;
            }

            // 3-4 s cadence; the jitter spreads out several open tabs.
            this.pollTimer = setTimeout(() => this.poll(), 3000 + Math.random() * 1000);
        },

        onVisibilityChange() {
            clearTimeout(this.pollTimer);
            this.pollTimer = null;

            // Hidden: stop. Visible again: sync right away, then resume.
            if (!document.hidden && !this.pollStopped) {
                this.poll();
            }
        },

        async poll() {
            this.pollTimer = null;

            if (document.hidden || this.pollStopped) {
                return;
            }

            await this.syncOnce();
            this.schedulePoll();
        },

        async syncOnce() {
            let data;

            try {
                data = await this.request(`/api/lists/${this.slug}/items?cursor=${this.version}`);
            } catch (e) {
                if (e.status === 404) {
                    // Deleted from another device; the server can't tell us
                    // that directly, the open client infers it.
                    this.stopPolling();
                    this.forgetList();
                    this.error = 'Esta lista ya no existe.';
                }

                return; // a network blip keeps the last known list visible
            }

            const removed = new Set(data.deleted_ids);
            const merged = this.items.filter((item) => !removed.has(item.id));

            data.items.forEach((raw) => {
                const incoming = normalize(raw);

                if (this.movingIds.has(incoming.id)) {
                    const local = merged.find((item) => item.id === incoming.id);

                    if (local) {
                        incoming.position = local.position;
                    }
                }
                const index = merged.findIndex((item) => item.id === incoming.id);

                if (index === -1) {
                    merged.push(incoming);

                    return;
                }

                // Don't stomp an inline edit the user is still typing. The
                // name/quantity edit and the price edit each carry their own
                // flag, so the merge has to preserve both (a price typed from
                // its chip is lost otherwise: the incoming row wins).
                const current = merged[index];
                const editing = current.editing;
                const editingPrice = current.editingPrice;

                merged.splice(index, 1, (editing || editingPrice)
                    ? {
                        ...incoming,
                        editing,
                        draftName: editing ? current.draftName : incoming.draftName,
                        draftQuantity: editing ? current.draftQuantity : incoming.draftQuantity,
                        editingPrice,
                        draftPrice: editingPrice ? current.draftPrice : incoming.draftPrice,
                    }
                    : incoming);
            });

            this.items = orderItems(merged);
            this.version = data.cursor;
            this.offline = false;

            // List metadata (name + currency) rides along on every sync. The
            // guard matters: a cached client talking to an older server that
            // has no `list` block would throw a TypeError here and kill the
            // poll forever.
            if (data.list) {
                const renamed = this.listName !== data.list.name;

                this.listName = data.list.name;
                this.currency = data.list.currency;
                this.budget = data.list.budget ?? null;

                // Refresh the stored name only while the list is still in "my
                // lists": re-running rememberList() on every tick would
                // resurrect an entry the user just removed.
                if (renamed && this.inMyLists) {
                    this.rememberList();
                }

                // An open QR keeps tracking the list it points at: redraw it
                // when the list changes underneath it. The slug is immutable,
                // so a rename redraws the same code — the redraw is the
                // guarantee that a visible QR is never stale.
                if (renamed && this.qrOpen) {
                    this.renderQr();
                }
            }

            if (this.error === OFFLINE_MESSAGE) {
                this.error = ''; // a clean sync means the connection is back
            }
        },
    };
}
