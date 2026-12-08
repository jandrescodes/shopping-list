# Plan técnico — Spec 009

## Estado de partida del repo

Release 1.7.1 (spec 008) cerrada. Baseline verificado hoy: **292 Pest en
verde** (el conteo de Playwright lo registra T0: 166 antes de esta spec). Contexto que condiciona el plan:

- Menú: `list.blade.php:75-121` — contenedor `div.relative` con
  `x-on:click.outside` y `x-on:keydown.escape` escritos a mano, botón
  `#list-menu-button` con `:aria-expanded`, panel `#list-menu` con
  `x-show="menuOpen"` + `style="display:none"` + `x-cloak`, posicionado con
  `absolute right-0 z-10 mt-1` (solo hacia abajo, sin cota de altura).
- Confirmaciones: `list.blade.php:186` (eliminar) y `list.blade.php:469`
  (limpiar) — `div` con `role="alertdialog"` manual, `x-show`, foco inicial
  con `$nextTick(() => $refs.cancelX.focus())`, sin Escape, sin backdrop, sin
  bloqueo de la página. «Sí, limpiar» devuelve el foco a `#new-item`
  (`list.blade.php:477`); «Cancelar» al botón que abrió.
- Estados Alpine: `menuOpen`, `confirmingDelete`, `confirmingPurge`
  (`list.js:163-165`). `Alpine.start()` en `list.js:1298` sobre
  `DOMContentLoaded`.
- `resources/css/app.css` no menciona `popover`, `dialog` ni `anchor`.
- Tests que tocan estos elementos: `dark-mode.spec.js` (menú en 238/277/403/
  453/478; **fija `d.confirmingDelete = true` directamente** en 302 con
  locator `[role="alertdialog"]`), `list-weekly.spec.js` (teclado/Escape en
  369-397, boundingBox de ítems en 364), y uso corriente de
  `#list-menu >> text=…` en `list-budget`, `list-memory`, `list-order`,
  `list-price`, `list`, `list-throttle`. Ningún Pest assertions sobre estos
  marcados.
- Chromium de Playwright 1.65.1 (Chrome 159) verificado con soporte de
  `popover`, `anchor-name`, `position-area`, `position-try-fallbacks`,
  `commandForElement` y `closedBy`: la suite e2e ejercita el camino nativo
  completo. **CI no corre Playwright** (solo Pest/Pint/phpstan/audits), así
  que la puerta e2e es local.
- `CACHE_VERSION = 'v6'` (`sw.js:17`), testeado en
  `ServiceWorkerTest.php:18-21`.
- Última versión estable de `@oddbird/popover-polyfill` verificada hoy con
  `npm view`: **0.7.3**.

## Estructura de módulos

| Archivo                               | Cambio                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `resources/views/list.blade.php`      | `#list-menu` gana `popover="auto"` y pierde `x-show`/`style="display:none"`/los handlers manuales de Escape/click.outside; el botón pasa a abrir/cerrar con `showPopover()`/`hidePopover()`. Los dos `div` de confirmación se convierten en `<dialog>` (conservando `role="alertdialog"` y `aria-label`), abiertos con `showModal()`, con `autofocus` en «Cancelar». |
| `resources/js/list.js`                | Carga condicional del polyfill antes de `Alpine.start()`; sincronización bidireccional Alpine ↔ eventos nativos (`toggle`, `close`, `cancel`) comparando siempre con el estado real del overlay; exclusión mutua de confirmaciones; foco tras el éxito de «Limpiar comprados».                                                                                       |
| `resources/css/app.css`               | Reglas de `#list-menu` como popover (incluida la ocultación previa al polyfill), posicionamiento por ancla dentro de `@supports`, cota de altura + scroll interno, estilos de `::backdrop` y del diálogo, en `@layer` sin conflicto con la capa `popover-polyfill` que inyecta el polyfill.                                                                          |
| `package.json` / `package-lock.json`  | `@oddbird/popover-polyfill` **0.7.3** exacta (`npm i --save-exact`), en `dependencies` (es código de cliente que Vite empaqueta, no tooling).                                                                                                                                                                                                                        |
| `public/sw.js`                        | `CACHE_VERSION` `v6` → `v7`.                                                                                                                                                                                                                                                                                                                                         |
| `tests/Feature/ServiceWorkerTest.php` | Aserción de `v7` + descripción del test.                                                                                                                                                                                                                                                                                                                             |
| `tests/e2e/list-overlays.spec.js`     | **Nuevo**: cobertura de los RF del menú y las confirmaciones (ver Estrategia de verificación).                                                                                                                                                                                                                                                                       |
| `tests/e2e/*.spec.js` (existentes)    | Ediciones mínimas donde localizan/abren menú o confirmaciones, sin eliminar aserciones (RF-23).                                                                                                                                                                                                                                                                      |
| `AGENTS.md`, `docs/ui-guidelines.md`  | Convención nueva (popover/dialog, backdrop, ids de las confirmaciones) y clases reservadas vigentes.                                                                                                                                                                                                                                                                 |
| `CHANGELOG.md`, `docs/roadmap.md`     | 1.8.0 y estado del roadmap (al cierre).                                                                                                                                                                                                                                                                                                                              |

