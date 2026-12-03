'use strict';
/* GoPortal — Core UI (vanilla) — modernized for demo + production
 * - Demo-aware sticky lock (disabled in DEMO_MODE unless toggle)
 * - Fallback to window.DEMO_PORTALS when API sleeps
 * - Live search with "/" shortcut, SVG icons per category, smooth transitions
 */
(function (global) {
  var ORDEN_CATEGORIAS = ['CRM & Ventas', 'Mesa de Ayuda', 'ERP', 'Nómina & RRHH', 'Infraestructura', 'Documentación'];

  function isDemoSync() {
    try {
      if (global.__DEMO_MODE__ === true) return true;
      if (localStorage.getItem('goportal_demo_active') === 'true') return true;
      if (/vercel\.app$/.test(location.hostname)) return true;
      if (location.hostname.indexOf('goportal-one') !== -1) return true;
      if (new URLSearchParams(location.search).get('demo') === '1') return true;
    } catch (_) {}
    return false;
  }

  function normalizar(texto) {
    return (texto || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function esAppValida(app) {
    return app && typeof app.nombre === 'string' && app.nombre.trim() !== '' &&
      typeof app.url === 'string' && app.url.trim() !== '' &&
      typeof app.categoria === 'string' && app.categoria.trim() !== '';
  }

  function dominioDe(url) {
    try { var h = new URL(String(url).trim()).hostname; return h || null; } catch (_) { return null; }
  }

  function getFaviconUrl(url) {
    var domain = dominioDe(url);
    if (!domain) return null;
    return 'https://icons.duckduckgo.com/ip3/' + encodeURIComponent(domain) + '.ico';
  }
  function googleFaviconUrl(domain) {
    return 'https://www.google.com/s2/favicons?domain=' + encodeURIComponent(domain) + '&sz=64';
  }

  // SVG icons per category — crisp, role-aware
  function categoryIconSvg(categoria) {
    var c = (categoria||'').toLowerCase();
    var common = 'width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
    if (c.indexOf('crm') !== -1 || c.indexOf('ventas') !== -1) return '<svg '+common+' aria-hidden="true"><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect x="8" y="7" width="8" height="4" rx="1"/><path d="M12 21v-4"/></svg>';
    if (c.indexOf('mesa') !== -1 || c.indexOf('ayuda') !== -1) return '<svg '+common+' aria-hidden="true"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3z"/><path d="M3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>';
    if (c.indexOf('erp') !== -1) return '<svg '+common+' aria-hidden="true"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>';
    if (c.indexOf('nómina') !== -1 || c.indexOf('rrhh') !== -1) return '<svg '+common+' aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><path d="M20 8v6"/><path d="M23 11v2"/><path d="M17 11v2"/></svg>';
    if (c.indexOf('infra') !== -1) return '<svg '+common+' aria-hidden="true"><rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/><line x1="6" y1="6" x2="6.01" y2="6"/><line x1="6" y1="18" x2="6.01" y2="18"/></svg>';
    if (c.indexOf('docu') !== -1) return '<svg '+common+' aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>';
    if (c.indexOf('logística') !== -1 || c.indexOf('logistica') !== -1) return '<svg '+common+' aria-hidden="true"><rect x="1" y="3" width="15" height="13"/><path d="M16 8h4l3 6v5h-7V8z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>';
    if (c.indexOf('calidad') !== -1) return '<svg '+common+' aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>';
    if (c.indexOf('formación') !== -1 || c.indexOf('formacion') !== -1) return '<svg '+common+' aria-hidden="true"><path d="M22 10v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V10"/><path d="M12 2L2 7l10 5 10-5-10-5z"/></svg>';
    if (c.indexOf('soporte') !== -1) return '<svg '+common+' aria-hidden="true"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l.7-.7a1 1 0 0 0 0-1.4l-1.6-1.6a1 1 0 0 0-1.4 0l-.7.7z"/><path d="M12 22a8 8 0 0 0 8-8"/><path d="M12 14a2 2 0 0 0 0 4 2 2 0 0 0 0-4z"/></svg>';
    return '<svg '+common+' aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 9h6"/><path d="M9 13h6"/><path d="M9 17h4"/></svg>';
  }

  var ACCENT_VARS = { '--azul': 1, '--azul-oscuro': 1, '--morado': 1, '--morado-2': 1, '--morado-light': 1 };
  var SURFACE_INLINE = ['--fondo', '--texto', '--gris', '--borde', '--blanco', '--bg-main', '--bg-card', '--bg-hover', '--text-primary', '--text-secondary', '--border-color', '--sombra', '--sombra-hover', '--shadow-sm'];
  var ultimoTheme = null;
  var observandoTema = false;

  function esOscuro() {
    try { return document.documentElement.getAttribute('data-theme') === 'dark'; } catch (_) { return false; }
  }
  function aplicarSuperficies(theme) {
    var estilo = document.documentElement.style;
    for (var i = 0; i < SURFACE_INLINE.length; i++) { try { estilo.removeProperty(SURFACE_INLINE[i]); } catch (_) {} }
    if (!esOscuro() && theme && typeof theme['--fondo'] === 'string' && theme['--fondo']) {
      try { estilo.setProperty('--bg-main', theme['--fondo']); estilo.setProperty('--fondo', theme['--fondo']); } catch (_) {}
    }
    if (!esOscuro() && theme && typeof theme['--texto'] === 'string' && theme['--texto']) {
      try { estilo.setProperty('--text-primary', theme['--texto']); estilo.setProperty('--texto', theme['--texto']); } catch (_) {}
    }
  }
  function vigilarToggleTema() {
    if (observandoTema) return; observandoTema = true;
    try {
      var Obs = window.MutationObserver || window.WebKitMutationObserver;
      if (!Obs) return;
      var ob = new Obs(function (muts) {
        for (var i = 0; i < muts.length; i++) if (muts[i].attributeName === 'data-theme') { aplicarSuperficies(ultimoTheme); break; }
      });
      ob.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    } catch (_) {}
  }
  function aplicarTema(portal) {
    if (!portal) return;
    var nombre = document.getElementById('portal-nombre');
    var badge = document.getElementById('portal-badge');
    var subt = document.getElementById('subtitulo');
    var foot = document.getElementById('footer-nombre');
    if (nombre && portal.titulo) nombre.textContent = portal.titulo.replace(/^GoPortal-?/, 'GoPortal ');
    if (badge && portal.badge_text) { badge.textContent = portal.badge_text; badge.className = portal.badge_class || 'badge-generico'; }
    if (subt && portal.subtitulo) subt.textContent = portal.subtitulo;
    if (foot && portal.titulo) foot.textContent = portal.titulo + ' · Corporate Workspace';
    if (portal.titulo) document.title = portal.titulo + ' — GoPortal';
    var theme = portal.theme || {};
    ultimoTheme = theme;
    Object.keys(theme).forEach(function (k) {
      if (ACCENT_VARS[k] && typeof theme[k] === 'string' && theme[k].length <= 32) {
        try { document.documentElement.style.setProperty(k, theme[k]); } catch (_) {}
      }
    });
    aplicarSuperficies(theme);
    vigilarToggleTema();
  }

  function crearTarjeta(app, esDestacada) {
    var card = document.createElement('article');
    card.className = 'card' + (esDestacada ? ' destacada' : '');
    // for smooth filtering animation
    card.style.transition = 'opacity 0.22s ease, transform 0.22s ease';
    var top = document.createElement('div'); top.className = 'card-top';
    var icon = document.createElement('div'); icon.className = 'app-icon'; icon.setAttribute('aria-hidden', 'true');
    // Use category SVG instead of favicon for crispness, with favicon as fallback small badge
    var svgWrap = document.createElement('span');
    svgWrap.className = 'app-icon-svg';
    svgWrap.innerHTML = categoryIconSvg(app.categoria);
    svgWrap.style.display = 'flex';
    svgWrap.style.alignItems = 'center';
    svgWrap.style.justifyContent = 'center';
    svgWrap.style.width = '100%';
    svgWrap.style.height = '100%';
    // favicon tiny corner
    var domain = dominioDe(app.url);
    if (domain) {
      var fav = document.createElement('img');
      fav.className = 'favicon-corner';
      fav.src = getFaviconUrl(app.url);
      fav.alt = '';
      fav.loading = 'lazy';
      fav.width = 14; fav.height = 14;
      fav.style.position = 'absolute';
      fav.style.right = '-2px';
      fav.style.bottom = '-2px';
      fav.style.width = '14px';
      fav.style.height = '14px';
      fav.style.borderRadius = '50%';
      fav.style.border = '2px solid var(--bg-card)';
      fav.style.background = 'var(--bg-card)';
      fav.onerror = function(){ fav.style.display='none'; if(!fav.dataset.fallback){ fav.dataset.fallback='1'; fav.src = googleFaviconUrl(domain); fav.style.display='block'; } };
      icon.style.position = 'relative';
      icon.appendChild(svgWrap);
      icon.appendChild(fav);
    } else {
      icon.appendChild(svgWrap);
    }
    var h3 = document.createElement('h3'); h3.textContent = app.nombre;
    top.appendChild(icon); top.appendChild(h3); card.appendChild(top);
    var fila = document.createElement('div');
    var cat = document.createElement('span'); cat.className = 'cat'; cat.textContent = app.categoria; fila.appendChild(cat);
    if (esDestacada) { var star = document.createElement('span'); star.className = 'estrella'; star.textContent = '  ★ Destacado'; fila.appendChild(star); }
    card.appendChild(fila);
    var desc = document.createElement('p'); desc.textContent = app.descripcion || ''; card.appendChild(desc);
    var link = document.createElement('a'); link.className = 'abrir'; link.href = app.url; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = 'Abrir →'; link.setAttribute('aria-label', 'Abrir ' + app.nombre + ' en nueva pestaña');
    card.appendChild(link);
    card.addEventListener('click', function (ev) {
      if (ev.target && ev.target.closest && ev.target.closest('a')) return;
      try { if (window.getSelection && String(window.getSelection())) return; } catch (_) {}
      window.open(app.url, '_blank', 'noopener');
    });
    return card;
  }

  function getDemoFallback(slug) {
    try {
      if (global.DEMO_PORTALS_INDEX && global.DEMO_PORTALS_INDEX[slug]) {
        var p = global.DEMO_PORTALS_INDEX[slug];
        // Return shape compatible with API: { portal, apps }
        return { portal: { slug: p.slug, titulo: p.titulo, subtitulo: p.subtitulo, badge_text: p.badge_text, badge_class: p.badge_class, theme: p.theme }, apps: p.apps.slice() };
      }
    } catch (_) {}
    return null;
  }

  function init(options) {
    options = options || {};
    var slug = options.portalSlug;
    var apiBase = (options.apiBase || '/api').replace(/\/$/, '');
    if (!slug) throw new Error('GoPortal.init requiere portalSlug');

    // Demo-aware sticky save
    try {
      var isDemo = isDemoSync();
      var lockEnabled = false;
      try { lockEnabled = localStorage.getItem('goportal_demo_lock') === 'true'; } catch (_) {}
      var shouldSave = !isDemo || lockEnabled;
      if (shouldSave) {
        var path = window.location.pathname || '/';
        if (path !== '/' && path.indexOf('/admin') !== 0) localStorage.setItem('goportal_assigned_portal', path);
      }
    } catch (_) {}

    var estado = { apps: [], q: '', cat: 'Todos', modo: 'cargando' };
    var $ = function (id) { return document.getElementById(id); };
    var elBadge = $('status-badge'), elAviso = $('aviso-config'), elChips = $('categorias'),
        elDest = $('destacados'), elSeccionDest = $('seccion-destacados'), elGrid = $('grid'),
        elVacio = $('vacio'), elBuscador = $('buscador'), elContador = $('contador'),
        elTotal = $('h2-total'), elEstadoFooter = $('estado-footer');

    function pintarEstado() {
      if (!elBadge) return;
      if (estado.modo === 'online') {
        elBadge.textContent = '● Conectado'; elBadge.className = 'status ok';
        if (elAviso) elAviso.hidden = true;
        if (elEstadoFooter) elEstadoFooter.textContent = 'Estado: conectado (' + estado.apps.length + ' apps)';
      } else if (estado.modo === 'cache' || estado.modo === 'demo') {
        elBadge.textContent = estado.modo === 'demo' ? '● Demo' : '● Sin conexión · caché'; elBadge.className = 'status local';
        if (elAviso) { elAviso.hidden = false; elAviso.textContent = estado.modo === 'demo' ? 'Modo demo · datos locales instantáneos.' : 'API no disponible · mostrando última copia guardada.'; }
        if (elEstadoFooter) elEstadoFooter.textContent = estado.modo === 'demo' ? 'Estado: demo ('+estado.apps.length+' apps)' : 'Estado: sin conexión (caché)';
      } else {
        elBadge.textContent = '● Sin conexión'; elBadge.className = 'status error';
        if (elAviso) { elAviso.hidden = false; elAviso.classList.add('error'); elAviso.textContent = 'No se pudo cargar el portal. Verifica la conexión e intenta de nuevo.'; }
        if (elEstadoFooter) elEstadoFooter.textContent = 'Estado: error de carga';
      }
    }

    function getFiltradas() {
      var q = normalizar(estado.q.trim());
      return estado.apps.filter(function (app) {
        if (!(estado.cat === 'Todos' || app.categoria === estado.cat)) return false;
        if (!q) return true;
        return normalizar(app.nombre).indexOf(q) !== -1 || normalizar(app.descripcion).indexOf(q) !== -1;
      });
    }
    function hayFiltro() { return estado.cat !== 'Todos' || estado.q.trim() !== ''; }

    function renderCategorias() {
      if (!elChips) return;
      // Preserve focus
      var activeCat = estado.cat;
      elChips.innerHTML = '';
      var cats = ['Todos'].concat(ORDEN_CATEGORIAS.filter(function (c) { return estado.apps.some(function (a) { return a.categoria === c; }); }));
      estado.apps.forEach(function (a) { if (cats.indexOf(a.categoria) === -1) cats.push(a.categoria); });
      cats.forEach(function (c) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'chip' + (activeCat === c ? ' active' : ''); b.textContent = c; b.setAttribute('aria-pressed', activeCat === c ? 'true' : 'false');
        b.addEventListener('click', function () { estado.cat = c; renderTodo(); });
        elChips.appendChild(b);
      });
    }

    function renderTodo() {
      renderCategorias();
      var filtradas = getFiltradas();
      // Smooth transition: fade grid
      if (elGrid) elGrid.style.opacity = '0.6';
      setTimeout(function(){
        if (elSeccionDest) {
          if (hayFiltro()) elSeccionDest.style.display = 'none';
          else {
            elSeccionDest.style.display = ''; elDest.innerHTML = '';
            var dest = estado.apps.filter(function (a) { return a.destacado; });
            if (dest.length === 0) elSeccionDest.style.display = 'none';
            else dest.forEach(function (app) { elDest.appendChild(crearTarjeta(app, true)); });
          }
        }
        if (elGrid) { elGrid.innerHTML = ''; filtradas.forEach(function (app) { elGrid.appendChild(crearTarjeta(app, false)); }); elGrid.style.opacity = '1'; }
        if (elVacio) elVacio.hidden = filtradas.length !== 0;
        if (elTotal) elTotal.textContent = '· ' + estado.apps.length + ' en total';
        if (elContador) elContador.textContent = hayFiltro() ? filtradas.length + ' resultado(s)' + (estado.cat !== 'Todos' ? ' en ' + estado.cat : '') + (estado.q.trim() ? ' para “' + estado.q.trim() + '”' : '') : estado.apps.length + ' aplicaciones disponibles · escribe para buscar ( / )';
      }, 80);
    }

    if (elBuscador) {
      elBuscador.addEventListener('input', function (e) { estado.q = e.target.value || ''; renderTodo(); });
      // Shortcut "/" to focus search
      document.addEventListener('keydown', function(e){
        if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
          var tag = (document.activeElement && document.activeElement.tagName) || '';
          if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
          e.preventDefault();
          elBuscador.focus();
        }
        if (e.key === 'Escape' && document.activeElement === elBuscador) {
          elBuscador.blur();
        }
      });
    }
    var btnLimpiar = $('limpiar');
    if (btnLimpiar) btnLimpiar.addEventListener('click', function () { estado.q = ''; estado.cat = 'Todos'; if (elBuscador) { elBuscador.value = ''; elBuscador.focus(); } renderTodo(); });

    function cacheKey() { return 'goportal:' + slug; }

    // Fetch with timeout and fallback to DEMO_PORTALS
    var controller = null;
    var timeoutId = null;
    var fetchPromise = null;
    try {
      if (typeof AbortController !== 'undefined') {
        controller = new AbortController();
        timeoutId = setTimeout(function(){ try{ controller.abort(); }catch(_){} }, 3500);
      }
    } catch (_) {}

    var fetchOpts = { cache: 'no-store' };
    if (controller) fetchOpts.signal = controller.signal;

    fetchPromise = fetch(apiBase + '/portals/' + encodeURIComponent(slug) + '/apps', fetchOpts)
      .then(function (res) { if (timeoutId) clearTimeout(timeoutId); if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
      .then(function (data) {
        if (!data || !Array.isArray(data.apps)) throw new Error('Respuesta inválida');
        estado.apps = data.apps.filter(esAppValida);
        if (estado.apps.length === 0) throw new Error('Sin apps');
        estado.modo = 'online';
        aplicarTema(data.portal);
        try { localStorage.setItem(cacheKey(), JSON.stringify(data)); } catch (_) {}
      })
      .catch(function (err) {
        if (timeoutId) clearTimeout(timeoutId);
        // Try DEMO fallback first (instant)
        var demo = getDemoFallback(slug);
        if (demo && demo.apps && demo.apps.length) {
          estado.apps = demo.apps.filter(esAppValida);
          estado.modo = 'demo';
          aplicarTema(demo.portal);
          try { localStorage.setItem(cacheKey(), JSON.stringify(demo)); } catch (_) {}
          return;
        }
        // Try cache
        try {
          var cached = JSON.parse(localStorage.getItem(cacheKey()) || 'null');
          if (cached && Array.isArray(cached.apps) && cached.apps.length) { estado.apps = cached.apps.filter(esAppValida); estado.modo = 'cache'; aplicarTema(cached.portal); }
          else estado.modo = 'error';
        } catch (_) { estado.modo = 'error'; }
      })
      .then(function () { pintarEstado(); renderTodo(); return estado; });

    // If fetch is slow, show demo instantly (optimistic)
    setTimeout(function(){
      if (estado.modo === 'cargando') {
        var demo = getDemoFallback(slug);
        if (demo && demo.apps.length && estado.apps.length===0) {
          // Show demo immediately, but let fetch still complete and override if online
          estado.apps = demo.apps.filter(esAppValida);
          estado.modo = 'demo';
          aplicarTema(demo.portal);
          pintarEstado(); renderTodo();
        }
      }
    }, 300);

    return fetchPromise;
  }

  global.GoPortal = { init: init };
  // Expose helper for demo switcher to re-init without reload
  global.GoPortal._isDemoSync = isDemoSync;
})(window);
