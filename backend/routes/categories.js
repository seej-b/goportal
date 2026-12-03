'use strict';
/* GoPortal — Categories CRUD per portal */
const express = require('express');
const { getDb } = require('../db');
const { requireAuth, requireRole } = require('../auth');

const router = express.Router();
const SLUG_RE = /^[a-z0-9-]{2,40}$/;

function toPublic(row, inUse) {
  return { id: row.id, portal_slug: row.portal_slug, nombre: row.nombre, orden: row.orden, enUso: inUse == null ? 0 : Number(inUse) };
}

function countUse(db, portalSlug, nombre) {
  return Number(db.prepare('SELECT COUNT(*) AS n FROM apps WHERE categoria = ? AND portal_id = (SELECT id FROM portals WHERE slug = ?)').get(nombre, portalSlug).n);
}

function findPortal(db, slug) {
  if (!slug || !SLUG_RE.test(String(slug))) return { error: 'invalid portal slug (2-40 [a-z0-9-])' };
  const portal = db.prepare('SELECT * FROM portals WHERE slug = ? AND activo = 1').get(String(slug));
  if (!portal) return { error: 'Portal not found' };
  return { portal };
}

function ensureCategory(db, nombre, portalSlug) {
  const clean = String(nombre || '').trim();
  const slug = String(portalSlug || '').trim();
  if (clean.length < 2 || !SLUG_RE.test(slug)) return null;
  let row = db.prepare('SELECT * FROM categories WHERE portal_slug = ? AND nombre = ?').get(slug, clean);
  if (row) return row;
  const maxOrden = Number(db.prepare('SELECT COALESCE(MAX(orden), -1) AS m FROM categories WHERE portal_slug = ?').get(slug).m);
  try {
    const r = db.prepare('INSERT INTO categories (portal_slug, nombre, orden) VALUES (?, ?, ?)').run(slug, clean, maxOrden + 1);
    row = db.prepare('SELECT * FROM categories WHERE id = ?').get(Number(r.lastInsertRowid));
  } catch (_) {
    row = db.prepare('SELECT * FROM categories WHERE portal_slug = ? AND nombre = ?').get(slug, clean);
  }
  return row;
}

function validateNombre(body) {
  const nombre = body && body.nombre !== undefined ? String(body.nombre).trim() : '';
  if (!nombre || nombre.length < 2) return { error: 'nombre required (min 2)' };
  if (nombre.length > 40) return { error: 'nombre max 40 chars' };
  return { nombre };
}

router.get('/', (req, res) => {
  const db = getDb();
  const params = [];
  let where = '';
  if (req.query.portal !== undefined) {
    const f = findPortal(db, req.query.portal);
    if (f.error) return res.status(f.error === 'Portal not found' ? 404 : 400).json({ error: f.error });
    where = 'WHERE c.portal_slug = ?';
    params.push(f.portal.slug);
  }
  const rows = db.prepare(
    'SELECT c.id, c.portal_slug, c.nombre, c.orden, COUNT(a.id) AS enUso ' +
    'FROM categories c LEFT JOIN apps a ON a.categoria = c.nombre ' +
    'AND a.portal_id = (SELECT id FROM portals WHERE slug = c.portal_slug) ' +
    where + ' GROUP BY c.id ORDER BY c.portal_slug, c.orden, c.nombre'
  ).all(...params);
  return res.json({ categories: rows.map((r) => toPublic(r, r.enUso)) });
});

router.post('/', requireAuth, requireRole('admin'), (req, res) => {
  const v = validateNombre(req.body);
  if (v.error) return res.status(400).json({ error: v.error });
  const db = getDb();
  const f = findPortal(db, (req.body || {}).portal_slug);
  if (f.error) return res.status(f.error === 'Portal not found' ? 404 : 400).json({ error: 'portal_slug: ' + f.error });
  const dupe = db.prepare('SELECT * FROM categories WHERE portal_slug = ? AND nombre = ?').get(f.portal.slug, v.nombre);
  if (dupe) return res.status(409).json({ error: 'Category already exists in portal', category: toPublic(dupe, countUse(db, dupe.portal_slug, dupe.nombre)) });
  const b = req.body || {};
  const orden = Number.isInteger(b.orden) && b.orden >= 0 ? b.orden : Number(db.prepare('SELECT COALESCE(MAX(orden), -1) AS m FROM categories WHERE portal_slug = ?').get(f.portal.slug).m) + 1;
  const r = db.prepare('INSERT INTO categories (portal_slug, nombre, orden) VALUES (?, ?, ?)').run(f.portal.slug, v.nombre, orden);
  const created = db.prepare('SELECT * FROM categories WHERE id = ?').get(Number(r.lastInsertRowid));
  return res.status(201).json({ category: toPublic(created, countUse(db, created.portal_slug, created.nombre)) });
});

