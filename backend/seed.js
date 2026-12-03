'use strict';
/* GoPortal — Role-Based Corporate Workspace Launcher · Seed
 * Generic demo dataset (no internal domains, no real credentials).
 * Portals segmented by role: Asesor, BackOffice, Soporte IT, Administración.
 * All URLs use example.com / trusted public SaaS placeholders.
 */
const bcrypt = require('bcryptjs');

const THEMES = {
  asesor: { '--azul': '#0A99FF', '--azul-oscuro': '#0779CC', '--morado': '#5B00B8', '--morado-2': '#7B2FF7', '--fondo': '#F4F6FB', '--texto': '#161A26' },
  backoffice: { '--morado': '#4F46E5', '--morado-light': '#EEF2FF' },
  soporte: { '--morado': '#0F172A', '--morado-light': '#E2E8F0' },
  administracion: { '--morado': '#0E7490', '--morado-light': '#ECFEFF' }
};

const PORTALS = [
  {
    slug: 'asesor',
    titulo: 'GoPortal — Asesor',
    subtitulo: 'Workspace del Asesor · CRM, ventas y atención',
    badge_text: 'ASESOR',
    badge_class: 'badge-asesor',
    theme: THEMES.asesor,
    apps: [
      { id: 'crm-hub', nombre: 'CRM Hub', descripcion: 'Gestión centralizada de clientes, pipeline y oportunidades comerciales.', url: 'https://crm.example.com/login', categoria: 'CRM & Ventas', destacado: true, orden: 0 },
      { id: 'leads-pipeline', nombre: 'Leads Pipeline', descripcion: 'Captación, calificación y seguimiento de prospectos en tiempo real.', url: 'https://leads.example.com/dashboard', categoria: 'CRM & Ventas', destacado: true, orden: 1 },
      { id: 'sales-academy', nombre: 'Sales Academy', descripcion: 'Formación continua, certificaciones y playbooks de venta.', url: 'https://academy.example.com/courses', categoria: 'Formación', destacado: false, orden: 2 },
      { id: 'portability-check', nombre: 'Portability Check', descripcion: 'Consulta de portabilidad numérica y estado de solicitudes.', url: 'https://portability.example.com/check', categoria: 'Operación', destacado: true, orden: 3 },
      { id: 'financing-hub', nombre: 'Financing Hub', descripcion: 'Evaluación crediticia y financiamiento de equipos para clientes.', url: 'https://financing.example.com/merchant', categoria: 'Financiación', destacado: false, orden: 4 },
      { id: 'forms-vault', nombre: 'Forms Vault', descripcion: 'Formularios operativos, encuestas y registro de novedades.', url: 'https://forms.example.com/workspace', categoria: 'Operación', destacado: false, orden: 5 },
      { id: 'knowledge-asesor', nombre: 'Base de Conocimiento', descripcion: 'Guías, scripts y FAQ para la operación del asesor.', url: 'https://wiki.example.com/asesor', categoria: 'Soporte', destacado: false, orden: 6 }
    ]
  },
  {
    slug: 'backoffice',
    titulo: 'GoPortal — BackOffice',
    subtitulo: 'Workspace BackOffice · ERP, logística y calidad',
    badge_text: 'BACKOFFICE',
    badge_class: 'badge-backoffice',
    theme: THEMES.backoffice,
    apps: [
      { id: 'erp-central', nombre: 'ERP Central', descripcion: 'Gestión integral de pedidos, facturación y operaciones.', url: 'https://erp.example.com/login', categoria: 'ERP', destacado: true, orden: 0 },
      { id: 'order-manager', nombre: 'Order Manager', descripcion: 'Seguimiento de órdenes, estados y escalamientos a logística.', url: 'https://orders.example.com/tracking', categoria: 'Logística', destacado: true, orden: 1 },
      { id: 'logistics-portal', nombre: 'Logistics Portal', descripcion: 'Despachos, devoluciones y control de entregas.', url: 'https://logistics.example.com/dashboard', categoria: 'Logística', destacado: true, orden: 2 },
      { id: 'document-vault', nombre: 'Document Vault', descripcion: 'Repositorio de plantillas, contratos y matriz de accesos.', url: 'https://docs.example.com/vault', categoria: 'Documentación', destacado: false, orden: 3 },
      { id: 'quality-review', nombre: 'Quality Review', descripcion: 'Auditoría de calidad, rechazos y retroalimentación VOC.', url: 'https://quality.example.com/reviews', categoria: 'Calidad', destacado: true, orden: 4 },
      { id: 'access-directory', nombre: 'Access Directory', descripcion: 'Directorio de accesos, credenciales y permisos por rol.', url: 'https://access.example.com/directory', categoria: 'Accesos', destacado: false, orden: 5 },
      { id: 'headcount-bo', nombre: 'Headcount Overview', descripcion: 'Vista de personal activo y asignación por operación.', url: 'https://people.example.com/headcount', categoria: 'Calidad', destacado: false, orden: 6 }
    ]
  },
  {
    slug: 'soporte',
    titulo: 'GoPortal — Soporte IT',
    subtitulo: 'Workspace Soporte IT · Monitoreo, mesa de ayuda y base de conocimiento',
    badge_text: 'SOPORTE IT',
    badge_class: 'badge-soporte',
    theme: THEMES.soporte,
    apps: [
      { id: 'helpdesk', nombre: 'Mesa de Ayuda', descripcion: 'Gestión de tickets, incidentes y solicitudes de soporte.', url: 'https://helpdesk.example.com/tickets', categoria: 'Mesa de Ayuda', destacado: true, orden: 0 },
      { id: 'monitoring', nombre: 'Monitoreo IT', descripcion: 'Tablero de salud de servidores, red y servicios críticos.', url: 'https://monitoring.example.com/status', categoria: 'Infraestructura', destacado: true, orden: 1 },
      { id: 'knowledge-base', nombre: 'Base de Conocimiento', descripcion: 'Manuales técnicos, runbooks y procedimientos de soporte.', url: 'https://wiki.example.com/it', categoria: 'Documentación', destacado: true, orden: 2 },
      { id: 'asset-inventory', nombre: 'Asset Inventory', descripcion: 'Inventario de equipos, asignaciones e historial.', url: 'https://assets.example.com/inventory', categoria: 'Infraestructura', destacado: true, orden: 3 },
      { id: 'status-dashboard', nombre: 'Status Dashboard', descripcion: 'Estado operativo y ventana de mantenimiento programada.', url: 'https://status.example.com/dashboard', categoria: 'Infraestructura', destacado: false, orden: 4 },
      { id: 'dev-portal', nombre: 'Dev Portal', descripcion: 'Repositorios, pipelines y documentación de despliegues.', url: 'https://dev.example.com/portal', categoria: 'Desarrollo', destacado: false, orden: 5 }
    ]
  },
  {
    slug: 'administracion',
    titulo: 'GoPortal — Administración',
    subtitulo: 'Workspace Administración · Nómina, permisos y RRHH',
    badge_text: 'ADMIN',
    badge_class: 'badge-admin',
    theme: THEMES.administracion,
    apps: [
      { id: 'payroll-portal', nombre: 'Portal de Nómina', descripcion: 'Consulta de nómina, certificados y comprobantes de pago.', url: 'https://payroll.example.com/login', categoria: 'Nómina & RRHH', destacado: true, orden: 0 },
      { id: 'permits-request', nombre: 'Gestión de Permisos', descripcion: 'Solicitud y aprobación de permisos laborales.', url: 'https://permits.example.com/requests', categoria: 'Permisos', destacado: true, orden: 1 },
      { id: 'permits-tracking', nombre: 'Seguimiento de Permisos', descripcion: 'Matriz de control y estado de permisos pendientes.', url: 'https://permits.example.com/tracking', categoria: 'Permisos', destacado: false, orden: 2 },
      { id: 'people-analytics', nombre: 'People Analytics', descripcion: 'Indicadores de clima, rotación y desempeño.', url: 'https://people.example.com/analytics', categoria: 'Nómina & RRHH', destacado: false, orden: 3 },
      { id: 'incident-tracker', nombre: 'Incidentes & Seguimiento', descripcion: 'Reporte y seguimiento de incidencias internas.', url: 'https://incidents.example.com/tracker', categoria: 'Soporte', destacado: true, orden: 4 },
      { id: 'training-hub', nombre: 'Training Hub', descripcion: 'Onboarding, cursos y evaluación de desempeño.', url: 'https://training.example.com/hub', categoria: 'Formación', destacado: true, orden: 5 }
    ]
  }
];

