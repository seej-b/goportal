# Despliegue en producción (Docker)

Guía paso a paso para dejar GoPortal funcionando en un servidor. Resultado: contenedor `goportal-app` en `8090` con DB en volumen persistente.

## 0 — Prerrequisitos
- Docker Engine / Docker Desktop
- Puerto `8090` libre
- DNS interno opcional (ej. `goportal.example.internal`) o IP

## 1 — Obtener el código
```bash
git clone https://github.com/seej-b/goportal.git goportal
cd goportal
```

## 2 — Configurar `.env`
```bash
cp .env.example .env
# edita JWT_SECRET (genera con: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
# ajusta ADMIN_USER / ADMIN_PASSWORD si quieres otro admin inicial
```

## 3 — Construir imagen
```bash
docker build -t goportal .
```

## 4 — Levantar contenedor
```bash
docker run -d --name goportal-app --restart always -p 8090:8090 --env-file .env -v goportal-data:/app/backend/data goportal
# o docker compose up -d
```

Actualizar sin perder datos:
```bash
docker build -t goportal .
docker stop goportal-app; docker rm goportal-app
docker run -d --name goportal-app --restart always -p 8090:8090 --env-file .env -v goportal-data:/app/backend/data goportal
```

## 5 — Verificar
```bash
curl http://localhost:8090/health          # ok
curl http://localhost:8090/api/health      # {"ok":true}
# Navegador:
# http://SERVIDOR:8090/                     -> landing con workspaces
# http://SERVIDOR:8090/asesor/              -> portal Asesor
# http://SERVIDOR:8090/backoffice/          -> portal BackOffice
# http://SERVIDOR:8090/soporte/             -> portal Soporte IT
# http://SERVIDOR:8090/administracion/      -> portal Administración
# http://SERVIDOR:8090/admin/               -> panel (admin / demo1234)
```

## 6 — Distribuir accesos (ej. GPO / intranet)
Reparte por rol:

| Rol | URL |
|---|---|
| Asesor | `http://SERVIDOR:8090/asesor/` |
| BackOffice | `http://SERVIDOR:8090/backoffice/` |
| Soporte IT | `http://SERVIDOR:8090/soporte/` |
| Administración | `http://SERVIDOR:8090/administracion/` |
| Solo IT | `http://SERVIDOR:8090/admin/` (restringe a grupo IT) |

Portales nuevos vía `/admin/` aparecen en `http://SERVIDOR:8090/<slug>/` sin rebuild.

## 7 — Backup y restore

Toda la plataforma vive en `goportal.db` dentro del volumen `goportal-data`.

**Backup:**
```bash
docker stop goportal-app
docker run --rm -v goportal-data:/data -v ${PWD}:/backup alpine sh -c "mkdir -p /backup/goportal-backup-YYYY-MM-DD && cp -a /data/. /backup/goportal-backup-YYYY-MM-DD/"
docker start goportal-app
```

**Restore:**
```bash
docker stop goportal-app
docker run --rm -v goportal-data:/data -v ${PWD}:/backup alpine sh -c "rm -f /data/goportal.db* && cp -a /backup/goportal-backup-YYYY-MM-DD/. /data/"
docker start goportal-app
docker logs goportal-app
```

Detalle técnico completo en `docs/TECHNICAL_GUIDE.md` y referencia NGINX en `nginx/default.conf`.
