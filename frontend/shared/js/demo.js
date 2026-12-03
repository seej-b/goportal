/* GoPortal — Demo mode: "Simular Rol de Red" selector for Vercel preview
 * Auto-activates when GET /api/demo -> { demo: true } or /api/health demo flag,
 * or when localStorage goportal_demo_role exists.
 * Injects a visible selector that lets recruiters switch roles and see apps change in real time.
 * Roles map 1:1 to portal slugs: asesor, backoffice, soporte, administracion
 */
(function () {
  'use strict';
  var ROLES = [
    { value: 'asesor', label: 'Asesor', desc: 'CRM & ventas' },
    { value: 'backoffice', label: 'BackOffice', desc: 'ERP & operaciones' },
    { value: 'soporte', label: 'Soporte IT', desc: 'Mesa & monitoreo' },
    { value: 'administracion', label: 'Administración', desc: 'Nómina & RRHH' }
  ];
  var STORAGE_KEY = 'goportal_demo_role';

  function isPortalPage() {
    try { return /^\/(asesor|backoffice|soporte|administracion)(\/|$)/.test(location.pathname); } catch (_) { return false; }
  }

  function currentRoleFromPath() {
    try { var m = location.pathname.match(/^\/(asesor|backoffice|soporte|administracion)(?:\/|$)/); return m ? m[1] : null; } catch (_) { return null; }
  }

  function createSelector(demoActive) {
    if (document.getElementById('demo-role-bar')) return;
    var bar = document.createElement('div');
    bar.id = 'demo-role-bar';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'Simular Rol de Red (demo)');
    bar.style.cssText = 'position:sticky;top:0;z-index:90;background:linear-gradient(90deg,#0F172A 0%,#1E293B 100%);color:#F8FAFC;border-bottom:1px solid #334155;display:flex;align-items:center;gap:12px;padding:10px 16px;flex-wrap:wrap;font-family:system-ui,Arial,sans-serif;';
    var badge = document.createElement('span');
    badge.textContent = 'DEMO';
    badge.style.cssText = 'background:#6366F1;color:#fff;font-weight:800;font-size:0.7rem;letter-spacing:0.08em;padding:3px 8px;border-radius:999px;';
    var label = document.createElement('span');
    label.style.cssText = 'font-weight:700;font-size:0.9rem;display:flex;align-items:center;gap:8px;';
    label.innerHTML = '<span>Simular Rol de Red</span><span style="opacity:0.7;font-weight:400;font-size:0.8rem">· cambia los aplicativos en tiempo real</span>';
    var select = document.createElement('select');
    select.id = 'demo-role-select';
    select.setAttribute('aria-label', 'Simular Rol de Red');
    select.style.cssText = 'margin-left:auto;min-width:190px;padding:8px 36px 8px 12px;border-radius:8px;border:1px solid #334155;background:#0F172A;color:#F8FAFC;font-weight:600;font-size:0.88rem;appearance:none;-webkit-appearance:none;background-image:url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%2394A3B8\' stroke-width=\'2\'%3e%3cpolyline points=\'6 9 12 15 18 9\'%3e%3c/polyline%3e%3c/svg%3e");background-repeat:no-repeat;background-position:right 10px center;background-size:16px;';
    ROLES.forEach(function (r) {
      var o = document.createElement('option'); o.value = r.value; o.textContent = r.label + ' · ' + r.desc; select.appendChild(o);
    });
    var stored = null; try { stored = localStorage.getItem(STORAGE_KEY); } catch (_) {}
    var initial = stored || currentRoleFromPath() || 'asesor';
    if (!ROLES.some(function (r) { return r.value === initial; })) initial = 'asesor';
    select.value = initial;

    var hint = document.createElement('span');
    hint.id = 'demo-role-hint';
    hint.style.cssText = 'font-size:0.78rem;opacity:0.8;';
    hint.textContent = demoActive ? 'Modo demo activo (Vercel)' : 'Vista previa local';

    select.addEventListener('change', function () {
      var v = select.value;
      try { localStorage.setItem(STORAGE_KEY, v); } catch (_) {}
      if (isPortalPage()) {
        // Try to re-init in place without full navigation if GoPortal is available
        var targetSlug = v;
        if (window.GoPortal && typeof window.GoPortal.init === 'function' && document.getElementById('grid')) {
          // Clear current grid and re-fetch for new role
          try { localStorage.setItem('goportal_assigned_portal', '/' + targetSlug + '/'); } catch (_) {}
          // Update URL without reload for shareability
          try { history.pushState(null, '', '/' + targetSlug + '/'); } catch (_) {}
          // Reset filters and re-init
          var grid = document.getElementById('grid'); if (grid) grid.innerHTML = '';
          var dest = document.getElementById('destacados'); if (dest) dest.innerHTML = '';
          window.GoPortal.init({ portalSlug: targetSlug, apiBase: '/api' });
          hint.textContent = 'Rol: ' + v + ' · aplicativos actualizados';
          return;
        }
        // Fallback: navigate to portal
        location.href = '/' + targetSlug + '/';
      } else {
        // On landing, highlight that role's portal card and scroll
        try { localStorage.setItem(STORAGE_KEY, v); } catch (_) {}
        var card = document.querySelector('[data-portal="' + v + '"]');
        if (card) { card.scrollIntoView({ behavior: 'smooth', block: 'center' }); card.style.outline = '3px solid #6366F1'; setTimeout(function () { card.style.outline = ''; }, 1200); }
        else { location.href = '/' + v + '/'; }
      }
    });

    bar.appendChild(badge); bar.appendChild(label); bar.appendChild(select); bar.appendChild(hint);
    // Insert at very top of body, before header
    var header = document.querySelector('.site-header');
    if (header && header.parentNode) header.parentNode.insertBefore(bar, header);
    else document.body.insertBefore(bar, document.body.firstChild);
  }

  function checkDemo() {
    // Fast path: if VERCEL hint in meta or local flag
    fetch('/api/demo', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : { demo: false }; }).then(function (data) {
      var demo = !!(data && data.demo);
      // Also enable if health reports demo or ?demo=1
      if (!demo) {
        try { if (new URLSearchParams(location.search).get('demo') === '1') demo = true; } catch (_) {}
      }
      if (demo) {
        createSelector(true);
        // Auto-apply stored role on landing if no portal in path? Keep subtle.
      } else {
        // In local dev, still show selector if ?demo=1 or manual ? show for preview
        // To meet requirement: visible selector in Vercel only; keep hidden otherwise unless demo flag.
      }
    }).catch(function () {
      // Offline: fallback check localStorage role exists -> show minimal selector for preview
      try { if (localStorage.getItem(STORAGE_KEY)) createSelector(false); } catch (_) {}
    });
    // Secondary: also check /api/health for demo flag (covers older backends)
    fetch('/api/health', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : {}; }).then(function (j) { if (j && j.demo) createSelector(true); }).catch(function () {});
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', checkDemo);
  else checkDemo();
})();
