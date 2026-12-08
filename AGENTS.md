# AGENTS.md — Lista de compras familiar

## Proyecto

PWA de listas de compras compartidas en familia. API REST en Laravel 12 + MySQL;
frontend Blade + Alpine.js instalable como PWA (manifest + service worker).
Sincronización entre dispositivos por polling HTTP (sin WebSockets), para poder
correr en el hosting compartido Premium de Hostinger. Sin cuentas de usuario: el
`slug` no adivinable de cada lista es la única llave de acceso.

## Comandos

- Ejecutar: `php artisan serve`
- Tests API/persistencia: `php artisan test` (Pest 3.8). Corren contra MySQL,
  no SQLite: copiar `.env.testing.example` a `.env.testing` y crear la BD
  `shopping_list_testing` una vez. Se usa MySQL para ejercitar los row locks
  de `App\Support\ListVersion` y los tipos/largos de columna reales.
- Tests de navegador (capa de cliente): `pnpm exec playwright test`. `playwright.config.js`
  levanta su propio server (`pnpm run build` + `migrate:fresh` + `serve` con
  `APP_ENV=testing`, puerto 8199). Requisito: `.env.testing` debe fijar
  `SESSION_DRIVER=cookie` — el saneamiento de T0 borró la tabla `sessions`, así
  que con el driver `database` por defecto el server HTTP responde 500 y el
  `webServer` de Playwright hace timeout (Pest no lo detecta: no toca sesión).
  El `webServer` arranca con `E2E_RELAXED_LIMITS=1`: el `php artisan serve` es
  un proceso largo cuyo estado de rate limiting se acumula durante toda la
  corrida, así que ese flag sube los topes de `bootstrap/app.php`. Pest no lo
  fija y ejercita los límites reales (`RateLimitingTest`).
  Locators Playwright: no selecciones por rol ARIA ancho (`p[role="status"]`,
  `[role="alert"]`) — la vista de lista tiene varios avisos que comparten rol (error, offline, "enlace copiado"). Scopea
  por la clase de fondo del aviso
  concreto (`.bg-amber-50`, `.bg-green-50`, …) o `hasText`.
  `tests/e2e/dark-mode.spec.js` emula `colorScheme` y audita con axe; las
  páginas 500 y 503 no tienen ruta en el server e2e, así que renderiza su Blade
  con `artisan tinker` (fuerza los assets compilados, ignora `public/hot`).
  Primera vez: `pnpm exec playwright install chromium`.
- Análisis estático: `vendor/bin/phpstan analyse` (Larastan nivel 5, sin
  baseline; corre en CI). Corrige la causa (PHPDoc genéricos como
  `HasMany<Item, $this>`, `@mixin` en los Resources), no ignores el error.
- Lint/formato: `vendor/bin/pint` (`php artisan pint` no existe: Pint no
  registra comando de Artisan en este repo)
- Assets: `pnpm run build`

> `laravel/pint` queda en `<=1.30.4` (`ignore` en `.github/dependabot.yml`): desde 1.30.5
> exige PHP 8.3. Retirar la regla al subir de PHP.

> PHP 8.2 (XAMPP) fija el techo: Pest 4 y `pest-plugin-browser` exigen 8.3+, así
> que los tests de navegador van con Playwright directo, no dentro de Pest.

## Estilo y convenciones

- PHP 8.2, Laravel 12. `snake_case` en BD, `camelCase` en Eloquent/PHP.
- Todo el código en inglés: variables, métodos, funciones, clases, campos de
  BD, rutas y nombres de test. El español se limita a los textos visibles de
  las vistas Blade y a `lang/es/`. La documentación (`docs/`, `specs/`) también
  en español.