function seedDatabase(db) {
  const insertPortal = db.prepare(
    'INSERT INTO portals (slug, titulo, subtitulo, badge_text, badge_class, theme_json) VALUES (?,?,?,?,?,?)'
  );
  const insertApp = db.prepare(
    'INSERT INTO apps (portal_id, app_id, nombre, descripcion, url, categoria, destacado, orden) VALUES (?,?,?,?,?,?,?,?)'
  );

  const seedTx = db.transaction(() => {
    for (const p of PORTALS) {
      const res = insertPortal.run(p.slug, p.titulo, p.subtitulo, p.badge_text, p.badge_class, JSON.stringify(p.theme));
      const pid = res.lastInsertRowid;
      let orden = 0;
      for (const a of p.apps) {
        if (!a.nombre || !a.url || !a.categoria) continue;
        const appOrden = Number.isInteger(a.orden) ? a.orden : orden;
        insertApp.run(pid, String(a.id).toLowerCase().replace(/[^a-z0-9]+/g, '-'), a.nombre, a.descripcion || '', a.url, a.categoria, a.destacado ? 1 : 0, appOrden);
        orden = appOrden + 1;
      }
    }
    const username = process.env.ADMIN_USER || 'admin';
    const password = process.env.ADMIN_PASSWORD || 'Admin*2026';
    const hash = bcrypt.hashSync(password, 10);
    db.prepare('INSERT OR IGNORE INTO users (username, password_hash, role) VALUES (?,?,?)').run(username, hash, 'admin');
    // Demo user for Vercel preview
    db.prepare('INSERT OR IGNORE INTO users (username, password_hash, role) VALUES (?,?,?)')
      .run('demo', bcrypt.hashSync('demo1234', 10), 'editor');
  });

  seedTx();
  console.log('[seed] Portals seeded: ' + PORTALS.map(p => p.slug).join(', '));
}

