# Plan técnico — Spec 008

## Estado de partida del repo

Release 1.7.0 (spec 007) cerrada. Baseline esperada: 281 Pest y 166
Playwright en verde (T0 registra los conteos reales). Contexto que condiciona
el plan:

- No existe `resources/views/components/` ni `app/View/`. Las vistas
  `home` (67 líneas) y `list` (522) repiten los bloques cubiertos con cadenas
  largas de clases claras y `dark:`.
- Conteo verificado en el código de las apariciones a sustituir: avisos 5,
  avisos de deshacer 2, ítems del menú 7, estados vacíos 3, campos de texto 5,
  botones primarios 5 y botones de cancelar 4: **31 piezas** (el «unos 34» de
  la spec cuenta además los botones internos de los avisos de deshacer).
- `resources/css/app.css` ya declara `@source '../**/*.blade.php'`, así que
  `components/` entra en el escaneo de Tailwind sin tocar la configuración.
  También escanea `storage/framework/views/*.php`: las vistas compiladas viejas
  pueden mantener vivas clases que ya no existen, por lo que la comparación de
  CSS se hace tras `php artisan view:clear`.
- El nombre del CSS compilado lleva hash de contenido
  (`public/build/manifest.json`, p. ej. `assets/app-hkBcF--v.css`): mismo hash
  = mismo CSS.
- `tests/Pest.php` aplica `withoutVite()` a todo `Feature`, y el CI no corre
  Playwright: la puerta e2e es local.
- Los locators e2e fijan tag, clase de fondo e `id` de cada aviso
  (`#list-app p.bg-red-50`, `p[role="alert"]`, `div.bg-blue-50`, `.bg-amber-50`,
  `#reset-undo`, `#export-notice`, `#budget-alert`), y `ListPageTest` fija
  regex sobre el HTML (`line-through[^>]*>Comprado<`, el literal
  `<template x-for="item in items"`, un solo `item-price` antes del template).
- Cuatro comportamientos de Blade condicionan el diseño de las piezas
  (verificados leyendo `ComponentAttributeBag` del vendor):
    1. En la etiqueta de un componente, `:attr="…"` es una **expresión PHP**;
       un atributo de Alpine se escribe `::attr` y se imprime como `:attr`.
    2. Un atributo sin valor sale como `clave="clave"`: válido para `x-cloak`,
       `required` y `readonly`; roto para `x-on:mousedown.prevent` y
       `x-sort:handle`.
    3. `merge()` pone primero las clases de la pieza y luego las recibidas;
       solo deduplica cadenas enteras, no clases sueltas.
    4. Los valores se recortan con `trim` y una `"` se convierte en `\"`: las
       expresiones de Alpine dentro de componentes llevan solo comillas simples.

## Estructura de módulos

Todos son **componentes anónimos** (sin clase PHP, sin lógica de negocio):

| Pieza              | Archivo                               | Sustituye                                         | RF               |
| ------------------ | ------------------------------------- | ------------------------------------------------- | ---------------- |
| `x-notice`         | `components/notice.blade.php`         | 5 avisos `<p>` (`list` L14, 19, 27, 28, 35)       | RF-1, RF-4, RF-6 |
| `x-undo-notice`    | `components/undo-notice.blade.php`    | 2 avisos de deshacer `<div>` (`list` L44, 56)     | RF-1, RF-4, RF-6 |
| `x-menu-item`      | `components/menu-item.blade.php`      | 7 botones del menú (`list` L101-135)              | RF-1, RF-6       |
| `x-empty-state`    | `components/empty-state.blade.php`    | 3 estados vacíos (`list` L323, 459; `home` L35)   | RF-1             |
| `x-text-input`     | `components/text-input.blade.php`     | 5 campos (`list` L238, 262, 267, 272; `home` L21) | RF-1             |
| `x-button.primary` | `components/button/primary.blade.php` | 5 botones (`list` L80, 151, 170, 252; `home` L23) | RF-1, RF-6       |
| `x-button.cancel`  | `components/button/cancel.blade.php`  | 4 botones (`list` L155, 174, 220, 514)            | RF-1, RF-6       |

Fuera de las piezas (RF-2, RF-3): el snapshot de marcado
(`tests/Feature/ViewMarkupSnapshotTest.php`, helper de normalización y
`tests/Fixtures/markup/`) y la prueba de variantes
(`tests/Feature/ViewComponentsTest.php`). Las dos son temporales o de
guarda; ver «Verificación» y «Cierre».