No hay cambios de rutas, modelos, controladores, migraciones ni del sync.

## Modelo de datos

Sin cambios. El estado relevante es de UI y sigue en Alpine:

- `menuOpen: boolean` — abierto/cerrado del popover `#list-menu`.
- `confirmingDelete: boolean`, `confirmingPurge: boolean` — estado de cada
  `<dialog>`.

Ninguno se persiste; la fuente de verdad sigue siendo Alpine (decisión de la
spec), sincronizada con los eventos nativos.

## Contrato de cada pieza

### `#list-menu` (popover)

- Marcado: `id="list-menu" popover="auto"`, sin `x-show`, sin
  `style="display:none"`. El oculto lo garantiza la UA (nativo) o el CSS
  (`@supports not selector(:popover-open)` → `[popover]:not(.\:popover-open)
{ display: none }`, la regla que la guía y el README del polyfill declaran
  obligatoria para el hueco hasta que cargue el polyfill).
- Apertura: `x-on:click` del botón llama a `toggleMenu()`, que decide con el
  estado real del popover leído en `pointerdown` (el light dismiss cierra en
  `pointerup`, antes del `click`: leerlo en el `click` reabriría el menú). Cierre nativo: Escape y light dismiss
  disparan `toggle`, que pone `menuOpen = false` y devuelve el foco al
  botón si el foco quedó dentro del panel o en `body` (RF-3; si el foco ya
  está en el botón, no lo mueve — es el caso del test de Escape actual).
- `aria-expanded` sigue bindeado a `menuOpen` (RF-4): la sincronización
  garantiza que cualquier mecanismo de cierre lo actualice.
- Posicionamiento (en `app.css`):
    - Base (todos los navegadores): el `absolute right-0 mt-1` actual dentro
      del contenedor relativo.
    - `@supports (anchor-name: --a)`: `anchor-name: --list-menu-button` en el
      botón, `position-anchor` + `position-area: block-end span-inline-start`
      en el panel (debajo del botón, alineado a su borde derecho) y
      `position-try: most-block-size flip-block` (RF-5). Firefox queda
      en la base (RF-19).
    - Cota: `max-height: var(--menu-max, 80dvh)` + `overflow-y: auto` en el
      panel (`list.js` fija `--menu-max` al abrir: el lado con más espacio con
      ancla, el de debajo sin ella; `max-height` en `%` o `stretch` no se
      resuelven contra el área del ancla en Chromium), siempre
      activa (no dentro de `@supports`), de modo que la garantía de RF-6/RF-7
      no depende de anchor (RF-19 la exige también sin soporte). El valor
      exacto se ajusta en implementación y lo fija el e2e de viewport corto.
- Los ítems siguen siendo botones normales (patrón disclosure); los
  manejadores existentes de `x-on:click` se conservan y añaden el cierre
  (hoy ya hacen `menuOpen = false`).

### `<dialog>` de confirmaciones

- Marcado: `<dialog id="confirm-delete" role="alertdialog"
aria-label="Confirmar eliminación de la lista">` y
  `<dialog id="confirm-purge" role="alertdialog" aria-label="Confirmar
limpieza de comprados">`. `role="alertdialog"` es válido en `<dialog>`
  (ARIA in HTML, fila `dialog`: rol permitido `alertdialog`) y no añadimos
  `aria-modal` (RF-17): `showModal()` ya lo implica.
