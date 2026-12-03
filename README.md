**Idioma / Language:** [🇪🇸 Español](README.md) | [🇺🇸 English](README.en.md)

# GoPortal — Role-Based Corporate Workspace Launcher

![GoPortal Dashboard](docs/screenshots/dashboard.png)

> **v1.0.0** — primera versión estable y evolutiva. Launcher multiportal por rol (Asesor, BackOffice, Soporte IT, Administración) con demo interactivo para Vercel.
> Screenshots reales en `docs/screenshots/` (agrega `dashboard.png`).

## Funcionalidades principales
- **Multiportal por rol:** un despliegue sirve ` /asesor /backoffice /soporte /administracion ` + `/admin`. Cada portal aísla marca, subtítulo y catálogo.
- **Core UI compartido:** `core.js` vanilla pinta tarjetas, buscador, filtros y caché `localStorage`; tema inyectado vía `:root`.
- **Demo Vercel sin fricción:** `VERCEL=1` o `DEMO_MODE=true` activa dataset en memoria + selector **“Simular Rol de Red”** para probar apps en tiempo real.
- **Gestión completa:** CRUD de portales, apps y categorías por portal (rename/borrado en cascada), panel `/admin` con Live Preview y zona de peligro.
- **Listo para escalar:** NGINX + Node + SQLite `WAL` en un contenedor, gzip, cache estáticos 7 días y healthchecks.

## Stack tecnológico
Node 22 + Express 4 + `node:sqlite` + NGINX · Vanilla HTML/CSS/JS · JWT HttpOnly + bcryptjs · Helmet

## Arquitectura
```
Browser → NGINX :8090 → /shared/* (static)
                     → /api/* → Express :3000 → SQLite (WAL) → goportal.db
                     → /:slug/ → portal-shell.html → GET /api/portals/:slug/apps
```
Un contenedor dos procesos (`start.sh`). Frontend sin build. Ver `nginx/default.conf` y `docs/TECHNICAL_GUIDE.md` para 100+ usuarios.

## Inicio rápido
```bash
npm install
cp .env.example .env  # genera JWT_SECRET
npm start             # http://localhost:3000
# Docker
docker compose up -d  # http://localhost:8090
# Vercel: conecta repo, VERCEL=1 activa demo automáticamente
```
Demo credenciales: `admin / change_in_production` · `demo / demo1234`

## Capturas de pantalla
![GoPortal Dashboard](docs/screenshots/dashboard.png)
> Coloca aquí `dashboard.png` (landing + selector demo) y opcionales `portal-asesor.png`, `admin-preview.png` en `docs/screenshots/`.

## Licencia
MIT © 2026 Keduin Sebastián Jiménez Bravo — ver [LICENSE](LICENSE). Detalles de env vars, Nginx y API en [docs/TECHNICAL_GUIDE.md](docs/TECHNICAL_GUIDE.md).
