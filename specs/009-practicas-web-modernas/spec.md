# Spec 009 — Prácticas web modernas en la interfaz

**Estado:** cumplida (1.8.0; tag pendiente)

## Contexto y objetivo

El menú de opciones de la lista y las dos confirmaciones (eliminar lista,
limpiar comprados) se construyeron a mano sobre Alpine: un disclosure con
`x-show`, `click.outside` y un handler de Escape escrito a la mano; y dos
`div` con `role="alertdialog"` manual, foco devuelto con `$nextTick` y sin
Escape, sin backdrop y sin bloqueo de la página. Funcionan, pero son exactamente
las garantías que el navegador ya trae resueltas en sus APIs nativas: capa
superior (_top layer_), cierre al pulsar fuera, Escape, devolución de foco al
disparador, backdrop e inercia de la página.

Además, el menú solo se abre hacia abajo: si el panel no cabe en el viewport se
sale de la pantalla y sus ítems quedan fuera de vista.

Esta feature reemplaza esas piezas por `[popover]` nativo (con polyfill
condicional) y `<dialog>` modal, y ancla el menú al botón con CSS Anchor
Positioning donde esté soportado, para que el panel no se salga del viewport.
Es la continuación directa de la 008, que extrajo estos bloques como componentes
sin cambiar su comportamiento; esta vez el marcado y el comportamiento sí
cambian.

No cambia el contrato de la API, el sync por polling, el modelo de datos, las
acciones del menú ni el resto de la interfaz.

## Usuarios / actores

Quien usa la lista de compras desde un celular (el menú y las confirmaciones
son de la vista de lista). No aparecen actores nuevos; quien mantiene el código
deja de mantener ARIA, foco y posicionamiento a mano.

## Historias de usuario

- H1: Como usuario quiero que al abrir el menú de opciones vea todos sus ítems
  dentro de la pantalla, sin que el panel se salga del viewport.
- H2: Como usuario quiero cerrar una confirmación con Escape (o el gesto
  atrás en el celular) sin ejecutar la acción, y que el foco vuelva al botón
  que la abrió.
- H3: Como usuario quiero que mientras decido si elimino la lista la página
  quede bloqueada detrás del diálogo, para no tocar otra cosa sin querer.
- H4: Como mantenedor quiero que el navegador se encargue de abrir, cerrar,
  enfocar y posicionar menús y confirmaciones, para no mantener ese código a
  mano.

## Requisitos funcionales (criterios de aceptación en EARS)

Definiciones. **Menú de opciones**: el panel `#list-menu` y sus ítems, abierto
desde `#list-menu-button`. **Confirmaciones**: los paneles de «Eliminar lista»
y «Limpiar comprados». **Navegador sin soporte**: sin `popover` en
`HTMLElement.prototype` o sin `CSS.supports('anchor-name: --a')`. **Viewport**:
el área visible de la ventana (la del emulador en los tests).

### Menú de opciones

- RF-1: WHEN the options menu opens, THE SYSTEM shall render it in the browser's top layer, above all page content.
- RF-2: WHEN the options menu is open, THE SYSTEM shall close it on light dismiss (click or tap outside) and on Escape.
- RF-3: WHEN the options menu closes and focus is inside it or on the page body, THE SYSTEM shall return focus to `#list-menu-button`, and shall not take it from any other control.
- RF-4: THE SYSTEM shall keep `aria-expanded` on `#list-menu-button` reflecting the real state of the menu, whatever mechanism opened or closed it.
- RF-5: WHEN the options menu opens with less space below the trigger than the panel height, THE SYSTEM shall keep the whole panel above the bottom edge of the viewport by opening it above the trigger where CSS Anchor Positioning is supported.
- RF-6: IF neither below nor above the trigger there is room for the whole panel, THEN THE SYSTEM shall cap the panel so that it stays within the viewport.
- RF-7: IF the panel has to be capped because no position fits it, THEN THE SYSTEM shall make every menu item reachable by scrolling within the panel.

### Confirmaciones

- RF-8: WHEN the user requests the deletion of the list or the cleanup of the purchased items, THE SYSTEM shall open the corresponding confirmation as a native modal dialog.
- RF-9: WHILE a confirmation is open, THE SYSTEM shall show a backdrop and keep the page behind it inert.
- RF-10: WHEN a confirmation opens, THE SYSTEM shall place initial focus on its safe action («Cancelar»).
- RF-11: WHEN the user presses Escape or performs the mobile back gesture while a confirmation is open, THE SYSTEM shall close it without running its action.
- RF-12: THE SYSTEM shall close a confirmation only through Escape, the mobile back gesture, «Cancelar» or its affirmative control.
- RF-13: WHEN a confirmation closes without running its action, THE SYSTEM shall return focus to the control that opened it.
- RF-14: THE SYSTEM shall run the confirmed action only when the user activates its affirmative control.
- RF-15: WHEN a confirmation is closed without running its action, THE SYSTEM shall let the user open it again from the options menu with its content and actions intact.
- RF-16: WHEN a confirmation is requested while the other one is open, THE SYSTEM shall close the open one before opening the requested one.
- RF-17: THE SYSTEM shall keep `role="alertdialog"` and the `aria-label` on each confirmation, without adding `aria-modal`.

