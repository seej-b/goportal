# GoPortal — Role-Based Corporate Workspace Launcher · Single container (NGINX + Node + SQLite)
FROM node:22-alpine

RUN apk add --no-cache nginx tzdata \
  && mkdir -p /run/nginx /usr/share/nginx/html /app/backend/data

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Backend + frontend — explicit COPY per portal for layer granularity
COPY backend/ ./backend/
COPY frontend/shared/ /usr/share/nginx/html/shared/
COPY frontend/portals/asesor/ /usr/share/nginx/html/asesor/
COPY frontend/portals/backoffice/ /usr/share/nginx/html/backoffice/
COPY frontend/portals/soporte/ /usr/share/nginx/html/soporte/
COPY frontend/portals/administracion/ /usr/share/nginx/html/administracion/
COPY frontend/portals/admin/ /usr/share/nginx/html/admin/
# Generic shell for API-created portals (no rebuild required)
COPY frontend/shared/portal-shell.html /usr/share/nginx/html/_portal/index.html

COPY nginx/default.conf /etc/nginx/http.d/default.conf
COPY start.sh /app/start.sh
RUN chmod +x /app/start.sh \
  && node --check backend/server.js \
  && node --check backend/db.js \
  && node --check backend/seed.js \
  && node --check backend/auth.js \
  && node --check backend/routes/auth.js \
  && node --check backend/routes/portals.js \
  && node --check backend/routes/apps.js \
  && rm -rf /etc/nginx/conf.d/default.conf

ENV NODE_ENV=production \
    PORT=3000 \
    DB_PATH=/app/backend/data/goportal.db

EXPOSE 8090
VOLUME ["/app/backend/data"]
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8090/health && wget -qO- http://127.0.0.1:3000/api/health | grep -q ok || exit 1

CMD ["/app/start.sh"]
