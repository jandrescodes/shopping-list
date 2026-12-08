// Memoria del cliente. `myShoppingLists` la comparte la home: lista de
// { slug, name } con la última abierta primero y tope en MAX_LISTS.
// `myShoppingListAuthor` es el nombre que se propone al crear ítems. Todo
// acceso va protegido: el almacenamiento puede estar desactivado o lleno.
const MY_LISTS_KEY = 'myShoppingLists';
const AUTHOR_KEY = 'myShoppingListAuthor';
export const MAX_LISTS = 20;

/**
 * Descarta entradas manipuladas o de otra versión: el `slug` acaba en una URL.
 * @param {unknown} entry
 * @returns {boolean}
 */
function isValidEntry(entry) {
    return (
        entry !== null &&
        typeof entry === 'object' &&
        typeof entry.slug === 'string' &&
        /^[A-Za-z0-9_-]+$/.test(entry.slug) &&
        typeof entry.name === 'string'
    );
}

/** @returns {{slug: string, name: string}[]} Listas recordadas, solo las válidas. */
export function readMyLists() {
    try {
        const parsed = JSON.parse(localStorage.getItem(MY_LISTS_KEY));

        return Array.isArray(parsed) ? parsed.filter(isValidEntry) : [];
    } catch (e) {
        return [];
    }
}

/** @param {{slug: string, name: string}[]} entries */
export function writeMyLists(entries) {
    try {
        localStorage.setItem(MY_LISTS_KEY, JSON.stringify(entries));
    } catch (e) {
        // sin almacenamiento: el enlace al directorio es una comodidad, no lo esencial
    }
}

/** @returns {string} Último autor usado, o cadena vacía. */
export function readAuthor() {
    try {
        return localStorage.getItem(AUTHOR_KEY) || '';
    } catch (e) {
        return '';
    }
}

/** @param {string} name */
export function writeAuthor(name) {
    try {
        localStorage.setItem(AUTHOR_KEY, name);
    } catch (e) {
        // se ignora: volver a proponer el nombre es solo una comodidad
    }
}