## Modelo de datos

Stateless: sin migraciones, sin modelos nuevos, sin cambios en la API.

## Contrato de cada pieza

Regla común: **la variante va por prop; `class` solo añade** (nunca se pasa una
utilidad que choque con una de la pieza). Cada variante es una cadena de clases
**literal y completa**; ninguna se compone por interpolación. Una variante
fuera del conjunto lanza `InvalidArgumentException` (RF-6). El resto de
atributos (`id`, `x-*`, `role`, `style`, `::aria-*`) pasan por
`$attributes->merge()`.

- **`x-notice`** — `tone`: `red | amber | green | gray | teal`. Siempre `<p>`.
  Base `mb-3 rounded-lg p-2 text-sm`. Tonos (clases actuales exactas):
    - `red`: `bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-200`
    - `amber`: `bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200`
    - `green`: `bg-green-50 text-green-800 dark:bg-green-950 dark:text-green-200`
    - `gray`: `bg-gray-100 dark:bg-gray-800 dark:text-gray-200` (sin color de texto en claro: se conserva)
    - `teal`: `bg-teal-50 text-teal-900 dark:bg-teal-950 dark:text-teal-200`
- **`x-undo-notice`** — `tone`: `sky | blue`; `action`: expresión Alpine del
  clic (solo comillas simples). Siempre `<div>`; el mensaje va por slot y el
  botón «Deshacer» lo pinta la pieza con el área táctil `before:` actual.
    - `sky`: contenedor `bg-sky-50 dark:bg-sky-950 dark:text-sky-200`, botón `text-sky-800 dark:text-sky-200`
    - `blue`: contenedor `bg-blue-50 dark:bg-blue-950 dark:text-blue-200`, botón `text-blue-700 dark:text-blue-300`
- **`x-menu-item`** — `variant`: `default | danger`; `between`: booleana que
  añade `justify-between gap-2`. Siempre `<button type="button">`. Los dos
  ítems con `aria-label` dinámico pasan `::aria-label` y el `#currency-chip` /
  `#budget-chip` van en el slot.
- **`x-empty-state`** — `as`: `li | div`; `dashed`: booleana que añade el
  borde punteado de `home`. El ícono del carrito vive dentro de la pieza; el
  texto va por slot.
- **`x-text-input`** — sin variantes (un solo estilo). El ancho llega por
  `class` (`w-full` o `min-w-0 flex-1`: solo añade). Atributos dinámicos por
  `::placeholder`, `::aria-expanded`, `::aria-activedescendant`. El `<label
class="sr-only">` **no** entra: en el campo de ítem es hermano del
  contenedor.
- **`x-button.primary`** — `size`: `compact | regular`. `type="submit"` por
  defecto (las e2e buscan `button[type="submit"]`). `compact`:
  `shrink-0 rounded-lg bg-blue-600 min-h-11 px-3 text-sm font-semibold text-white`;
  `regular`: `shrink-0 rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white`
  (el `disabled:opacity-50` de «Crear» se añade por `class`).
- **`x-button.cancel`** — `tone`: `muted | plain`. `type="button"`.
    - `muted`: `min-h-11 shrink-0 rounded-lg px-3 text-sm text-gray-500 hover:text-red-600 dark:text-gray-400 dark:hover:text-red-400`
    - `plain`: `min-h-11 rounded-lg px-3 text-gray-600 dark:text-gray-300`

## Algoritmos no triviales

### Normalizador del snapshot de marcado (RF-2)

Entrada: HTML renderizado. Salida: una línea por token, comparable en texto.

1. Trocear con regex en comentarios, etiquetas y texto (no `DOMDocument`:
   libxml con HTML4 no maneja bien `:class` ni `x-on:`).
2. Comentarios Blade/HTML: descartados.
3. Por etiqueta: decodificar entidades; ordenar atributos alfabéticamente;
   ordenar y deduplicar las clases de `class`; quitar el `;` final de
   `style`; tratar `clave="clave"` como atributo booleano vacío.
4. Texto: colapsar espacios; descartar nodos solo de espacios; conservar el
   espacio inicial/final de un texto no vacío.
