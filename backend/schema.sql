-- ============================================================
-- GoPortal — Role-Based Corporate Workspace Launcher · SQLite schema
-- DB: /app/backend/data/goportal.db (WAL enabled in db.js)
-- Demo mode uses :memory: (VERCEL=1 or DEMO_MODE=true)
-- ============================================================

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'editor' CHECK (role IN ('admin', 'editor')),
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS portals (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT NOT NULL UNIQUE,
  titulo      TEXT NOT NULL,
  subtitulo   TEXT NOT NULL DEFAULT '',
  badge_text  TEXT NOT NULL DEFAULT '',
  badge_class TEXT NOT NULL DEFAULT '',
  theme_json  TEXT NOT NULL DEFAULT '{}',
  activo      INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1))
);

CREATE TABLE IF NOT EXISTS apps (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  portal_id   INTEGER NOT NULL REFERENCES portals (id) ON DELETE CASCADE,
  app_id      TEXT NOT NULL,
  nombre      TEXT NOT NULL,
  descripcion TEXT NOT NULL DEFAULT '',
  url         TEXT NOT NULL,
  categoria   TEXT NOT NULL,
  destacado   INTEGER NOT NULL DEFAULT 0 CHECK (destacado IN (0, 1)),
  orden       INTEGER NOT NULL DEFAULT 0,
  activo      INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1)),
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (portal_id, app_id)
);

CREATE INDEX IF NOT EXISTS idx_apps_portal ON apps (portal_id, activo, orden);
CREATE INDEX IF NOT EXISTS idx_apps_categoria ON apps (portal_id, categoria);

CREATE TABLE IF NOT EXISTS categories (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  portal_slug TEXT NOT NULL REFERENCES portals (slug) ON DELETE CASCADE,
  nombre      TEXT NOT NULL COLLATE NOCASE,
  orden       INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (portal_slug, nombre)
);