- Validación de entradas con Form Requests.
- URLs públicas de una lista por `slug`, nunca por `id`.
- Interfaz mobile-first que también funciona en desktop: en `md+` el contenido
  va en una card centrada con barra de marca encima (`layout.blade.php`). El
  tema sigue al sistema (`prefers-color-scheme`): sin interruptor, sin JS ni
  `localStorage`; Tailwind `dark:` en su modo por defecto (media query) y
  `color-scheme: light dark` en `app.css` y en un meta. Solo se **añaden**
  tokens `dark:`: nunca se renombra ni se quita una clase clara ni un `id`
  reservado, y un elemento nuevo lleva su `dark:` desde el principio. En
  oscuro, `text-gray-500` queda prohibido para texto (usa `dark:text-gray-400`;
  `dark:text-gray-500` solo en íconos decorativos). Páginas independientes
  (`offline`, `errors/500`): `<style>` propio con
  `@media (prefers-color-scheme: dark)`, sin build. Detalle y mapeo por rol en `docs/ui-guidelines.md`.
- Skill `modern-web-guidance` (plugin de Google Chrome, instalado a nivel
  proyecto y fuera de Git): se consulta al implementar HTML, CSS o JS de
  cliente nuevo, con objetivo de navegadores Baseline «Widely available» y sin
  más límite. En un refactor que exige marcado y CSS idénticos solo se
  consulta; sus mejoras van a una spec propia.
- Package manager: `pnpm` (versión fijada en `packageManager` de `package.json`
  y activada con `corepack enable pnpm`; no hay `package-lock.json`). Dependencias
  de front con versión exacta pineada (`pnpm add --save-exact`); del front, a
  Hostinger sube `public/build/` (compilado en el runner), nunca `node_modules/`.
  Al subir la versión de pnpm, verifícala en la fuente oficial y actualiza
  `packageManager`; `pnpm/action-setup` la lee de ahí.
  El script `preinstall` de `package.json` rechaza `npm install` y
  `package-lock.json`/`yarn.lock` están en `.gitignore`: así nadie genera un
  lockfile que el CI no usa.

## Archivos / módulos clave

- `app/Models/ShoppingList.php`, `app/Models/Item.php`
- `app/Http/Controllers/Api/ShoppingListController.php`, `.../ItemController.php`
- `routes/api.php`: además del CRUD, `POST /lists/{list}/duplicate`
  (`throttle:lists-create`, comparte cupo con crear lista) y, bajo
  `throttle:writes`, `items/reset-purchased` y `items/restore-purchased`
  (reiniciar compras y su deshacer: una petición cada uno, el servidor filtra
  por el estado de la BD) y `PATCH items/{item}/position` (mover un ítem
  pendiente: `{before_id}` = "insertar antes de ese ítem", `null` = al final;
  `POST items` acepta el mismo `before_id`). `PATCH /lists/{list}` también
  guarda `budget` (`null` o vacío lo quita).
- **`items.position`**: una sola secuencia por lista (pendientes y comprados
  comparten posición), `BIGINT` con huecos de 1024. Mover escribe una sola
  fila con el punto medio; si el hueco se agota, se renumera toda
  la lista (el cálculo es puro y vive en `App\Support\ItemOrdering`; `ShoppingList` solo lee y persiste) de 1024 en 1024 y todos los ítems tocados llevan la misma versión (el delta del sync los reenvía). El orden
  de lectura es
  `is_purchased, position, id`. Un `DEFAULT 0` rompería el orden de las
  listas existentes: la migración rellena antes de exigir `NOT NULL`.
- `resources/js/app.js` (bootstrap + registro del service worker, global),
  `resources/js/home.js` (glue de la home, `@vite` solo ahí),
  `resources/js/list.js` (Alpine, versión pineada, global: estado, CRUD de
  ítems y ajustes de la lista), `resources/js/list/` (el resto del componente:
  helpers puros `storage.js`, `items.js`, `messages.js` y fragmentos por tema
  `overlays.js`, `share.js`, `polling.js`, `suggestions.js`, `ordering.js`;
  no son entradas de Vite),
  `resources/js/throttle.js` (texto del 429 de listas en minutos, lo importan
  `home.js` y `list.js`; no es entrada de Vite), `vite.config.js` (`input`)
