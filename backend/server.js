'use strict';
/* GoPortal — Role-Based Corporate Workspace Launcher · Backend Express
 * Serves API + static frontend for local dev.
 * On Vercel / DEMO_MODE, uses in-memory DB and exposes /api/demo.
 * Designed to run as standalone server and as Vercel serverless function.
 */
require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const path = require('path');
const { getDb } = require('./db');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const DEMO_MODE = process.env.VERCEL === '1' || process.env.DEMO_MODE === 'true';

app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '256kb' }));
app.use(cookieParser());

// Global anti-cache for API responses (static assets have their own rules)
app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
  }
  next();
});

// Health & demo status
app.get('/api/health', (_req, res) => res.json({ ok: true, demo: DEMO_MODE }));
app.get('/api/demo', (_req, res) => res.json({ demo: DEMO_MODE }));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/portals', require('./routes/portals'));
app.use('/api/categories', require('./routes/categories'));
app.use('/api', require('./routes/apps'));

// 404 for unknown API
app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found' }));

// Frontend static (local dev + Vercel fallback). Active unless SERVE_STATIC=0
if (process.env.SERVE_STATIC !== '0') {
  const sharedDir = path.join(__dirname, '..', 'frontend', 'shared');
  const portalsDir = path.join(__dirname, '..', 'frontend', 'portals');
  const RESERVED = new Set(['api', 'shared', 'health']);
  const SLUG_RE = /^[a-z0-9-]{2,40}$/;

  app.use('/shared', express.static(sharedDir, { maxAge: '7d', index: false }));

  // Baked portals — explicit mapping keeps image layers granular
  app.use('/asesor', express.static(path.join(portalsDir, 'asesor')));
  app.use('/backoffice', express.static(path.join(portalsDir, 'backoffice')));
  app.use('/soporte', express.static(path.join(portalsDir, 'soporte')));
  app.use('/administracion', express.static(path.join(portalsDir, 'administracion')));
  app.use('/admin', express.static(path.join(portalsDir, 'admin')));

  // Root -> landing
  app.get('/', (_req, res) => res.sendFile(path.join(sharedDir, 'landing.html')));

  // Generic portal shell for slugs created via API (dynamic)
  const SHELL = path.join(sharedDir, 'portal-shell.html');
  function slugOf(req) {
    const seg = req.path.split('/').filter(Boolean)[0] || '';
    if (!SLUG_RE.test(seg) || RESERVED.has(seg)) return null;
    return seg;
  }
  function portalExists(slug) {
    try {
      return !!getDb().prepare('SELECT 1 FROM portals WHERE slug = ? AND activo = 1').get(slug);
    } catch (_) { return false; }
  }
  app.get('/:slug/', (req, res, next) => {
    const slug = slugOf(req);
    if (!slug) return next();
    if (!portalExists(slug)) return res.status(404).send('Portal not found');
    res.sendFile(SHELL);
  });
  app.get('/:slug/*', (req, res, next) => {
    const slug = slugOf(req);
    if (!slug) return next();
    const last = req.path.split('/').filter(Boolean).pop() || '';
    if (last.includes('.')) return next();
    if (!portalExists(slug)) return res.status(404).send('Portal not found');
    res.sendFile(SHELL);
  });
  app.get('/:slug', (req, res, next) => {
    const slug = slugOf(req);
    if (!slug) return next();
    res.redirect(301, '/' + slug + '/');
  });
}

// Global error handler (do not leak SQL details)
app.use((err, _req, res, _next) => {
  console.error('[api]', err.message);
  res.status(500).json({ error: 'Internal error' });
});

// Init DB lazily
try { getDb(); } catch (e) { console.error('[db] init failed', e.message); }

if (require.main === module) {
  app.listen(PORT, () => console.log(`[goportal] API listening on :${PORT} demo=${DEMO_MODE}`));
}

module.exports = app;
