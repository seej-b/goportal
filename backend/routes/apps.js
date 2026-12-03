'use strict';
/* GoPortal — Apps CRUD (editor+ create/edit, admin delete) */
const express = require('express');
const { getDb } = require('../db');
const { requireAuth, requireRole } = require('../auth');
const { ensureCategory } = require('./categories');

const router = express.Router();

function validateApp(body) {
  const errors = [];
  if (!body.nombre || String(body.nombre).trim().length < 2) errors.push('nombre required (min 2)');
  if (!body.url || !/^https?:\/\/.+\..+/.test(String(body.url).trim())) errors.push('valid http(s) url required');
  if (!body.categoria || String(body.categoria).trim().length < 2) errors.push('categoria required');
  return errors;
}

function slugify(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || ('app-' + Date.now());
}

function toPublic(a) {
  return { id: a.app_id, rowId: a.id, nombre: a.nombre, descripcion: a.descripcion, url: a.url, categoria: a.categoria, destacado: a.destacado === 1, orden: a.orden };
}

router.post('/portals/:slug/apps', requireAuth, requireRole('admin', 'editor'), (req, res) => {
  const errors = validateApp(req.body || {});
  if (errors.length) return res.status(400).json({ error: errors.join('; ') });
  const db = getDb();
  const portal = db.prepare('SELECT * FROM portals WHERE slug = ? AND activo = 1').get(req.params.slug);
  if (!portal) return res.status(404).json({ error: 'Portal not found' });
  const b = req.body;
  const appId = b.id ? slugify(b.id) : slugify(b.nombre);
  const maxOrden = db.prepare('SELECT COALESCE(MAX(orden), -1) AS m FROM apps WHERE portal_id = ?').get(portal.id).m;
  try {
    const r = db.prepare('INSERT INTO apps (portal_id, app_id, nombre, descripcion, url, categoria, destacado, orden) VALUES (?,?,?,?,?,?,?,?)')
      .run(portal.id, appId, b.nombre.trim(), (b.descripcion || '').trim(), b.url.trim(), b.categoria.trim(), b.destacado ? 1 : 0, Number.isInteger(b.orden) ? b.orden : maxOrden + 1);
    const created = db.prepare('SELECT * FROM apps WHERE id = ?').get(r.lastInsertRowid);
    ensureCategory(db, b.categoria, portal.slug);
    return res.status(201).json({ app: toPublic(created) });
  } catch (e) {
    if (String(e.message).includes('UNIQUE')) return res.status(409).json({ error: 'App id already exists in portal' });
    throw e;
  }
});

router.put('/apps/:id', requireAuth, requireRole('admin', 'editor'), (req, res) => {
  const errors = validateApp(req.body || {});
  if (errors.length) return res.status(400).json({ error: errors.join('; ') });
  const appRowId = parseInt(req.params.id, 10);
  if (!Number.isInteger(appRowId) || appRowId <= 0) return res.status(400).json({ error: 'Invalid app id' });
  const db = getDb();
  const row = db.prepare('SELECT * FROM apps WHERE id = ?').get(appRowId);
  if (!row) return res.status(404).json({ error: 'App not found' });
  const b = req.body;
  db.prepare('UPDATE apps SET nombre=?, descripcion=?, url=?, categoria=?, destacado=?, orden=?, updated_at=datetime(\'now\') WHERE id=?')
    .run(b.nombre.trim(), (b.descripcion || '').trim(), b.url.trim(), b.categoria.trim(), b.destacado ? 1 : 0, Number.isInteger(b.orden) ? b.orden : row.orden, row.id);
  const updated = db.prepare('SELECT * FROM apps WHERE id = ?').get(row.id);
  const owner = db.prepare('SELECT slug FROM portals WHERE id = ?').get(row.portal_id);
  ensureCategory(db, b.categoria, owner && owner.slug);
  return res.json({ app: toPublic(updated) });
});

router.delete('/apps/:id', requireAuth, requireRole('admin'), (req, res) => {
  const appRowId = parseInt(req.params.id, 10);
  if (!Number.isInteger(appRowId) || appRowId <= 0) return res.status(400).json({ error: 'Invalid app id' });
  const db = getDb();
  const r = db.prepare('DELETE FROM apps WHERE id = ?').run(appRowId);
  if (r.changes === 0) return res.status(404).json({ error: 'App not found' });
  return res.json({ ok: true });
});

module.exports = router;
