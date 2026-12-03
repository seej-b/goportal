'use strict';
/* GoPortal — Role-Based Corporate Workspace Launcher · Core UI (vanilla)
 * Usage: GoPortal.init({ portalSlug: 'asesor', apiBase: '/api' });
 * 1. fetch GET {apiBase}/portals/{slug}/apps
 * 2. Apply portal identity: titulo/subtitulo/badge + theme -> :root
 * 3. Render chips / destacados / grid / search
 * 4. Cache last response in localStorage as offline fallback
 */
(function (global) {
  var ORDEN_CATEGORIAS = ['CRM & Ventas', 'Mesa de Ayuda', 'ERP', 'Nómina & RRHH', 'Infraestructura', 'Documentación'];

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
    var top = document.createElement('div'); top.className = 'card-top';
    var icon = document.createElement('div'); icon.className = 'app-icon'; icon.setAttribute('aria-hidden', 'true');
    var domain = dominioDe(app.url);
    var avatar = document.createElement('div'); avatar.className = 'avatar-fallback'; avatar.textContent = (app.nombre || '?').charAt(0).toUpperCase();
    if (domain) {
      var img = document.createElement('img'); img.className = 'favicon-img'; img.src = getFaviconUrl(app.url); img.alt = ''; img.loading = 'lazy'; img.width = 28; img.height = 28;
      avatar.style.display = 'none';
      img.onerror = function () {
        if (!img.dataset.fallback) { img.dataset.fallback = 'true'; img.src = googleFaviconUrl(domain); }
        else { img.style.display = 'none'; avatar.style.display = 'flex'; }
      };
      icon.appendChild(img);
    }
    icon.appendChild(avatar);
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

  function init(options) {
    options = options || {};
    var slug = options.portalSlug;
    var apiBase = (options.apiBase || '/api').replace(/\/$/, '');
    if (!slug) throw new Error('GoPortal.init requiere portalSlug');
    try {
      var path = window.location.pathname || '/';
      if (path !== '/' && path.indexOf('/admin') !== 0) localStorage.setItem('goportal_assigned_portal', path);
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
      } else if (estado.modo === 'cache') {
        elBadge.textContent = '● Sin conexión · caché'; elBadge.className = 'status local';
        if (elAviso) { elAviso.hidden = false; elAviso.textContent = 'API no disponible · mostrando última copia guardada.'; }
        if (elEstadoFooter) elEstadoFooter.textContent = 'Estado: sin conexión (caché)';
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
      elChips.innerHTML = '';
      var cats = ['Todos'].concat(ORDEN_CATEGORIAS.filter(function (c) { return estado.apps.some(function (a) { return a.categoria === c; }); }));
      estado.apps.forEach(function (a) { if (cats.indexOf(a.categoria) === -1) cats.push(a.categoria); });
      cats.forEach(function (c) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'chip' + (estado.cat === c ? ' active' : ''); b.textContent = c; b.setAttribute('aria-pressed', estado.cat === c ? 'true' : 'false');
        b.addEventListener('click', function () { estado.cat = c; renderTodo(); });
        elChips.appendChild(b);
      });
    }

    function renderTodo() {
      renderCategorias();
      var filtradas = getFiltradas();
      if (elSeccionDest) {
        if (hayFiltro()) elSeccionDest.style.display = 'none';
        else {
          elSeccionDest.style.display = ''; elDest.innerHTML = '';
          var dest = estado.apps.filter(function (a) { return a.destacado; });
          if (dest.length === 0) elSeccionDest.style.display = 'none';
          else dest.forEach(function (app) { elDest.appendChild(crearTarjeta(app, true)); });
        }
      }
      if (elGrid) { elGrid.innerHTML = ''; filtradas.forEach(function (app) { elGrid.appendChild(crearTarjeta(app, false)); }); }
      if (elVacio) elVacio.hidden = filtradas.length !== 0;
      if (elTotal) elTotal.textContent = '· ' + estado.apps.length + ' en total';
      if (elContador) elContador.textContent = hayFiltro() ? filtradas.length + ' resultado(s)' + (estado.cat !== 'Todos' ? ' en ' + estado.cat : '') + (estado.q.trim() ? ' para “' + estado.q.trim() + '”' : '') : estado.apps.length + ' aplicaciones disponibles · escribe para buscar';
    }

    if (elBuscador) elBuscador.addEventListener('input', function (e) { estado.q = e.target.value || ''; renderTodo(); });
    var btnLimpiar = $('limpiar');
    if (btnLimpiar) btnLimpiar.addEventListener('click', function () { estado.q = ''; estado.cat = 'Todos'; if (elBuscador) { elBuscador.value = ''; elBuscador.focus(); } renderTodo(); });

    function cacheKey() { return 'goportal:' + slug; }

    return fetch(apiBase + '/portals/' + encodeURIComponent(slug) + '/apps', { cache: 'no-store' })
      .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
      .then(function (data) {
        if (!data || !Array.isArray(data.apps)) throw new Error('Respuesta inválida');
        estado.apps = data.apps.filter(esAppValida);
        if (estado.apps.length === 0) throw new Error('Sin apps');
        estado.modo = 'online';
        aplicarTema(data.portal);
        try { localStorage.setItem(cacheKey(), JSON.stringify(data)); } catch (_) {}
      })
      .catch(function () {
        try {
          var cached = JSON.parse(localStorage.getItem(cacheKey()) || 'null');
          if (cached && Array.isArray(cached.apps) && cached.apps.length) { estado.apps = cached.apps.filter(esAppValida); estado.modo = 'cache'; aplicarTema(cached.portal); }
          else estado.modo = 'error';
        } catch (_) { estado.modo = 'error'; }
      })
      .then(function () { pintarEstado(); renderTodo(); return estado; });
  }

  global.GoPortal = { init: init };
})(window);