function ensureDemoPortals(db) {
  // Idempotent: ensure all demo portals exist on every boot (for upgrades)
  for (const p of PORTALS) {
    const exists = db.prepare('SELECT id FROM portals WHERE slug = ?').get(p.slug);
    if (exists) continue;
    const tx = db.transaction(() => {
      const pid = db.prepare(
        'INSERT INTO portals (slug, titulo, subtitulo, badge_text, badge_class, theme_json) VALUES (?,?,?,?,?,?)'
      ).run(p.slug, p.titulo, p.subtitulo, p.badge_text, p.badge_class, JSON.stringify(p.theme)).lastInsertRowid;
      const ins = db.prepare('INSERT INTO apps (portal_id, app_id, nombre, descripcion, url, categoria, destacado, orden) VALUES (?,?,?,?,?,?,?,?)');
      p.apps.forEach((a) => ins.run(pid, a.id, a.nombre, a.descripcion, a.url, a.categoria, a.destacado ? 1 : 0, a.orden));
    });
    tx();
    console.log('[seed] Portal ensured: ' + p.slug);
  }
}

function seedAdminUsers(db) {
  const ins = db.prepare('INSERT OR IGNORE INTO users (username, password_hash, role) VALUES (?,?,?)');
  const admin = String(process.env.ADMIN_USER || 'admin').trim().toLowerCase();
  const pass = String(process.env.ADMIN_PASSWORD || 'Admin*2026');
  try { ins.run(admin, bcrypt.hashSync(pass, 10), 'admin'); } catch (_) {}
  try { ins.run('demo', bcrypt.hashSync('demo1234', 10), 'editor'); } catch (_) {}
}

if (require.main === module) {
  const { openDb } = require('./db');
  const db = openDb();
  const n = db.prepare('SELECT COUNT(*) AS n FROM portals').get().n;
  if (n === 0) seedDatabase(db);
  else console.log('[seed] Portals already exist, skipping full seed. Ensuring demo portals...');
  ensureDemoPortals(db);
  seedAdminUsers(db);
  db.close();
}

module.exports = { seedDatabase, seedAdminUsers, ensureDemoPortals, PORTALS, THEMES };