5. Valores variables del entorno: `data-item-id`, `data-slug`, `data-version`
   se sustituyen por marcadores; la fecha y el CSRF no aparecen en estas
   vistas.

Casos límite: espacio entre una etiqueta y su texto (la regex de
`ListPageTest` exige `…line-through…>Comprado<` pegado, así que una pieza no
puede añadir espacios dentro de ese `span`, que además queda fuera); atributos
con `>` dentro de comillas (las expresiones de `x-on:click` llevan `=>`); el
`<template x-for>` se trata como etiqueta normal.

### Escenarios del snapshot

`home`; lista vacía; lista con ítems (pendiente con precio, cantidad y autor;
pendiente sin precio; comprado con precio); 404 (`/l/no-existe`) y 503
(`view('errors.503')->render()`). Datos fijos: `ShoppingList::$slugGenerator`
con un slug constante, `version` explícita. Regeneración con
`UPDATE_MARKUP_SNAPSHOTS=1`; por defecto el test compara y falla con un diff
legible.

## Decisiones técnicas

| #   | Decisión                                                                                                                  | Alternativa descartada y por qué                                                                                                                                                                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Componentes **anónimos**.                                                                                                 | Componentes de clase en `app/View/Components`: no hay lógica que alojar, añaden clases que Larastan analiza y separan el HTML en dos sitios.                                                                         |
| D2  | Variante por prop con **mapa de cadenas literales**; variante desconocida lanza excepción.                                | `bg-{{ $tone }}-50`: Tailwind no detecta clases interpoladas y el aviso saldría sin fondo. Un `?? ''` silencioso: produciría un elemento sin estilo sin avisar (RF-6).                                               |
| D3  | `class` pasada desde fuera **solo añade**.                                                                                | Permitir que sobrescriba: `merge()` no resuelve conflictos entre utilidades y gana el orden del CSS, no del atributo; el cambio sería invisible en el marcado y sorprendente.                                        |
| D4  | Cada pieza conserva el **tag** actual (`<p>` los avisos, `<div>` el deshacer).                                            | Tag configurable para todo: los locators e2e fijan `p.bg-red-50` y `div.bg-blue-50`; solo `x-empty-state` necesita `as` porque sus tres usos ya son `li`/`div`.                                                      |
| D5  | Regresión por **marcado normalizado + CSS idéntico**.                                                                     | Capturas visuales (`toHaveScreenshot`): redundantes con marcado igual y CSS byte a byte igual; añadirían fixtures binarias frágiles. Solo Playwright: no detecta un cambio de clases que ningún test mira.           |
| D6  | Snapshot con **normalizador propio por regex** (~40 líneas), sin dependencia.                                             | `DOMDocument`/`symfony/dom-crawler`: reescriben o rechazan los atributos `:class`/`x-on:` y ocultan justo las diferencias que se quieren ver; una dependencia nueva choca con la constitución 1.                     |
| D7  | La prueba de marcado y sus fixtures **se retiran al cierre**.                                                             | Dejarla como guarda permanente: cada ajuste visual futuro obligaría a regenerarla. El hash del CSS y Playwright siguen como guarda.                                                                                  |
| D8  | Fuera de alcance: filas de ítem y todo bajo `x-sort`, paneles, formularios en línea, filas de total.                      | Extraerlos: dependen de directivas Alpine sin valor (`x-sort:handle`, `x-on:mousedown.prevent`), de `data-move`, de `commitEditOnFocusOut` y de locators por posición; el ahorro (2 usos con variantes) no compensa. |
| D9  | Nombres en inglés (`notice`, `undo-notice`, `menu-item`, `empty-state`, `text-input`, `button.primary`, `button.cancel`). | Español: el código va en inglés (constitución 8).                                                                                                                                                                    |

## Riesgos