- Apertura: watchers de `confirmingDelete`/`confirmingPurge` que llaman
  `showModal()`/`close()`; los eventos `close` de cada diálogo ponen su
  estado a `false`. El foco inicial lo pone el navegador en el elemento con
  `autofocus` («Cancelar», RF-10) — se elimina el `$nextTick` manual.
- Backdrop: `::backdrop` estilado en `app.css` (RF-9). Sin `closedby`
  (decisión de la spec): el clic fuera no cierra; solo Escape, «Cancelar» o
  la acción afirmativa (RF-12). `showModal()` ya deja la página inerte
  (RF-9).
- Exclusión mutua (RF-16): al abrir una confirmación, la otra se cierra
  primero. Se implementa en el punto donde `confirmingDelete`/`confirmingPurge`
  pasan a `true` (y en sus watchers, para cubrir también el caso de fijar
  estado directamente desde un test).
- Foco: el navegador devuelve el foco al invocador al cerrar (RF-13) para
  Escape/«Cancelar»; tras el éxito de «Limpiar comprados» el flujo existente
  lo lleva a `#new-item` (`list.blade.php:477`) y se
  conserva tal cual (Clarificaciones fase 3). Tras el éxito de «Eliminar
  lista» la navegación es externa (la API borra la lista), sin foco que
  devolver.
- Los formularios internos (`x-on:submit.prevent="deleteList()"` /
  `purgePurchased()"`) se conservan sin cambios de lógica.

### Sincronización Alpine ↔ nativo (list.js)

Patrón único para los tres overlays. Cada sentido compara con el estado real
del overlay (`:popover-open` / `open`) antes de actuar, para que
`estado →show/hide` y `evento →estado` no se realimenten:

1. Cambio de estado por código (click, test que fija estado) → efecto llama
   `showPopover()`/`showModal()` o `hidePopover()`/`close()` si difiere del
   estado real (`:popover-open` / `open`).
2. Evento nativo (`toggle` del popover, `close` del diálogo) → estado =
   `false` (o `true` en `toggle` con apertura) + lógica de foco.

Esto es lo que permite que `dark-mode.spec.js:302` siga fijando
`d.confirmingDelete = true` y esperando el diálogo visible.

### Carga condicional del polyfill

En `list.js`, antes de registrar el arranque de Alpine:

```js
if (!("popover" in HTMLElement.prototype)) {
    await import("@oddbird/popover-polyfill");
}
```

(Vite empaqueta el import dinámico en un chunk; `list.js` ya es entrada.)
La regla de la guía es explícita: detectar en `HTMLElement.prototype` y
cargar solo si falta, nunca incondicionalmente. No se usa el IDL
`popover` antes de que el polyfill aplique (usamos `setAttribute`/métodos
desde Alpine después del import, y el arranque de Alpine se posterga hasta
que la promesa resuelve). No se añade polyfill de anchor ni de invoker
commands (fuera de alcance).

## Algoritmos no triviales

### Sincronización bidireccional idempotente (RF-2, RF-4, RF-11, RF-16)

El mismo overlay puede transicionar por tres vías (código, evento nativo,
fijo por test). Sin comparar, `showPopover()` → `toggle` → estado → efecto →
`showPopover()`… Una bandera `syncing` no sirve: el `$watch` de Alpine corre
en una microtarea y `toggle` en una tarea posterior, así que nunca coinciden.
Lo que corta el ciclo es que el efecto solo llama a `show/hide` si el estado
real difiere (`open !== menu.matches(':popover-open')`) y que `toggle` lee
el estado real en vez de invertir el anterior. Casos a probar: apertura por
click, cierre por light dismiss, cierre por Escape, apertura fijando estado
desde el test, apertura de una confirmación con la otra abierta.

### Cota de altura sin depender de anchor (RF-6, RF-7, RF-19)

La garantía observable («nunca cortado por la mitad, ítems con scroll») no
puede vivir dentro de `@supports`, porque Firefox no tiene anchor y la spec
exige la garantía igual (RF-19). Por eso la cota es CSS plano
(`max-height` en `dvh` + `overflow-y: auto`) y el flip por ancla es
mejora adicional. La prueba de mutación (romper la cota → e2e falla) es lo
que impide que alguien la mueva dentro del `@supports` por error.

## Decisiones técnicas

- **`popover="auto"` y no `manual`**: light dismiss y Escape son RF-2 y
  `auto` los trae gratis; con `manual` tendríamos que reimplementarlos
  (contradice el propósito de la feature).
