**Idioma / Language:** [🇪🇸 Español](README.md) | [🇺🇸 English](README.en.md)

# GoPortal — Role-Based Corporate Workspace Launcher

![GoPortal Dashboard](docs/screenshots/dashboard.png)

> **v1.0.0** — personal architecture and development project created in my free time as a practical lab to solve centralized management of web accesses on multi-role workstations, available as a functional demo in my web portfolio.

**Live demo:** https://goportal-one.vercel.app

## Key Features
- **Role-based multi-portal:** single deploy serves `/asesor` `/backoffice` `/soporte` `/administracion` + `/admin`. Each portal isolates branding and app catalog.
- **Shared Core UI:** vanilla `core.js` renders cards, search with `/` shortcut, filters and offline cache (`localStorage`); theme injected via `:root`.
- **Zero-friction Vercel demo:** `VERCEL=1` or `DEMO_MODE=true` loads in-memory dataset + **“Simulate Network Role”** selector and optional lock toggle to see apps change live.
- **Full management:** CRUD for portals, apps and per-portal categories (rename/cascade delete), `/admin` with Live Preview and danger zone (in demo, in-memory edits).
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

## Production Workflow vs. Demo

**Real production (`DEMO_MODE=false`) — AD + GPO + route pinning:**
- **AD + GPO:** on a Windows domain, GPO maps each group (Advisor, BackOffice, IT Support, Administration) to its homepage (`/asesor/`, `/backoffice/`, `/soporte/`, `/administracion/`) and enforces navigation restrictions.
- **Sticky Route Lock:** entering `/asesor/` pins the profile in `localStorage`. Deleting the segment or navigating to `/` or another portal redirects instantly back to its route, isolating the workspace. `/admin/` logs in with credentials and keeps a persistent management session.
- **Vercel demo (`DEMO_MODE=true`):** auto-lock disabled; top bar lets anyone freely explore all portals and `/admin/` without a domain controller, with an optional “Simulate role lock” toggle to test production behavior.

## Quick Start
```bash
npm install
cp .env.example .env
npm start
# http://localhost:3000
```

```bash
# Docker
docker compose up -d
# http://localhost:8090
```

```bash
# Vercel
# Connect the repo and deploy — VERCEL=1 enables demo automatically
# https://goportal-one.vercel.app
```

Demo creds: `admin / change_in_production` · `demo / demo1234`

## Screenshots
Screenshots live in `docs/screenshots/` — `dashboard.png` is the main one.

## License
MIT © 2026 Keduin Sebastián Jiménez Bravo — see [LICENSE](LICENSE). Env vars, Nginx and API details in [docs/TECHNICAL_GUIDE.md](docs/TECHNICAL_GUIDE.md).
