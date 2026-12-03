'use strict';
/* GoPortal — DB abstraction
 * - Production / local: SQLite via node:sqlite (WAL, FK)
 * - Demo / Vercel (VERCEL=1 or DEMO_MODE=true): pure in-memory JS store (no native deps)
 */
const fs = require('fs');
const path = require('path');

const DEMO_MODE = process.env.VERCEL === '1' || process.env.DEMO_MODE === 'true';
const DB_PATH = DEMO_MODE
  ? (process.env.DB_PATH || ':memory:')
  : (process.env.DB_PATH || path.join(__dirname, 'data', 'goportal.db'));

// ---------- SQLite (production) ----------
let DatabaseSync;
let sqliteAvailable = false;
if (!DEMO_MODE) {
  try {
    ({ DatabaseSync } = require('node:sqlite'));
    sqliteAvailable = true;
  } catch (e) {
    console.error('[db] node:sqlite not available: use Node.js >= 22. Falling back to memory store.');
  }
}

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
function openSqliteDb(dbPath) {
  const target = dbPath || DB_PATH;
  if (target !== ':memory:') {
    try { fs.mkdirSync(path.dirname(target), { recursive: true }); } catch (_) {}
  }
  const raw = new DatabaseSync(target);
  raw.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  raw.exec(schema);
  return wrapDb(raw);
}

