// Se mide al cargar el módulo, antes de que el polyfill (si hace falta) añada
// la propiedad.
export const hasNativePopover = 'popover' in HTMLElement.prototype;

/**
 * Menú de opciones (popover) y confirmaciones (dialog): sincroniza el estado de Alpine con el de los elementos nativos.
 * Se mezcla en `listApp` con `compose()`; `this` es el componente.
 * @returns {object}
 */
export function overlaysMixin() {
    return {
        // El popover también se cierra solo (Escape, clic fuera) sin que Alpine
        // se entere, y el estado de Alpine debe poder abrirlo y cerrarlo. No
        // hay bucle porque cada sentido compara con el estado real del
        // popover antes de actuar.
        initMenuSync() {
            const menu = this.$el.querySelector('#list-menu');

            // Al abrir se acota el alto al lado con más espacio (el que elige
            // el ancla, o el de debajo sin ella): el scroll interno mantiene
            // alcanzables todos los ítems en un viewport corto. Sin Anchor
            // Positioning el panel nativo (capa superior) se coloca contra el
            // viewport, así que además se calcula su posición, debajo del
            // botón y alineado a su borde derecho.
            const anchored = CSS.supports('anchor-name: --a');
            menu.addEventListener('beforetoggle', (event) => {
                if (event.newState !== 'open') return;
                const rect = this.$refs.menuButton.getBoundingClientRect();
                const gap = 4;
                const below = window.innerHeight - rect.bottom - gap * 2;
                const above = rect.top - gap * 2;
                const room = anchored ? Math.max(below, above) : below;
                menu.style.setProperty('--menu-max', `${Math.max(room, 120)}px`);
                if (hasNativePopover && !anchored) {
                    menu.style.setProperty('--menu-margin', '0');
                    menu.style.setProperty('--menu-top', `${rect.bottom + window.scrollY + gap}px`);
                    menu.style.setProperty('--menu-right', `${document.documentElement.clientWidth - rect.right}px`);
                }
            });

            menu.addEventListener('toggle', () => {
                const open = menu.matches(':popover-open');
                this.menuOpen = open;
                // Devuelve el foco al botón solo si quedó dentro del panel o en
                // ningún sitio; nunca se lo quita a otro control.
                if (!open && (menu.contains(document.activeElement) || document.activeElement === document.body)) {
                    this.$refs.menuButton.focus();
                }
            });

            this.$watch('menuOpen', (open) => {
                if (open === menu.matches(':popover-open')) return;
                if (open) {
                    menu.showPopover();
                } else {
                    menu.hidePopover();
                }
            });
        },

        // Mismo patrón que el menú: Escape cierra el diálogo sin que Alpine se
        // entere, y el estado de Alpine puede abrirlo y cerrarlo. El
        // navegador devuelve el foco al invocador al cerrar.
        initDeleteDialogSync() {
            const dialog = this.$refs.confirmDelete;

            dialog.addEventListener('close', () => {
                this.confirmingDelete = false;
            });

            this.$watch('confirmingDelete', (open) => {
                if (open) {
                    this.confirmingPurge = false;
                    this.error = '';
                }
                if (open === dialog.open) return;
                if (open) {
                    dialog.showModal();
                } else {
                    dialog.close();
                }
            });
        },

        // Igual que el de eliminar. El diálogo solo existe si la lista cargó con
        // ítems comprados (igual que su botón).
        initPurgeDialogSync() {
            const dialog = this.$refs.confirmPurge;
            if (!dialog) return;

            dialog.addEventListener('close', () => {
                this.confirmingPurge = false;
            });

            this.$watch('confirmingPurge', (open) => {
                if (open) {
                    this.confirmingDelete = false;
                    this.error = '';
                }
                if (open === dialog.open) return;
                if (open) {
                    dialog.showModal();
                } else {
                    dialog.close();
                }
            });
        },

        // El clic fuera cierra el popover en `pointerup`, antes del `click`
        // del propio botón: se lee el estado en `pointerdown` para que pulsar
        // el botón con el menú abierto lo cierre y no lo reabra.
        menuPointerDown() {
            this.menuWasOpen = this.$refs.menu.matches(':popover-open');
        },

        toggleMenu() {
            const menu = this.$refs.menu;
            const wasOpen = this.menuWasOpen ?? menu.matches(':popover-open');
            this.menuWasOpen = null;
            if (wasOpen) {
                menu.hidePopover();
            } else {
                menu.showPopover();
            }
        },
    };
}