router.put('/:id', requireAuth, requireRole('admin'), (req, res) => {
  const catId = parseInt(req.params.id, 10);
  if (!Number.isInteger(catId) || catId <= 0) return res.status(400).json({ error: 'Invalid category id' });
  const db = getDb();
  const row = db.prepare('SELECT * FROM categories WHERE id = ?').get(catId);
  if (!row) return res.status(404).json({ error: 'Category not found' });
  const b = req.body || {};
  let finalNombre = row.nombre;
  if (b.nombre !== undefined) {
    const v = validateNombre(b);
    if (v.error) return res.status(400).json({ error: v.error });
    finalNombre = v.nombre;
    const clash = db.prepare('SELECT * FROM categories WHERE portal_slug = ? AND nombre = ? AND id != ?').get(row.portal_slug, finalNombre, row.id);
    if (clash) return res.status(409).json({ error: 'Another category with that name already exists in portal' });
  }
  const finalOrden = b.orden !== undefined ? (Number.isInteger(b.orden) && b.orden >= 0 ? b.orden : null) : row.orden;
  if (finalOrden === null) return res.status(400).json({ error: 'orden must be integer >= 0' });
  const portalId = db.prepare('SELECT id FROM portals WHERE slug = ?').get(row.portal_slug);
  const tx = db.transaction(() => {
    if (finalNombre !== row.nombre && portalId) {
      db.prepare('UPDATE apps SET categoria = ?, updated_at = datetime(\'now\') WHERE categoria = ? AND portal_id = ?').run(finalNombre, row.nombre, portalId.id);
    }
    db.prepare('UPDATE categories SET nombre = ?, orden = ?, updated_at = datetime(\'now\') WHERE id = ?').run(finalNombre, finalOrden, row.id);
  });
  tx();
  const updated = db.prepare('SELECT * FROM categories WHERE id = ?').get(row.id);
  return res.json({ category: toPublic(updated, countUse(db, updated.portal_slug, updated.nombre)), renombradas: finalNombre !== row.nombre });
});

router.delete('/:id', requireAuth, requireRole('admin'), (req, res) => {
  const catId = parseInt(req.params.id, 10);
  if (!Number.isInteger(catId) || catId <= 0) return res.status(400).json({ error: 'Invalid category id' });
  const db = getDb();
  const row = db.prepare('SELECT * FROM categories WHERE id = ?').get(catId);
  if (!row) return res.status(404).json({ error: 'Category not found' });
  const inUse = countUse(db, row.portal_slug, row.nombre);
  const dest = String((req.body && req.body.reassign_to) || req.query.reassign_to || '').trim();
  if (inUse > 0 && !dest) return res.status(409).json({ error: 'Category in use by ' + inUse + ' app(s) in /' + row.portal_slug + '/; provide reassign_to', enUso: inUse });
  let target = null;
  if (dest) {
    target = db.prepare('SELECT * FROM categories WHERE portal_slug = ? AND nombre = ?').get(row.portal_slug, dest);
    if (!target) return res.status(400).json({ error: 'reassign_to must be an existing category in same portal' });
    if (target.id === row.id) return res.status(400).json({ error: 'reassign_to cannot be same category' });
  }
  const portalId = db.prepare('SELECT id FROM portals WHERE slug = ?').get(row.portal_slug);
  const tx = db.transaction(() => {
    if (target && portalId) db.prepare('UPDATE apps SET categoria = ?, updated_at = datetime(\'now\') WHERE categoria = ? AND portal_id = ?').run(target.nombre, row.nombre, portalId.id);
    db.prepare('DELETE FROM categories WHERE id = ?').run(row.id);
  });
  tx();
  return res.json({ ok: true, eliminada: row.nombre, portal: row.portal_slug, reasignadas: target ? inUse : 0 });
});

module.exports = router;
module.exports.ensureCategory = ensureCategory;
