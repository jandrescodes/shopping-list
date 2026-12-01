# Tasks — Spec 008

Tareas de <30 min, ordenadas por dependencia. Cada una: sus RF, un checkbox y
una línea "Done when:" verificable. Derivadas de `plan.md`; los RF salen de
`spec.md`.

**Puerta de las tareas de vistas (T2-T8)**, sobre `HEAD` limpio de la tarea
anterior: `php artisan view:clear`, `npm run build`, `sha256sum` del CSS de
`public/build/assets/app-*.css` igual al anotado en T0, `php artisan test`
(incluye el snapshot de T1), `npx playwright test` completo **sin editar ningún
spec**, `vendor/bin/pint` y `vendor/bin/phpstan analyse`. Si el snapshot o el
hash difieren, se corrige la pieza; nunca se regenera el snapshot para que
pase.

Reglas que atraviesan todo el bloque:

- **Refactor puro**: no se renombra ni se quita ninguna clase clara ni `id`;
  cada pieza reproduce las clases actuales de su bloque, en claro y en oscuro.
- **No se toca** `resources/js/`, `app/`, rutas, `public/sw.js`,
  `manifest.json` ni `specs/` previas.
- **Clases completas y literales** (sin interpolar); la variante va por prop y
  `class` solo añade.
- Atributos dinámicos de Alpine como `::attr`; en expresiones dentro de
  componentes, solo comillas simples.
- Un aviso nuevo nunca reutiliza un fondo reservado de `AGENTS.md`.

## Base

- [x] T0. Baseline: `php artisan view:clear`, `npm run build`, `php artisan
test`, `npx playwright test`, `vendor/bin/pint --test` y
      `vendor/bin/phpstan analyse` sin cambios. Anotar el nombre y el
      `sha256sum` del CSS compilado.
      Done when: las cuatro suites pasan y los conteos y el hash quedan
      registrados en esta tarea.
      Conteos: 281 Pest (1475 aserciones), 166 Playwright, `pint --test` y
      PHPStan sin errores. CSS: `app-BlNGjGha.css`, sha256
      `9f0501b4799b5fcb3b8cea64352177c9aca9e1d8091a8312f963dcf3e7cadcb3`
      (igual tras la corrida de Playwright, que reconstruye).

- [x] T1. Snapshot de marcado: `tests/Feature/ViewMarkupSnapshotTest.php` con
      el normalizador del plan (regex, una línea por token) y las fixtures en
      `tests/Fixtures/markup/` generadas sobre `HEAD` con
      `UPDATE_MARKUP_SNAPSHOTS=1`; escenarios `home`, lista vacía, lista con
      ítems (pendiente con precio, cantidad y autor; pendiente sin precio;
      comprado con precio), 404 y 503. (RF-2, RF-4)
      Done when: `php artisan test --filter=ViewMarkupSnapshot` pasa sin la
      variable y falla al quitar `dark:text-red-200` del aviso rojo de
      `list.blade.php` (mutación revertida después).

## Piezas

- [x] T2. `x-empty-state` (`components/empty-state.blade.php`, props `as` y
      `dashed`): sustituir los 3 estados vacíos de `list` (L323, L459) y
      `home` (L35). (RF-1, RF-2, RF-3, RF-5)
      Done when: puerta de vistas en verde y `grep -c "M2.25 3h1.386"
resources/views/list.blade.php resources/views/home.blade.php` da 0
      (el ícono vive solo en la pieza).

- [x] T3. `x-notice` (`components/notice.blade.php`, `tone` `red|amber|green|gray|teal`,
      siempre `<p>`) en los 5 avisos de `list` (L14, 19, 27, 28, 35), más
      `tests/Feature/ViewComponentsTest.php` con la prueba del tono
      desconocido. (RF-1, RF-2, RF-3, RF-4, RF-5, RF-6)
      Done when: puerta en verde, `ViewComponentsTest` comprueba que un `tone`
      inexistente lanza `InvalidArgumentException` (envuelta en
      `ViewException`) y los avisos conservan `p`, fondo e `id`.

- [x] T4. `x-undo-notice` (`components/undo-notice.blade.php`, `tone`
      `sky|blue`, prop `action`, siempre `<div>`) en los 2 avisos de deshacer
      (`list` L44, L56); ampliar `ViewComponentsTest`. (RF-1, RF-2, RF-3,
      RF-4, RF-5, RF-6)
      Done when: puerta en verde, `#reset-undo` sigue con `bg-sky-50` y el de
      ítem con `div.bg-blue-50`, y el tono desconocido lanza la excepción.