| Riesgo                                                                                                                                              | Mitigación / por qué se acepta                                                                                                      |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `:attr` evaluado como PHP en vez de pasado a Alpine (`list` L108, 115, 234, 266): la vista da 500.                                                  | Escribir `::attr`; `ListPageTest` y el snapshot lo detectan al primer render.                                                       |
| Atributo Alpine sin valor convertido en `clave="clave"`.                                                                                            | Ningún componente cubre `x-sort:handle` ni `x-on:mousedown.prevent` (fuera de alcance); los `x-cloak`/`required` pasan sin efecto.  |
| Un aviso cambia de tag o de fondo y rompe los locators (`p.bg-red-50`, `div.bg-blue-50`, `.bg-amber-50:visible`, `#budget-alert` sin otros fondos). | D4; el snapshot compara tag y clases de cada aviso; Playwright completo en cada tarea.                                              |
| `[role="alertdialog"]` con `.first()` depende de que el panel de borrar vaya antes que el de limpiar.                                               | Los paneles no se tocan; el snapshot fija el orden del DOM.                                                                         |
| `button[type="submit"]:has-text(...)` y el único «Guardar» visible.                                                                                 | `x-button.primary` imprime `type="submit"` por defecto; cada uso se verifica en el snapshot.                                        |
| La expresión de `x-on:click` con `=>` o comillas dobles se rompe al pasar por el atributo del componente.                                           | Solo comillas simples; **T5 (`x-menu-item`) hace de prueba de humo** del parser de etiquetas antes de seguir con el resto.          |
| El CSS cambia por una clase escrita en un comentario, o desaparece por borrar su último uso literal.                                                | Hash del CSS tras `view:clear` + build en cada tarea; si cambia, se compara el CSS y se corrige antes de avanzar.                   |
| Vistas compiladas viejas en `storage/framework/views` mantienen clases vivas y enmascaran una pérdida.                                              | `php artisan view:clear` antes de cada build comparado.                                                                             |
| El snapshot da falsos positivos por espacios en contenido en línea.                                                                                 | El normalizador conserva el espacio inicial/final de texto no vacío; un diff ambiguo se resuelve a mano, no regenerando a ciegas.   |
| El CI no corre Playwright: un fallo e2e llegaría a `main`.                                                                                          | La puerta e2e se corre en local antes de cada commit (ya es regla de `AGENTS.md`).                                                  |
| `public/sw.js` cachea `/` en el shell: HTML distinto sin subir `CACHE_VERSION`.                                                                     | Aceptado: con marcado equivalente y CSS idéntico el shell cacheado es equivalente; si el snapshot difiere, se sube `CACHE_VERSION`. |

## Estrategia de verificación

Puerta de cada tarea de vistas (`AGENTS.md`): `php artisan view:clear`,
`npm run build`, hash del CSS igual al de T0, `php artisan test`,
`npx playwright test` completo (sin editar ningún spec), `vendor/bin/pint` y
`vendor/bin/phpstan analyse`.

- **RF-1**: tras cada tarea, `grep` de la cadena de clases de la pieza en
  `home`/`list` no encuentra copias inline; la pieza se usa en todas sus
  apariciones.
- **RF-2**: `ViewMarkupSnapshotTest` en `HEAD` (fixtures generadas antes de
  tocar nada) pasa tras cada tarea. **Prueba de mutación**: quitar
  `dark:text-red-200` del tono `red` hace fallar el test.
- **RF-3**: `sha256sum` del CSS de `public/build/assets/app-*.css` igual al
  anotado en T0.
- **RF-4**: el snapshot cubre ids, tags y orden; los e2e que localizan avisos
  (`list-order`, `list-price`, `list-budget`, `list-share`, `dark-mode`) pasan.
- **RF-5**: Playwright completo (166) más `tests/e2e/dark-mode.spec.js` con
  axe a 375 y 1280 px en claro y oscuro.
- **RF-6**: `ViewComponentsTest`: por cada pieza con variantes,
  `Blade::render('<x-… tone="inexistente" />')` falla (Laravel lo envuelve en
  `ViewException`; se comprueba la excepción previa `InvalidArgumentException`).

## Cobertura de RF

| RF   | Parte del plan que lo cubre                                                    |
| ---- | ------------------------------------------------------------------------------ |
| RF-1 | Las siete piezas y la sustitución de sus 31 apariciones (T2-T8).               |
| RF-2 | `ViewMarkupSnapshotTest` + normalizador (T1) como puerta de cada tarea.        |
| RF-3 | Hash del CSS de T0 comparado tras `view:clear` + build en cada tarea; D2 y D3. |
| RF-4 | D4, tonos con clases exactas y ids pasados por `merge()`; snapshot y e2e.      |
| RF-5 | Playwright completo y axe en cada tarea; D8 deja fuera lo acoplado a Alpine.   |
| RF-6 | Mapa de variantes con excepción (D2) y `ViewComponentsTest`.                   |
