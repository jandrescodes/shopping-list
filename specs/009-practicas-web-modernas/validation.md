# Validación — Spec 009 · Prácticas web modernas en la interfaz

**Date:** 2026-12-08

Veredicto: **spec cumplida, con una desviación aceptada por el usuario (2026-12-07)**. Los 24 RF pasan salvo la mitad de RF-11 que corresponde al gesto atrás del celular: no es verificable en Chromium de escritorio (`page.goBack()` navega fuera de la página) y no se probó a mano. Escape, «Cancelar» y la afirmativa de RF-11 sí están cubiertos.

## Verificación ejecutada

Comandos de `AGENTS.md`, sobre el árbol final:

- `php artisan test`: 292 pasan (1512 aserciones).
- `npx playwright test`: 220 pasan, solo Chromium.
- `vendor/bin/pint --test` y `vendor/bin/phpstan analyse`: sin errores.
- Mutaciones del cierre, cada una revertida después: sin `max-height` → fallan 667×375 y el panel con tope; `@supports` cambiado → falla la inspección del CSS compilado; sin `--menu-max` → fallan los mismos dos; sin `--menu-top` → falla el fallback sin anchor; `hasNativePopover = false` → fallan «native path never requests» y el fallback.

## RF por RF

| RF    | Resumen                                              | Evidencia                                                                                                                                                                  | Resultado                  |
| ----- | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| RF-1  | Menú en top layer                                    | `list-overlays`: «the menu renders in the top layer above any stacked content»                                                                                             | PASS                       |
| RF-2  | Light dismiss y Escape cierran el menú               | `list-overlays`: «light dismiss closes the menu…», «Escape closes the menu…»; clic y toque sobre el botón con el menú abierto                                              | PASS                       |
| RF-3  | Foco al botón solo si estaba en el panel o body      | «Escape closes the menu and returns focus to its button»; `list-weekly` «Escape devuelve el foco al botón»                                                                 | PASS                       |
| RF-4  | `aria-expanded` refleja el estado real               | Aserciones de `aria-expanded` en los tests de light dismiss, Escape y botón; sincronía por comparación con `:popover-open`                                                 | PASS                       |
| RF-5  | Panel entero dentro del viewport (flip arriba)       | «the open menu stays inside the viewport at WxH…» a 375×667, 375×500, 667×375 y 1280×800; mutación de `@supports` y de `--menu-max`                                        | PASS                       |
| RF-6  | Cota de altura si no cabe                            | «with more items than the space allows the panel is capped…»; mutaciones de `max-height` y `--menu-max`                                                                    | PASS                       |
| RF-7  | Todos los ítems alcanzables con scroll interno       | Mismos tests de RF-5 (cada ítem alcanzable) y del panel con tope                                                                                                           | PASS                       |
| RF-8  | Confirmaciones como diálogo modal nativo             | «the delete confirmation opens as a modal…», «the purge confirmation opens as a modal…» (`:modal`); mutación `show()` los hace fallar                                      | PASS                       |
| RF-9  | Backdrop y página inerte                             | Mismos tests (página inerte) y `dialog::backdrop` en `app.css`                                                                                                             | PASS                       |
| RF-10 | Foco inicial en «Cancelar»                           | Mismos tests de apertura de ambas confirmaciones                                                                                                                           | PASS                       |
| RF-11 | Escape o gesto atrás cierran sin ejecutar            | Escape: «Escape closes the delete/purge confirmation without…». Gesto atrás: `page.goBack()` navega fuera de la página en Chromium de escritorio, sin test posible         | PASS (desviación aceptada) |
| RF-12 | Solo Escape, atrás, «Cancelar» o la afirmativa       | «clicking the backdrop does not close…» (ambas); `closedby` ausente (mutación `closedby="any"` hace fallar 2)                                                              | PASS                       |
| RF-13 | Foco al invocador al cerrar sin ejecutar             | Escape y «Cancel closes…» de ambas: foco al botón del menú y a «Limpiar comprados»                                                                                         | PASS                       |
| RF-14 | Acción solo con la afirmativa                        | Escape y Cancelar no eliminan ni limpian; «confirming the deletion…» y «confirming the purge…» ejecutan                                                                    | PASS                       |
| RF-15 | Reapertura con contenido y acciones intactos         | «…reopens after Escape with its content intact» (eliminar y limpiar)                                                                                                       | PASS                       |
| RF-16 | Exclusión mutua de confirmaciones                    | «opening the delete/purge confirmation while the other one is open…»; mutación de las dos líneas del `$watch` falla ambos                                                  | PASS                       |
| RF-17 | `role="alertdialog"`, `aria-label`, sin `aria-modal` | `list.blade.php` (2 `role="alertdialog"`, ambos con `aria-label`, sin `aria-modal`); axe sin violaciones con cada confirmación abierta                                     | PASS                       |
| RF-18 | Polyfill por feature-detect                          | «the menu stays hidden until it is opened when the polyfill path is forced» (espera el chunk); «the native path never requests the polyfill chunk»; mutación del detect    | PASS                       |
| RF-19 | Sin Anchor Positioning: abajo y a la derecha         | «without Anchor Positioning the native panel still opens below its button, right-aligned» (parchea `CSS.supports`); mutación de `--menu-top`                               | PASS                       |
| RF-20 | AA, 44 px y foco visible en claro y oscuro           | `dark-mode.spec.js`: 12 auditorías axe (menú, eliminar, limpiar × 375/1280 × claro/oscuro) sin violaciones; `min-h-11` en los ítems                                        | PASS                       |
| RF-21 | Ids y clases reservadas intactos                     | Suite e2e completa (220); los specs heredados solo cambian donde el mecanismo lo exige (`dark-mode`, solo añade auditorías; `list-weekly`, filtro a lo visible; `list-memory`, CHG-1); `git diff` de `AGENTS.md` y `docs/ui-guidelines.md` sin clases reservadas                                    | PASS                       |
| RF-22 | Elementos nuevos con id o clase propia               | `#confirm-delete`, `#confirm-purge`; ningún fondo reservado en el diff de vistas                                                                                           | PASS                       |
| RF-23 | Suite e2e completa sin debilitar aserciones          | 220 pasan; ninguna aserción heredada se elimina ni se suaviza (ver RF-21 para las tres ediciones). `list-overlays.spec.js` sustituyó 2 tests del commit anterior (flip y alcance en pantalla corta) por pruebas de geometría real | PASS                       |
| RF-24 | Cache del shell reemplazado                          | `ServiceWorkerTest`: «versions the cache as v7…»; `sw.js` con `CACHE_VERSION = 'v7'`                                                                                       | PASS                       |

