/* GoPortal — Demo dataset for frontend fallback (Vercel cold start)
 * Mirrors backend/seed.js PORTALS but for instant UI even if API sleeps.
 * Used by core.js and landing.html when fetch fails and DEMO_MODE is active.
 */
window.DEMO_PORTALS = [
  {
    slug: 'asesor',
    titulo: 'GoPortal — Asesor',
    subtitulo: 'Workspace del Asesor · CRM, ventas y atención',
    badge_text: 'ASESOR',
    badge_class: 'badge-asesor',
    theme: { '--azul': '#0A99FF', '--azul-oscuro': '#0779CC', '--morado': '#5B00B8', '--morado-2': '#7B2FF7', '--fondo': '#F4F6FB', '--texto': '#161A26' },
    apps: [
      { id: 'crm-hub', nombre: 'CRM Hub', descripcion: 'Gestión centralizada de clientes, pipeline y oportunidades.', url: 'https://crm.example.com/login', categoria: 'CRM & Ventas', destacado: true, orden: 0 },
      { id: 'leads-pipeline', nombre: 'Leads Pipeline', descripcion: 'Captación y seguimiento de prospectos en tiempo real.', url: 'https://leads.example.com/dashboard', categoria: 'CRM & Ventas', destacado: true, orden: 1 },
      { id: 'sales-academy', nombre: 'Sales Academy', descripcion: 'Formación continua y playbooks de venta.', url: 'https://academy.example.com/courses', categoria: 'Formación', destacado: false, orden: 2 },
      { id: 'portability-check', nombre: 'Portability Check', descripcion: 'Consulta de portabilidad y estado de solicitudes.', url: 'https://portability.example.com/check', categoria: 'Operación', destacado: true, orden: 3 },
      { id: 'financing-hub', nombre: 'Financing Hub', descripcion: 'Evaluación crediticia y financiamiento.', url: 'https://financing.example.com/merchant', categoria: 'Financiación', destacado: false, orden: 4 },
      { id: 'forms-vault', nombre: 'Forms Vault', descripcion: 'Formularios operativos y registro de novedades.', url: 'https://forms.example.com/workspace', categoria: 'Operación', destacado: false, orden: 5 },
      { id: 'knowledge-asesor', nombre: 'Base de Conocimiento', descripcion: 'Guías y FAQ para el asesor.', url: 'https://wiki.example.com/asesor', categoria: 'Soporte', destacado: false, orden: 6 }
    ]
  },
  {
    slug: 'backoffice',
    titulo: 'GoPortal — BackOffice',
    subtitulo: 'Workspace BackOffice · ERP, logística y calidad',
    badge_text: 'BACKOFFICE',
    badge_class: 'badge-backoffice',
    theme: { '--morado': '#4F46E5', '--morado-light': '#EEF2FF' },
    apps: [
      { id: 'erp-central', nombre: 'ERP Central', descripcion: 'Gestión integral de pedidos y facturación.', url: 'https://erp.example.com/login', categoria: 'ERP', destacado: true, orden: 0 },
      { id: 'order-manager', nombre: 'Order Manager', descripcion: 'Seguimiento de órdenes y escalamientos.', url: 'https://orders.example.com/tracking', categoria: 'Logística', destacado: true, orden: 1 },
      { id: 'logistics-portal', nombre: 'Logistics Portal', descripcion: 'Despachos y control de entregas.', url: 'https://logistics.example.com/dashboard', categoria: 'Logística', destacado: true, orden: 2 },
      { id: 'document-vault', nombre: 'Document Vault', descripcion: 'Repositorio de plantillas y matriz de accesos.', url: 'https://docs.example.com/vault', categoria: 'Documentación', destacado: false, orden: 3 },
      { id: 'quality-review', nombre: 'Quality Review', descripcion: 'Auditoría de calidad y VOC.', url: 'https://quality.example.com/reviews', categoria: 'Calidad', destacado: true, orden: 4 },
      { id: 'access-directory', nombre: 'Access Directory', descripcion: 'Directorio de accesos y permisos.', url: 'https://access.example.com/directory', categoria: 'Accesos', destacado: false, orden: 5 },
      { id: 'headcount-bo', nombre: 'Headcount Overview', descripcion: 'Vista de personal activo.', url: 'https://people.example.com/headcount', categoria: 'Calidad', destacado: false, orden: 6 }
    ]
  },
  {
    slug: 'soporte',
    titulo: 'GoPortal — Soporte IT',
    subtitulo: 'Workspace Soporte IT · Monitoreo, mesa de ayuda y base de conocimiento',
    badge_text: 'SOPORTE IT',
    badge_class: 'badge-soporte',
    theme: { '--morado': '#0F172A', '--morado-light': '#E2E8F0' },
    apps: [
      { id: 'helpdesk', nombre: 'Mesa de Ayuda', descripcion: 'Gestión de tickets e incidentes.', url: 'https://helpdesk.example.com/tickets', categoria: 'Mesa de Ayuda', destacado: true, orden: 0 },
      { id: 'monitoring', nombre: 'Monitoreo IT', descripcion: 'Salud de servidores y red.', url: 'https://monitoring.example.com/status', categoria: 'Infraestructura', destacado: true, orden: 1 },
      { id: 'knowledge-base', nombre: 'Base de Conocimiento', descripcion: 'Manuales y runbooks.', url: 'https://wiki.example.com/it', categoria: 'Documentación', destacado: true, orden: 2 },
      { id: 'asset-inventory', nombre: 'Asset Inventory', descripcion: 'Inventario de equipos.', url: 'https://assets.example.com/inventory', categoria: 'Infraestructura', destacado: true, orden: 3 },
      { id: 'status-dashboard', nombre: 'Status Dashboard', descripcion: 'Estado operativo y mantenimientos.', url: 'https://status.example.com/dashboard', categoria: 'Infraestructura', destacado: false, orden: 4 },
      { id: 'dev-portal', nombre: 'Dev Portal', descripcion: 'Repositorios y pipelines.', url: 'https://dev.example.com/portal', categoria: 'Desarrollo', destacado: false, orden: 5 }
    ]
  },
  {
    slug: 'administracion',
    titulo: 'GoPortal — Administración',
    subtitulo: 'Workspace Administración · Nómina, permisos y RRHH',
    badge_text: 'ADMIN',
    badge_class: 'badge-admin',
    theme: { '--morado': '#0E7490', '--morado-light': '#ECFEFF' },
    apps: [
      { id: 'payroll-portal', nombre: 'Portal de Nómina', descripcion: 'Consulta de nómina y certificados.', url: 'https://payroll.example.com/login', categoria: 'Nómina & RRHH', destacado: true, orden: 0 },
      { id: 'permits-request', nombre: 'Gestión de Permisos', descripcion: 'Solicitud y aprobación de permisos.', url: 'https://permits.example.com/requests', categoria: 'Permisos', destacado: true, orden: 1 },
      { id: 'permits-tracking', nombre: 'Seguimiento de Permisos', descripcion: 'Matriz de control de permisos.', url: 'https://permits.example.com/tracking', categoria: 'Permisos', destacado: false, orden: 2 },
      { id: 'people-analytics', nombre: 'People Analytics', descripcion: 'Indicadores de clima y desempeño.', url: 'https://people.example.com/analytics', categoria: 'Nómina & RRHH', destacado: false, orden: 3 },
      { id: 'incident-tracker', nombre: 'Incidentes & Seguimiento', descripcion: 'Reporte de incidencias.', url: 'https://incidents.example.com/tracker', categoria: 'Soporte', destacado: true, orden: 4 },
      { id: 'training-hub', nombre: 'Training Hub', descripcion: 'Onboarding y evaluación.', url: 'https://training.example.com/hub', categoria: 'Formación', destacado: true, orden: 5 }
    ]
  }
];
window.DEMO_PORTALS_INDEX = (function(){
  var map={}; window.DEMO_PORTALS.forEach(function(p){ map[p.slug]=p; }); return map;
})();
