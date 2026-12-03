'use strict';
/* GoPortal — SQLite via node:sqlite (zero binaries). Requires Node >= 22.
 * Demo-ready: when DEMO_MODE or VERCEL is set, DB uses :memory: by default
 * and seeds on every boot. Otherwise persists to DB_PATH or ./backend/data/goportal.db
 */
const fs = require('fs');
const path = require('path');

let DatabaseSync;
try {
  ({ DatabaseSync } = require('node:sqlite'));
} catch (e) {
  console.error('[db] node:sqlite not available: use Node.js >= 22.');
  throw e;
}

const DEMO_MODE = process.env.VERCEL === '1' || process.env.DEMO_MODE === 'true';
const DB_PATH = DEMO_MODE
  ? (process.env.DB_PATH || ':memory:')
  : (process.env.DB_PATH || path.join(__dirname, 'data', 'goportal.db'));

function toNumber(v) { return typeof v === 'bigint' ? Number(v) : v; }

function wrapStatement(stmt) {
  return {
    get(...args) { return stmt.get(...args); },
    all(...args) { return stmt.all(...args); },
    run(...args) {
      const r = stmt.run(...args);
      return { changes: toNumber(r.changes), lastInsertRowid: toNumber(r.lastInsertRowid) };
    }
  };
}

function wrapDb(raw) {
  return {
    exec(sql) { return raw.exec(sql); },
    close() { return raw.close(); },
    prepare(sql) { return wrapStatement(raw.prepare(sql)); },
    transaction(fn) {
      return (...args) => {
        raw.exec('BEGIN');
        try { const out = fn(...args); raw.exec('COMMIT'); return out; }
        catch (e) { try { raw.exec('ROLLBACK'); } catch (_) {} throw e; }
      };
    }
  };
}

function openDb(dbPath) {
  const target = dbPath || DB_PATH;
  if (target !== ':memory:' && target !== ':memory:') {
    try { fs.mkdirSync(path.dirname(target), { recursive: true }); } catch (_) {}
  }
  const raw = new DatabaseSync(target);
  raw.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  raw.exec(schema);
  return wrapDb(raw);
}

function migrateCategoriesScope(db) {
  const hasCol = db.prepare("SELECT 1 FROM pragma_table_info('categories') WHERE name = 'portal_slug'").get();
  if (hasCol) return;
  const tx = db.transaction(() => {
    const oldRows = db.prepare('SELECT nombre, orden FROM categories').all();
    const oldOrden = {};
    oldRows.forEach((r) => { if (!(r.nombre in oldOrden)) oldOrden[r.nombre] = Number(r.orden) || 0; });
    db.exec('DROP TABLE categories');
    db.exec(
      'CREATE TABLE categories (' +
      'id INTEGER PRIMARY KEY AUTOINCREMENT, ' +
      'portal_slug TEXT NOT NULL REFERENCES portals (slug) ON DELETE CASCADE, ' +
      'nombre TEXT NOT NULL COLLATE NOCASE, ' +
      'orden INTEGER NOT NULL DEFAULT 0, ' +
      "created_at TEXT NOT NULL DEFAULT (datetime('now')), " +
      "updated_at TEXT NOT NULL DEFAULT (datetime('now')), " +
      'UNIQUE (portal_slug, nombre))'
    );
    let next = 0;
    const seen = {};
    const pairs = db.prepare(
      'SELECT p.slug AS slug, a.categoria AS nombre FROM apps a ' +
      'JOIN portals p ON p.id = a.portal_id GROUP BY p.slug, a.categoria ORDER BY p.slug, MIN(a.id)'
    ).all();
    const ins = db.prepare('INSERT INTO categories (portal_slug, nombre, orden) VALUES (?, ?, ?)');
    pairs.forEach((pr) => {
      const key = pr.slug + '|' + pr.nombre;
      if (seen[key]) return;
      seen[key] = true;
      const orden = (pr.nombre in oldOrden) ? oldOrden[pr.nombre] : next;
      ins.run(pr.slug, pr.nombre, orden);
      if (!(pr.nombre in oldOrden)) next += 1;
      else if (oldOrden[pr.nombre] >= next) next = oldOrden[pr.nombre] + 1;
    });
  });
  tx();
  console.log('[db] Migration categories -> per-portal applied.');
}

// Singleton
let _db = null;
function getDb() {
  if (_db) return _db;
  _db = openDb();
  const row = _db.prepare('SELECT COUNT(*) AS n FROM portals').get();
  const { seedDatabase, seedAdminUsers, ensureDemoPortals } = require('./seed');
  if (row.n === 0) {
    seedDatabase(_db);
  }
  // Ensure demo portals exist (idempotent) and admin users
  try { seedAdminUsers(_db); } catch (_) {}
  try { ensureDemoPortals(_db); } catch (_) {}
  migrateCategoriesScope(_db);
  // Backfill categories per portal
  let nextOrden = Number(_db.prepare('SELECT COALESCE(MAX(orden), 0) AS m FROM categories').get().m) + 1;
  if (nextOrden < 1) nextOrden = 1;
  const faltantes = _db.prepare(
    'SELECT p.slug AS slug, a.categoria AS nombre FROM apps a ' +
    'JOIN portals p ON p.id = a.portal_id ' +
    'WHERE NOT EXISTS (SELECT 1 FROM categories c WHERE c.portal_slug = p.slug AND c.nombre = a.categoria) ' +
    'GROUP BY p.slug, a.categoria ORDER BY p.slug, MIN(a.id)'
  ).all();
  const insCat = _db.prepare('INSERT INTO categories (portal_slug, nombre, orden) VALUES (?, ?, ?)');
  faltantes.forEach((f) => { insCat.run(f.slug, f.nombre, nextOrden++); });
  return _db;
}

module.exports = { getDb, openDb, DB_PATH, DEMO_MODE };
