# Tasks — Spec 009

Tareas de <30 min, ordenadas por dependencia. Cada una: sus RF, un checkbox
y una línea "Done when:" verificable. Derivadas de `plan.md`; los RF salen de
`spec.md`.

**Reglas que atraviesan todo el bloque:**

- **Puerta de tarea** (salvo donde la tarea diga lo contrario): sobre `HEAD`
  limpio de la tarea anterior, `php artisan test`, `npx playwright test`,
  `vendor/bin/pint --test` y `vendor/bin/phpstan analyse` en verde, sin
  editar ningún spec de e2e salvo los que la tarea autoriza.
- **Ids reservados intactos** (`#list-menu`, `#list-menu-button`,
  `#currency-chip`, `#budget-chip`): se conservan tal cual (RF-21). Un
  elemento nuevo lleva su propio `id` o clase semántica, nunca una clase de
  fondo reservada (RF-22).
- **Sin JS/CSS inline en Blade**: todo estilo de overlays va a
  `resources/css/app.css`, todo JS a `resources/js/list.js` (requisito no
  funcional «vistas delgadas»).
- **Alpine sigue como fuente de verdad**: `menuOpen`, `confirmingDelete`,
  `confirmingPurge` no se renombran ni se eliminan.
- Las mutaciones de las tareas se revierten tras comprobar que el test
  falla; nunca quedan en el árbol.

## Base

- [x] T0. Baseline: correr `php artisan test`, `npx playwright test`,
      `vendor/bin/pint --test` y `vendor/bin/phpstan analyse` sin cambios y
      anotar los conteos.
      Done when: los cuatro pasan y los conteos quedan registrados en esta
      tarea (Pest: 292 esperado; Playwright: el real de la corrida).
      Registro (2026-12-07): Pest 292; Playwright 172 con los 6 e2e de T7
      (166 antes de la spec); Pint y Larastan sin errores.

## Menú nativo

- [x] T1. Dependencia y carga condicional: `npm i --save-exact
@oddbird/popover-polyfill@0.7.3` (en `dependencies`) y, en `list.js`
      antes del arranque de Alpine, import dinámico del polyfill solo si
      `'popover' in HTMLElement.prototype` es falso. (RF-18)
      Done when: `grep "@oddbird/popover-polyfill" package.json` muestra la
      versión `0.7.3` exacta, `npm run build` empaqueta el polyfill en un
      chunk separado de `list.js` y el feature-detect está en el código
      (mutación: quitar el detect y el chunk deja de ser condicional).

- [x] T2. Marcado del menú: `#list-menu` gana `popover="auto"` y pierde
      `x-show`, `style="display:none"`, `x-cloak` y los handlers manuales
      `click.outside`/`keydown.escape` del contenedor; el botón abre/cierra
      con `showPopover()`/`hidePopover()` según `menuOpen`. (RF-1, RF-2,
      RF-4)
      Done when: `grep -c "x-on:click.outside\|x-on:keydown.escape"
resources/views/list.blade.php` da 0 en el bloque del menú, el menú se
      abre y cierra con click en el e2e existente y `aria-expanded` refleja
      el estado.

- [x] T3. Sincronización y foco del menú en `list.js`: listeners `toggle`
      del popover → `menuOpen` y devolución de foco a
      `#list-menu-button` cuando el foco quedó dentro del panel o en `body`,
      comparando con el estado real del popover antes de actuar en ambos
      sentidos del sync, y cerrar con el botón leyendo ese estado en
      `pointerdown` (el light dismiss cierra antes del `click`).
      (RF-2, RF-3, RF-4)
      Done when: `list-weekly.spec.js` (teclado/Escape, L369-397) pasa sin
      editarse y un e2e de light dismiss cierra el menú con
      `aria-expanded="false"`.

- [x] T4. CSS base del popover en `app.css`: regla de ocultado previo
      `@supports not selector(:popover-open) { [popover]:not(.\:popover-open)
{ display: none } }` y selectors de estado abierto con
      `:where(:popover-open, .\:popover-open)`. (RF-18)
      Done when: el CSS compilado contiene ambas reglas (inspección de texto
      en el e2e: en Chromium la regla `@supports not` nunca aplica) y, con
      el feature-detect forzado a falso, el e2e comprueba que se pide el
      chunk del polyfill y que el panel sigue oculto hasta abrirse; la ruta
      nativa no pide ese chunk.