### Degradación

- RF-18: IF the browser lacks native popover support, THEN the feature-detected polyfill shall provide the same opening, light-dismiss, Escape and focus-return behavior.
- RF-19: IF the browser lacks CSS Anchor Positioning, THEN the menu shall keep the placement it has today (below the trigger, right-aligned), with the guarantees of RF-6 and RF-7 still applying.

### Accesibilidad y regresión

- RF-20: WHILE in light or dark scheme, THE SYSTEM shall render the open options menu and each open confirmation with WCAG AA contrast (4.5:1 for text, 3:1 for components and focus indicators), 44 px touch targets, visible focus rings and hover states distinguishable from rest, verified with axe (`wcag2a`, `wcag2aa`, `wcag21aa`) with no violations at 375 and 1280 px.
- RF-21: THE SYSTEM shall keep unchanged the reserved ids (`#list-menu`, `#list-menu-button`, `#currency-chip`, `#budget-chip`), the reserved notice background classes and the `#list-app` scopes.
- RF-22: THE SYSTEM shall give each new element its own id or semantic class, never a reserved notice background class.
- RF-23: THE SYSTEM shall keep the full e2e suite passing, with edits limited to the specs that locate or open the options menu and the confirmations, without deleting or weakening any assertion.
- RF-24: WHEN a client that holds the current shell cache loads the app after this release, THE SYSTEM shall replace that cache with a new version, because the app-shell markup changes.

## Requisitos no funcionales

- **Dependencia nueva única y justificada** (constitución 1): `@oddbird/popover-polyfill`, con versión exacta pineada, importada de forma condicional por feature-detect (`'popover' en HTMLElement.prototype`) y solo cuando falte el soporte nativo. No hay polyfill de CSS Anchor Positioning ni de Invoker Commands: no se usan `command`/`commandfor` (exigen Safari 26.2). La justificación detallada va en `plan.md`.
- **Alpine sigue como conductor**: `menuOpen`, `confirmingDelete` y `confirmingPurge` permanecen como fuente de verdad, sincronizados con los eventos nativos (`toggle`, `close`); la apertura se hace con `showPopover()`/`showModal()`. Conserva así los tests que manipulan el estado y los flujos de foco existentes (renombrar/moneda/presupuesto devuelven el foco a `$refs.menuButton`).
- **Vistas delgadas** (constitución 9): clases de Tailwind literales, elementos nuevos con sus variantes `dark:` desde el principio, backdrop y posicionamiento estilados en `resources/css/app.css`, sin `<script>` ni `<style>` inline en Blade.
- **Patrón disclosure conservado**: los ítems del menú siguen siendo botones normales; no se añade ARIA de menú sin su contrato de navegación con flechas.
- **Verificación como puerta** (constitución 3): `php artisan test`, `npx playwright test`, Pint y Larastan en verde; axe en claro y en oscuro.
- **Mobile-first** (constitución 10): verificación a 375 y 1280 px.

## Casos límite

- Menú abierto al rotar o redimensionar la ventana: el navegador recalcula el
  anclaje; sin soporte de anchor, el panel sigue a su contenedor como hoy.
- Escape en el menú lo cierra y devuelve el foco al botón (aserción existente
  en `list-weekly.spec.js` que debe seguir en verde).
- Escape en una confirmación la cierra sin ejecutar la acción (RF-11);
  reabrirla desde el menú funciona (RF-15).
- Clic fuera del menú (light dismiss) lo cierra y `aria-expanded` queda
  coherente (RF-2, RF-4).
- Clic en el backdrop de una confirmación no la cierra (RF-12): el cierre es
  por Escape, «Cancelar» o la acción afirmativa.
- iOS Safari sin soporte de popover (anteriores a 17; MDN Browser Compat Data
  8.1.12, `html.global_attributes.popover`): entra el polyfill
  (RF-18); su CSS debe usar el pseudoabierto combinado que la guía exige para
  el polyfill, para no romper el estado abierto.
- Firefox sin CSS Anchor Positioning: colocación actual y sin corte igual
  (RF-19).
