/* GoPortal — Demo bar for Vercel
 * - Shows "Simular Rol de Red" selector + optional "Simular bloqueo de rol" toggle
 * - In demo, sticky lock is OFF by default (free navigation). Toggle enables it to demo prod behavior.
 * - Instant fallback via hostname / localStorage, async confirmation via /api/demo
 */
(function () {
  'use strict';
  var ROLES = [
    { value: 'asesor', label: 'Asesor', desc: 'CRM & ventas' },
    { value: 'backoffice', label: 'BackOffice', desc: 'ERP & operaciones' },
    { value: 'soporte', label: 'Soporte IT', desc: 'Mesa & monitoreo' },
    { value: 'administracion', label: 'Administración', desc: 'Nómina & RRHH' }
  ];
  var STORAGE_ROLE = 'goportal_demo_role';
  var STORAGE_ACTIVE = 'goportal_demo_active';
  var STORAGE_LOCK = 'goportal_demo_lock';

  function isPortalPage() {
    try { return /^\/(asesor|backoffice|soporte|administracion)(\/|$)/.test(location.pathname); } catch (_) { return false; }
  }
  function currentRoleFromPath() {
    try { var m = location.pathname.match(/^\/(asesor|backoffice|soporte|administracion)(?:\/|$)/); return m ? m[1] : null; } catch (_) { return null; }
  }
  function isDemoHostSync() {
    try {
      if (window.__DEMO_MODE__ === true) return true;
      if (localStorage.getItem(STORAGE_ACTIVE) === 'true') return true;
      if (/vercel\.app$/.test(location.hostname)) return true;
      if (location.hostname.indexOf('goportal-one') !== -1) return true;
      if (new URLSearchParams(location.search).get('demo') === '1') return true;
    } catch (_) {}
    return false;
  }

  function createBar(demoActive) {
    if (document.getElementById('demo-role-bar')) return;
    // Persist active flag for sync checks in core.js / landing
    try { localStorage.setItem(STORAGE_ACTIVE, demoActive ? 'true' : 'false'); } catch (_) {}
    if (typeof window !== 'undefined') window.__DEMO_MODE__ = !!demoActive;

    var bar = document.createElement('div');
    bar.id = 'demo-role-bar';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'Demo — Simular Rol de Red');
    // Modern dark #09090b / #18181b with blur
    bar.style.cssText = 'position:sticky;top:0;z-index:90;background:rgba(9,9,11,0.92);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);color:#FAFAFA;border-bottom:1px solid #27272A;display:flex;align-items:center;gap:12px;padding:10px 16px;flex-wrap:wrap;font-family:system-ui,Arial,sans-serif;';
    // Left
    var left = document.createElement('div');
    left.style.cssText = 'display:flex;align-items:center;gap:10px;flex-wrap:wrap;';
    var badge = document.createElement('span');
    badge.textContent = demoActive ? 'DEMO · VERCEL' : 'DEMO';
    badge.style.cssText = 'background:#18181B;border:1px solid #27272A;color:#FAFAFA;font-weight:700;font-size:0.68rem;letter-spacing:0.08em;padding:4px 8px;border-radius:999px;';
    var label = document.createElement('span');
    label.style.cssText = 'font-weight:700;font-size:0.88rem;display:flex;align-items:center;gap:8px;';
    label.innerHTML = '<span>Simular Rol de Red</span><span style="opacity:0.6;font-weight:400;font-size:0.78rem">· cambia apps al instante</span>';
    left.appendChild(badge); left.appendChild(label);

    // Center select
    var select = document.createElement('select');
    select.id = 'demo-role-select';
    select.setAttribute('aria-label', 'Simular Rol de Red');
    select.style.cssText = 'margin-left:auto;min-width:210px;padding:8px 36px 8px 12px;border-radius:10px;border:1px solid #27272A;background:#18181B;color:#FAFAFA;font-weight:600;font-size:0.88rem;appearance:none;-webkit-appearance:none;background-image:url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%23A1A1AA\' stroke-width=\'2\'%3e%3cpolyline points=\'6 9 12 15 18 9\'%3e%3c/polyline%3e%3c/svg%3e");background-repeat:no-repeat;background-position:right 10px center;background-size:16px;transition:border-color 0.15s ease;';
    select.addEventListener('focus', function(){ select.style.borderColor='#3F3F46'; });
    select.addEventListener('blur', function(){ select.style.borderColor='#27272A'; });
    ROLES.forEach(function (r) {
      var o = document.createElement('option'); o.value = r.value; o.textContent = r.label + ' · ' + r.desc; select.appendChild(o);
    });
    var stored = null; try { stored = localStorage.getItem(STORAGE_ROLE); } catch (_) {}
    var initial = stored || currentRoleFromPath() || 'asesor';
    if (!ROLES.some(function (r) { return r.value === initial; })) initial = 'asesor';
    select.value = initial;

    // Right hint + toggle
    var right = document.createElement('div');
    right.style.cssText = 'display:flex;align-items:center;gap:12px;flex-wrap:wrap;';
    var hint = document.createElement('span');
    hint.id = 'demo-role-hint';
    hint.style.cssText = 'font-size:0.75rem;color:#A1A1AA;';
    hint.textContent = demoActive ? 'Navegación libre' : 'Vista previa';

    var lockWrap = document.createElement('label');
    lockWrap.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:0.78rem;color:#D4D4D8;cursor:pointer;user-select:none;';
    var lockInput = document.createElement('input');
    lockInput.type = 'checkbox';
    lockInput.id = 'demo-lock-toggle';
    lockInput.style.cssText = 'accent-color:#6366F1;width:14px;height:14px;';
    try { lockInput.checked = localStorage.getItem(STORAGE_LOCK) === 'true'; } catch (_){}
    var lockLabel = document.createElement('span');
    lockLabel.textContent = 'Simular bloqueo de rol';
    lockLabel.title = 'Activa la restricción de producción (sticky redirect)';
    lockWrap.appendChild(lockInput); lockWrap.appendChild(lockLabel);

    lockInput.addEventListener('change', function(){
      try { localStorage.setItem(STORAGE_LOCK, lockInput.checked ? 'true' : 'false'); } catch(_){}
      hint.textContent = lockInput.checked ? 'Bloqueo activo (prod)' : 'Navegación libre';
      // If enabling lock, store current portal as assigned
      if (lockInput.checked) {
        try {
          var cur = currentRoleFromPath();
          if (cur) localStorage.setItem('goportal_assigned_portal', '/' + cur + '/');
          else if (select.value) localStorage.setItem('goportal_assigned_portal', '/' + select.value + '/');
        } catch(_){}
      }
    });

    // Select change
    select.addEventListener('change', function () {
      var v = select.value;
      try { localStorage.setItem(STORAGE_ROLE, v); } catch (_) {}
      if (isPortalPage()) {
        var targetSlug = v;
        // If lock is enabled, also update assigned portal
        try {
          if (localStorage.getItem(STORAGE_LOCK) === 'true') {
            localStorage.setItem('goportal_assigned_portal', '/' + targetSlug + '/');
          }
        } catch(_){}
        if (window.GoPortal && typeof window.GoPortal.init === 'function' && document.getElementById('grid')) {
          try { history.pushState(null, '', '/' + targetSlug + '/'); } catch (_) {}
          var grid = document.getElementById('grid'); if (grid) grid.innerHTML = '';
          var dest = document.getElementById('destacados'); if (dest) dest.innerHTML = '';
          // Small fade
          var main = document.querySelector('main');
          if (main) { main.style.opacity='0.7'; setTimeout(function(){ main.style.opacity='1'; }, 180); }
          window.GoPortal.init({ portalSlug: targetSlug, apiBase: '/api' });
          hint.textContent = 'Rol: ' + v + ' · actualizado';
          return;
        }
        location.href = '/' + targetSlug + '/';
      } else {
        try { localStorage.setItem(STORAGE_ROLE, v); } catch (_) {}
        var card = document.querySelector('[data-portal="' + v + '"]');
        if (card) { card.scrollIntoView({ behavior: 'smooth', block: 'center' }); card.style.outline = '2px solid #6366F1'; card.style.outlineOffset='2px'; setTimeout(function () { card.style.outline = ''; card.style.outlineOffset=''; }, 1200); }
        else { location.href = '/' + v + '/'; }
      }
    });

    bar.appendChild(left);
    bar.appendChild(select);
    right.appendChild(hint);
    right.appendChild(lockWrap);
    bar.appendChild(right);

    var header = document.querySelector('.site-header');
    if (header && header.parentNode) header.parentNode.insertBefore(bar, header);
    else document.body.insertBefore(bar, document.body.firstChild);

    // Also add quick nav pills for landing: if on landing, add role pills below title
    if (!isPortalPage() && location.pathname === '/') {
      try {
        var pills = document.createElement('div');
        pills.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;';
        ROLES.forEach(function(r){
          var b=document.createElement('button');
          b.type='button';
          b.textContent=r.label;
          b.style.cssText='padding:6px 12px;border-radius:999px;border:1px solid #27272A;background:#18181B;color:#E4E4E7;font-weight:600;font-size:0.82rem;cursor:pointer;transition:all 0.15s ease;';
          b.addEventListener('mouseenter', function(){ b.style.borderColor='#3F3F46'; b.style.transform='translateY(-1px)'; });
          b.addEventListener('mouseleave', function(){ b.style.borderColor='#27272A'; b.style.transform='none'; });
          b.addEventListener('click', function(){ select.value=r.value; select.dispatchEvent(new Event('change')); });
          pills.appendChild(b);
        });
        var target = document.getElementById('titulo-portales');
        if (target && target.parentNode) target.parentNode.insertBefore(pills, target.nextSibling.nextSibling);
      } catch(_){}
    }
  }

  function checkDemo() {
    var syncDemo = isDemoHostSync();
    if (syncDemo) {
      createBar(true);
      return;
    }
    // Async confirmation via API
    fetch('/api/demo', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : { demo: false }; }).then(function (data) {
      var demo = !!(data && data.demo);
      if (!demo) {
        try { if (new URLSearchParams(location.search).get('demo') === '1') demo = true; } catch (_) {}
      }
      try { localStorage.setItem(STORAGE_ACTIVE, demo ? 'true' : 'false'); } catch(_){}
      if (demo) createBar(true);
      else {
        // Check health as fallback
        return fetch('/api/health', { cache: 'no-store' }).then(function(r){ return r.ok ? r.json() : {}; }).then(function(j){ if(j && j.demo) { try{ localStorage.setItem(STORAGE_ACTIVE,'true'); }catch(_){} createBar(true); } });
      }
    }).catch(function () {
      try { if (localStorage.getItem(STORAGE_ROLE)) createBar(false); } catch (_) {}
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', checkDemo);
  else checkDemo();
})();