- [x] T5. Posicionamiento por ancla: `anchor-name` en el botón,
      `position-anchor` + `position-area: block-end span-inline-start` +
      `position-try: most-block-size flip-block` en el panel, todo dentro de
      `@supports (anchor-name: --a)`; la base (debajo del botón, a la derecha)
      queda fuera del `@supports`: con popover nativo `list.js` fija
      `--menu-top`/`--menu-right` al abrir, porque el panel vive en la capa
      superior. (RF-5, RF-19)
      Done when: el CSS compilado tiene las reglas de ancla dentro del
      `@supports` y la base fuera; el e2e de geometría real (375×667,
      375×500, 667×375, 1280×800) ve el panel completo alineado al botón y
      un e2e sin ancla lo coloca bajo el botón.

- [x] T6. Cota de altura sin dependencia de anchor: `max-height:
var(--menu-max, 80dvh)` + `overflow-y: auto` en `#list-menu`, **fuera**
      de cualquier `@supports`; `list.js` fija `--menu-max` al abrir con el
      espacio del lado elegido. (RF-6, RF-7, RF-19)
      Done when: `grep -B5 "max-height" resources/css/app.css` confirma que
      la cota no está dentro de un bloque `@supports` y el e2e de viewport
      corto pasa.

- [x] T7. e2e del menú: nuevo `tests/e2e/list-overlays.spec.js` con apertura
      por click + `aria-expanded`, light dismiss, Escape con devolución de
      foco, cierre con el botón (ratón y táctil), capa superior y menú completo
      dentro del viewport con la geometría real (panel visible y todos los
      ítems con `boundingBox` dentro o alcanzables con scroll interno).
      (RF-1, RF-2, RF-3, RF-4, RF-5, RF-6, RF-7)
      Done when: el spec nuevo pasa, y la mutación de quitar `--menu-max`
      (T6) lo hace fallar (mutación revertida después).

## Confirmaciones modales

- [x] T8. Confirmación de eliminar → `<dialog>`: convertir el `div` de
      `list.blade.php:186` en `<dialog id="confirm-delete"
role="alertdialog" aria-label=…>` sin `aria-modal`, con `autofocus` en
      «Cancelar», apertura con `showModal()` desde el watcher de
      `confirmingDelete`, cierre por evento `close` → estado `false`,
      `::backdrop` estilado en `app.css` y sin `closedby`. (RF-8, RF-9,
      RF-10, RF-11, RF-12, RF-13, RF-14, RF-15, RF-17)
      Done when: e2e de la tarea T10 en verde y
      `grep -c 'role="alertdialog"' resources/views/list.blade.php` sigue
      contando los dos (ahora en `<dialog>`).

- [x] T9. Confirmación de limpiar → `<dialog>`: ídem T8 para el `div` de
      `list.blade.php:469` (`id="confirm-purge"`), conservando el flujo de
      foco existente tras el éxito (va a `#new-item`, no al invocador).
      (RF-8, RF-9, RF-10, RF-11, RF-12, RF-13, RF-14, RF-15, RF-17)
      Done when: e2e de «Limpiar comprados» existente pasa sin editarse y el
      foco tras «Sí, limpiar» queda en `#new-item` (aserción en el e2e
      nuevo).

- [x] T10. Exclusión mutua: al pasar `confirmingDelete` o `confirmingPurge`
      a `true`, cerrar la otra confirmación si está abierta (incluye el caso
      de fijar estado directamente desde un test). (RF-16)
      Done when: el e2e nuevo abre «Limpiar comprados», luego «Eliminar
      lista» desde el menú, y aserca que solo `#confirm-delete` está `open`.

- [x] T11. e2e de las confirmaciones (mismo `list-overlays.spec.js`): foco
      inicial en «Cancelar», Escape cierra sin ejecutar la acción y devuelve
      el foco al invocador, clic en el backdrop no cierra, reapertura tras
      Escape con contenido intacto, gesto atrás (`page.goBack()`) cierra sin
      acción, y la afirmativa ejecuta la acción. (RF-8, RF-9, RF-10, RF-11,
      RF-12, RF-13, RF-14, RF-15)
      Done when: el spec nuevo pasa con todos esos casos y
      `dark-mode.spec.js:302` pasa **sin editarse** (fija
      `d.confirmingDelete = true` directo).