- `public/manifest.json`, `public/sw.js`: la rama cache-first solo guarda el shell
  y `/build/*` (`isCacheable`); subir `CACHE_VERSION` al cambiar el shell, porque
  no revalida. `myShoppingLists` (localStorage) se valida con `isValidEntry` en
  `home.js` y `list/storage.js`: array de `{slug, name}` con `slug` `[A-Za-z0-9_-]+`.
  Los iconos viven en `public/icons/` (el `maskable` va en un archivo aparte, con
  margen de seguridad, y nunca como `any maskable`; `logo.svg` es el de la barra
  de marca); el icono del README, en `docs/images/`.
- `resources/views/errors/` (`404` y `503` sobre `errors/layout`; `500`
  standalone): páginas de error web en español; el 404 es idéntico exista o no
  la lista. El `500` no usa el layout ni `@vite` para renderizar aunque el
  build falle. `offline.blade.php` queda aparte (standalone, ver Reglas) y su
  cambio exige subir `CACHE_VERSION` de `sw.js`. Un 429 de escritura lo
  traduce `writeError` en `list.js` (usa `Retry-After`).
- `.github/workflows/ci.yml` (tests, Pint y audit de dependencias en push/PR a `main`),
  `.github/workflows/deploy.yml` (deploy a Hostinger por `rsync` sobre SSH;
  release publicado o `workflow_dispatch`); `.env.production.example`
- `bootstrap/app.php`: render de excepciones. Todo `NotFoundHttpException` en
  `api/*` (o que espera JSON) responde `404 {"message":"Not Found"}` uniforme —
  lista borrada, slug inexistente o ruta desconocida son indistinguibles (RF-4).
  También registra `App\Http\Middleware\Hsts` de forma global (`Strict-
Transport-Security`, todas las respuestas) y `ReferrerPolicy` (`no-referrer`:
  el slug viaja en la URL), aparte del alias `noindex` que solo aplica a
  `/l/{slug}`. `config/cors.php` deja `allowed_origins` vacío a propósito: el
  frontend es same-origin y no debe haber CORS comodín en `api/*`. Todo
  `api/*` responde JSON aunque falte `Accept` (`shouldRenderJsonWhen`): sin
  eso, un 422 sería un `302` a HTML.

## Reglas

- Lee `docs/constitution.md` y la spec activa en `specs/` antes de tocar código.
- La constitución manda: si una feature choca con ella, se replantea la feature.
- Nuevas convenciones/arquitectura se documentan aquí (`AGENTS.md`), no en
  `CLAUDE.md`.
- No modifiques archivos dentro de `specs/` salvo petición explícita.
- Al commitear un bloque de tareas, actualiza en `docs/roadmap.md` los rangos
  `Tn` de "Hecho parcial" y "Siguiente 🔜". El paso a "Hecho ✅" del cierre de
  la feature lo hace `/sdd:validate`.
- **Precedencia**: `docs/constitution.md` manda sobre specs y planes. Ante
  conflicto entre `docs/`/`specs/` y este archivo, este archivo es la fuente
  operativa del **código** y `docs/`/`specs/` la capa de **planificación**.
- `docs/`, `specs/` y `deliverables/` se versionan (o se ignoran) pero **no se
  despliegan**: quedan fuera del `rsync` de despliegue y del docroot.
- **Despliegue**: `.github/workflows/deploy.yml` (release publicado o
  `workflow_dispatch`). Construye `vendor/` y `public/build/` en el runner y los
  sube por `rsync` sobre SSH; el servidor **nunca** hace `git pull` ni corre
  `composer`. Pasos y post-deploy en `docs/deploy.md`. Al tocar cualquier
  workflow, verifica de paso que sus `uses:` no quedaron atrás y bumpéalos en el
  mismo commit. Las actions van fijadas por SHA de commit con el tag en un
  comentario (`@<sha> # v7.0.1`; `setup-php` apunta a un tag anotado: usa el
  commit al que resuelve). Ambos workflows declaran `permissions: contents: read`.
  `bootstrap/cache/` se sincroniza por rsync a propósito: el servidor no corre `composer`, así que no puede
  regenerar `packages.php`/`services.php`.
