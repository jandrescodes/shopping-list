<div align="center">

<img src="docs/images/icon.png" alt="Lista de compras familiar" width="96">

# Lista de compras familiar

**PWA de listas de compras compartidas en familia, sin cuentas de usuario.**

![PHP](https://img.shields.io/badge/PHP-8.2-777BB4?logo=php&logoColor=white)
![Laravel](https://img.shields.io/badge/Laravel-12-FF2D20?logo=laravel&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-instalable-5A0FC8?logo=pwa&logoColor=white)
![Tests](https://img.shields.io/badge/tests-Pest%203.8%20%2B%20Playwright-25A162?logo=pest&logoColor=white)
![Licencia](https://img.shields.io/badge/licencia-MIT-blue)

</div>

Crea una lista, comparte el enlace y todos en casa ven y editan los mismos ítems
en tiempo casi real. Cada lista se identifica por un `slug` no adivinable que es
la **única llave de acceso**: no hay registro, login ni contraseñas.

## Características

- **Sin cuentas.** El enlace de la lista es la credencial; nada que recordar.
- **Colaboración en vivo.** Agregar, editar, marcar y borrar ítems; los cambios
  se propagan entre dispositivos por _polling_ HTTP (sin WebSockets).
- **Resolución de conflictos** campo por campo con versionado optimista
  (última escritura gana, por campo).
- **Precios y moneda.** Cada ítem puede tener un precio opcional; cada lista
  define su moneda y muestra el total pendiente con formato decimal preciso.
- **Compra semanal.** Reiniciar las compras (con deshacer), duplicar una lista
  como plantilla y copiarla como texto plano para pegarla en un mensaje.
- **Armar y planear la lista.** Reordenar los pendientes arrastrando el asa o
  con botones subir/bajar, autocompletar nombres desde los ítems de la propia
  lista y fijar un presupuesto opcional que avisa cuánto se excede.
- **Compartir por Web Share y QR.** Compartir el enlace con la hoja nativa,
  copiarlo o mostrar un código QR centrado para abrir la lista en otro celular.
  El QR se genera en el navegador, sin peticiones nuevas, y su botón es
  operable por teclado.
- **Cantidad editable.** La cantidad se puede indicar al agregar un ítem o
  corregir después desde la lista.
- **Instalable como PWA.** Manifest + service worker; funciona en modo pantalla
  completa y mantiene visible la última lectura conocida sin conexión.
- **Modo oscuro.** La interfaz sigue el tema del sistema, sin interruptor ni
  preferencia guardada, con contraste AA también en oscuro y el QR siempre
  sobre blanco para poder escanearlo.
- **Mobile-first y responsive.** Diseñada primero para celular (targets
  táctiles de 44px, contraste AA) y adaptada a desktop con una card centrada.
- **Endurecida.** Slug de 128 bits como única llave, sin CORS comodín,
  `Referrer-Policy: no-referrer`, HSTS y límites de tasa por IP.
- **Hosting compartido.** Sin colas, schedulers ni procesos persistentes:
  corre en un plan de hosting compartido estándar.

## Stack

| Capa         | Tecnología                                         |
| ------------ | -------------------------------------------------- |
| Backend      | PHP 8.2, Laravel 12, API REST                      |
| Persistencia | MySQL vía Eloquent                                 |
| Frontend     | Blade + Alpine.js + `qrcode`, empaquetado con Vite |
| PWA          | `manifest.json` + service worker (`sw.js`)         |
| Sync         | Polling HTTP con cursor opaco                      |
| Tests        | Pest 3.8 (API), Playwright + axe-core (cliente)    |

## Requisitos

- PHP **8.2**
- MySQL
- Composer
- Node.js con **pnpm** (se activa con `corepack enable pnpm`; la versión la fija `packageManager`)

## Instalación

```bash
git clone https://github.com/jandrescodes/shopping-list.git
cd shopping-list

composer install
pnpm install

cp .env.example .env
php artisan key:generate
# Ajusta DB_DATABASE / DB_USERNAME / DB_PASSWORD en .env
php artisan migrate

pnpm run build
php artisan serve
```

La app queda en `http://localhost:8000`.

## Comandos

| Acción                  | Comando                                                                       |
| ----------------------- | ----------------------------------------------------------------------------- |
| Servidor de desarrollo  | `php artisan serve`                                                           |
| Tests API/persistencia  | `php artisan test` (Pest 3.8)                                                 |
| Tests de navegador      | `pnpm exec playwright test`                                                   |
| Lint/formato            | `vendor/bin/pint`                                                             |
| Análisis estático       | `vendor/bin/phpstan analyse` (Larastan, nivel 5)                              |
| Compilar assets         | `pnpm run build`                                                              |
| Purgar lápidas          | `php artisan items:purge-tombstones --before=<fecha>`                         |
| Purgar listas inactivas | `php artisan lists:purge-inactive` (requiere `SHOPPING_LIST_INACTIVE_MONTHS`) |

Los tests de API corren contra **MySQL**, no SQLite: copia
`.env.testing.example` a `.env.testing`, crea la BD `shopping_list_testing` y
ejecuta `pnpm exec playwright install chromium` la primera vez.

> El entorno usa PHP 8.2, que fija el techo de herramientas: Pest 4 y
> `pest-plugin-browser` exigen PHP 8.3+, así que los tests de la capa de cliente
> corren con Playwright directo, fuera de la suite de Pest.

## Estructura

```
app/Http/Controllers/Api/   Controladores REST (listas, ítems)
app/Models/                  ShoppingList, Item
routes/api.php               Endpoints de la API
resources/js/app.js           Bootstrap global + registro del service worker
resources/js/home.js          Glue de la home (crear lista, "mis listas")
resources/js/list.js          Cliente Alpine (estado, ítems y ajustes de la lista)
resources/js/list/           Fragmentos del cliente: overlays, compartir, polling, sugerencias, orden y helpers
resources/js/throttle.js      Texto compartido del 429 al crear listas
resources/views/             Vistas Blade (piezas reutilizables en `components/`)
public/manifest.json         Manifest PWA
public/sw.js                 Service worker
lang/es/                     Textos en español
docs/                        Constitución, roadmap, despliegue, esquema de datos, flujo de la app y guía de UI
specs/                       Especificaciones por feature (SDD)
.github/workflows/           CI (tests, Pint, Larastan y audit) y deploy a Hostinger
CHANGELOG.md                 Historial de versiones
```

## Documentación

- [`CHANGELOG.md`](CHANGELOG.md) — historial de versiones (Keep a Changelog).
- [`AGENTS.md`](AGENTS.md) — convenciones, comandos y arquitectura (fuente única).
- [`docs/constitution.md`](docs/constitution.md) — principios innegociables.
- [`docs/roadmap.md`](docs/roadmap.md) — estado y backlog.
- [`docs/deploy.md`](docs/deploy.md) — despliegue en hosting compartido.
- [`docs/schema.md`](docs/schema.md) — estructuras de datos persistentes.
- [`docs/app-flow.md`](docs/app-flow.md) — recorridos, estados de error y pantallas.
- [`docs/ui-guidelines.md`](docs/ui-guidelines.md) — convenciones de interfaz y orden de módulos de Alpine.
- [`specs/`](specs/) — especificaciones por feature (`spec.md`, `plan.md`,
  `tasks.md`, `validation.md`).

El proyecto sigue **Spec-Driven Development**: cada feature nace como
`specs/NNN-<slug>/` con spec, plan y tareas antes de tocar código, y no se cierra
hasta que la fase de validación deja su `validation.md`.

## Licencia

<div align="center">

[MIT](LICENSE) &nbsp;·&nbsp; Hecho con ❤️ en Santa Cruz de la Sierra, Bolivia

</div>
