import { nameKey } from './items.js';

const MIN_SUGGEST_CHARS = 2;
const MAX_SUGGESTIONS = 5;

/**
 * Sugerencias del nombre al añadir un ítem.
 * Se mezcla en `listApp` con `compose()`; `this` es el componente.
 * @returns {object}
 */
export function suggestionsMixin() {
    return {
        // Names the list already holds that contain what is being typed.
        // Purchased items count (a thing bought last week is what gets added
        // again), deleted ones are gone from `items`. One entry per name, from
        // the newest item, and never the text already typed in full.
        get suggestions() {
            const typed = nameKey(this.newName);

            if (typed.length < MIN_SUGGEST_CHARS) {
                return [];
            }

            const byKey = new Map();

            for (const item of this.items) {
                const key = nameKey(item.name);
                const known = byKey.get(key);

                if (key.includes(typed) && key !== typed && (!known || item.id > known.id)) {
                    byKey.set(key, item);
                }
            }

            return [...byKey.entries()]
                .sort(([a], [b]) => (b.startsWith(typed) - a.startsWith(typed)) || a.localeCompare(b, 'es'))
                .slice(0, MAX_SUGGESTIONS)
                .map(([, item]) => item.name);
        },

        get showSuggestions() {
            return this.suggestionsOpen && this.suggestions.length > 0;
        },

        get activeSuggestionId() {
            return this.showSuggestions && this.activeSuggestion >= 0 ? `suggestion-${this.activeSuggestion}` : null;
        },

        openSuggestions() {
            this.suggestionsOpen = true;
            this.activeSuggestion = -1;
        },

        closeSuggestions() {
            this.suggestionsOpen = false;
            this.activeSuggestion = -1;
        },

        moveSuggestion(step) {
            if (!this.showSuggestions) {
                this.openSuggestions();

                return;
            }

            // -1 is "none highlighted": the arrows cycle through it, so the
            // typed text can always be reached again.
            const next = this.activeSuggestion + step;
            this.activeSuggestion = next >= this.suggestions.length ? -1 : (next < -1 ? this.suggestions.length - 1 : next);
        },

        // Enter only picks when a row is highlighted; otherwise the form
        // submits what was typed.
        pickActiveSuggestion(event) {
            if (this.showSuggestions && this.activeSuggestion >= 0) {
                event.preventDefault();
                this.pickSuggestion(this.suggestions[this.activeSuggestion]);
            }
        },

        // Only the name travels: quantity and price of the old item are not
        // copied, they belong to that purchase.
        pickSuggestion(name) {
            this.newName = name;
            this.closeSuggestions();
            this.$refs.newItem.focus();
        },
    };
}
