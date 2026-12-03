'use strict';
/* GoPortal — Portals CRUD (admin write, public read) */
const express = require('express');
const { getDb } = require('../db');
const { requireAuth, requireRole } = require('../auth');

const router = express.Router();

const SLUG_RE = /^[a-z0-9-]{2,40}$/;
const RESERVED_SLUGS = ['api', 'shared', 'health', 'admin'];
const BADGE_CLASSES = ['badge-asesor', 'badge-backoffice', 'badge-soporte', 'badge-admin', 'badge-generico'];

function publicPortal(row) {
  let theme = {};
  try { theme = JSON.parse(row.theme_json || '{}'); } catch (_) { theme = {}; }
  return { slug: row.slug, titulo: row.titulo, subtitulo: row.subtitulo, badge_text: row.badge_text, badge_class: row.badge_class, theme };
}

function sanitizeTheme(theme, base) {
  let merged = {};
  try { merged = JSON.parse(base || '{}'); } catch (_) { merged = {}; }
  if (theme && typeof theme === 'object') {
    for (const [k, v] of Object.entries(theme)) {
      if (/^--[a-z0-9-]+$/i.test(k) && typeof v === 'string' && v.length <= 32) merged[k] = v;
    }
  }
  return JSON.stringify(merged);
}

function validatePortal(body, isCreate) {
  const errors = [];
  if (isCreate) {
    if (!body.slug || !SLUG_RE.test(String(body.slug).trim())) errors.push('slug required: 2-40 chars [a-z0-9-]');
    else if (RESERVED_SLUGS.includes(String(body.slug).trim())) errors.push('reserved slug: ' + body.slug);
  }
  if (body.new_slug !== undefined && !SLUG_RE.test(String(body.new_slug).trim())) errors.push('new_slug invalid: 2-40 chars [a-z0-9-]');
  else if (body.new_slug !== undefined && RESERVED_SLUGS.includes(String(body.new_slug).trim())) errors.push('new_slug reserved: ' + body.new_slug);
  if (body.titulo !== undefined && String(body.titulo).trim().length < 2) errors.push('titulo required (min 2)');
  else if (isCreate && (!body.titulo || String(body.titulo).trim().length < 2)) errors.push('titulo required (min 2)');
  if (body.badge_class !== undefined && body.badge_class !== '' && !BADGE_CLASSES.includes(body.badge_class)) errors.push('badge_class invalid (use: ' + BADGE_CLASSES.join(', ') + ')');
  return errors;
}

router.get('/', (_req, res) => {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM portals WHERE activo = 1 ORDER BY slug').all();
  return res.json({ portals: rows.map(publicPortal) });
});

router.post('/', requireAuth, requireRole('admin'), (req, res) => {
  const errors = validatePortal(req.body || {}, true);
  if (errors.length) return res.status(400).json({ error: errors.join('; ') });
  const b = req.body;
  const db = getDb();
  try {
    const r = db.prepare('INSERT INTO portals (slug, titulo, subtitulo, badge_text, badge_class, theme_json) VALUES (?,?,?,?,?,?)').run(
      String(b.slug).trim(), String(b.titulo).trim(), String(b.subtitulo || '').trim(),
      String(b.badge_text || '').trim(), BADGE_CLASSES.includes(b.badge_class) ? b.badge_class : 'badge-generico',
      sanitizeTheme(b.theme, '{}')
    );
    const created = db.prepare('SELECT * FROM portals WHERE id = ?').get(r.lastInsertRowid);
    return res.status(201).json({ portal: publicPortal(created) });
  } catch (e) {
    if (String(e.message).includes('UNIQUE')) return res.status(409).json({ error: 'Portal slug already exists' });
    throw e;
  }
});

router.get('/:slug/apps', (req, res) => {
  const db = getDb();
  const portal = db.prepare('SELECT * FROM portals WHERE slug = ? AND activo = 1').get(req.params.slug);
  if (!portal) return res.status(404).json({ error: 'Portal not found' });
  const apps = db.prepare('SELECT id AS rowId, app_id AS id, nombre, descripcion, url, categoria, destacado, orden FROM apps WHERE portal_id = ? AND activo = 1 ORDER BY orden, nombre').all(portal.id).map((a) => ({ ...a, rowId: Number(a.rowId), destacado: a.destacado === 1 }));
  res.set('Cache-Control', 'no-store');
  return res.json({ portal: publicPortal(portal), apps });
});

router.put('/:slug', requireAuth, requireRole('admin'), (req, res) => {
  const errors = validatePortal(req.body || {}, false);
  if (errors.length) return res.status(400).json({ error: errors.join('; ') });
  const b = req.body || {};
  const db = getDb();
  const portal = db.prepare('SELECT * FROM portals WHERE slug = ?').get(req.params.slug);
  if (!portal) return res.status(404).json({ error: 'Portal not found' });
  const finalSlug = b.new_slug !== undefined ? String(b.new_slug).trim() : portal.slug;
  try {
    const slugChanged = finalSlug !== portal.slug;
    const tx = db.transaction(() => {
      db.exec('PRAGMA defer_foreign_keys = ON');
      db.prepare('UPDATE portals SET slug = ?, titulo = COALESCE(?, titulo), subtitulo = COALESCE(?, subtitulo), badge_text = COALESCE(?, badge_text), badge_class = COALESCE(?, badge_class), theme_json = ?, activo = COALESCE(?, activo) WHERE id = ?').run(
        finalSlug, b.titulo !== undefined ? String(b.titulo).trim() : null, b.subtitulo !== undefined ? String(b.subtitulo) : null,
        b.badge_text !== undefined ? String(b.badge_text) : null, b.badge_class !== undefined ? b.badge_class : null,
        sanitizeTheme(b.theme, portal.theme_json), b.activo !== undefined ? (b.activo ? 1 : 0) : portal.activo, portal.id
      );
      if (slugChanged) db.prepare('UPDATE categories SET portal_slug = ? WHERE portal_slug = ?').run(finalSlug, portal.slug);
    });
    tx();
  } catch (e) {
    if (String(e.message).includes('UNIQUE')) return res.status(409).json({ error: 'Portal slug already exists' });
    throw e;
  }
  const updated = db.prepare('SELECT * FROM portals WHERE id = ?').get(portal.id);
  return res.json({ portal: publicPortal(updated) });
});

router.delete('/:slug', requireAuth, requireRole('admin'), (req, res) => {
  const db = getDb();
  const portal = db.prepare('SELECT * FROM portals WHERE slug = ?').get(req.params.slug);
  if (!portal) return res.status(404).json({ error: 'Portal not found' });
  const delTx = db.transaction(() => {
    db.prepare('DELETE FROM apps WHERE portal_id = ?').run(portal.id);
    db.prepare('DELETE FROM portals WHERE id = ?').run(portal.id);
  });
  delTx();
  return res.json({ ok: true, deleted: portal.slug });
});

module.exports = router;
