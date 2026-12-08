import { POSITION_STEP, orderItems, normalize } from './items.js';

const MOVE_DEBOUNCE_MS = 400;

/**
 * Reordenar ítems pendientes: movimiento local, cola con rebote y renumeración.
 * Se mezcla en `listApp` con `compose()`; `this` es el componente.
 * @returns {object}
 */
export function orderingMixin() {
    return {
        pendingIndex(item) {
            return this.items.filter((current) => !current.is_purchased).indexOf(item);
        },

        get pendingCount() {
            return this.items.filter((item) => !item.is_purchased).length;
        },

        // Drag-and-drop callback: `position` is the index among the rows, which
        // equals the index among the pending ones because pending rows come
        // first; a drop onto the purchased zone is clamped to the last pending
        // slot.
        onSort(id, position) {
            if (this.placeLocally(id, position)) {
                this.queueMove(id, 0);
            }
        },

        // Up/down buttons: each press moves one slot at once, but presses on
        // the same row travel as a single request with the final destination.
        moveItem(item, direction) {
            const pending = this.items.filter((current) => !current.is_purchased);
            const target = pending.indexOf(item) + direction;

            if (target < 0 || target >= pending.length || !this.placeLocally(item.id, target)) {
                return;
            }

            this.queueMove(item.id, MOVE_DEBOUNCE_MS);
            // Moving the node drops the focus in some browsers; at the end of
            // the list the button that just got disabled hands it to its twin.
            this.$nextTick(() => {
                const row = document.querySelector(`#client-item-list [data-item-id="${item.id}"]`);
                const button = row && (row.querySelector(`[data-move="${direction}"]:not(:disabled)`)
                    ?? row.querySelector('[data-move]:not(:disabled)'));

                button?.focus();
            });
        },

        // Applies the new order before the server answers: a row that snaps
        // back while the request is out would feel broken. Returns whether
        // anything moved.
        placeLocally(id, index) {
            const moving = this.items.find((item) => item.id === id);
            const pending = this.items.filter((item) => !item.is_purchased);

            if (!moving || moving.is_purchased) {
                return false;
            }

            const others = pending.filter((item) => item.id !== id);
            const slot = Math.max(0, Math.min(index, others.length));

            if (pending.indexOf(moving) === slot) {
                return false;
            }

            // Provisional position between the new neighbours, so a poll that
            // lands before the answer cannot sort the row back to its old place.
            const previous = others[slot - 1];
            const next = others[slot];

            if (previous && next) {
                moving.position = Math.floor((previous.position + next.position) / 2);
            } else if (next) {
                moving.position = next.position - POSITION_STEP;
            } else if (previous) {
                moving.position = previous.position + POSITION_STEP;
            }

            this.items = orderItems(this.items);
            this.moveAnnouncement = `${moving.name}: posición ${slot + 1} de ${pending.length}`;

            return true;
        },

        // One request per row and moment: a new press restarts the row's
        // timer, and the requests leave one at a time so they cannot arrive
        // out of order. While a row has a move waiting or in flight, polling
        // leaves its position alone.
        queueMove(id, delay) {
            this.movingIds.add(id);
            clearTimeout(this.moveTimers[id]);
            this.moveTimers[id] = setTimeout(() => {
                delete this.moveTimers[id];
                this.moveQueue.push(id);
                this.drainMoves();
            }, delay);
        },

        async drainMoves() {
            if (this.draining) {
                return;
            }

            this.draining = true;

            while (this.moveQueue.length > 0) {
                const id = this.moveQueue.shift();
                const pending = this.items.filter((item) => !item.is_purchased);
                const moving = pending.find((item) => item.id === id);

                if (!moving) {
                    this.movingIds.delete(id);

                    continue;
                }

                const next = pending[pending.indexOf(moving) + 1];

                try {
                    const updated = await this.request(`/api/lists/${this.slug}/items/${id}/position`, {
                        method: 'PATCH',
                        body: JSON.stringify({ before_id: next ? next.id : null }),
                    });
                    moving.position = updated.position;
                    this.error = '';

                    if (!(id in this.moveTimers)) {
                        this.movingIds.delete(id);
                    }
                } catch (e) {
                    this.abandonMoves();
                    await this.resync();

                    // An item gone elsewhere is not an error for whoever moved it.
                    if (e.status !== 404) {
                        this.error = this.writeError(e, 'No se pudo mover el ítem.');
                    }
                }
            }

            this.draining = false;

            if (this.movingIds.size === 0) {
                await this.syncOnce(); // brings the rows a renumbering shifted
            }
        },

        abandonMoves() {
            Object.values(this.moveTimers).forEach(clearTimeout);
            this.moveTimers = {};
            this.moveQueue = [];
            this.movingIds.clear();
        },

        // Back to the server's order after a failed move.
        async resync() {
            try {
                const data = await this.request(`/api/lists/${this.slug}`);
                this.version = data.version;
                this.items = orderItems(data.items.map(normalize));
            } catch (e) {
                // the next poll deals with a deleted list or a network blip
            }
        },
    };
}