- [x] T12. Axe con overlays abiertos: extender el patrón de
      `dark-mode.spec.js` para auditar el menú y cada confirmación abiertos,
      a 375 y 1280 px, en claro y en oscuro. (RF-20)
      Done when: la corrida de Playwright incluye esas cuatro auditorías en
      ambos esquemas y ninguna reporta violaciones.

## Regresión y cierre técnico

- [x] T13. Ediciones mínimas de e2e heredados: ajustar solo los specs que
      fallen por el cambio de mecanismo (localización/apertura), sin
      eliminar ni suavizar aserciones. (RF-23)
      Done when: `npx playwright test` completo pasa y `git diff
tests/e2e/` solo toca specs que localizan o abren menú/confirmaciones,
      con el conteo de `test(` igual al de T0.

- [x] T14. `CACHE_VERSION` `v6` → `v7` en `public/sw.js` y aserción
      actualizada en `ServiceWorkerTest.php` con la descripción del test.
      (RF-24)
      Done when: `php artisan test --filter=ServiceWorker` pasa y
      `grep "CACHE_VERSION = 'v7'" public/sw.js` coincide.

- [x] T15. Documentación de la convención: `AGENTS.md` (sección
      Archivos/módulos o Reglas: overlays nativos con `popover`/`dialog`,
      sync Alpine ↔ eventos, polyfill condicional, ids `confirm-delete` y
      `confirm-purge`, clases reservadas vigentes) y `docs/ui-guidelines.md`
      (reglas de estilo de overlays en claro/oscuro y `dark:` de los
      elementos nuevos). (RF-21, RF-22)
      Done when: ambos archivos tienen la sección nueva y ningún elemento
      del diff usa una clase de fondo reservada (revisión de
      `git diff`).

- [x] T16. `CHANGELOG.md`: entrada `[1.8.0]` con la feature.
      Done when: el CHANGELOG tiene la entrada con la fecha y lo esencial
      de la feature.

## Cierre de la feature

- [x] Suite completa en verde sin cambios pendientes: `php artisan test`,
      `npx playwright test`, `vendor/bin/pint --test` y
      `vendor/bin/phpstan analyse`, con los conteos registrados.
- [x] Pruebas de mutación del bloque: cota de altura, gateo `@supports` del
      flip, `--menu-max`/`--menu-top` de `list.js` y feature-detect del polyfill — cada
      uno hace fallar su e2e y queda revertido.
- [x] Validación SDD: ejecutar `/sdd:validate` para generar
      `validation.md`, recorrer RF-1 a RF-24 y emitir el veredicto.
- [x] `docs/roadmap.md`: mover la feature de «Hecho parcial»/backlog a
      «Hecho ✅» con enlace a la carpeta (lo hace `/sdd:validate`).
- [x] `AGENTS.md`: actualizar «la próxima feature es `009`» al número
      siguiente (`010`).

## Cobertura RF → tarea

| RF    | Tareas                           |
| ----- | -------------------------------- |
| RF-1  | T2, T7                           |
| RF-2  | T2, T3, T7                       |
| RF-3  | T3, T7                           |
| RF-4  | T2, T3, T7                       |
| RF-5  | T5, T7                           |
| RF-6  | T6, T7                           |
| RF-7  | T6, T7                           |
| RF-8  | T8, T9, T11                      |
| RF-9  | T8, T9, T11                      |
| RF-10 | T8, T9, T11                      |
| RF-11 | T8, T9, T11                      |
| RF-12 | T8, T9, T11                      |
| RF-13 | T8, T9, T11                      |
| RF-14 | T8, T9, T11                      |
| RF-15 | T8, T9, T11                      |
| RF-16 | T10, T11                         |
| RF-17 | T8, T9, T11 (axe en T12)         |
| RF-18 | T1, T4                           |
| RF-19 | T5, T6 (mutación en cierre)      |
| RF-20 | T12                              |
| RF-21 | T15 + revisión de diff en cierre |
| RF-22 | T15 + revisión de diff en cierre |
| RF-23 | T13 + suite completa en cierre   |
| RF-24 | T14                              |
