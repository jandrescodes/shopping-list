/**
 * Une las partes de un componente de Alpine conservando los getters.
 * `{ ...a, ...b }` evalúa cada getter en el momento de copiar y lo deja como
 * valor fijo, y Alpine perdería la reactividad de las propiedades calculadas.
 * @param {...object} parts Fragmentos del componente.
 * @returns {object}
 */
export function compose(...parts) {
    const component = {};

    for (const part of parts) {
        Object.defineProperties(component, Object.getOwnPropertyDescriptors(part));
    }

    return component;
}