- No subas `.env`. No asumas colas ni schedulers sin verificar el plan de hosting.
- No añadas WebSockets/Reverb ni autenticación sin cambiar antes la constitución.
- **Vistas Blade sin `<script>`/`<style>` inline** (salvo `offline.blade.php`,
  fallback cacheado por el SW que debe renderizar sin build ni red, y
  `errors/500.blade.php`, que no puede depender del build; ver su comentario). JS de página va a su propio módulo en
  `resources/js/` y
  se registra como entrada en `vite.config.js`; si es solo para una vista, se
  incluye con `@vite([...])` dentro de `@section('scripts')` en esa vista, y
  `layout.blade.php` lo imprime con `@yield('scripts')` al final de `<body>`.
  `Alpine.start()` va envuelto en `DOMContentLoaded` para que las entradas de
  página (`home.js`) registren sus `Alpine.data()` antes del arranque; ver
  `docs/ui-guidelines.md`.
- **Las clases de fondo de los avisos son reservadas para los tests e2e**:
  `list-*.spec.js` localizan cada aviso con `#list-app .bg-<color>`
  (`.bg-amber-50` offline, `.bg-green-50` copiado, `.bg-gray-100` URL en
  claro), así que **un elemento nuevo no debe reutilizar esas clases**. Cada
  componente nuevo lleva su propio `id` (p. ej. `#currency-chip`) o una
  clase semántica, y se localiza con eso. Fondos ya tomados por avisos
  propios: `bg-sky-50` (`#reset-undo`, reinicio de compras), `bg-teal-50`
  (`#export-notice`, lista copiada como texto) y `bg-orange-50`
  (`#budget-alert`, presupuesto excedido). Otros `id` reservados:
  `#budget-line`, `#budget-chip`, `#budget-input`, `#move-announcement`,
  `#name-suggestions`, `#show-qr`, `#qr-code`. En oscuro cada aviso conserva su
  clase clara y añade su propio `dark:bg-<color>-950`: una clase de oscuro sin
  prefijo nunca reutiliza un fondo reservado. `#qr-code` no recibe variante de
  fondo (el QR se escanea sobre blanco); solo su borde.
- **Componentes Blade** (`resources/views/components/`: `notice`,
  `undo-notice`, `menu-item`, `empty-state`, `text-input`, `button.primary`,
  `button.cancel`): la variante va por prop con clases literales y `class`
  solo añade; una variante desconocida lanza excepción. Los atributos
  dinámicos de Alpine se escriben `::attr` y sus expresiones llevan solo
  comillas simples; las directivas sin valor (`x-sort:handle`,
  `x-on:mousedown.prevent`) no pasan por componentes, porque Blade las imprime
  como `clave="clave"`. Reglas y alcance en `docs/ui-guidelines.md`.