- El menú con «Reiniciar comprado» oculto (`x-show="hasPurchased"`) dentro del
  popover: los ítems condicionales siguen apareciendo y desapareciendo según el
  estado.
- El panel antes de abrirse no debe parpadear visible: sin soporte nativo, el
  atributo `popover` por sí solo no lo oculta, así que el CSS debe ocultarlo
  hasta que se abra.
- Lista con 7 ítems (menú de ≈316 px de alto) en un viewport corto (ventana
  dividida, celular apaisado): entra por RF-5 o RF-6/RF-7, nunca cortado por
  la mitad.
- Build fallido: el menú y las confirmaciones pierden estilo pero siguen
  siendo operables como elementos nativos.

## Fuera de alcance

- Formularios en línea (renombrar, moneda, presupuesto), panel QR,
  sugerencias del nombre y «Quitar de mis listas» del home.
- Invoker Commands (`command`/`commandfor`) y su polyfill.
- Polyfill de CSS Anchor Positioning.
- Animaciones o transiciones de apertura de los overlays.
- Cambios de API, sync, modelo de datos, rutas o del service worker más allá
  de `CACHE_VERSION`.
- Páginas independientes del build (`offline`, `errors/*`).
- Auditoría de otros patrones de la skill `modern-web-guidance` fuera del menú
  y las confirmaciones.

## Criterios de finalización

- [x] RF-1 a RF-24 verificados con Playwright (apertura/cierre del popover con
      click, teclado y light dismiss; flip y scroll interno en viewport corto;
      diálogo modal con backdrop, Escape, foco inicial y retorno; reapertura
      tras Escape; polyfill por feature-detect con prueba de mutación) y con
      Pest donde toque (`CACHE_VERSION` nueva en `ServiceWorkerTest`).
- [x] Nuevos e2e: menú completo dentro del viewport en pantalla corta, Escape
      cierra la confirmación sin ejecutar la acción y devuelve el foco, el
      backdrop no cierra, reapertura tras Escape, y ninguna aserción existente
      eliminada.
- [x] `php artisan test`, `npx playwright test`, `vendor/bin/pint --test` y
      `vendor/bin/phpstan analyse` en verde, y axe sin violaciones a 375 y
      1280 px en claro y en oscuro con el menú y cada confirmación abiertos.
- [x] Prueba de mutación de la garantía sin corte (romper el gateo `@supports`
      o la altura máxima del panel hace fallar el e2e).
- [x] `AGENTS.md` y `docs/ui-guidelines.md` documentan la convención nueva
      (popover/dialog, backdrop, ids de las confirmaciones) y las clases
      reservadas vigentes.
- [x] `CACHE_VERSION` `v7`, versión **1.8.0** en `CHANGELOG.md` y roadmap en
      «Hecho ✅» tras `/sdd:validate`.

## Dudas abiertas

Ninguna que bloquee el plan. Las tres decisiones que cambian qué se construye
(compatibilidad, modalidad de las confirmaciones y alcance) están respondidas
en Clarificaciones; el resto de los casos límite tiene respuesta por defecto
nativo o queda cubierto por un RF.

## Clarificaciones

### Fase 2 — spec inicial

Decisiones del usuario (2026-12-07) sobre las opciones del análisis previo del
repo; revisables antes de `/sdd:plan`.

- **Compatibilidad**: polyfill de popover por feature-detect más posicionamiento
  nativo gateado con `@supports`; sin polyfill de anchor (Firefox conserva el
  comportamiento actual) ni de Invoker Commands. Es la única dependencia nueva.
- **Confirmaciones**: `<dialog>` modal con backdrop (regla de la guía para
  confirmaciones), no panel inline.
- **Alcance**: menú de opciones y las dos confirmaciones de la vista de lista;
  nada más.
- **Conductor**: Alpine conserva su estado como fuente de verdad sincronizado
  con los eventos nativos; no se usa apertura declarativa
  (`popovertarget`/`command`), para no añadir dependencias ni romper los tests
  que fijan estado directamente (`dark-mode.spec.js`).
- **`role="alertdialog"`**: se conserva como refinamiento sobre el `role="dialog"`
  nativo (es una confirmación destructiva y mantiene el locator de
  `dark-mode.spec.js:302`); verificado en ARIA in HTML (fila `dialog`: el rol
  permitido es `alertdialog`, el `dialog` explícito no se recomienda) → válido.
  Sin `aria-modal` ni focus trap manual (RF-17).
- **Backdrop**: sin `closedby`, así el clic fuera no cierra — comportamiento
  nativo idéntico en todos los navegadores y más seguro para acciones
  destructivas; evita el fallback en JS que la guía exige para `closedby` en
  Safari.
