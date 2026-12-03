**Idioma / Language:** [🇪🇸 Español](README.md) | [🇺🇸 English](README.en.md)

# GoPortal — Role-Based Corporate Workspace Launcher

![GoPortal Dashboard](docs/screenshots/dashboard.png)

> **v1.0.0** — first stable, evolving release. Multi-portal launcher segmented by role (Advisor, BackOffice, IT Support, Administration) with interactive Vercel demo.
> Real screenshots go to `docs/screenshots/` (add `dashboard.png`).

## Key Features
- **Role-based multi-portal:** single deploy serves `/asesor /backoffice /soporte /administracion` + `/admin`. Each portal isolates branding and app catalog.
- **Shared Core UI:** vanilla `core.js` renders cards, search, filters and offline cache (`localStorage`); theme injected via `:root`.
- **Zero-friction Vercel demo:** `VERCEL=1` or `DEMO_MODE=true` loads in-memory dataset + **“Simulate Network Role”** selector to see apps change live.
- **Full management:** CRUD for portals, apps and per-portal categories (rename/cascade delete), `/admin` with Live Preview and danger zone.
- **Scale-ready:** NGINX + Node + SQLite `WAL` single container, gzip, 7-day static cache and healthchecks.

## Tech Stack
Node 22 + Express 4 + `node:sqlite` + NGINX · Vanilla HTML/CSS/JS · JWT HttpOnly + bcryptjs · Helmet

## Architecture
```
Browser → NGINX :8090 → /shared/* (static)
                     → /api/* → Express :3000 → SQLite (WAL) → goportal.db
                     → /:slug/ → portal-shell.html → GET /api/portals/:slug/apps
```
One container, two processes (`start.sh`). No frontend build. See `nginx/default.conf` and `docs/TECHNICAL_GUIDE.md` for 100+ concurrent users.

## Quick Start
```bash
npm install
cp .env.example .env  # generate JWT_SECRET
npm start             # http://localhost:3000
# Docker
docker compose up -d  # http://localhost:8090
# Vercel: connect repo, VERCEL=1 enables demo automatically
```
Demo creds: `admin / change_in_production` · `demo / demo1234`

## Screenshots
![GoPortal Dashboard](docs/screenshots/dashboard.png)
> Drop `dashboard.png` (landing + role selector) and optional `portal-advisor.png`, `admin-preview.png` into `docs/screenshots/`.

## License
MIT © 2026 Keduin Sebastián Jiménez Bravo — see [LICENSE](LICENSE). Env vars, Nginx and API details in [docs/TECHNICAL_GUIDE.md](docs/TECHNICAL_GUIDE.md).
