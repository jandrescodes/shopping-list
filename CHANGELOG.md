# Changelog

Todos los cambios notables de este proyecto se documentan aquí.

El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/)
y el proyecto se adhiere a [Versionado Semántico](https://semver.org/lang/es/).

## [Sin publicar]

### Cambiado

- **Logo nuevo.** Una casa hecha de renglones de lista, en los iconos de la
  PWA, el favicon, el `apple-touch-icon` y la barra de marca. El icono
  `maskable` es un archivo aparte. `CACHE_VERSION` sube a `v8`.
- **pnpm.** El front pasa de npm a pnpm 12.26.0: `packageManager` fija la
  versión y `pnpm-lock.yaml` reemplaza a `package-lock.json`. El CI, el deploy
  y los tests de navegador usan pnpm. Las dependencias siguen con versión
  exacta.

### Seguridad

- `concurrently` sube a 9.2.5 y cierra el aviso de `shell-quote`.

## [1.8.0] - 2026-12-08

### Cambiado

- **Menú de opciones nativo.** Es un `popover`: cierra con clic fuera o
  Escape y se coloca junto a su botón sin salirse de la pantalla. Los
  navegadores sin `popover` cargan un polyfill bajo demanda.
- **Confirmaciones nativas.** Eliminar la lista y limpiar comprados son
  `<dialog>` modales: el foco empieza en «Cancelar», Escape cierra sin
  ejecutar la acción y los errores se ven dentro del diálogo. Indican el
  nombre de la lista y cuántos ítems afectan. Validada en
  `specs/009-practicas-web-modernas/`.
- **Cliente de la lista modular.** `list.js` se divide en módulos por tema
  (`resources/js/list/`) sin cambio de comportamiento.
- **Service worker.** `CACHE_VERSION` sube a `v7`.

### Corregido

- Crear una lista sin nombre ahora avisa en vez de no hacer nada.
- «Quitar de mis listas» vuelve al inicio.
- Escape cierra los editores de moneda y presupuesto y devuelve el foco al
  menú.

### Limitaciones conocidas

- El cierre de una confirmación con el gesto «atrás» del celular no tiene
  prueba automática.

## [1.7.1] - 2026-11-30

### Cambiado

- **Componentes Blade para las vistas.** Los bloques repetidos de `home` y
  `list` (avisos, avisos de deshacer, ítems del menú de opciones, estados
  vacíos, campos de texto y botones primarios y de cancelar) salen de las
  vistas a siete piezas anónimas en `resources/views/components/`. Refactor
  puro: el marcado equivalente y el CSS compilado, byte a byte, son los de
  antes; no hay cambio visible ni de comportamiento. Una variante desconocida
  falla al renderizar en vez de producir un elemento sin estilo. Las reglas
  de las piezas quedan en `AGENTS.md` y `docs/ui-guidelines.md`. Validada en
  `specs/008-componentes-blade/`.

## [1.7.0] - 2026-11-15

### Añadido

- **Modo oscuro.** La interfaz sigue el tema del sistema
  (`prefers-color-scheme`): home, lista, páginas 404 y 503, `/offline` y la
  página 500, con sus avisos, menú, formularios y edición inline. Sin
  interruptor ni preferencia guardada; el cambio de tema con la página abierta
  se aplica sin recargar y sin perder una edición en curso. Contraste AA
  medido con axe-core en oscuro a 375 y 1280 px. El QR conserva fondo blanco
  para escanearse. Las metas `theme-color` y `color-scheme` se adaptan al
  tema. El estilo claro no cambia. Validada en `specs/007-modo-oscuro/`.

### Cambiado

- **Service worker.** `CACHE_VERSION` sube a `v6` para que los clientes
  reemplacen el shell y la página offline por las versiones con modo oscuro.

### Limitaciones conocidas

- La pantalla de arranque de la PWA instalada usa el `background_color` único
  del manifest: con el sistema en oscuro hay un destello claro antes de la
  app.

## [1.6.1] - 2026-11-12

### Cambiado

- **Orden de los ítems.** El cálculo de posiciones al mover o renumerar salió
  de `ShoppingList` a `App\Support\ItemOrdering`, una clase pura que trabaja
  sobre los ítems ya cargados y se prueba sin base de datos. Sin cambios en
  el comportamiento ni en la API; el movimiento hace una consulta de lectura
  en vez de varias.
- **Herramientas.** Larastan (nivel 5, sin baseline) corre en CI; Dependabot
  propone actualizaciones semanales de actions, composer y npm; en desarrollo
  y tests `Model::shouldBeStrict()` falla ante lazy loading o atributos
  descartados en silencio.

### Seguridad

- Actualizados `symfony/http-foundation`, `http-kernel`, `routing` y `yaml` a
  7.4.23 para cerrar los avisos que reportaba `composer audit`.

## [1.6.0] - 2026-11-01

### Añadido

- **Purga de listas abandonadas.** Comando
  `php artisan lists:purge-inactive`: borra físicamente las listas sin uso ni
  modificación durante el periodo configurado
  (`SHOPPING_LIST_INACTIVE_MONTHS`, en meses) junto con todos sus ítems,
  activos y lápidas, y reporta el conteo. Sin periodo configurado aborta con
  error; sin listas abandonadas termina en éxito con 0. Cada escritura
  renueva el `updated_at` de la lista, así que solo se purga lo que nadie ha
  tocado en el periodo. Lo ejecuta el cron de hPanel (diario a las 03:00); la
  app no registra scheduler (constitución 5). Sin cambios en el contrato de
  la API. Validada en `specs/006-limpieza-de-listas-abandonadas/`.

## [1.5.0] - 2026-10-31

### Añadido

- **Código QR para compartir.** La vista de lista muestra un QR centrado del
  enlace absoluto, generado en el cliente y sin peticiones de red. El botón
  alterna entre «Mostrar QR» y «Ocultar QR», es operable por teclado y conserva
  el comportamiento existente de «Compartir enlace» mediante Web Share,
  portapapeles o URL en claro.
- Dependencias exactas `qrcode` 1.5.4 y `@axe-core/playwright` 4.14.0 para
  generar y verificar el código QR.

## [1.4.0] - 2026-10-24

### Añadido

- **Reordenar ítems.** Los pendientes se reordenan arrastrando un asa dedicada (no interfiere con el scroll táctil) o
  con los botones «Subir» y «Bajar»,
  usables con teclado y lector de pantalla. El orden es único por lista y se
  propaga a los demás dispositivos por la sincronización; marcar y desmarcar,
  reiniciar compras, deshacer un borrado y duplicar la lista conservan el
  lugar de cada ítem, y el texto exportado sigue ese orden. Pulsaciones
  seguidas sobre un mismo ítem se agrupan en una sola petición (`PATCH /api/lists/{slug}/items/{id}/position` con
  `before_id`, bajo el
  límite `writes`). `POST …/items` acepta `before_id` para restituir un ítem
  borrado en su sitio. La posición va en la carga completa y en el delta del
  sync.
- **Autocompletar nombres.** Desde 2 caracteres, hasta 5 sugerencias tomadas
  de los ítems activos de la propia lista (sin distinguir mayúsculas ni
  tildes, un nombre una sola vez), elegibles con teclado y con toque. Se
  calculan en el cliente: sin peticiones por tecla ni historial propio.
- **Presupuesto por lista.** Entrada «Presupuesto» en el menú de opciones (`PATCH /api/lists/{slug}` con `budget`; vacío
  lo quita, `0` es válido). Se
  muestra junto al total pendiente y, si el total lo supera, un aviso naranja
  dice «Te pasas por Bs 5,00». No bloquea nada, no convierte monedas y se
  propaga por el sync. Duplicar la lista copia el presupuesto; el texto
  exportado no lo incluye.
- Dependencia `@alpinejs/sort` 3.17.1 (versión exacta) para el arrastre.

### Cambiado

- `items.position` (`BIGINT`, huecos de 1024) y `shopping_lists.budget`
  (`DECIMAL(10,2)` nulo): dos migraciones nuevas. **Exigen `php artisan
migrate` en producción tras el despliegue.** La migración de `position`
  rellena el orden previo (creación e id) antes de exigir `NOT NULL`.
- El orden de los ítems deja de ser «por fecha de creación»: es `position`.
- Service worker `CACHE_VERSION` `v4` → `v5`.

## [1.3.0] - 2026-10-23

### Añadido

- **Reiniciar compras.** Opción del menú de opciones que desmarca de una vez
  todos los ítems comprados, sin tocar nombre, cantidad ni precio, y recalcula
  el total pendiente. Aparece solo si hay ítems comprados. Un aviso con
  "Deshacer" durante 5 s vuelve a marcar solo lo que sigue existiendo y
  desmarcado, sin pisar cambios de otros dispositivos. El reinicio y su deshacer
  son una petición cada uno (`POST /api/lists/{slug}/items/reset-purchased` y
  `restore-purchased`, bajo el límite `writes`) y se propagan a los demás
  dispositivos por la sincronización. El aviso de deshacer es una sola ranura
  compartida con el borrado de ítems: el último reemplaza al anterior.
- **Duplicar lista.** Opción del menú que crea "Copia de <nombre>" (máximo 60
  caracteres) con la misma moneda y una copia sin marcar de cada ítem (nombre,
  cantidad y precio, sin quién lo agregó ni los borrados), y lleva a la copia (`POST /api/lists/{slug}/duplicate`). Es
  atómica y consume el cupo
  `lists-create` de crear listas; si se excede, el aviso dice cuántos minutos
  esperar.
- **Copiar como texto.** Opción del menú que copia la lista al portapapeles
  como texto plano (`- [ ] Leche (2) — 12,50`, pendientes primero, y
  `Total pendiente: Bs 12,50` al final cuando hay precios). Los importes salen
  del mismo formateador que la pantalla. Si el navegador niega el portapapeles,
  el texto aparece en un campo seleccionado para copiarlo a mano.
- **Audit en el CI.** Job `audit` con `composer audit --locked` y
  `npm audit --omit=dev`.
- **Monitoreo externo.** Sección en `docs/deploy.md` para vigilar `/up` desde
  un servicio externo.

### Cambiado

- `resources/js/throttle.js`: el texto del 429 de creación de listas (en
  minutos) se comparte entre la home y la vista de lista.
- Service worker `CACHE_VERSION` `v3` → `v4` para renovar el shell con la home
  recompilada.

## [1.2.3] - 2026-10-17

### Añadido

- **Páginas de error en español** (`resources/views/errors/`): 404,
  500 y 503. El 404 y el 503 usan el layout de la app; el
  500 es standalone (sin `@vite`) para verse aunque el build falle. El 404 es
  idéntico exista o no la lista; el 500 y el 503 ofrecen "Reintentar". Las respuestas de
  `api/*` siguen siendo JSON.
- **Documentación derivada** (`/sdd:docs`): `docs/schema.md` (estructuras de
  datos) y `docs/app-flow.md` (recorridos, caminos alternativos, estados de
  error y pantallas). `deliverables/trd.md` se genera pero no se versiona (`deliverables/` está en `.gitignore`).
- `docs/ui-guidelines.md`: convenciones de interfaz y orden de módulos de
  Alpine, movidas desde `AGENTS.md`, que ahora deja solo la regla y el enlace.

### Cambiado

- **Aviso de 429 en el cliente.** Una escritura limitada por el servidor dice
  "Demasiadas acciones seguidas. Espera N s e inténtalo de nuevo." (N sale de
  `Retry-After`) en vez del fallo genérico; crear listas desde el home dice
  cuántos minutos esperar. La sincronización automática sigue reintentando en
  silencio.
- **Página offline** con un enlace "Reintentar" que recarga la URL pedida, sin
  JavaScript. Service worker `CACHE_VERSION` `v2` → `v3` para renovar el
  precache de `/offline`.
- Documentación SDD alineada con las plantillas del toolkit: constitución
  condensada (misma numeración), `AGENTS.md` con `Docs profile: lite` y el
  párrafo de `/sdd:docs`, y las specs 001 y 002 con `## Cambios` (`CHG-n`),
  fecha de validación y secciones `Archivos actualizados` y `Límites conocidos`.
- Backlog del `roadmap.md` reordenado (reordenar ítems, autocompletado,
  presupuesto, compartir con QR, duplicar lista).

## [1.2.2] - 2026-10-15

### Seguridad

Resultado de una auditoría de código (perfil parcial `quick`, dos pasadas, sin
hallazgos confirmados); lo siguiente es endurecimiento.

- **`Referrer-Policy: no-referrer`** en todas las respuestas: el slug viaja en
  la URL y no debe salir como `Referer` si algún día se añade un enlace o
  recurso externo.
- **Sin CORS comodín en `api/*`.** `config/cors.php` deja `allowed_origins`
  vacío: el frontend es same-origin y el default del framework permitía `*`.
- **`SESSION_SECURE_COOKIE=true`** en `.env.production.example`.
- **Workflows endurecidos.** `permissions: contents: read` en CI y deploy,
  actions fijadas por SHA de commit (checkout 7.0.1, cache 6.1.0, setup-node
  7.1.0, setup-php 2.40.0), caché de desarrollo separada del prefijo de
  producción (`composer-dev-` / `composer-prod-`), `StrictHostKeyChecking=yes`
  en el rsync y el SSH post-deploy y el fallo de `ssh-keyscan` ya no se
  silencia.
- **Menos superficie desplegada.** `AGENTS.md`, `CLAUDE.md`, `README.md` y
  `CHANGELOG.md` quedan fuera del rsync; `laravel/tinker` pasa a `require-dev`.
- **Service worker** (`CACHE_VERSION` `v2`): solo guarda en caché el shell y
  `/build/*`; antes persistía cualquier GET same-origin con respuesta correcta.
- **`localStorage`**: `myShoppingLists` se valida (array de entradas con `slug`
  y `name` en texto) antes de usarse en la home y en la lista.

### Cambiado

- **API siempre en JSON.** Un error de validación en `api/*` sin cabecera
  `Accept: application/json` respondía `302` a una página HTML; ahora responde
  `422` con JSON. `POST /api/lists` añade `Location` apuntando a
  `/api/lists/{slug}`.
- `league/commonmark` 2.10.0 → 2.10.3 y `symfony/http-foundation` 7.4.18 →
  7.4.21: cierran los tres avisos de `composer audit` (bypass de
  `DisallowedRawHtml`, DoS cuadrático en la extensión de tablas y ReDoS en
  `HeaderUtils::split()`). Solo parches; `composer audit` queda limpio.
- Dependencias de front con versión exacta (`@tailwindcss/vite`, `axios`,
  `concurrently`, `laravel-vite-plugin`, `tailwindcss`, `vite`), como indica
  `AGENTS.md`; el lockfile resuelve las mismas versiones que antes.

### Corregido

- `docs/deploy.md` afirmaba que `bootstrap/cache/` quedaba fuera del rsync; en
  realidad se sincroniza (lleva `packages.php`/`services.php` generados en el
  runner) y el post-deploy regenera los cachés de config y rutas.
- Checklist post-despliegue: `/.env`, `/composer.json` y `/artisan` deben
  responder 403/404 (confirma que el document root es `app/public`).

## [1.2.1] - 2026-10-15

### Cambiado

- **Filas de la lista rediseñadas.** Checkbox, nombre, precio alineado a la
  derecha (`tabular-nums`) y `×`; cantidad y autor en una segunda línea. Las
  filas miden ~61-85px a 375px (antes ~116px) y la lista previa a la
  hidratación comparte las columnas del cliente, sin salto al cargar Alpine.
- **Menú de opciones en el encabezado.** Renombrar, Moneda y Eliminar lista
  viven en un único botón "⋯" (patrón disclosure, cierra con Escape y clic
  fuera); antes eran tres controles apiñados bajo el título.
- **Formulario de agregar simplificado.** El ítem va primero, cantidad y
  precio comparten fila, el nombre de quien agrega queda al final con
  `text-base` (evita el zoom de iOS) y el placeholder de precio muestra la
  moneda ("Precio (Bs)").
- **Un solo aviso de conexión.** Una escritura fallida sin red ya no apila el
  aviso rojo y el ámbar.
- **Desktop.** Barra de marca sobre la card, margen superior de la card y
  estados vacíos con icono en la lista y en "Mis listas".
- Los ítems comprados se tachan solo en el nombre; precio, cantidad y autor
  quedan atenuados pero legibles.

### Corregido

- **`×` de eliminar descolocado** en todos los anchos: faltaba un `</div>` en
  la fila del cliente y el botón quedaba bajo los chips en vez de a la derecha.
- **Contraste.** Texto de ítems comprados y botón `+ precio` pasaron de
  `gray-400` (~2.5:1) a `gray-500`/`gray-600`.
- **Targets táctiles** de 44px sin solapes en encabezado, enlaces de la lista,
  botones de confirmación y controles de cada fila.
- **Foco de teclado.** Tras elegir una opción del menú, guardar, cancelar o abrir
  un panel de confirmación el foco ya no cae al `<body>`; Escape cancela el
  renombrado, que además muestra el nombre vigente al reabrirse.
- Barra de marca en un landmark (`<header>`) para axe; 0 violaciones axe a 375
  y 1280px.
- Variables sin uso en los tests de Pest y comando de Pint documentado como
  `vendor/bin/pint` (`php artisan pint` no existe en este repo).

## [1.2.0] - 2026-09-26

### Añadido

- **Precios, moneda y cantidades editables.** Los ítems admiten precios
  opcionales con validación y normalización de coma o punto; cada lista tiene
  moneda configurable y muestra el total pendiente con precisión en centavos.
  La interfaz también permite indicar y editar la cantidad, preservando los
  borradores durante la sincronización por polling.
- Sincronización de nombre, moneda y precios entre dispositivos, con cobertura
  API, persistencia y Playwright.

## [1.1.0] - 2026-09-04

### Añadido

- **HSTS.** Middleware `App\Http\Middleware\Hsts` (`Strict-Transport-Security`)
  registrado de forma global en `bootstrap/app.php`, aparte del alias `noindex`.
- Cache de `vendor/` (Composer) en el job `deploy` de
  `.github/workflows/deploy.yml`, con key propia separada del job `test`
  (`--no-dev` da un árbol de dependencias distinto).
- **Deshacer borrado de ítem.** Ventana de gracia de 5 s tras eliminar un
  ítem: "deshacer" lo recrea con el mismo nombre/cantidad/"quién agrega"/
  estado de comprado (nuevo `id`, no revierte el `DELETE`).

### Cambiado

- **Vistas Blade sin `<script>`/`<style>` inline** (salvo `offline.blade.php`).
  El JS de `home.blade.php` y el registro del service worker de
  `layout.blade.php` se movieron a `resources/js/home.js` y
  `resources/js/app.js` respectivamente, cada uno como entrada de Vite.
  `layout.blade.php` ahora imprime `@yield('scripts')` al final de `<body>`.
- **Fat model / thin controller.** La lógica de ordenamiento, sincronización
  por cursor, límite de 200 ítems, purga de comprados y borrado en cascada se
  movió de `ItemController`/`ShoppingListController` a métodos en
  `App\Models\ShoppingList` y un scope en `App\Models\Item`.
- **Ajustes visuales y de accesibilidad** (hallazgos de `/impeccable`): tarjeta
  propia para `<main>` en pantallas md+, contraste y anillo de foco en
  inputs/botones, áreas táctiles ampliadas vía pseudo-elemento `::before`,
  aviso de "enlace copiado" con auto-dismiss a los 5 s.
- Comentarios de código: se quitaron las referencias a `RF-##`/`RNF`/`T##`
  (rotan con la spec; el contrato vive en `specs/`, no en comentarios).

### Eliminado

- Referencias a requisitos (`RF-4`, `RF-18`, etc.) en comentarios de
  `bootstrap/app.php` y `routes/web.php`.

## [1.0.0] - 2026-09-03

Primera versión funcional. Implementa completa la feature 001 "Lista de compras
compartida" (spec, plan, tareas y validación en `specs/001-lista-compras-familiar/`).

### Añadido

- **Listas sin cuentas.** Crear lista con nombre (1–60 caracteres); cada lista
  recibe un `slug` opaco de 128 bits (base64url, 22 caracteres) que es la única
  llave de acceso. La respuesta de creación devuelve el enlace público absoluto
  derivado de `APP_URL`.
- **API REST** (`routes/api.php`, 9 endpoints sin autenticación): crear, ver,
  renombrar y eliminar listas; agregar, editar, marcar/desmarcar, eliminar y
  purgar ítems; sincronización por cursor.
- **Ítems.** Nombre (1–100), cantidad y "quién agrega" opcionales (texto libre
  ≤50, recortados); varios ítems con el mismo nombre coexisten; tope de 200
  ítems activos por lista. Orden fijado por el servidor: no comprados primero,
  luego comprados, cada grupo por fecha de creación ascendente.
- **Eliminar ítem** = borrado lógico con lápida (tombstone) para la
  sincronización. **Eliminar lista** = borrado físico de la lista y todos sus
  ítems.
- **"Limpiar comprados"** en una sola pasada, evaluando el estado en la base de
  datos, previa confirmación.
- **Contador de versión por lista** (`App\Support\ListVersion`): incremento
  atómico con row lock en cada escritura; sella las filas afectadas. Resolución
  de conflictos campo por campo, última escritura gana, sin aviso.
- **Sincronización entre dispositivos por polling HTTP** (sin WebSockets):
  `GET /api/lists/{slug}/items?cursor=` devuelve el delta (`version > cursor`) o
  la carga completa si el cursor falta o es inválido. El cliente consulta cada
  3–4 s, fusiona por `id`, quita `deleted_ids` y recoloca por la regla de orden;
  pausa con la pestaña oculta y reanuda con consulta inmediata.
- **PWA instalable.** `public/manifest.json` con iconos 192×192 y 512×512,
  `theme_color` y `display: standalone`; `public/sw.js` con precache del app
  shell (cache-first para estáticos, red primero para navegación con fallback a
  `/offline`, solo-red para `/api/*`).
- **Modo sin conexión.** La última lectura conocida permanece visible; las
  escrituras fallan con aviso y no se encolan; el polling recupera el estado al
  volver la red. Página `/offline` mínima para el primer arranque sin caché.
- **Frontend** Blade + Alpine.js (`resources/js/list.js`): render reactivo con
  `x-text` (nunca `x-html`), sin UI optimista, `PATCH` de solo los campos que
  cambian.
- **Memoria local del navegador.** Directorio "mis listas" en `localStorage`
  (guardar al abrir, refrescar el nombre al renombrar, podar al recibir 404,
  tope de 20); nombre de "quién agrega" recordado y propuesto editable.
- **Navegación y compartir.** Enlace "Mis listas" de vuelta al home en la vista
  de lista; acción "Compartir" con `navigator.share`, con degradación a
  `navigator.clipboard` y a mostrar la URL en claro.
- **Seguridad del contenido.** `name`, `quantity` y `added_by` se tratan como
  texto plano en servidor y cliente.
- **Límite de peticiones por IP:** crear lista 10/hora, resto de escrituras
  120/min, sincronización 60/min (429 al exceder).
- **No indexable.** `X-Robots-Tag: noindex, nofollow` en `/l/{slug}` y
  `robots.txt` con `Disallow: /l/`.
- **Internacionalización.** Interfaz en español; `APP_LOCALE=es`,
  `lang/es/validation.php` publicado.
- **Comando de mantenimiento** `php artisan items:purge-tombstones --before=<fecha>`:
  borra físicamente las lápidas anteriores a la fecha; aborta sin `--before`.
- **Documentación.** `README.md`, `CHANGELOG.md`, `AGENTS.md` (fuente única de
  convenciones), `docs/constitution.md`, `docs/roadmap.md`, `docs/deploy.md`.
- **Tests.** 119 Pest 3.8 (API y persistencia, contra MySQL) + 22 Playwright (capa de cliente).
- **CI/CD.** `.github/workflows/ci.yml` (Pest + Pint en push/PR a `main`) y
  `.github/workflows/deploy.yml` (deploy a Hostinger: tests → build en el runner
  → `rsync` sobre SSH → `artisan migrate`/caches → health check; se dispara al
  publicar un release o con `workflow_dispatch`). Plantilla
  `.env.production.example` para el `.env` del servidor.

### Eliminado

- Andamiaje de autenticación de Laravel: modelo `User`, migraciones
  `users`/`sessions`/`password_reset_tokens`/`personal_access_tokens`/`jobs`,
  dependencia `laravel/sanctum` y ruta `GET /user` (RF-30).

[1.6.1]: https://github.com/jandrescodes/shopping-list/compare/1.6.0...1.6.1
[1.6.0]: https://github.com/jandrescodes/shopping-list/compare/1.5.0...1.6.0
[1.4.0]: https://github.com/jandrescodes/shopping-list/compare/1.3.0...1.4.0
[1.2.3]: https://github.com/jandrescodes/shopping-list/compare/1.2.2...1.2.3
[1.2.2]: https://github.com/jandrescodes/shopping-list/compare/1.2.1...1.2.2
[1.2.1]: https://github.com/jandrescodes/shopping-list/compare/1.2.0...1.2.1
[1.2.0]: https://github.com/jandrescodes/shopping-list/compare/1.1.0...1.2.0
[1.1.0]: https://github.com/jandrescodes/shopping-list/compare/1.0.0...1.1.0
[1.0.0]: https://github.com/jandrescodes/shopping-list/releases/tag/1.0.0