- **`<dialog>` sin `closedby`**: el clic en el backdrop no cierra
  (RF-12), comportamiento nativo idéntico en todos los navegadores y más
  seguro para acciones destructivas; evita el fallback en JS que la guía
  exige para `closedby` en Safari.
- **Alpine conserva el estado** (no `popovertarget`/`command`): mantiene
  los tests que fijan estado directamente y los flujos de foco de
  renombrar/moneda/presupuesto; Invoker Commands exige Safari 26.2 y está
  fuera de alcance.
- **Sin `x-show` en los overlays**: `x-show` escribiría `display:none`
  inline y pelearía con el control de display nativo del popover/dialog.
  El oculto lo dan la UA + la regla `@supports not
selector(:popover-open)`. Se quita también el `style="display:none"`
  actual por el mismo motivo.
- **Polyfill como chunk dinámico** y no import estático: el camino nativo
  (la gran mayoría de los usuarios) no paga ni un byte del polyfill; es la
  obligación de la guía («feature detect, never load unconditionally»).
- **Una sola ranura de posicionamiento nuevo**: `#list-menu` recibe sus
  clases/estilos en `app.css`; ningún elemento nuevo toca clases de fondo
  reservadas (RF-22) ni ids reservados (RF-21).
- **e2e propio `list-overlays.spec.js`** en vez de repartir por los
  existentes: los RF nuevos son de comportamiento de los overlays, y acotar
  las ediciones de los specs heredados es justamente lo que pide RF-23.

## Riesgos

| Riesgo                                                                                                      | Mitigación                                                                                                                                                                      |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ciclo de realimentación Alpine ↔ eventos nativos                                                            | Guarda de sincronización; tests de cada vía de transición.                                                                                                                      |
| `dark-mode.spec.js:302` fija estado directamente y el diálogo no aparece                                    | El watcher de estado es la vía de apertura; el test pasa sin editarse.                                                                                                          |
| El polyfill inyecta su capa `popover-polyfill` y su propio CSS                                              | Declarar capas en `app.css` para que nuestras reglas no queden debajo; usar el selector combinado `:where(:popover-open, .\:popover-open)` donde estilicemos el estado abierto. |
| Flash del panel visible antes de que cargue el polyfill                                                     | Regla `@supports not selector(:popover-open)` obligatoria (README del polyfill).                                                                                                |
| Click en un ítem del menú cierra el popover pero el handler necesita el panel (p. ej. foco con `$nextTick`) | Los handlers ya cierran primero hoy; se mantiene el orden y se verifica con los e2e existentes de renombrar/moneda/presupuesto.                                                 |
| Escape del menú no devuelve el foco como antes (test `list-weekly.spec.js:396`)                             | El cierre nativo ya devuelve el foco al elemento previo (el botón); el test existente es la red.                                                                                |
| Firefox sin anchor: el panel queda cortado                                                                  | La cota de altura es CSS plano, no está en `@supports`; e2e con Chromium sirve para la garantía, Firefox se cubre por inspección/la mutación.                                   |
| iOS Safari viejo (sin popover)                                                                              | Polyfill por feature-detect; sus caveats (z-index en vez de top layer) documentados — el menú no vive dentro de un `overflow` que lo recorte.                                   |
| `role="alertdialog"` redundante o inválido                                                                  | Verificado hoy en ARIA in HTML: permitido en `<dialog>`; axe lo cubre.                                                                                                          |
| CI no corre Playwright                                                                                      | La puerta e2e es local (ya lo es hoy); el CI verde sigue siendo Pest/Pint/phpstan.                                                                                              |
| Build fallido deja los overlays sin estilo                                                                  | Son elementos nativos: operables igual (caso límite de la spec).                                                                                                                |

## Estrategia de verificación

- **T0**: registrar el baseline real (292 Pest verificado; conteo Playwright
  al correr) antes de tocar nada.
- **Pest**: `ServiceWorkerTest` actualizado a `v7`; nada más cambia en el
  backend.
