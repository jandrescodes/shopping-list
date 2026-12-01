# Validación — Spec 008 · Componentes Blade para las vistas

**Date:** 2026-11-30

Veredicto: **spec cumplida**. Los seis RF pasan; ninguno queda sin cobertura.

## Verificación ejecutada

Comandos de `AGENTS.md`, sobre el árbol final:

- `php artisan view:clear` + `npm run build` + `sha256sum` del CSS.
- `php artisan test`: 292 pasan (1512 aserciones).
- `npx playwright test`: 166 pasan, sin editar ningún spec (`git diff --stat -- tests/e2e` vacío), con axe en claro y oscuro a 375 y 1280 px incluido en `tests/e2e/dark-mode.spec.js`.
- `vendor/bin/pint --test` y `vendor/bin/phpstan analyse`: sin errores.

## RF por RF

| RF   | Resumen                                     | Evidencia                                                                                                                                                                                                                                                           | Resultado |
| ---- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| RF-1 | Una pieza por bloque repetido cubierto      | Siete piezas en `resources/views/components/`; 31 usos (`<x-…` ×28 en `list`, ×3 en `home`); `grep` de `bg-blue-600`, `bg-sky-50`, `bg-red-50 p-2` y del ícono del carrito da 0 copias inline en `home` y `list`.                                                   | PASS      |
| RF-2 | Marcado equivalente en las vistas cubiertas | `ViewMarkupSnapshotTest` (home, lista vacía, lista con pendientes con precio/cantidad/autor y comprado, 404, 503), con fixtures generadas sobre `HEAD`, en verde tras T2-T8 y en la corrida previa al retiro; mutación (quitar `dark:text-red-200`) lo hizo fallar. | PASS      |
| RF-3 | CSS compilado idéntico                      | `app-BlNGjGha.css`, sha256 `9f0501b4799b5fcb3b8cea64352177c9aca9e1d8091a8312f963dcf3e7cadcb3`, igual al de T0 tras `view:clear` + build en cada tarea y al cierre.                                                                                                  | PASS      |
| RF-4 | Clases, `id`, tag y posición reservados     | Snapshot (tag, clases, ids y orden) y `ViewComponentsTest` (`<p>` + `bg-teal-50` + `#export-notice`; `<div>` + `bg-sky-50` + `#reset-undo`; `bg-blue-50`); e2e de `list-order`, `list-price`, `list-budget`, `list-share`, `dark-mode`.                             | PASS      |
| RF-5 | Comportamiento, foco y 44 px sin cambios    | Playwright completo (166) sin editar specs; axe y verificación de foco, teclado y 44 px de `dark-mode.spec.js`.                                                                                                                                                     | PASS      |
| RF-6 | Variante desconocida falla el render        | `ViewComponentsTest`: `notice`, `undo-notice`, `menu-item`, `button.primary` y `button.cancel` lanzan `ViewException` con el mensaje de `InvalidArgumentException`; `empty-state` lanza con un `as` fuera de `li`/`div`.                                            | PASS      |

## RF sin verificación

Ninguno.

## Criterios de finalización

- [x] RF-1 a RF-6 verificados: marcado normalizado, hash del CSS y prueba del error de variante.
- [x] `php artisan test`, Playwright completo sin editar specs, Pint y PHPStan en verde; axe sin violaciones a 375 y 1280 px en claro y oscuro.
- [x] La prueba de marcado se validó con una mutación.
- [x] La prueba de marcado y sus fixtures se retiraron al cierre; quedan el hash del CSS, Playwright y `ViewComponentsTest`.
- [x] Reglas de componentes en `AGENTS.md` y `docs/ui-guidelines.md`; numeración de specs corregida (`009`) y la 007 marcada 1.7.0 en el roadmap.
- [x] Versión 1.7.1 en `CHANGELOG.md` y roadmap en «Hecho ✅».

## Notas

- El snapshot se retiró por decisión de la spec, así que RF-2 ya no se comprueba de forma automática en `HEAD`; lo guardan el hash del CSS y Playwright.
- Una corrida de Playwright en T2 tuvo un fallo intermitente de axe sobre el 404 a 1280 px («Execution context was destroyed»); al repetir `dark-mode.spec.js` pasaron los 48 y las corridas siguientes dieron 166/166.
- Tres campos de texto (`#rename-input`, `#currency-input`, `#budget-input`) quedan en línea a propósito: sus clases difieren de las del resto y unificarlas cambiaría el CSS.
- El normalizador del snapshot ignoraba el espacio en el borde de elementos de bloque, que no se renderiza; las fixtures se regeneraron una vez sobre las vistas originales al añadirlo.
- El roadmap usa los encabezados `## Hecho ✅` y `## Siguiente 🔜`, no `## Done`/`## Next`; la actualización siguió la convención de `AGENTS.md`.
- No hay cambios de modelo ni de migraciones, por lo que `docs/schema.md` no cambia.

## Updated files

- `docs/roadmap.md`: la spec 008 pasa de «Siguiente 🔜» a «Hecho ✅».
- `docs/schema.md`: sin cambios (no hay migraciones ni modelos tocados).