- **Geometría del menú (hallazgo del análisis)**: en el layout actual el menú
  nace en la parte superior del documento (el botón está a ≈130 px del borde
  superior) y con 7 ítems mide ≈316 px, así que «voltear hacia arriba» casi
  nunca cabe: la garantía observable de no corte está en RF-6 y RF-7 (acotar
  la altura del panel y hacer scroll interno) y el flip de RF-5 cubre el eje
  disponible y los layouts futuros.
- **Ediciones de tests**: se admiten solo en los specs que localizan o abren el
  menú y las confirmaciones, sin eliminar ni suavizar aserciones (RF-23).
- **Versión y slug**: 1.8.0, `specs/009-practicas-web-modernas/`.

### Fase 3 — clarify (2026-12-07)

Revisión QA de la spec: dos hallazgos resueltos con el usuario y dos
ambigüedades de redacción corregidas sin cambiar alcance.

- **Foco tras la acción afirmativa de «Limpiar comprados»**: RF-13 decía que
  el foco vuelve al control que abrió la confirmación en todo cierre; hoy,
  tras limpiar con éxito, el foco va a `#new-item`. Decisión: conservar el
  foco en `#new-item` tras el éxito → RF-13 acotado a «closes without running
  its action» (tocó RF-13).
- **Dos confirmaciones abiertas a la vez**: hoy es posible (menú → «Eliminar
  lista» con la de limpieza abierta) y con `<dialog>` modal serían dos modales
  apilados. Decisión: mutua exclusión → RF-16 nuevo (tocó RF-16; el resto de
  los RF se renumeró: `alertdialog` es ahora RF-17, degradación RF-18/RF-19,
  accesibilidad y regresión RF-20 a RF-24).
- **«Insufficient space below» (RF-5)**: ambigua → cuantificada como «less
  space below the trigger than the panel height» (tocó RF-5).
- Sin conflictos con la constitución; los casos límite detectados (confirmación
  más alta que un viewport corto, lista borrada por otro dispositivo con el
  diálogo abierto, Escape con página scrolleada) los cubre comportamiento
  nativo o el manejo de error existente, sin RF nuevo.

### Fase 8 — corrección tras revisión de T0–T7 (2026-12-07)

Revisión del commit de T0–T7 contra la spec y el navegador real. Sin cambio de
alcance; se acotan o aclaran tres puntos:

- **RF-3** acotado a «foco dentro del panel o en `body`», que es lo que el plan
  y el código ya hacían (no se le quita el foco a otro control).
- **RF-19**: la base «debajo del botón y alineada a la derecha» exige, con
  popover nativo, calcular la posición en JS al abrir, porque el panel vive en
  la capa superior y su bloque contenedor es el viewport, no el contenedor
  `relative`.
- **Versión de Safari** del caso límite del polyfill: la cifra «18.3» no estaba
  verificada y se retira; con MDN Browser Compat Data 8.1.12 el atributo
  `popover` llega en Safari y Safari iOS 17 (Chrome 114, Firefox 125).

## Cambios

### CHG-1 — 2026-12-08 — Correcciones de la home y de «Quitar de mis listas» fuera de alcance original

- Tipo: add (registro retroactivo; el código ya estaba en el árbol de trabajo)
- RF: ninguno. Ajusta «Fuera de alcance», que excluía «Quitar de mis listas».
- Motivo: tres correcciones menores de interfaz hechas durante la feature,
  sin relación con los overlays nativos:
  - Crear una lista con el nombre vacío muestra el aviso en línea «Escribe un
    nombre para la lista.» y no envía la petición (el formulario pasa a
    `novalidate`); el aviso se limpia al escribir.
  - «Quitar de mis listas» olvida la lista en este dispositivo y vuelve a la
    home en vez de dejar al usuario en una vista que ya no la recuerda; la
    lista sigue existiendo en el servidor.
  - Las confirmaciones nombran la lista y cuentan sus ítems o los comprados,
    deshabilitan el botón mientras se envía («Eliminando…», «Limpiando…»),
    muestran su error de red dentro del diálogo, bloquean el scroll de la
    página de atrás y entran y salen con una animación corta (fundido de
    100 ms con movimiento reducido).
  - Escape cierra los editores de moneda y presupuesto y devuelve el foco al
    botón de opciones, como el de renombrar.
  - Los diálogos repiten el texto de error mientras están cerrados, por lo
    que un e2e heredado (`list-weekly`) filtra al aviso visible.
- Verificación: `tests/e2e/home.spec.js` y `list-memory.spec.js`.