// ---------- In-memory JS store (demo / Vercel) ----------
function createMemoryDb() {
  // Store
  let portals = [];
  let apps = [];
  let categories = [];
  let users = [];
  let nextPortalId = 1;
  let nextAppId = 1;
  let nextCategoryId = 1;
  let nextUserId = 1;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function norm(sql) {
    return String(sql).toLowerCase().replace(/\s+/g, ' ').trim();
  }

  function prepare(sql) {
    const nsql = norm(sql);
    // Helpers
    function findPortalBySlug(slug) { return portals.find(p => p.slug === slug); }
    function findPortalById(id) { return portals.find(p => p.id === Number(id)); }
    function findAppById(id) { return apps.find(a => a.id === Number(id)); }
    function findCategoryById(id) { return categories.find(c => c.id === Number(id)); }

    // Dispatch
    return {
      get(...args) {
        // SELECT COUNT(*) AS n FROM portals
        if (nsql === 'select count(*) as n from portals') {
          return { n: portals.length };
        }
        // SELECT COUNT(*) AS n FROM portals WHERE ... (not used)
        // SELECT 1 FROM pragma_table_info...
        if (nsql.includes("from pragma_table_info('categories')") && nsql.includes("name = 'portal_slug'")) {
          return { '1': 1 }; // has column
        }
        // SELECT * FROM portals WHERE slug = ? AND activo = 1
        if (nsql.includes('from portals where slug = ? and activo = 1')) {
          const slug = String(args[0]);
          return portals.find(p => p.slug === slug && p.activo === 1) || null;
        }
        // SELECT * FROM portals WHERE slug = ?
        if (nsql.includes('from portals where slug = ?') && !nsql.includes('activo')) {
          const slug = String(args[0]);
          return portals.find(p => p.slug === slug) || null;
        }
        // SELECT * FROM portals WHERE id = ?
        if (nsql === 'select * from portals where slug = ?' || nsql === 'select * from portals where id = ?') {
          // handled above and below
        }
        if (nsql === 'select * from portals where id = ?') {
          const id = Number(args[0]);
          return portals.find(p => p.id === id) || null;
        }
        // SELECT 1 FROM portals WHERE slug = ? AND activo = 1
        if (nsql === 'select 1 from portals where slug = ? and activo = 1') {
          const slug = String(args[0]);
          const p = portals.find(x => x.slug === slug && x.activo === 1);
          return p ? { '1': 1 } : null;
        }
        // SELECT * FROM apps WHERE id = ?
        if (nsql === 'select * from apps where id = ?') {
          const id = Number(args[0]);
          return apps.find(a => a.id === id) || null;
        }
        // SELECT slug FROM portals WHERE id = ?
        if (nsql === 'select slug from portals where id = ?') {
          const id = Number(args[0]);
          const p = portals.find(x => x.id === id);
          return p ? { slug: p.slug } : null;
        }
        // SELECT * FROM categories WHERE id = ?
        if (nsql === 'select * from categories where id = ?') {
          const id = Number(args[0]);
          return categories.find(c => c.id === id) || null;
        }
        // SELECT * FROM categories WHERE portal_slug = ? AND nombre = ?
        if (nsql === 'select * from categories where portal_slug = ? and nombre = ?') {
          const [slug, nombre] = args;
          return categories.find(c => c.portal_slug === String(slug) && c.nombre.toLowerCase() === String(nombre).toLowerCase()) || null;
        }
        // SELECT * FROM categories WHERE portal_slug = ? AND nombre = ? AND id != ?
        if (nsql === 'select * from categories where portal_slug = ? and nombre = ? and id != ?') {
          const [slug, nombre, id] = args;
          return categories.find(c => c.portal_slug === String(slug) && c.nombre.toLowerCase() === String(nombre).toLowerCase() && c.id !== Number(id)) || null;
        }
        // SELECT * FROM users WHERE username = ?
        if (nsql === 'select * from users where username = ?') {
          const u = String(args[0]).toLowerCase();
          return users.find(x => x.username.toLowerCase() === u) || null;
        }
        // SELECT COUNT(*) AS n FROM apps WHERE categoria = ? AND portal_id = (SELECT id FROM portals WHERE slug = ?)
        if (nsql.includes('select count(*) as n from apps where categoria = ? and portal_id = (select id from portals where slug = ?)')) {
          const [cat, slug] = args;
          const portal = portals.find(p => p.slug === String(slug));
          if (!portal) return { n: 0 };
          const n = apps.filter(a => a.categoria === String(cat) && a.portal_id === portal.id).length;
          return { n };
        }
        // SELECT COALESCE(MAX(orden), -1) AS m FROM apps WHERE portal_id = ?
        if (nsql === 'select coalesce(max(orden), -1) as m from apps where portal_id = ?') {
          const pid = Number(args[0]);
          const vals = apps.filter(a => a.portal_id === pid).map(a => a.orden);
          const m = vals.length ? Math.max(...vals) : -1;
          return { m };
        }
        // SELECT COALESCE(MAX(orden), -1) AS m FROM categories WHERE portal_slug = ?
        if (nsql === 'select coalesce(max(orden), -1) as m from categories where portal_slug = ?') {
          const slug = String(args[0]);
          const vals = categories.filter(c => c.portal_slug === slug).map(c => c.orden);
          const m = vals.length ? Math.max(...vals) : -1;
          return { m };
        }
        // SELECT COALESCE(MAX(orden), 0) AS m FROM categories
        if (nsql === 'select coalesce(max(orden), 0) as m from categories') {
          const m = categories.length ? Math.max(...categories.map(c => c.orden)) : 0;
          return { m };
        }
        // SELECT COUNT(*) AS n FROM portals (already)
        // SELECT 1 FROM categories WHERE portal_slug = ? AND nombre = ? (for ensure)
        // handled via get with different pattern? ensureCategory uses SELECT * ... so already
        // SELECT * FROM portals WHERE ... (for findPortal)
        // Fallback: try generic portal lookup
        if (nsql.startsWith('select * from portals where slug =')) {
          const slug = String(args[0]);
          return portals.find(p => p.slug === slug) || null;
        }
        // For unknown get, return null
        return null;
      },
      all(...args) {
        // SELECT * FROM portals WHERE activo = 1 ORDER BY slug
        if (nsql === 'select * from portals where activo = 1 order by slug') {
          return portals.filter(p => p.activo === 1).sort((a,b)=> a.slug.localeCompare(b.slug)).map(clone);
        }
        // SELECT * FROM portals WHERE activo = 1 (no order)
        if (nsql.includes('select * from portals where activo = 1')) {
          return portals.filter(p => p.activo === 1).map(clone);
        }
        // SELECT nombre, orden FROM categories
        if (nsql === 'select nombre, orden from categories') {
          return categories.map(c => ({ nombre: c.nombre, orden: c.orden }));
        }
        // SELECT id AS rowId, app_id AS id, ... FROM apps WHERE portal_id = ? AND activo = 1 ORDER BY orden, nombre
        if (nsql.includes('select id as rowid, app_id as id') && nsql.includes('from apps where portal_id = ? and activo = 1 order by orden, nombre')) {
          const pid = Number(args[0]);
          return apps.filter(a => a.portal_id === pid && a.activo === 1)
            .sort((a,b)=> a.orden - b.orden || a.nombre.localeCompare(b.nombre))
            .map(a => ({ rowId: a.id, id: a.app_id, nombre: a.nombre, descripcion: a.descripcion, url: a.url, categoria: a.categoria, destacado: a.destacado, orden: a.orden }));
        }
        // SELECT p.slug AS slug, a.categoria AS nombre FROM apps a JOIN portals p ... GROUP BY ...
        if (nsql.includes('select p.slug as slug, a.categoria as nombre from apps a join portals p')) {
          // Distinct pairs
          const pairs = [];
          const seen = new Set();
          // Need to handle WHERE NOT EXISTS variant vs plain
          const hasNotExists = nsql.includes('where not exists');
          for (const a of apps) {
            const portal = portals.find(p => p.id === a.portal_id);
            if (!portal) continue;
            const key = portal.slug + '|' + a.categoria;
            if (seen.has(key)) continue;
            if (hasNotExists) {
              const exists = categories.some(c => c.portal_slug === portal.slug && c.nombre === a.categoria);
              if (exists) continue;
            }
            seen.add(key);
            pairs.push({ slug: portal.slug, nombre: a.categoria });
          }
          // Sort by slug, min(a.id) – approximate by order of first appearance
          pairs.sort((x,y)=> x.slug.localeCompare(y.slug) || x.nombre.localeCompare(y.nombre));
          return pairs;
        }
        // SELECT c.id, c.portal_slug, c.nombre, c.orden, COUNT(a.id) AS enUso FROM categories c LEFT JOIN ...
        if (nsql.includes('select c.id, c.portal_slug, c.nombre, c.orden, count(a.id) as enuso')) {
          // Determine filter portal
          let filterSlug = null;
          if (nsql.includes('where c.portal_slug = ?')) {
            filterSlug = String(args[0]);
          }
          let rows = categories;
          if (filterSlug) rows = rows.filter(c => c.portal_slug === filterSlug);
          const result = rows.map(c => {
            const portal = portals.find(p => p.slug === c.portal_slug);
            const enUso = portal ? apps.filter(a => a.portal_id === portal.id && a.categoria === c.nombre).length : 0;
            return { id: c.id, portal_slug: c.portal_slug, nombre: c.nombre, orden: c.orden, enUso };
          });
          result.sort((a,b)=> a.portal_slug.localeCompare(b.portal_slug) || a.orden - b.orden || a.nombre.localeCompare(b.nombre));
          return result;
        }
        // SELECT ... FROM categories WHERE ... (generic)
        // Fallback return categories
        if (nsql.includes('from categories')) {
          // If has WHERE portal_slug = ?
          if (nsql.includes('where c.portal_slug = ?') || nsql.includes('where portal_slug = ?')) {
            const slug = String(args[0]);
            return categories.filter(c => c.portal_slug === slug).map(clone);
          }
          return categories.map(clone);
        }
        // SELECT * FROM apps WHERE portal_id = ? (generic)
        if (nsql.includes('from apps where portal_id = ?')) {
          const pid = Number(args[0]);
          return apps.filter(a => a.portal_id === pid).map(clone);
        }
        // For any other all, return empty
        return [];
      },
      run(...args) {
        // INSERT INTO portals
        if (nsql.startsWith('insert into portals')) {
          const [slug, titulo, subtitulo, badge_text, badge_class, theme_json] = args;
          if (portals.some(p => p.slug === String(slug))) {
            const e = new Error('UNIQUE constraint failed: portals.slug');
            e.message += ' UNIQUE';
            throw e;
          }
          const row = { id: nextPortalId++, slug: String(slug), titulo: String(titulo), subtitulo: String(subtitulo||''), badge_text: String(badge_text||''), badge_class: String(badge_class||''), theme_json: String(theme_json||'{}'), activo: 1 };
          portals.push(row);
          return { changes: 1, lastInsertRowid: row.id };
        }
        // INSERT INTO apps
        if (nsql.startsWith('insert into apps')) {
          const [portal_id, app_id, nombre, descripcion, url, categoria, destacado, orden] = args;
          const pid = Number(portal_id);
          const aid = String(app_id);
          if (apps.some(a => a.portal_id === pid && a.app_id === aid)) {
            const e = new Error('UNIQUE constraint failed: apps.portal_id, app_id');
            e.message += ' UNIQUE';
            throw e;
          }
          const row = { id: nextAppId++, portal_id: pid, app_id: aid, nombre: String(nombre), descripcion: String(descripcion||''), url: String(url), categoria: String(categoria), destacado: Number(destacado)?1:0, orden: Number(orden)||0, activo: 1, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
          apps.push(row);
          // Auto-create category if not exists (like ensureCategory)
          if (!categories.some(c => c.portal_slug === (portals.find(p=>p.id===pid)||{}).slug && c.nombre === String(categoria))) {
            const portal = portals.find(p=>p.id===pid);
            if (portal) {
              const maxOrden = categories.filter(c=>c.portal_slug===portal.slug).reduce((m,c)=> Math.max(m,c.orden), -1);
              categories.push({ id: nextCategoryId++, portal_slug: portal.slug, nombre: String(categoria), orden: maxOrden+1, created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
            }
          }
          return { changes: 1, lastInsertRowid: row.id };
        }
        // INSERT INTO categories
        if (nsql.startsWith('insert into categories')) {
          const isIgnore = nsql.includes('or ignore');
          const [portal_slug, nombre, orden] = args;
          const slug = String(portal_slug);
          const nom = String(nombre);
          const existing = categories.find(c => c.portal_slug === slug && c.nombre.toLowerCase() === nom.toLowerCase());
          if (existing) {
            if (isIgnore) return { changes: 0, lastInsertRowid: 0 };
            const e = new Error('UNIQUE constraint failed: categories.portal_slug, nombre');
            e.message += ' UNIQUE';
            throw e;
          }
          const row = { id: nextCategoryId++, portal_slug: slug, nombre: nom, orden: Number(orden)||0, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
          categories.push(row);
          return { changes: 1, lastInsertRowid: row.id };
        }
        // INSERT OR IGNORE INTO users
        if (nsql.startsWith('insert or ignore into users') || nsql.startsWith('insert into users')) {
          const isIgnore = nsql.includes('or ignore');
          const [username, password_hash, role] = args;
          const u = String(username).toLowerCase();
          if (users.some(x => x.username.toLowerCase() === u)) {
            if (isIgnore) return { changes: 0, lastInsertRowid: 0 };
            const e = new Error('UNIQUE constraint failed: users.username');
            e.message += ' UNIQUE';
            throw e;
          }
          const row = { id: nextUserId++, username: String(username).toLowerCase(), password_hash: String(password_hash), role: String(role), created_at: new Date().toISOString() };
          users.push(row);
          return { changes: 1, lastInsertRowid: row.id };
        }
        // UPDATE portals SET ...
        if (nsql.startsWith('update portals set')) {
          // args: slug, titulo, subtitulo, badge_text, badge_class, theme_json, activo, id
          const [slug, titulo, subtitulo, badge_text, badge_class, theme_json, activo, id] = args;
          const portal = portals.find(p => p.id === Number(id));
          if (!portal) return { changes: 0, lastInsertRowid: 0 };
          // Check slug unique if changed
          if (slug && slug !== portal.slug && portals.some(p => p.slug === String(slug))) {
            const e = new Error('UNIQUE constraint failed: portals.slug');
            e.message += ' UNIQUE';
            throw e;
          }
          if (slug) portal.slug = String(slug);
          if (titulo !== null && titulo !== undefined) portal.titulo = String(titulo);
          if (subtitulo !== null && subtitulo !== undefined) portal.subtitulo = String(subtitulo);
          if (badge_text !== null && badge_text !== undefined) portal.badge_text = String(badge_text);
          if (badge_class !== null && badge_class !== undefined) portal.badge_class = String(badge_class);
          if (theme_json !== null && theme_json !== undefined) portal.theme_json = String(theme_json);
          if (activo !== null && activo !== undefined) portal.activo = Number(activo) ? 1 : 0;
          return { changes: 1, lastInsertRowid: 0 };
        }
        // UPDATE categories SET portal_slug = ? WHERE portal_slug = ?
        if (nsql === 'update categories set portal_slug = ? where portal_slug = ?') {
          const [newSlug, oldSlug] = args;
          let changes = 0;
          categories.forEach(c => { if (c.portal_slug === String(oldSlug)) { c.portal_slug = String(newSlug); changes++; } });
          return { changes, lastInsertRowid: 0 };
        }
        // UPDATE apps SET ... WHERE id=?
        if (nsql.startsWith('update apps set nombre=')) {
          const [nombre, descripcion, url, categoria, destacado, orden, id] = args;
          const app = apps.find(a => a.id === Number(id));
          if (!app) return { changes: 0, lastInsertRowid: 0 };
          app.nombre = String(nombre);
          app.descripcion = String(descripcion);
          app.url = String(url);
          app.categoria = String(categoria);
          app.destacado = Number(destacado)?1:0;
          if (orden !== null && orden !== undefined) app.orden = Number(orden);
          app.updated_at = new Date().toISOString();
          // ensure category
          const portal = portals.find(p=>p.id===app.portal_id);
          if (portal && !categories.some(c=>c.portal_slug===portal.slug && c.nombre===String(categoria))) {
            const maxOrden = categories.filter(c=>c.portal_slug===portal.slug).reduce((m,c)=> Math.max(m,c.orden), -1);
            categories.push({ id: nextCategoryId++, portal_slug: portal.slug, nombre: String(categoria), orden: maxOrden+1, created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
          }
          return { changes: 1, lastInsertRowid: 0 };
        }
        // UPDATE apps SET categoria = ?, updated_at = datetime('now') WHERE categoria = ? AND portal_id = ?
        if (nsql.startsWith('update apps set categoria = ?')) {
          const [newCat, oldCat, pid] = args;
          let changes = 0;
          apps.forEach(a => { if (a.categoria === String(oldCat) && a.portal_id === Number(pid)) { a.categoria = String(newCat); a.updated_at = new Date().toISOString(); changes++; } });
          return { changes, lastInsertRowid: 0 };
        }
        // UPDATE categories SET nombre = ?, orden = ?, updated_at = datetime('now') WHERE id = ?
        if (nsql.startsWith('update categories set nombre = ?')) {
          const [nombre, orden, id] = args;
          const cat = categories.find(c=>c.id===Number(id));
          if (!cat) return { changes: 0, lastInsertRowid: 0 };
          if (categories.some(c=> c.id !== cat.id && c.portal_slug===cat.portal_slug && c.nombre.toLowerCase()===String(nombre).toLowerCase())) {
            const e = new Error('UNIQUE constraint failed: categories');
            e.message += ' UNIQUE';
            throw e;
          }
          cat.nombre = String(nombre);
          cat.orden = Number(orden);
          cat.updated_at = new Date().toISOString();
          return { changes: 1, lastInsertRowid: 0 };
        }
        // DELETE FROM apps WHERE portal_id = ?
        if (nsql === 'delete from apps where portal_id = ?') {
          const pid = Number(args[0]);
          const before = apps.length;
          apps = apps.filter(a => a.portal_id !== pid);
          return { changes: before - apps.length, lastInsertRowid: 0 };
        }
        // DELETE FROM portals WHERE id = ?
        if (nsql === 'delete from portals where id = ?') {
          const id = Number(args[0]);
          const idx = portals.findIndex(p=>p.id===id);
          if (idx>=0) { portals.splice(idx,1); return { changes:1, lastInsertRowid:0 }; }
          return { changes:0, lastInsertRowid:0 };
        }
        // DELETE FROM apps WHERE id = ?
        if (nsql === 'delete from apps where id = ?') {
          const id = Number(args[0]);
          const idx = apps.findIndex(a=>a.id===id);
          if (idx>=0) { apps.splice(idx,1); return { changes:1, lastInsertRowid:0 }; }
          return { changes:0, lastInsertRowid:0 };
        }
        // DELETE FROM categories WHERE id = ?
        if (nsql === 'delete from categories where id = ?') {
          const id = Number(args[0]);
          const idx = categories.findIndex(c=>c.id===id);
          if (idx>=0) { categories.splice(idx,1); return { changes:1, lastInsertRowid:0 }; }
          return { changes:0, lastInsertRowid:0 };
        }
        // For any other run, return no changes
        return { changes: 0, lastInsertRowid: 0 };
      }
    };
  }

  return {
    exec(sql) {
      const nsql = norm(sql);
      if (nsql.includes('drop table categories')) {
        categories = [];
      }
      // CREATE TABLE, PRAGMA etc no-op
      return;
    },
    close() {},
    prepare,
    transaction(fn) {
      // Simple wrapper without real transaction
      return (...args) => {
        try { return fn(...args); } catch (e) { throw e; }
      };
    },
    // Expose internal for debugging
    _raw: { get portals(){return portals}, get apps(){return apps}, get categories(){return categories}, get users(){return users} }
  };
}

// Singleton handling
let _db = null;
let _memoryDb = null;

function getDb() {
  if (DEMO_MODE) {
    if (_memoryDb) return _memoryDb;
    _memoryDb = createMemoryDb();
    // Seed if empty
    const row = _memoryDb.prepare('SELECT COUNT(*) AS n FROM portals').get();
    if (row.n === 0) {
      const { seedDatabase } = require('./seed');
      seedDatabase(_memoryDb);
    }
    // Ensure admin/demo users (seedAdminUsers)
    try {
      const { seedAdminUsers } = require('./seed');
      seedAdminUsers(_memoryDb);
    } catch (_) {}
    return _memoryDb;
  }
  // Production SQLite
  if (_db) return _db;
  if (!sqliteAvailable) {
    // Fallback to memory if sqlite not available
    console.warn('[db] SQLite not available, falling back to memory store');
    _memoryDb = createMemoryDb();
    const row = _memoryDb.prepare('SELECT COUNT(*) AS n FROM portals').get();
    if (row.n === 0) {
      const { seedDatabase } = require('./seed');
      seedDatabase(_memoryDb);
    }
    return _memoryDb;
  }
  _db = openSqliteDb();
  const row = _db.prepare('SELECT COUNT(*) AS n FROM portals').get();
  const { seedDatabase, seedAdminUsers, ensureDemoPortals } = require('./seed');
  if (row.n === 0) seedDatabase(_db);
  try { seedAdminUsers(_db); } catch (_) {}
  try { ensureDemoPortals(_db); } catch (_) {}
  // Migrations
  try { migrateCategoriesScope(_db); } catch (_) {}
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

function openDb(dbPath) {
  if (DEMO_MODE) {
    if (!_memoryDb) _memoryDb = createMemoryDb();
    return _memoryDb;
  }
  if (!sqliteAvailable) {
    if (!_memoryDb) _memoryDb = createMemoryDb();
    return _memoryDb;
  }
  return openSqliteDb(dbPath);
}

function migrateCategoriesScope(db) {
  // No-op in memory? Already handled via JS. For SQLite, keep original logic
  if (DEMO_MODE) return;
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

module.exports = { getDb, openDb, DB_PATH, DEMO_MODE };
