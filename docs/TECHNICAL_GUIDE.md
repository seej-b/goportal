# GoPortal — Guía Técnica

> Detalles extensos: variables de entorno, Nginx, API y despliegue. El README mantiene la vista ejecutiva.

## Variables de entorno

| Variable | Ejemplo | Descripción |
|---|---|---|
| `PORT` | `3000` | Puerto interno de Express (NGINX proxea a 127.0.0.1:3000) |
| `DB_PATH` | `./backend/data/goportal.db` | Ruta SQLite. En Docker va en volumen `goportal-data`; en Vercel ignora y usa `:memory:` |
| `JWT_SECRET` | `random32+` | Firma JWT. Generar con `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `JWT_TTL` | `8h` | Duración de sesión `/admin/` |
| `ADMIN_USER` / `ADMIN_PASSWORD` | `admin / demo1234` | Usuario seed solo si volumen vacío |
| `DEMO_MODE` | `true` | Fuerza dataset demo en memoria (auto en `VERCEL=1`) |
| `NODE_ENV` | `production` | Activa cookie Secure |
| `SERVE_STATIC` | `1` / `0` | Express sirve frontend si `1` (local). En Docker NGINX lo sirve |

## Arquitectura y escalabilidad

```
Browser -> NGINX :8090 -> /shared/* (static, 7d cache)
                     -> /api/* -> Express :3000 -> SQLite (WAL, FK ON) -> goportal.db
                     -> /:slug/ -> portal-shell.html -> GET /api/portals/:slug/apps
```

- **Un contenedor, dos procesos** (`start.sh`): Node + NGINX, restart on failure.
- **Frontend vanilla** sin build, Core UI compartido (`/shared/js/core.js`), theme inyectado vía `:root`.
- **SQLite `node:sqlite`** (Node 22+), sin binarios nativos. `WAL` + volumen para persistencia.
- **100+ concurrentes**: NGINX como reverse proxy + cache estáticos, gzip, `proxy_read_timeout 15s`. Para mayor carga, escalar horizontal con volumen externo o migrar SQLite a Postgres.

## NGINX (referencia)

Ver `nginx/default.conf` (y `nginx.conf` en raíz). Puntos clave:

- `upstream backend { server 127.0.0.1:3000; }`
- `location = /` -> `landing.html`
- `location /api/` -> `proxy_pass http://backend` + `Cache-Control: no-store`
- `location ~ ^/(?!api|shared|health)...` -> `try_files $uri $uri/ /_portal/index.html`
- `location /shared/` -> `expires 7d`
- `gzip` para `text/css`, `application/javascript`, `application/json`, `image/svg+xml`

Docker: `Dockerfile` instala `node:22-alpine` + NGINX, copia portales explícitos, healthcheck `wget /health + /api/health`.

`docker-compose.yml` levanta `goportal-app` en `8090` con volumen `goportal-data`.

## API REST

Base: `http://HOST:8090/api`. Respuestas JSON. Errores `{ error: "msg" }`.

### Auth `/api/auth`

- `POST /login` `{username,password}` -> `200 {user}` + cookie `goportal_token`
- `POST /logout` -> `200 {ok:true}`
- `GET /me` -> `200 {user}` (requiere auth)

### Portales `/api/portals`

- `GET /` -> `{ portals: [...] }` (solo activos)
- `POST /` (admin) `{slug,titulo,subtitulo,badge_text,badge_class,theme}` -> `201`
- `GET /:slug/apps` -> `{ portal, apps: [...] }` (consume el Core UI)
- `PUT /:slug` (admin) -> `{ portal }` (soporta `new_slug`)
- `DELETE /:slug` (admin) -> `{ ok:true }` (cascade apps)

Reglas slug `2-40 [a-z0-9-]`, reservados `api, shared, health, admin`. Theme solo vars `--*` ≤32 chars.

### Apps `/api`

- `POST /portals/:slug/apps` (admin/editor) `{nombre,url,categoria,descripcion,destacado,orden}` -> `201`
- `PUT /apps/:id` (admin/editor) -> `200`
- `DELETE /apps/:id` (admin) -> `200`

Validación: `url` debe ser `http(s)` con dominio.

### Categorías `/api/categories`

- `GET ?portal=slug` -> `{ categories: [{id,portal_slug,nombre,orden,enUso}] }`
- `POST` (admin) `{nombre,portal_slug,orden}` -> `201` `409` si existe
- `PUT /:id` (admin) `{nombre,orden}` -> `200` (replica rename en apps)
- `DELETE /:id` (admin) `{reassign_to}` -> `200` `409` si en uso sin destino

### Salud

- `GET /health` (NGINX) -> `200 ok`
- `GET /api/health` -> `200 {ok:true, demo:boolean}`
- `GET /api/demo` -> `{demo:boolean}` (para selector Vercel)

## Despliegue

### Local

```bash
npm install
cp .env.example .env  # ajusta JWT_SECRET
npm start  # http://localhost:3000
```

### Docker

```bash
docker build -t goportal .
docker run -d --name goportal-app -p 8090:8090 --env-file .env -v goportal-data:/app/backend/data goportal
# o docker compose up -d
```

### Vercel

- `VERCEL=1` activa `DEMO_MODE` automáticamente (DB `:memory:`).
- Selector **“Simular Rol de Red”** visible solo en demo (inyectado por `/shared/js/demo.js`).
- `vercel.json` reescribe `/api/*` a `api/index.js` (Express) y sirve `frontend/shared` + portales.
- No requiere NGINX ni red interna.

### GPO — Página de inicio por rol (producción)

En producción (`DEMO_MODE=false`) el portal se integra con el dominio:

1. Grupos de seguridad: `GRP-Asesor`, `GRP-BackOffice`, `GRP-Soporte`, `GRP-Administracion`.
2. GPO por grupo (o filtrada por grupo):
   - Edge/Chrome ADMX → `HomepageLocation` = `http://goportal.internal/asesor/` (según rol)
   - Opcional: `User Configuration > Preferences > Windows Settings > Shortcuts` + `Administrative Templates` para restringir navegación.
3. Vincular a la OU, filtrar por grupo, `gpupdate /force` y validar con `gpresult /r`.
4. El anclaje cliente (`localStorage goportal_assigned_portal`) refuerza el aislamiento: si el usuario borra `/asesor/` o va a `/`, el Core lo devuelve a su ruta. `/admin/` queda excluido y exige login.

En demo (`DEMO_MODE=true`) este flujo se desactiva; la barra superior permite navegación libre y el toggle “Simular bloqueo de rol” replica el anclaje para demostración.

## Seguridad

- JWT en cookie `HttpOnly` (`SameSite=lax`, `Secure` en prod), 8h.
- `helmet` sin CSP estricta (vanilla). `bcryptjs` para passwords.
- Validación de slug, URL, categoría en backend y cliente.

## Estructura

```
.
├── backend/{server.js,db.js,seed.js,auth.js,routes/*,schema.sql}
├── frontend/shared/{landing.html,portal-shell.html,css/portal.css,js/{core,theme,demo}.js,assets/{favicon.svg,logo.svg}}
├── frontend/portals/{asesor,backoffice,soporte,administracion,admin}/index.html
├── api/index.js         # wrapper Vercel
├── nginx/default.conf   # referencia arquitectura real
├── docker-compose.yml
├── Dockerfile
└── docs/{TECHNICAL_GUIDE.md,screenshots/}
```
