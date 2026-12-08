/**
 * Clave de comparación de nombres: sin mayúsculas ni tildes, para que «Café»
 * y «cafe» cuenten como el mismo nombre.
 * @param {string|null|undefined} text
 * @returns {string}
 */
export function nameKey(text) {
    return (text ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

/** Mismo hueco que deja el servidor entre posiciones. */
export const POSITION_STEP = 1024;

/**
 * Orden de lectura del servidor: pendientes primero y compradas después; en
 * cada grupo por posición manual, con `id` como desempate.
 * @param {{id: number, position: number, is_purchased: boolean}[]} items
 * @returns {object[]} Copia ordenada; no muta la entrada.
 */
export function orderItems(items) {
    return [...items].sort((a, b) => {
        if (a.is_purchased !== b.is_purchased) {
            return a.is_purchased ? 1 : -1;
        }

        return a.position - b.position || a.id - b.id;
    });
}

/**
 * Vacío (o solo separadores) significa «sin precio»; lo demás cambia la coma
 * por el punto que espera la columna. La validez la decide el servidor (el
 * Form Request es la frontera de confianza): esto es solo cortesía, y un valor
 * malo viaja igual y vuelve con el mensaje real de validación.
 * @param {string|null|undefined} value
 * @returns {string|null}
 */
export function normalizePriceInput(value) {
    const trimmed = (value ?? '').trim();

    if (!trimmed || /^[.,]+$/.test(trimmed)) {
        return null;
    }

    return trimmed.replace(/,/g, '.');
}

// Los importes se leen igual con cualquier locale del navegador: coma decimal
// y dos decimales, el formato que usa toda la app.
export const AMOUNT_FORMAT = new Intl.NumberFormat('es', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});

/**
 * Céntimos enteros, porque 0.1 + 0.2 !== 0.3 en IEEE-754: sumar enteros deja
 * el redondeo en una sola división al final. Un precio ausente no suma.
 * @param {string|number|null|undefined} value
 * @returns {number}
 */
export function toCents(value) {
    if (value === null || value === undefined || value === '') {
        return 0;
    }

    const amount = Number.parseFloat(value);

    return Number.isFinite(amount) ? Math.round(amount * 100) : 0;
}

/**
 * Añade el estado de edición local a un ítem de la API.
 * @param {object} item Ítem tal como lo devuelve el servidor.
 * @returns {object}
 */
export function normalize(item) {
    return {
        ...item,
        editing: false,
        draftName: item.name,
        draftQuantity: item.quantity ?? '',
        editingPrice: false,
        draftPrice: item.price ?? '',
    };
}