- [x] T5. `x-menu-item` (`components/menu-item.blade.php`, `variant`
      `default|danger`, `between`) en los 7 ítems del menú (`list`
      L101-135), con `::aria-label` en Moneda y Presupuesto y los chips en el
      slot. Es la prueba de humo del parser de Blade con `=>` y `$nextTick`
      dentro de atributos; ampliar `ViewComponentsTest`. (RF-1, RF-2, RF-3,
      RF-5, RF-6)
      Done when: puerta en verde, `#currency-chip` y `#budget-chip` siguen
      dentro de su botón y la variante desconocida lanza la excepción.

- [x] T6. `x-button.primary` (`components/button/primary.blade.php`, `size`
      `compact|regular`, `type="submit"` por defecto) en «Guardar» ×3,
      «Agregar» y «Crear» (`list` L80, 151, 170, 252; `home` L23, con
      `disabled:opacity-50` por `class`); ampliar `ViewComponentsTest`.
      (RF-1, RF-2, RF-3, RF-5, RF-6)
      Done when: puerta en verde y los e2e que buscan
      `button[type="submit"]` («Agregar», «Crear», «Guardar») pasan sin
      editarse.

- [x] T7. `x-button.cancel` (`components/button/cancel.blade.php`, `tone`
      `muted|plain`, `type="button"`) en los 4 «Cancelar» (`list` L155, 174,
      220, 514); ampliar `ViewComponentsTest`. (RF-1, RF-2, RF-3, RF-5,
      RF-6)
      Done when: puerta en verde y el orden de `[role="alertdialog"]` en el
      DOM no cambia (lo fija el snapshot).

- [x] T8. `x-text-input` (`components/text-input.blade.php`, sin variantes,
      ancho por `class`, `::placeholder`/`::aria-expanded`/
      `::aria-activedescendant`) en los 5 campos (`list` L238, 262, 267, 272;
      `home` L21); el `<label class="sr-only">` queda fuera. (RF-1, RF-2,
      RF-3, RF-5)
      Done when: puerta en verde, `#new-item` conserva `role="combobox"` y
      sus `aria-*`, y `list-suggest.spec.js` pasa sin editarse.

## Documentación

- [x] T9. `AGENTS.md` y `docs/ui-guidelines.md`: reglas de las piezas (`::`
      para atributos de Alpine; nada de directivas sin valor ni comillas
      dobles dentro de componentes; clases literales; variante por prop y
      `class` solo añade; qué queda fuera y por qué), y corregir el desfase de
      la numeración («la próxima feature es `002`» pasa a `009`). (RF-1)
      Done when: `grep -n "próxima feature es" AGENTS.md` ya no dice `002` y
      `docs/ui-guidelines.md` tiene la sección de componentes Blade.

## Cierre de la feature

- [x] Suite completa: `php artisan test`, `npx playwright test`,
      `vendor/bin/pint --test` y `vendor/bin/phpstan analyse` pasan sin
      cambios pendientes, con el `sha256sum` del CSS igual al de T0.
      Resultado: 292 Pest (1512 aserciones), 166 Playwright, Pint y PHPStan
      sin errores; sha256 del CSS igual al de T0.
- [x] Axe sin violaciones a 375 y 1280 px en claro y oscuro
      (`tests/e2e/dark-mode.spec.js`) y los e2e sin ningún spec editado.
- [x] Retirar `ViewMarkupSnapshotTest.php` y `tests/Fixtures/markup/`
      (decisión D7); queda `ViewComponentsTest.php` como guarda.
- [x] Validación SDD: ejecutar `/sdd:validate` para generar `validation.md`,
      recorrer RF-1 a RF-6 y emitir el veredicto.
- [x] `CHANGELOG.md`: entrada `[1.7.1]` con el refactor a componentes Blade.
- [x] `docs/roadmap.md`: mover «Componentes Blade para las vistas» del backlog
      a Hecho ✅ y corregir «versión propuesta 1.7.0» de la spec 007 (lo hace
      `/sdd:validate`).

## Cobertura RF → tarea

| RF   | Tareas                                         |
| ---- | ---------------------------------------------- |
| RF-1 | T2, T3, T4, T5, T6, T7, T8, T9                 |
| RF-2 | T1 y la puerta de T2-T8                        |
| RF-3 | T0 y la puerta de T2-T8                        |
| RF-4 | T1, T3, T4                                     |
| RF-5 | T2-T8 (Playwright completo y axe en el cierre) |
| RF-6 | T3, T4, T5, T6, T7                             |
