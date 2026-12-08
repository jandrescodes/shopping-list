/** Cabeceras de toda petición a la API: se envía y se espera JSON. */
export const JSON_HEADERS = { 'Content-Type': 'application/json', Accept: 'application/json' };

// Las escrituras exigen conexión y nunca se encolan, así que el texto no
// puede prometer un reintento.
export const OFFLINE_MESSAGE = 'Sin conexión. La acción no se guardó; inténtalo otra vez cuando vuelvas a tener red.';

/**
 * Texto del 429 de escritura.
 * @param {number} seconds Segundos de `Retry-After`; 0 si el servidor no lo envía.
 * @returns {string}
 */
export const throttledMessage = (seconds) => seconds > 0
    ? `Demasiadas acciones seguidas. Espera ${seconds} s e inténtalo de nuevo.`
    : 'Demasiadas acciones seguidas. Espera un momento e inténtalo de nuevo.';
