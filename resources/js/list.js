import Alpine from 'alpinejs';
import sort from '@alpinejs/sort';
import { throttledListsMessage } from './throttle.js';
import { compose } from './list/compose.js';
import { JSON_HEADERS, OFFLINE_MESSAGE, throttledMessage } from './list/messages.js';
import { MAX_LISTS, readMyLists, writeMyLists, readAuthor, writeAuthor } from './list/storage.js';
import { orderItems, normalizePriceInput, AMOUNT_FORMAT, toCents, normalize } from './list/items.js';
import { hasNativePopover, overlaysMixin } from './list/overlays.js';
import { shareMixin } from './list/share.js';
import { pollingMixin } from './list/polling.js';
import { suggestionsMixin } from './list/suggestions.js';
import { orderingMixin } from './list/ordering.js';

// Lógica de la vista de lista (componente de Alpine). Todo contenido del
// usuario se pinta con x-text (nunca x-html); añadir, editar, marcar y borrar
// esperan la respuesta de la API antes de tocar la vista (sin UI optimista) y
// cada edición envía solo los campos que cambian. Los fragmentos por tema
// viven en `list/` y se unen al final del objeto con `compose()`.

document.addEventListener('alpine:init', () => {
    Alpine.data('listApp', () => compose({
        slug: '',
        version: 0,
        listName: '',
        currency: '',
        items: [],
        ready: false,
        moveAnnouncement: '',
        newName: '',
        suggestionsOpen: false,
        activeSuggestion: -1,
        moveTimers: {},
        moveQueue: [],
        movingIds: new Set(),
        draining: false,
        error: '',
        editingName: false,
        editingCurrency: false,
        editingBudget: false,
        budget: null,
        confirmingDelete: false,
        deleting: false,
        purging: false,
        menuOpen: false,
        menuWasOpen: null,
        confirmingPurge: false,
        author: '',
        inMyLists: true,
        shareNotice: '',
        shareUrl: '',
        pollTimer: null,
        pollStopped: false,
        offline: false,
        pendingUndo: null,
        undoTimer: null,
        resetUndo: null,
        shareNoticeTimer: null,
        exportNotice: '',
        exportFallback: '',
        exportNoticeTimer: null,
        qrOpen: false,

        init() {
            this.slug = this.$el.dataset.slug;
            this.version = Number(this.$el.dataset.version) || 0;
            this.listName = (this.$el.querySelector('h1')?.textContent || '').trim();
            this.currency = (this.$el.querySelector('#currency-chip')?.textContent || 'Bs').trim();
            this.author = readAuthor();
            this.offline = navigator.onLine === false;
            window.addEventListener('online', () => this.goOnline());
            window.addEventListener('offline', () => { this.offline = true; });
            this.initMenuSync();
            this.initDeleteDialogSync();
            this.initPurgeDialogSync();
            this.load();
        },

        // Message for a failed write: keep the server's own error, but name a
        // dropped connection for what it is (a fetch network failure has no
        // .status). Writes are never queued.
        writeError(e, fallback) {
            if (e && e.status === 429) {
                return throttledMessage(e.retryAfter);
            }

            return e && e.status ? fallback : OFFLINE_MESSAGE;
        },

        // Record this list in the local directory, newest first, name kept
        // in sync with whatever the server last returned, capped at 20.
        rememberList() {
            const entries = readMyLists().filter((entry) => entry.slug !== this.slug);
            entries.unshift({ slug: this.slug, name: this.listName });
            writeMyLists(entries.slice(0, MAX_LISTS));
            this.inMyLists = true;
        },

        forgetList() {
            writeMyLists(readMyLists().filter((entry) => entry.slug !== this.slug));
            this.inMyLists = false;
        },

        // Quitar a petición del usuario: la lista sigue existiendo, así que
        // se vuelve al home en vez de dejarlo en una vista que ya no recuerda.
        leaveList() {
            this.forgetList();
            window.location.assign('/');
        },

        saveAuthor() {
            writeAuthor(this.author.trim());
        },

        // A failed offline write already says "Sin conexión" in the error
        // banner; showing the amber one too would stack two near-identical
        // notices, so it only appears while the error is something else.
        get showOfflineNotice() {
            return this.offline && this.error !== OFFLINE_MESSAGE;
        },

        get hasPurchased() {
            return this.items.some((item) => item.is_purchased);
        },

        get deleteDetail() {
            const count = this.items.length;
            if (count === 0) return 'Se borrará la lista vacía. No se puede deshacer.';
            if (count === 1) return 'Se borrará su único ítem. No se puede deshacer.';

            return `Se borrarán sus ${count} ítems. No se puede deshacer.`;
        },

        get purgeTitle() {
            const count = this.items.filter((item) => item.is_purchased).length;

            return count === 1 ? '¿Quitar 1 ítem comprado?' : `¿Quitar ${count} ítems comprados?`;
        },

        // The total is derived, never stored: it is recomputed from the items
        // already in memory, so it costs no round-trip and needs no version.
        // Purchased items drop out of it, and it disappears altogether while
        // no pending item carries a price (a total of 0,00 over an unpriced
        // list would look like an answer to a question nobody asked).
        get pendingTotalCents() {
            return this.items
                .filter((item) => !item.is_purchased)
                .reduce((total, item) => total + toCents(item.price), 0);
        },

        get hasPendingPrice() {
            return this.items.some((item) => !item.is_purchased && item.price != null);
        },

        get formattedPendingTotal() {
            return AMOUNT_FORMAT.format(this.pendingTotalCents / 100);
        },

        async request(path, options = {}) {
            const res = await fetch(path, { headers: JSON_HEADERS, ...options });

            if (!res.ok) {
                const error = new Error('request failed');
                error.status = res.status;
                error.retryAfter = Number.parseInt(res.headers.get('Retry-After'), 10) || 0;
                error.errors = (await res.json().catch(() => null))?.errors ?? null;
                throw error;
            }

            return res.status === 204 ? null : res.json();
        },

        // Authoritative initial load. The server-rendered list stays visible
        // until this resolves.
        async load() {
            try {
                const data = await this.request(`/api/lists/${this.slug}`);
                this.listName = data.name;
                this.currency = data.currency;
                this.budget = data.budget ?? null;
                this.version = data.version;
                this.items = orderItems(data.items.map(normalize));
                this.ready = true;
                this.error = '';
                this.rememberList(); // refreshes the stored name too
                this.startPolling();
            } catch (e) {
                if (e.status === 404) {
                    this.forgetList(); // drop a list the server no longer has
                    this.error = 'Esta lista ya no existe.';
                } else {
                    this.error = 'No se pudo cargar la lista.';
                }
            }
        },

        upsert(raw) {
            const item = normalize(raw);
            const index = this.items.findIndex((current) => current.id === item.id);

            if (index === -1) {
                this.items.push(item);
            } else {
                this.items.splice(index, 1, item);
            }

            this.items = orderItems(this.items);
        },

        async addItem(event) {
            const input = event.target.elements.name;
            const priceInput = event.target.elements.price;
            const quantityInput = event.target.elements.quantity;
            const name = input.value.trim();

            if (!name) {
                return;
            }

            const addedBy = this.author.trim();
            const price = normalizePriceInput(priceInput ? priceInput.value : '');
            const quantity = quantityInput ? quantityInput.value.trim() : '';
            const payload = addedBy ? { name, added_by: addedBy } : { name };

            // Absent stays absent: the field is omitted, never sent as null,
            // so an item without a price keeps having none.
            if (price !== null) {
                payload.price = price;
            }

            // Same for quantity: blank after trimming means "no quantity".
            if (quantity) {
                payload.quantity = quantity;
            }

            try {
                const item = await this.request(`/api/lists/${this.slug}/items`, {
                    method: 'POST',
                    body: JSON.stringify(payload),
                });
                this.upsert(item); // view only changes once the API has answered
                input.value = '';
                this.newName = '';
                this.closeSuggestions();

                if (priceInput) {
                    priceInput.value = '';
                }

                if (quantityInput) {
                    quantityInput.value = '';
                }

                this.error = '';

                if (addedBy) {
                    writeAuthor(addedBy); // remember "who is adding"
                }
            } catch (e) {
                this.error = e.status === 422
                    ? 'No se pudo agregar el ítem. Revisa el nombre, la cantidad, el precio o el límite de la lista.'
                    : this.writeError(e, 'No se pudo agregar el ítem.');
            }
        },

        async togglePurchased(item) {
            try {
                const updated = await this.request(`/api/lists/${this.slug}/items/${item.id}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ is_purchased: !item.is_purchased }),
                });
                this.upsert(updated);
                this.error = '';
            } catch (e) {
                this.error = this.writeError(e, 'No se pudo actualizar el ítem.');
            }
        },

        startEdit(item) {
            item.draftName = item.name;
            // `?? ''` — x-model on null would write the literal "null".
            item.draftQuantity = item.quantity ?? '';
            item.editing = true;
        },

        // Clicking from one edit field to its sibling must not close the row.
        commitEditOnFocusOut(event, item) {
            if (event.currentTarget.contains(event.relatedTarget)) {
                return;
            }

            // Some browsers report a null relatedTarget during a synchronous
            // focus transfer. Defer the decision until the new active element
            // is available, so moving between the two editors stays in place.
            setTimeout(() => {
                if (event.currentTarget.contains(document.activeElement)) {
                    return;
                }

                this.commitEdit(item);
            }, 0);
        },

        async commitEdit(item) {
            if (!item.editing) {
                return;
            }

            const name = item.draftName.trim();
            const quantity = (item.draftQuantity ?? '').trim();
            item.editing = false;

            const payload = {};

            // A blank name is never sent (the row keeps the one it has); a
            // blank quantity is — the server stores it as "no quantity".
            if (name && name !== item.name) {
                payload.name = name;
            }

            if (quantity !== (item.quantity ?? '')) {
                payload.quantity = quantity;
            }

            if (Object.keys(payload).length === 0) {
                return; // nothing changed: close the editor and write nothing
            }

            try {
                // Only the changed fields go in the payload.
                const updated = await this.request(`/api/lists/${this.slug}/items/${item.id}`, {
                    method: 'PATCH',
                    body: JSON.stringify(payload),
                });
                this.upsert(updated);
                this.error = '';
            } catch (e) {
                this.error = this.writeError(e, 'No se pudo guardar el cambio.');
            }
        },

        // --- Price: edited from its own chip (or from the "+" an item without
        // one offers), with its own flag, never through the name edit, so one
        // field ends up as one PATCH ---

        formatPrice(value) {
            const amount = Number(value);

            return Number.isFinite(amount) ? AMOUNT_FORMAT.format(amount) : '';
        },

        startEditPrice(item) {
            // Open the editor with the same comma form the row displays, so
            // tapping the chip never changes the number under the finger.
            item.draftPrice = item.price == null ? '' : String(item.price).replace('.', ',');
            item.editingPrice = true;
        },

        async commitEditPrice(item) {
            if (!item.editingPrice) {
                return;
            }

            const price = normalizePriceInput(item.draftPrice);
            item.editingPrice = false;

            if (price === null) {
                await this.clearPrice(item);

                return;
            }

            if (item.price != null && Number(price) === Number(item.price)) {
                return; // unchanged: no write (same idea as commitEdit)
            }

            await this.patchPrice(item, price, 'No se pudo guardar el precio.');
        },

        async clearPrice(item) {
            item.editingPrice = false;

            if (item.price == null) {
                return; // nothing to clear
            }

            // `null`, never `""`: an absent price is not a zero price.
            await this.patchPrice(item, null, 'No se pudo borrar el precio.');
        },

        // Commit when focus leaves the whole editor (input + "Borrar"), not the
        // input alone: moving on to "Borrar" must not send a value that is
        // about to be cleared anyway.
        commitPriceOnFocusOut(event, item) {
            if (event.currentTarget.contains(event.relatedTarget)) {
                return;
            }

            this.commitEditPrice(item);
        },

        async patchPrice(item, price, failure) {
            try {
                const updated = await this.request(`/api/lists/${this.slug}/items/${item.id}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ price }),
                });
                this.upsert(updated);
                this.error = '';
            } catch (e) {
                this.error = this.writeError(e, failure);
            }
        },

        async removeItem(item) {
            try {
                await this.request(`/api/lists/${this.slug}/items/${item.id}`, { method: 'DELETE' });

                // Whoever followed it in its own group; the other group's
                // order says nothing about where it sat in the sequence.
                const group = this.items.filter((current) => current.is_purchased === item.is_purchased);
                const next = group[group.indexOf(item) + 1];

                this.items = this.items.filter((current) => current.id !== item.id);
                this.error = '';
                this.offerUndo(item, next ? next.id : null);
            } catch (e) {
                this.error = this.writeError(e, 'No se pudo eliminar el ítem.');
            }
        },

        // Delete is the single riskiest tap in the list (sits next to the checkbox,
        // the most-repeated gesture) with no way back otherwise. The item
        // is already gone server-side by the time this runs (no optimistic UI,
        // no queued writes anywhere else in this app), so "undo" re-creates it
        // with the same content instead of rolling back the DELETE — a new id,
        // same name/quantity/added_by/purchased state/price. 5 s grace window.
        offerUndo(item, nextId = null) {
            clearTimeout(this.undoTimer);
            this.resetUndo = null;
            this.pendingUndo = {
                name: item.name,
                quantity: item.quantity,
                added_by: item.added_by,
                is_purchased: item.is_purchased,
                price: item.price,
                nextId,
            };
            this.undoTimer = setTimeout(() => { this.pendingUndo = null; }, 5000);
        },

        async undoRemove() {
            const snapshot = this.pendingUndo;

            if (!snapshot) {
                return;
            }

            clearTimeout(this.undoTimer);
            this.pendingUndo = null;

            const payload = { name: snapshot.name };

            if (snapshot.quantity) {
                payload.quantity = snapshot.quantity;
            }

            if (snapshot.added_by) {
                payload.added_by = snapshot.added_by;
            }

            // Present, not truthy: a price of 0 is still a price, and only an
            // absent one is left out.
            if (snapshot.price != null) {
                payload.price = snapshot.price;
            }

            // An id that no longer exists leaves the item last, which is the
            // server's answer to a neighbour it cannot find.
            if (snapshot.nextId) {
                payload.before_id = snapshot.nextId;
            }

            try {
                const created = await this.request(`/api/lists/${this.slug}/items`, {
                    method: 'POST',
                    body: JSON.stringify(payload),
                });

                if (snapshot.is_purchased) {
                    const updated = await this.request(`/api/lists/${this.slug}/items/${created.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ is_purchased: true }),
                    });
                    this.upsert(updated);
                } else {
                    this.upsert(created);
                }

                this.error = '';
            } catch (e) {
                this.error = this.writeError(e, 'No se pudo deshacer la eliminación.');
            }
        },

        async renameList(name) {
            const trimmed = name.trim();

            if (!trimmed || trimmed === this.listName) {
                this.editingName = false;

                return;
            }

            try {
                const data = await this.request(`/api/lists/${this.slug}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ name: trimmed }),
                });
                this.listName = data.name;
                this.version = data.version;
                this.editingName = false;
                this.error = '';
                this.rememberList(); // keep the stored name in sync
            } catch (e) {
                this.error = this.writeError(e, 'No se pudo renombrar la lista.');
            }
        },

        async renameCurrency(value) {
            const trimmed = value.trim();

            if (!trimmed || trimmed === this.currency) {
                this.editingCurrency = false;

                return;
            }

            try {
                const data = await this.request(`/api/lists/${this.slug}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ currency: trimmed }),
                });
                this.currency = data.currency;
                this.version = data.version;
                this.editingCurrency = false;
                this.error = '';
            } catch (e) {
                this.error = this.writeError(e, 'No se pudo cambiar la moneda.');
            }
        },

        // The budget never blocks anything: it only tells how far over the
        // pending total is. Equal to the cap is not over it, and a list with no
        // priced pending item has no total to compare.
        get excessCents() {
            if (this.budget === null || !this.hasPendingPrice) {
                return 0;
            }

            return Math.max(0, this.pendingTotalCents - toCents(this.budget));
        },

        get formattedExcess() {
            return AMOUNT_FORMAT.format(this.excessCents / 100);
        },

        get budgetLabel() {
            return this.budget === null ? 'Sin definir' : `${this.currency} ${AMOUNT_FORMAT.format(Number(this.budget))}`;
        },

        // Blank removes the budget; the server owns what counts as a valid
        // amount, and its message is the one shown.
        async saveBudget(value) {
            const trimmed = value.trim();

            if (trimmed === '' && this.budget === null) {
                this.editingBudget = false;

                return;
            }

            try {
                const data = await this.request(`/api/lists/${this.slug}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ budget: trimmed === '' ? null : trimmed }),
                });
                this.budget = data.budget ?? null;
                this.version = data.version;
                this.editingBudget = false;
                this.error = '';
            } catch (e) {
                this.error = e.status === 422 && e.errors?.budget
                    ? e.errors.budget[0]
                    : this.writeError(e, 'No se pudo guardar el presupuesto.');
            }
        },

        async deleteList() {
            if (this.deleting) return;
            this.deleting = true;
            try {
                await this.request(`/api/lists/${this.slug}`, { method: 'DELETE' });
                window.location.assign('/');
            } catch (e) {
                this.error = this.writeError(e, 'No se pudo eliminar la lista.');
                this.deleting = false;
            }
        },

        // Creating a list has its own hourly quota, so a 429 here speaks in
        // minutes like the home does, not in the seconds of item writes.
        async duplicateList() {
            try {
                const data = await this.request(`/api/lists/${this.slug}/duplicate`, { method: 'POST' });
                window.location.assign(`/l/${data.slug}`);
            } catch (e) {
                this.error = e && e.status === 429
                    ? throttledListsMessage(e.retryAfter)
                    : this.writeError(e, 'No se pudo duplicar la lista.');
            }
        },

        // One undo slot shared with item deletion: the newest notice replaces
        // the previous one, so "Deshacer" always means the last thing done.
        // The server answers with the ids it unmarked; those are what undo
        // would send back.
        async resetPurchased() {
            try {
                const data = await this.request(`/api/lists/${this.slug}/items/reset-purchased`, {
                    method: 'POST',
                });
                const reset = new Set(data.reset_ids);
                this.items.forEach((item) => {
                    if (reset.has(item.id)) {
                        item.is_purchased = false;
                    }
                });
                this.error = '';

                clearTimeout(this.undoTimer);
                this.pendingUndo = null;
                if (data.reset_ids.length > 0) {
                    this.resetUndo = { ids: data.reset_ids };
                    this.undoTimer = setTimeout(() => { this.resetUndo = null; }, 5000);
                }
            } catch (e) {
                this.error = this.writeError(e, 'No se pudo reiniciar las compras.');
            }
        },

        // Only the ids the server confirms come back as purchased: an item
        // another device deleted or re-marked meanwhile is left as it is, and
        // polling brings whatever else changed.
        async undoReset() {
            const snapshot = this.resetUndo;

            if (!snapshot) {
                return;
            }

            clearTimeout(this.undoTimer);
            this.resetUndo = null;

            try {
                const data = await this.request(`/api/lists/${this.slug}/items/restore-purchased`, {
                    method: 'POST',
                    body: JSON.stringify({ ids: snapshot.ids }),
                });
                const restored = new Set(data.restored_ids);
                this.items.forEach((item) => {
                    if (restored.has(item.id)) {
                        item.is_purchased = true;
                    }
                });
                this.error = '';
            } catch (e) {
                this.error = this.writeError(e, 'No se pudo deshacer el reinicio.');
            }
        },

        async purgePurchased() {
            if (this.purging) return;
            this.purging = true;
            try {
                const data = await this.request(`/api/lists/${this.slug}/items/purge-purchased`, {
                    method: 'POST',
                });
                const removed = new Set(data.deleted_ids);
                this.items = this.items.filter((item) => !removed.has(item.id));
                this.confirmingPurge = false;
                this.error = '';
            } catch (e) {
                this.error = this.writeError(e, 'No se pudo limpiar los comprados.');
            } finally {
                this.purging = false;
            }
        },
    }, overlaysMixin(), shareMixin(), pollingMixin(), suggestionsMixin(), orderingMixin()));
});

Alpine.plugin(sort);

window.Alpine = Alpine;

// Solo los navegadores sin `popover` descargan el chunk del polyfill. Alpine
// arranca cuando la promesa termina, porque sus handlers llaman a
// showPopover()/hidePopover(); si el chunk falla la app arranca igual (el menú
// queda cerrado en ese navegador antiguo).
const popoverPolyfillReady = hasNativePopover ? Promise.resolve() : import('@oddbird/popover-polyfill');

// Deferred so page-specific modules loaded after this one (e.g. home.js,
// rendered via @yield('scripts') at the bottom of layout.blade.php) get a
// chance to register their own Alpine.data() components on 'alpine:init'
// before Alpine.start() fires that event. Module scripts all finish running
// before 'DOMContentLoaded', so this still starts Alpine as soon as possible.
document.addEventListener('DOMContentLoaded', () => popoverPolyfillReady.catch(() => { }).then(() => Alpine.start()));