- **Overlays nativos** (detalle en `docs/ui-guidelines.md`): el menú
  `#list-menu` es un `popover="auto"` y las confirmaciones `#confirm-delete` y
  `#confirm-purge` son `<dialog role="alertdialog">` abiertos con
  `showModal()`. Nunca vuelvas a `x-show`/`@click.outside` ni a un `div` con
  `role="alertdialog"` para ellos. Alpine sigue siendo la fuente de verdad
  (`menuOpen`, `confirmingDelete`, `confirmingPurge`) y se sincroniza con los
  eventos nativos (`toggle`, `close`) en `initMenuSync` e
  `init*DialogSync` de `list/overlays.js`: cada sentido compara con el estado real
  (`:popover-open`, `dialog.open`) antes de actuar, sin flag que evite el
  bucle. El botón del menú decide en `pointerdown` (el clic fuera cierra antes
  del `click`). Un test e2e que fije `confirmingDelete = true` abre el
  `<dialog>`; localízalo por su `id`, no por `[role="alertdialog"]` (hay dos).
  El polyfill `@oddbird/popover-polyfill` (versión exacta) se importa de forma
  dinámica solo si falta `popover` (`hasNativePopover` en `list/overlays.js`); su capa
  `@layer popover-polyfill` se declara en `app.css` antes de Tailwind. El
  posicionamiento del menú usa CSS Anchor Positioning dentro de
  `@supports (anchor-name: --a)`; sin él, las variables `--menu-top`,
  `--menu-right`, `--menu-margin` y `--menu-max` (que fija `list/overlays.js` al abrir)
  son el fallback. Un `<dialog>` lleva `m-auto` (el preflight de Tailwind
  anula su centrado) y el fondo de `dialog::backdrop` vive en `app.css`, junto con el
  bloqueo de scroll bajo el modal y la transición de entrada y salida
  (`@starting-style` + `allow-discrete`, con fundido corto en
  `prefers-reduced-motion`). Cada confirmación muestra su error de red dentro
  del diálogo (`#confirm-delete-error`, `#confirm-purge-error`): la página
  queda inerte y un error fuera no se lee.
- **Tests táctiles**: `Input.synthesizeScrollGesture` no scrollea en Chromium
  headless; los gestos de `list-order.spec.js` usan
  `Input.dispatchTouchEvent` (start, moves, end) con `hasTouch` e `isMobile`.
- **Fragmentos del componente de lista** (`resources/js/list/*.js`): cada uno
  exporta `xMixin()` con métodos y getters que usan `this` del componente, y
  `list.js` los une con `compose()`. Nunca los mezcles con `{ ...a, ...b }`: el
  spread evalúa los getters al copiar y Alpine pierde la reactividad. El
  estado (propiedades de datos) vive solo en `list.js`; un tema nuevo con
  lógica propia va a un fragmento nuevo, no a `list.js`.
- **Comentarios y JSDoc de JS**: en español y sobre el porqué. JSDoc
  (`@param`/`@returns`) solo en los helpers exportados de `list/` y donde la
  firma no diga el contrato; no se tipan los métodos de Alpine.
- **Una sola ranura de deshacer** en `list.js`: el borrado de ítem (`pendingUndo`) y el reinicio de compras
  (`resetUndo`) comparten
  `undoTimer` y se limpian mutuamente; el último aviso reemplaza al anterior,
  para que "Deshacer" siempre signifique lo último que se hizo. Rompido en real: el chip de moneda
  se estilizó con `bg-gray-100` y `list-share.spec.js:70` falló con
  "strict mode violation: resolved to 2 elements".

## Al terminar cualquier tarea

- Ejecuta `php artisan test` y confirma en la respuesta que pasa.
- Si tocaste la capa de cliente (`resources/js/`), ejecuta también
  `pnpm exec playwright test` y confírmalo.
- Ejecuta `vendor/bin/pint` y `vendor/bin/phpstan analyse` sobre el proyecto.

## Planificación de features (Spec-Driven Development)

Este proyecto se lleva con SDD: primero la spec, luego el plan, luego las
tareas, y solo entonces el código. **La spec es el contrato: si algo no está en
ella, no se implementa.**

### Artefactos

```
docs/constitution.md          ← principios del proyecto (nivel proyecto)
docs/roadmap.md               ← hecho / en curso / backlog (nivel proyecto)
docs/schema.md, app-flow.md   ← vistas derivadas de `/sdd:docs` (no editar a mano
                                salvo `Notes (hand-written)` y los `TODO: provide`)
deliverables/trd.md           ← derivado, fuera de Git (`.gitignore`)
specs/NNN-<slug>/
├── spec.md                   ← QUÉ y POR QUÉ (RF en EARS) + § Clarificaciones
├── plan.md                   ← CÓMO (módulos, datos, decisiones, riesgos)
├── tasks.md                  ← tareas <30 min + bloque de cierre
└── validation.md             ← recorrido RF por RF + veredicto (fase 7)
```

