# Spec 008 — Componentes Blade para las vistas

**Estado:** cumplida (1.7.1)

## Contexto y objetivo

Las vistas `home` y `list` repiten los mismos bloques de interfaz (avisos,
campos de texto, botones, ítems del menú, estados vacíos) con cadenas largas de
clases de Tailwind y de variantes `dark:`. Cada ajuste visual obliga a editar
varias copias a mano, y las copias ya divergen en detalles que nadie decidió.

Esta feature agrupa cada bloque repetido en una pieza de vista reutilizable y
la usa en todas sus apariciones. Es un refactor puro: no cambia lo que ve ni lo
que hace nadie. La prueba de que no cambió nada es que el marcado equivalente y
el CSS compilado salen iguales antes y después.

No cambia el contrato de la API, el sync por polling, el modelo de datos ni
`resources/js/`.

## Usuarios / actores

No aparecen actores nuevos. Quien mantiene el código es el único beneficiado
directo; el usuario final no debe notar nada.

## Historias de usuario

- H1: Como mantenedor quiero cambiar el aspecto de un tipo de aviso, campo o
  botón en un solo sitio para no editar varias copias.
- H2: Como usuario quiero que la interfaz se vea y se comporte exactamente
  igual que antes del refactor, en claro y en oscuro.

## Requisitos funcionales (criterios de aceptación en EARS)

Definiciones. **Bloque repetido cubierto**: aviso, aviso de deshacer, ítem del
menú de opciones, estado vacío con ícono, campo de texto, botón primario y
botón de cancelar en `home` y `list`. **Marcado equivalente**: el HTML
renderizado igual tras normalizar el orden de atributos, el orden de clases,
los espacios entre etiquetas, los atributos booleanos y la codificación de
entidades.

### Reutilización

- RF-1: THE SYSTEM shall render each covered repeated block from a single reusable view piece shared by all its occurrences in `home` and `list`.

### Sin cambio observable

- RF-2: THE SYSTEM shall render `home`, `list` (empty, with pending items carrying price, quantity and author, and with purchased items), 404 and 503 with markup equivalent to the markup before this feature.
- RF-3: THE SYSTEM shall compile a stylesheet byte-identical to the one compiled before this feature.
- RF-4: THE SYSTEM shall keep unchanged each reserved notice background class, each reserved `id`, the element type of each notice and its position in the document.
- RF-5: WHILE in light or dark scheme, THE SYSTEM shall keep behavior, keyboard focus order and 44 px touch targets unchanged, with the full e2e suite passing without editing any of its specs.

### Errores

- RF-6: IF a reusable view piece is rendered with a variant outside its declared set, THEN THE SYSTEM shall fail the render instead of producing an unstyled element.

## Requisitos no funcionales

- **Sin dependencias nuevas** (constitución 1) y sin cambios en `resources/js/`, `app/`, rutas, `public/sw.js` ni en specs previas. El marcado equivalente y el CSS idéntico hacen innecesario subir `CACHE_VERSION`.
- **Clases completas**: toda clase de Tailwind aparece escrita completa en el código; ninguna se compone por interpolación, porque el build no la detectaría.
- **Variantes por parámetro**: el aspecto se elige con una variante declarada; las clases pasadas desde fuera solo añaden, nunca sobrescriben las de la pieza.
- **Atributos de Alpine**: los atributos dinámicos de Alpine (`:aria-label`, `:placeholder`, `:aria-expanded`, `:aria-activedescendant`) llegan al navegador tal cual, sin evaluarse en el servidor.
- **Capas** (constitución 9): vistas delgadas, sin lógica de negocio en las piezas.

## Casos límite

- Una pieza recibe un atributo de Alpine sin valor (`x-on:mousedown.prevent`, `x-sort:handle`): el servidor lo imprimiría con un valor inventado y rompería la expresión. Por eso esos bloques quedan fuera.
- Una pieza recibe una clase que choca con una de las suyas: ganaría el orden del CSS, no el del atributo (RF-3 lo detectaría).
- Una variante desconocida (RF-6).
- Un fondo reservado de aviso reutilizado por otro elemento: rompe los locators e2e (RF-4, RF-5).
- El nombre del ítem debe seguir siendo el primer `span` de su `<li>`; la lista previa a la hidratación sigue compartiendo columnas con la hidratada.

## Fuera de alcance

- Filas de ítem (servidor y cliente), contenedores con `x-sort`, sugerencias del nombre y botones de ícono de la fila.
- `layout.blade.php`, `errors/*`, `offline` y `500`.
- Paneles de confirmación, formularios en línea (moneda, presupuesto, renombrar), filas de total y presupuesto, `h2` de sección y botones con estilo de enlace.
- Unificar o corregir inconsistencias visuales actuales (por ejemplo «Agregar» de 42 px, el foco del campo de renombrar, la falta de color de texto en claro en los avisos de deshacer): se conservan tal cual.
- Tokens `@theme`/`@apply`, componentes con clase PHP y librerías de componentes.
- Cambios de comportamiento, API o contrato.

## Criterios de finalización

- [ ] RF-1 a RF-6 verificados: prueba de marcado normalizado, hash del CSS compilado y prueba del error de variante.
- [ ] `php artisan test`, `npx playwright test` completo (sin editar ningún spec), `vendor/bin/pint` y `vendor/bin/phpstan analyse` en verde, y axe sin violaciones a 375 y 1280 px en claro y en oscuro.
- [ ] La prueba del marcado se valida con una mutación (quitar una clase la hace fallar).
- [ ] La prueba de marcado y sus fixtures se retiran al cierre, porque cada ajuste visual futuro obligaría a regenerarlos; el hash del CSS y Playwright siguen como guarda.
- [ ] Las reglas de componentes quedan documentadas en `AGENTS.md` y `docs/ui-guidelines.md`, y se corrigen los desfases hallados (la próxima feature ya no es `002`; el roadmap marca la 1.7.0 como propuesta).
- [ ] Versión 1.7.1 en `CHANGELOG.md` y roadmap en «Hecho ✅» tras `/sdd:validate`.

## Dudas abiertas

- Resuelta: la lista consolidada de pendientes manuales se añadió al roadmap fuera de esta spec.

## Clarificaciones

### Fase 2 — spec inicial

Decisiones tomadas con las recomendaciones del análisis previo del repo (planner en Opus, 2026-11-30); revisables antes de `/sdd:plan`.

- **Formato**: spec lite con RF técnicos, sin RF de usuario nuevos; versión 1.7.1.
- **Alcance**: siete bloques repetidos (avisos, avisos de deshacer, ítems del menú, estados vacíos, campos de texto, botones primarios y de cancelar), unos 34 usos en `home` y `list`.
- **Inconsistencias**: se conservan; unificarlas rompe «sin cambio de aspecto» y va en otro cambio.
- **Regresión**: marcado normalizado más CSS idéntico, además de las suites completas; la prueba de marcado se retira al cierre.
- **Fuera**: todo lo que vive bajo `x-sort` o depende de directivas de Alpine sin valor, y las páginas independientes del build.