- **Playwright — nuevo `tests/e2e/list-overlays.spec.js`**:
    1. Menú: apertura por click actualiza `aria-expanded`; light dismiss lo
       cierra y `aria-expanded` vuelve a `false`; Escape lo cierra y devuelve
       el foco (además del test existente).
    2. Menú en viewport corto (p. ej. 375×500 o 667×375): el panel completo
       dentro del viewport y todos los ítems con `boundingBox` visibles o
       alcanzables con scroll interno (RF-5/6/7).
    3. Confirmación: «Eliminar lista» abre el `<dialog>` con foco en
       «Cancelar»; Escape la cierra **sin** borrar la lista y devuelve el
       foco; el backdrop (clic en `::backdrop`) no la cierra; se reabre con
       contenido intacto.
    4. Exclusión mutua: abriendo «Eliminar lista» con «Limpiar comprados»
       abierta, solo queda una.
    5. `aria-expanded`/estado coherente tras cada vía de cierre.
    6. Axe con el menú y con cada confirmación abiertos, a 375 y 1280, en
       claro y oscuro (extiende el patrón de `dark-mode.spec.js`).
- **Pruebas de mutación** (obligatorias, RF y criterios de la spec):
    - Quitar la cota de `max-height` → falla el e2e de viewport corto.
    - Quitar el gateo `@supports` del posicionamiento (o el flip) → falla la
      aserción de posición correspondiente.
    - Quitar `--menu-max` o `--menu-top` de `list.js` → fallan el e2e de
      viewport corto (667×375) y el de panel sin ancla.
    - Quitar la carga condicional del polyfill → el test de feature-detect
      (simulado con el soporte nativo forzado a falso o inspeccionando el
      chunk) falla.
- **Gates de cierre**: `php artisan test`, `npx playwright test`,
  `vendor/bin/pint --test`, `vendor/bin/phpstan analyse`, axe sin
  violaciones 375/1280 claro y oscuro, `npm run build`.
- **Documentación**: `AGENTS.md` y `docs/ui-guidelines.md` (convención
  popover/dialog, backdrop, ids `confirm-delete`/`confirm-purge`, reglas
  `dark:` de los elementos nuevos), `CHANGELOG.md` 1.8.0,
  `docs/roadmap.md` al cierre.

## Cobertura de RF

| RF    | Cómo se verifica                                                                                |
| ----- | ----------------------------------------------------------------------------------------------- |
| RF-1  | e2e: panel en top layer (visible sobre contenido con `z-index` alto) al abrir                   |
| RF-2  | e2e: light dismiss y Escape cierran                                                             |
| RF-3  | e2e: foco en `#list-menu-button` tras cada cierre (incluye `list-weekly.spec.js:396` existente) |
| RF-4  | e2e: `aria-expanded` coherente tras click, light dismiss, Escape y fijado directo de estado     |
| RF-5  | e2e: viewport corto → el panel no cruza el borde inferior (flip)                                |
| RF-6  | e2e: sin espacio ni arriba ni abajo → panel dentro del viewport (mutación de la cota)           |
| RF-7  | e2e: todos los ítems alcanzables (boundingBox/scroll interno)                                   |
| RF-8  | e2e: cada acción abre su `<dialog>`                                                             |
| RF-9  | e2e + axe: backdrop visible y página inerte (interacción con el fondo bloqueada)                |
| RF-10 | e2e: foco inicial en «Cancelar» (`autofocus`)                                                   |
| RF-11 | e2e: Escape y gesto atrás (history.back con el diálogo abierto) cierran sin acción              |
| RF-12 | e2e: clic en backdrop no cierra; solo Cancelar/afirmativa/Escape                                |
| RF-13 | e2e: foco vuelve al invocador al cerrar sin acción                                              |
| RF-14 | e2e + Pest existentes: la afirmativa ejecuta la acción                                          |
| RF-15 | e2e: reabrir tras Escape con contenido intacto                                                  |
| RF-16 | e2e: exclusión mutua                                                                            |
| RF-17 | axe + `dark-mode.spec.js:302` existente (locator y estado directo)                              |
| RF-18 | Feature-detect + chunk condicional (mutación) + regla `@supports not selector(:popover-open)`   |
| RF-19 | La base (debajo del botón, a la derecha) y la cota fuera de `@supports`; e2e de panel sin ancla |
| RF-20 | e2e: axe con menú y confirmaciones abiertos (375/1280, claro y oscuro); T12                     |
| RF-21 | e2e/Pest existentes que usan los ids reservados; revisión del diff                              |
| RF-22 | Revisión del diff + axe                                                                         |
| RF-23 | Correr la suite completa sin eliminar aserciones                                                |
| RF-24 | `ServiceWorkerTest` (`v7`)                                                                      |