Una feature no está cerrada hasta que existen sus cuatro archivos.

### Fases

| #   | Fase           | Comando (plugin · script)                   |
| --- | -------------- | ------------------------------------------- |
| 1   | Constitución   | `/sdd:constitution` · `/sdd-constitution`   |
| 2   | Especificación | `/sdd:spec` · `/sdd-spec`                   |
| 3   | Clarificación  | `/sdd:clarify` · `/sdd-clarify`             |
| 4   | Planificación  | `/sdd:plan` · `/sdd-plan`                   |
| 5   | Tareas         | `/sdd:tasks` · `/sdd-tasks`                 |
| 6   | Implementación | `/sdd:implement <n>` · `/sdd-implement <n>` |
| 7   | Validación     | `/sdd:validate` · `/sdd-validate`           |
| 8   | Cambio         | `/sdd:change <req>` · `/sdd-change <req>`   |

Transversal, no es una novena fase: `/sdd:docs
<prd|trd|acceptance|changes|delivery|schema|flow|ux> [feature]` genera un
documento derivado de los artefactos, tras aprobar una propuesta.

### Reglas

- **Numeración `specs/NNN`**: contador propio de `specs/`, tres dígitos,
  monótono, sin reutilizar números borrados. Empieza en `001`; la próxima
  feature es `010`. No es el ordinal del roadmap ni un RF histórico.
- Docs profile: lite
- **Verificación como puerta**: ninguna tarea se marca `[x]` sin
  `php artisan test` en verde y, si tocó `resources/js/`, también
  `pnpm exec playwright test`.
- El bloque `## Cierre de la feature` de `tasks.md` va fuera de la numeración
  `Tn` y no se implementa con `/sdd:implement`.
- No modificar `specs/` fuera de su fase salvo petición explícita.

### Lecciones de tests

- Un fixture/trait que haga `DROP`/`CREATE` sobre un recurso de nombre fijo (BD, archivo) debe sufijarlo con un
  identificador por proceso (`getmypid()`) si los tests corren en paralelo (paratest).
- Un test que resetea un singleton/global compartido (conexión de BD, config) debe restaurar el doble de test en
  `tearDown`, no dejarlo en `null`: con orden aleatorio, los tests siguientes intentarían conectar al recurso real.
  "Pasa en local" no prueba nada si local tiene el recurso real; para reproducir CI corre sin `.env`/`.env.testing` y
  con `--order-by=default`.
- Nunca calcules la fecha límite de un test con `date()`/`strtotime()` para compararla contra `NOW()`/`CURDATE()` de la
  BD: el reloj/timezone del proceso y el del servidor de BD pueden diferir. Usa una expresión SQL
  (`NOW() - INTERVAL 1 HOUR`).

### Lecciones de Laravel

- `Schema::getColumns()` devuelve `default` como el string `'NULL'` (no `null`) en MariaDB para una columna sin default;
  un `->toBeNull()` en un test de schema falla aunque el esquema esté bien. Usa `->toBeIn([null, 'NULL'])` o, mejor, un
  assert de comportamiento (insertar sin la columna y leer). Vigila que `ADD col ... DEFAULT 0` rellena las filas
  existentes con `0`, corrupción silenciosa donde `NULL` significa "sin valor".

### Lecciones de UI

Reglas: targets táctiles de 44px reales (`min-h-11`), nunca `text-gray-400`
sobre blanco, y verificar con axe-core a 375 y 1280px (también en oscuro,
`colorScheme: 'dark'`, ver `tests/e2e/dark-mode.spec.js`) más una pasada de
teclado. Detalle y ejemplos en `docs/ui-guidelines.md`.