## FR sin verificación

- **RF-11, gesto atrás (mitad del requisito):** sin prueba automática ni manual. Desviación aceptada por el usuario; queda como verificación manual opcional en celular (abrir cada confirmación, hacer el gesto atrás y comprobar que cierra sin ejecutar la acción y sin salir de la lista).

## Criterios de finalización

- [x] RF-1 a RF-24 verificados con Playwright y Pest, salvo el gesto atrás de RF-11 (ver arriba).
- [x] Nuevos e2e: menú dentro del viewport en pantalla corta, Escape sin ejecutar y con foco devuelto, backdrop no cierra, reapertura tras Escape; ninguna aserción existente eliminada de los specs heredados.
- [x] `php artisan test`, `npx playwright test`, `pint --test` y `phpstan analyse` en verde; axe sin violaciones a 375 y 1280 px en claro y oscuro.
- [x] Mutación de la garantía sin corte: romper `@supports` o la altura máxima hace fallar el e2e.
- [x] `AGENTS.md` y `docs/ui-guidelines.md` documentan la convención y las clases reservadas.
- [x] `CACHE_VERSION` `v7` y entrada **1.8.0** en `CHANGELOG.md`.
- [x] Roadmap en «Hecho ✅».

## Notes

- Solo se corrió Chromium; Safari y Firefox no se verificaron, el polyfill no se probó en un iOS real (Safari anterior a 17, versión mínima con `popover` según MDN Browser Compat Data 8.1.12).
- La suite completa tarda unos 13 minutos; `dark-mode.spec.js` es el archivo lento.

## Updated files

- `docs/roadmap.md`: spec 009 movida de «Siguiente 🔜» y backlog a «Hecho ✅».
- `docs/schema.md`: sin cambios; la feature no toca migraciones ni modelos (`git diff` de `app/` y `database/` vacío).
