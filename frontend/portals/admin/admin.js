'use strict';
/* GoPortal Admin · vanilla JS. Auth por cookie HttpOnly: todos los fetch con credentials:'include'. */
(function () {
  var API = '/api';
  var state = { user: null, portals: [], slug: null, apps: [], categories: [], catPortal: null, previewSlug: null, previewApps: [], appsFiltro: { q: '', cat: '' } };

  // Tema por defecto para portales nuevos (misma paleta base del Core).
  var DEFAULT_THEME = {
    '--azul': '#0A99FF', '--azul-oscuro': '#0779CC',
    '--morado': '#5B00B8', '--morado-2': '#7B2FF7',
    '--fondo': '#F4F6FB', '--texto': '#161A26'
  };
  var SLUG_RE = /^[a-z0-9-]{2,40}$/;
  // Misma regla que el backend (routes/apps.js): solo http(s) con dominio.
  var URL_RE = /^https?:\/\/.+\..+/;

  var $ = function (id) { return document.getElementById(id); };
  var elMsg = $('admin-msg'), secLogin = $('sec-login'), secPanel = $('sec-panel'),
      appContent = $('admin-app-content'),
      elUser = $('admin-user'), btnLogout = $('btn-logout'), selPortal = $('sel-portal'),
      tbody = $('apps-tbody'), secForm = $('sec-form'), formTitulo = $('form-titulo'),
      secPortalForm = $('sec-portal-form'), portalFormTitulo = $('portal-form-titulo'),
      catsTbody = $('cats-tbody'), secCatForm = $('sec-cat-form'), catFormTitulo = $('cat-form-titulo'),
      selCatPortal = $('filtro-portal-categorias'), selPreview = $('sel-preview'),
      previewGrid = $('preview-grid');

  function isAdmin() { return !!(state.user && state.user.role === 'admin'); }
  function currentPortal() {
    for (var i = 0; i < state.portals.length; i++) {
      if (state.portals[i].slug === state.slug) return state.portals[i];
    }
    return null;
  }

  function msg(text, isError) {
    if (!text) { elMsg.hidden = true; return; }
    elMsg.hidden = false;
    elMsg.textContent = text;
    elMsg.classList.toggle('error', !!isError);
  }

  function api(path, opts) {
    opts = opts || {};
    opts.credentials = 'include';
    opts.headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
    return fetch(API + path, opts).then(function (res) {
      if (res.status === 401) throw new Error('auth');
      if (!res.ok) return res.json().catch(function () { return {}; }).then(function (b) {
        throw new Error(b.error || ('HTTP ' + res.status));
      });
      return res.json();
    });
  }

  function esc(s) { return String(s == null ? '' : s); }

  /* Conmutación de pestañas del panel: muestra un pane y oculta el resto.
   * Desliza el indicador bajo la pestaña activa (ver .tab-indicator). */
  function activarTab(id) {
    var tabs = document.querySelectorAll('.tabs .tab');
    for (var i = 0; i < tabs.length; i++) {
      var active = tabs[i].getAttribute('data-tab') === id;
      tabs[i].classList.toggle('active-tab', active);
      tabs[i].setAttribute('aria-selected', active ? 'true' : 'false');
      if (active) moverIndicador(tabs[i]);
    }
    var panes = document.querySelectorAll('.tab-pane');
    for (var j = 0; j < panes.length; j++) {
      panes[j].hidden = panes[j].id !== id;
    }
    if (id === 'pane-preview') cargarPreview().catch(function (e) { msg(e.message, true); });
  }

  function moverIndicador(tab) {
    try {
      var nav = document.querySelector('.tabs');
      var ind = nav ? nav.querySelector('.tab-indicator') : null;
      if (!nav || !ind || !tab || typeof tab.offsetLeft !== 'number') return;
      ind.style.left = tab.offsetLeft + 'px';
      ind.style.width = tab.offsetWidth + 'px';
    } catch (_) { /* sin indicador: las pestañas siguen funcionando */ }
  }

  function paintSession() {
    if (state.user) {
      elUser.textContent = '● ' + state.user.username + ' (' + state.user.role + ')';
      elUser.className = 'status ok';
      elUser.hidden = false;
      btnLogout.hidden = false;
      btnLogout.disabled = false;
      secLogin.hidden = true;
      secPanel.hidden = false;
      // Aislamiento estricto: todo lo administrativo (dashboard, panes,
      // overlays, preview) solo existe visible tras login exitoso.
      if (appContent) appContent.hidden = false;
      // Gestión de portales y categorías: solo admin (el backend lo refuerza con 403).
      $('portal-actions').hidden = !isAdmin();
      $('cat-actions').hidden = !isAdmin();
      $('sec-danger').hidden = !isAdmin();
      if (!isAdmin()) { secCatForm.hidden = true; cerrarModalBorrar(); }
    } else {
      // Sin sesión: cabecera limpia (sin badge "Sin sesión") y botón de
      // salida oculto + deshabilitado para que nunca sea accionable.
      elUser.hidden = true;
      btnLogout.hidden = true;
      btnLogout.disabled = true;
      secLogin.hidden = false;
      secPanel.hidden = true;
      // Sin sesión solo existe el login: ni dashboard, ni panes, ni preview.
      if (appContent) appContent.hidden = true;
    }
  }

  /* Pinta selector, enlace público, ficha del portal y enlaces del footer. */
  function paintPortalPanel() {
    var p = currentPortal();
    $('link-ver-portal').href = state.slug ? '/' + state.slug + '/' : '#';
    $('apps-portal-nombre').textContent = p ? p.titulo : '…';
    if (p) {
      $('portal-info').textContent = '/' + p.slug + '/ · badge "' + (p.badge_text || '—') +
        '" · ' + state.apps.length + ' app(s)';
    } else {
      $('portal-info').textContent = 'Sin portales. Crea el primero con “+ Nuevo portal”.';
    }
    var foot = $('footer-portals');
    foot.innerHTML = '';
    state.portals.forEach(function (it, i) {
      if (i > 0) foot.appendChild(document.createTextNode(' · '));
      var a = document.createElement('a');
      a.href = '/' + it.slug + '/'; a.textContent = '/' + it.slug + '/';
      foot.appendChild(a);
    });
  }

  function loadPortals() {
    return api('/portals').then(function (data) {
      state.portals = data.portals || [];
      selPortal.innerHTML = '';
      state.portals.forEach(function (p) {
        var o = document.createElement('option');
        o.value = p.slug; o.textContent = p.titulo + ' (/' + p.slug + '/)';
        selPortal.appendChild(o);
      });
      if (!state.slug || !state.portals.some(function (p) { return p.slug === state.slug; })) {
        state.slug = state.portals.length ? state.portals[0].slug : null;
      }
      selPortal.value = state.slug;
      paintPortalPanel();
      fillCatPortalFilter();
      fillPreviewSelect();
    });
  }

  /* Filtro de portal de la pestaña Categorías. Por defecto sigue al portal
   * seleccionado arriba; el usuario puede cambiarlo de forma independiente. */
  function fillCatPortalFilter() {
    var keep = state.catPortal;
    selCatPortal.innerHTML = '';
    state.portals.forEach(function (p) {
      var o = document.createElement('option');
      o.value = p.slug; o.textContent = p.titulo + ' (/' + p.slug + '/)';
      selCatPortal.appendChild(o);
    });
    if (!keep || !state.portals.some(function (p) { return p.slug === keep; })) {
      keep = state.slug;
    }
    state.catPortal = keep;
    selCatPortal.value = keep || '';
  }

  function loadApps() {
    if (!state.slug) return Promise.resolve();
    return api('/portals/' + encodeURIComponent(state.slug) + '/apps').then(function (data) {
      state.apps = data.apps || [];
      // Refresca la ficha del portal (pudo cambiar su branding) y la tabla.
      if (data.portal) {
        for (var i = 0; i < state.portals.length; i++) {
          if (state.portals[i].slug === state.slug) state.portals[i] = data.portal;
        }
      }
      paintPortalPanel();
      sincronizarFiltroCategorias();
      renderTable();
      syncPortalCache(data.portal);
      return cargarDropdownCategorias(state.slug);
    });
  }

  /* Select de categorías del editor (#app-categoria): fuente única y
   * centralizada = GET /api/categories?portal=. Se refresca tras cada CRUD
   * de categorías, al cambiar de portal, al cargar apps y al abrir el modal.
   * Si falla, conserva las opciones previas sin romper el formulario. */
  function cargarDropdownCategorias(portalSlug, selected) {
    var slug = portalSlug || state.slug;
    if (!slug) return Promise.resolve();
    return api('/categories?portal=' + encodeURIComponent(slug)).then(function (data) {
      var sel = $('app-categoria');
      var actual = selected !== undefined ? selected : sel.value;
      sel.innerHTML = '';
      var ph = document.createElement('option');
      ph.value = '';
      ph.textContent = 'Selecciona una categoría…';
      sel.appendChild(ph);
      (data.categories || []).forEach(function (c) {
        var o = document.createElement('option');
        o.value = c.nombre;
        o.textContent = c.nombre;
        sel.appendChild(o);
      });
      // Preserva el valor en edición aunque la categoría ya no exista.
      if (actual && !Array.prototype.some.call(sel.options, function (o) { return o.value === actual; })) {
        var extra = document.createElement('option');
        extra.value = actual;
        extra.textContent = actual + ' (eliminada)';
        sel.appendChild(extra);
      }
      sel.value = actual || '';
    }).catch(function () { /* conserva el select previo */ });
  }

  /* Sincroniza el respaldo offline del portal (misma clave y forma que usa el
   * Core: localStorage['goportal:<slug>'] = {portal, apps}). Así, tras un
   * PUT/POST/DELETE, el portal muestra los cambios de inmediato incluso si su
   * siguiente carga cae al modo caché. Mismo origen → mismo localStorage. */
  function syncPortalCache(portal) {
    if (!state.slug) return;
    try {
      localStorage.setItem('goportal:' + state.slug, JSON.stringify({
        portal: portal || currentPortal(),
        apps: state.apps
      }));
    } catch (_) { /* almacenamiento lleno o bloqueado: el portal usa su copia previa */ }
  }

  /* ---------- Dashboard Bento + Live Preview ---------- */

  function setStat(id, text, ok) {
    var el = $(id);
    el.textContent = text;
    el.classList.toggle('stat-ok', ok !== false);
    el.classList.toggle('stat-bad', ok === false);
  }

  /* Métricas rápidas: portales, apps totales, categorías y salud del API. */
  function actualizarDashboard() {
    setStat('stat-portales', String(state.portals.length), true);
    var porPortal = state.portals.map(function (p) {
      return api('/portals/' + encodeURIComponent(p.slug) + '/apps')
        .then(function (d) { return (d.apps || []).length; })
        .catch(function () { return 0; });
    });
    var cats = api('/categories')
      .then(function (d) { return (d.categories || []).length; })
      .catch(function () { return 0; });
    var salud = api('/health').then(function () { return true; }).catch(function () { return false; });
    return Promise.all([Promise.all(porPortal), cats, salud]).then(function (r) {
      var totalApps = r[0].reduce(function (a, b) { return a + b; }, 0);
      setStat('stat-apps', String(totalApps), true);
      setStat('stat-categorias', String(r[1]), true);
      setStat('stat-sistema', r[2] ? 'Operativo' : 'Degradado', r[2]);
    });
  }

  function fillPreviewSelect() {
    var keep = state.previewSlug;
    selPreview.innerHTML = '';
    state.portals.forEach(function (p) {
      var o = document.createElement('option');
      o.value = p.slug; o.textContent = p.titulo + ' (/' + p.slug + '/)';
      selPreview.appendChild(o);
    });
    if (!keep || !state.portals.some(function (p) { return p.slug === keep; })) {
      keep = state.slug;
    }
    state.previewSlug = keep;
    selPreview.value = keep || '';
    $('link-preview-ver').href = keep ? '/' + keep + '/' : '#';
  }

  function dominioDe(url) {
    try {
      var h = new URL(String(url).trim()).hostname;
      return h || null;
    } catch (_) { return null; }
  }

  function faviconDDG(url) {
    var d = dominioDe(url);
    return d ? 'https://icons.duckduckgo.com/ip3/' + encodeURIComponent(d) + '.ico' : null;
  }

  function faviconGoogle(url) {
    var d = dominioDe(url);
    return d ? 'https://www.google.com/s2/favicons?domain=' + encodeURIComponent(d) + '&sz=64' : null;
  }

  /* Tarjeta idéntica a la del portal (ver crearTarjeta en core.js) + lápiz ✎
   * que abre la edición in-situ con los datos de esa aplicación. */
  function crearPreviewCard(app) {
    var card = document.createElement('article');
    card.className = 'card' + (app.destacado ? ' destacada' : '');
    var top = document.createElement('div');
    top.className = 'card-top';
    var icon = document.createElement('div');
    icon.className = 'app-icon';
    icon.setAttribute('aria-hidden', 'true');
    var src = faviconDDG(app.url);
    var avatar = document.createElement('div');
    avatar.className = 'avatar-fallback';
    avatar.textContent = (app.nombre || '?').charAt(0).toUpperCase();
    if (src) {
      var img = document.createElement('img');
      img.className = 'favicon-img';
      img.src = src;
      img.alt = '';
      img.loading = 'lazy';
      img.width = 28;
      img.height = 28;
      avatar.style.display = 'none';
      img.onerror = function () {
        if (!img.dataset.fallback) {
          img.dataset.fallback = 'true';
          img.src = faviconGoogle(app.url);
        } else {
          img.style.display = 'none';
          avatar.style.display = 'flex';
        }
      };
      icon.appendChild(img);
    }
    icon.appendChild(avatar);
    var h3 = document.createElement('h3');
    h3.textContent = app.nombre;
    top.appendChild(icon); top.appendChild(h3); card.appendChild(top);
    var fila = document.createElement('div');
    var cat = document.createElement('span');
    cat.className = 'cat'; cat.textContent = app.categoria; fila.appendChild(cat);
    if (app.destacado) {
      var star = document.createElement('span');
      star.className = 'estrella'; star.textContent = '  ★ Destacado'; fila.appendChild(star);
    }
    card.appendChild(fila);
    var desc = document.createElement('p');
    desc.textContent = app.descripcion || ''; card.appendChild(desc);
    var barra = document.createElement('div');
    barra.className = 'preview-actions';
    var link = document.createElement('a');
    link.className = 'abrir'; link.href = app.url; link.target = '_blank';
    link.rel = 'noopener noreferrer'; link.textContent = 'Abrir →';
    link.setAttribute('aria-label', 'Abrir ' + app.nombre + ' en nueva pestaña');
    var edit = document.createElement('button');
    edit.type = 'button'; edit.className = 'btn btn-ghost btn-small btn-edit-card';
    edit.textContent = '✎ Editar App';
    edit.setAttribute('aria-label', 'Editar ' + app.nombre);
    edit.addEventListener('click', function (ev) {
      // Apertura inmediata: frena el bubbling y abre el overlay al instante,
      // sin depender de la pestaña activa (el formulario vive fuera de los panes).
      if (ev) { if (ev.stopPropagation) ev.stopPropagation(); if (ev.preventDefault) ev.preventDefault(); }
      openForm(app);
    });
    barra.appendChild(link); barra.appendChild(edit);
    card.appendChild(barra);
    // Clic en el cuerpo abre la URL; enlaces y botones quedan aislados
    // (el lápiz ya frena el bubbling en su propio handler).
    card.addEventListener('click', function (ev) {
      if (ev.target && ev.target.closest &&
          (ev.target.closest('a') || ev.target.closest('button'))) return;
      try {
        if (window.getSelection && String(window.getSelection())) return;
      } catch (_) {}
      window.open(app.url, '_blank', 'noopener');
    });
    return card;
  }

  function renderPreview() {
    previewGrid.innerHTML = '';
    state.previewApps.forEach(function (a) { previewGrid.appendChild(crearPreviewCard(a)); });
    $('preview-vacio').hidden = state.previewApps.length !== 0;
  }

  function cargarPreview() {
    if (!state.previewSlug) { state.previewApps = []; renderPreview(); return Promise.resolve(); }
    $('link-preview-ver').href = '/' + state.previewSlug + '/';
    return api('/portals/' + encodeURIComponent(state.previewSlug) + '/apps').then(function (data) {
      state.previewApps = data.apps || [];
      renderPreview();
    });
  }

  /* ---------- CRUD de portales (solo admin) ---------- */

  function themeOf(p) {
    var t = (p && p.theme) || {};
    return {
      '--morado': t['--morado'] || DEFAULT_THEME['--morado'],
      '--morado-2': t['--morado-2'] || DEFAULT_THEME['--morado-2'],
      '--azul': t['--azul'] || DEFAULT_THEME['--azul'],
      '--fondo': t['--fondo'] || DEFAULT_THEME['--fondo']
    };
  }

  function openPortalForm(mode) {
    var p = mode === 'edit' ? currentPortal() : null;
    if (mode === 'edit' && !p) { msg('Selecciona un portal primero.', true); return; }
    portalFormTitulo.textContent = p ? 'Editar portal /' + p.slug + '/' : 'Nuevo portal';
    $('p-original-slug').value = p ? p.slug : '';
    $('p-slug').value = p ? p.slug : '';
    $('p-slug-preview').textContent = p ? p.slug : 'nuevo';
    $('p-titulo').value = p ? p.titulo : '';
    $('p-subtitulo').value = p ? (p.subtitulo || '') : '';
    $('p-badge-text').value = p ? (p.badge_text || '') : '';
    $('p-badge-class').value = p ? (p.badge_class || 'badge-generico') : 'badge-generico';
    var th = themeOf(p);
    $('c-morado').value = th['--morado'];
    $('c-morado-2').value = th['--morado-2'];
    $('c-azul').value = th['--azul'];
    $('c-fondo').value = th['--fondo'];
    secPortalForm.hidden = false;
    secPortalForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function collectPortalPayload() {
    var slug = $('p-slug').value.trim().toLowerCase();
    if (!SLUG_RE.test(slug)) throw new Error('Slug inválido: usa 2-40 caracteres [a-z0-9-].');
    var titulo = $('p-titulo').value.trim();
    if (titulo.length < 2) throw new Error('Título requerido (min 2 caracteres).');
    var original = $('p-original-slug').value;
    var payload = {
      titulo: titulo,
      subtitulo: $('p-subtitulo').value.trim(),
      badge_text: $('p-badge-text').value.trim(),
      badge_class: $('p-badge-class').value,
      theme: {
        '--morado': $('c-morado').value,
        '--morado-2': $('c-morado-2').value,
        '--azul': $('c-azul').value,
        '--fondo': $('c-fondo').value
      }
    };
    if (!original) {
      payload.slug = slug; // crear
    } else if (slug !== original) {
      payload.new_slug = slug; // renombrar
    }
    return { original: original, payload: payload, slug: slug };
  }

  /* Zona de Peligro: eliminación del portal en 2 pasos.
   * Paso 1: modal que exige escribir exactamente "ELIMINAR".
   * Paso 2: DELETE a la API + banner + refresco de la vista. */
  function abrirModalBorrar() {
    var p = currentPortal();
    if (!p) { msg('Selecciona un portal primero.', true); return; }
    msg('');
    $('modal-borrar-texto').innerHTML = '';
    var t1 = document.createTextNode('Vas a eliminar el portal /');
    var fuerte = document.createElement('strong');
    fuerte.textContent = p.slug;
    var t2 = document.createTextNode('/ con sus ' + state.apps.length + ' aplicación(es). Esta acción es irreversible.');
    $('modal-borrar-texto').appendChild(t1);
    $('modal-borrar-texto').appendChild(fuerte);
    $('modal-borrar-texto').appendChild(t2);
    $('modal-borrar-input').value = '';
    $('modal-borrar-confirmar').disabled = true;
    $('modal-borrar').hidden = false;
    $('modal-borrar-input').focus();
  }

  function cerrarModalBorrar() {
    var m = $('modal-borrar');
    if (m) m.hidden = true;
  }

  function delPortal() {
    var p = currentPortal();
    if (!p) { msg('Selecciona un portal primero.', true); return; }
    msg('');
    api('/portals/' + encodeURIComponent(p.slug), { method: 'DELETE' })
      .then(function () {
        state.slug = null;
        secPortalForm.hidden = true;
        cerrarModalBorrar();
        msg('Portal /' + p.slug + '/ y sus ' + state.apps.length + ' aplicación(es) eliminados correctamente.');
        return loadPortals().then(loadApps).then(loadCategories).then(function () { return actualizarDashboard(); });
      })
      .catch(function (e) { msg(e.message === 'auth' ? 'Sesión expirada, ingresa de nuevo.' : e.message, true); });
  }

  /* Filtros de la tabla de aplicaciones: búsqueda libre (nombre, URL,
   * descripción, categoría) + filtro exacto por categoría. Todo client-side
   * sobre state.apps para respuesta instantánea. */
  function obtenerAppsFiltradas() {
    var q = (state.appsFiltro.q || '').trim().toLowerCase();
    var cat = state.appsFiltro.cat || '';
    return state.apps.filter(function (a) {
      if (cat && String(a.categoria) !== cat) return false;
      if (!q) return true;
      var hay = [a.nombre, a.url, a.descripcion, a.categoria]
        .map(function (v) { return String(v == null ? '' : v).toLowerCase(); })
        .join(' ');
      return hay.indexOf(q) !== -1;
    });
  }

  /* Reconstruye el <select> de categorías del filtro a partir de las apps
   * cargadas, preservando la selección si sigue existiendo. */
  function sincronizarFiltroCategorias() {
    var sel = $('filtro-apps-cat');
    if (!sel) return;
    var actual = state.appsFiltro.cat || '';
    var vistas = {};
    state.apps.forEach(function (a) {
      if (a.categoria) vistas[String(a.categoria)] = true;
    });
    var nombres = Object.keys(vistas).sort(function (x, y) {
      return String(x).localeCompare(String(y), 'es');
    });
    sel.innerHTML = '';
    var todas = document.createElement('option');
    todas.value = '';
    todas.textContent = 'Todas las categorías';
    sel.appendChild(todas);
    nombres.forEach(function (n) {
      var o = document.createElement('option');
      o.value = n;
      o.textContent = n;
      sel.appendChild(o);
    });
    if (actual && !vistas[actual]) {
      // La categoría filtrada ya no existe (rename/borrado): se suelta el filtro.
      state.appsFiltro.cat = '';
      actual = '';
    }
    sel.value = actual;
  }

  function pintarConteoApps(filtradas) {
    var count = $('apps-count');
    var btnLimpiar = $('btn-limpiar-filtros');
    var hayFiltro = !!((state.appsFiltro.q || '').trim() || state.appsFiltro.cat);
    if (count) {
      if (state.apps.length === 0) {
        count.textContent = '';
      } else if (hayFiltro) {
        count.textContent = filtradas.length + ' de ' + state.apps.length + ' app(s)';
      } else {
        count.textContent = state.apps.length + ' app(s)';
      }
    }
    if (btnLimpiar) btnLimpiar.hidden = !hayFiltro;
  }

  function limpiarFiltrosApps() {
    state.appsFiltro.q = '';
    state.appsFiltro.cat = '';
    var q = $('filtro-apps-q');
    var c = $('filtro-apps-cat');
    if (q) q.value = '';
    if (c) c.value = '';
    renderTable();
  }

  function renderTable() {
    tbody.innerHTML = '';
    var lista = obtenerAppsFiltradas();
    lista.forEach(function (a) {
      var tr = document.createElement('tr');
      var tdN = document.createElement('td'); tdN.textContent = a.nombre; tr.appendChild(tdN);
      var tdC = document.createElement('td');
      var pill = document.createElement('span');
      pill.className = 'cat'; pill.textContent = a.categoria;
      tdC.appendChild(pill); tr.appendChild(tdC);
      var tdU = document.createElement('td'); tdU.className = 'url';
      var link = document.createElement('a');
      link.href = a.url; link.target = '_blank'; link.rel = 'noopener'; link.textContent = a.url;
      tdU.appendChild(link); tr.appendChild(tdU);
      var tdD = document.createElement('td');
      if (a.destacado) { tdD.className = 'cell-star'; tdD.textContent = '★'; }
      tr.appendChild(tdD);
      var tdO = document.createElement('td'); tdO.textContent = esc(a.orden); tr.appendChild(tdO);
      var tdA = document.createElement('td'); tdA.className = 'actions';
      var bE = document.createElement('button');
      bE.type = 'button'; bE.className = 'btn btn-ghost btn-small'; bE.textContent = 'Editar';
      bE.addEventListener('click', function () { openForm(a); });
      var bD = document.createElement('button');
      bD.type = 'button'; bD.className = 'btn btn-danger btn-small'; bD.textContent = 'Borrar';
      bD.addEventListener('click', function () { delApp(a); });
      // Solo admin puede borrar (el backend lo refuerza con 403).
      if (!isAdmin()) bD.disabled = true;
      tdA.appendChild(bE); tdA.appendChild(document.createTextNode(' ')); tdA.appendChild(bD);
      tr.appendChild(tdA);
      tbody.appendChild(tr);
    });
    if (lista.length === 0) {
      var tr = document.createElement('tr');
      var td = document.createElement('td');
      td.colSpan = 6;
      td.textContent = state.apps.length === 0
        ? 'Sin aplicaciones en este portal.'
        : 'Sin resultados para los filtros aplicados. Ajusta la búsqueda o la categoría.';
      tr.appendChild(td); tbody.appendChild(tr);
    }
    pintarConteoApps(lista);
  }

  function openForm(a) {
    secForm.hidden = false;
    formTitulo.textContent = a ? 'Editar aplicación' : 'Nueva aplicación';
    $('f-rowid').value = a ? a.rowId : '';
    $('f-nombre').value = a ? a.nombre : '';
    $('f-url').value = a ? a.url : '';
    cargarDropdownCategorias(state.slug, a ? a.categoria : '');
    $('f-descripcion').value = a ? (a.descripcion || '') : '';
    $('f-destacado').checked = a ? !!a.destacado : false;
    $('f-orden').value = a ? a.orden : state.apps.length;
    secForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function delApp(a) {
    if (!window.confirm('¿Borrar "' + a.nombre + '" del portal /' + state.slug + '/ ?')) return;
    msg('');
    api('/apps/' + a.rowId, { method: 'DELETE' })
      .then(function () { msg('Aplicación borrada.'); return loadApps().then(function () { return actualizarDashboard(); }); })
      .catch(function (e) { msg(e.message === 'auth' ? 'Sesión expirada, ingresa de nuevo.' : e.message, true); });
  }

  /* ---------- CRUD de categorías (taxonomía global; escritura solo admin) ---------- */

  function loadCategories() {
    var url = '/categories';
    if (state.catPortal) url += '?portal=' + encodeURIComponent(state.catPortal);
    return api(url).then(function (data) {
      state.categories = data.categories || [];
      renderCats();
    });
  }

  function renderCats() {
    catsTbody.innerHTML = '';
    state.categories.forEach(function (c) {
      var tr = document.createElement('tr');
      var tdN = document.createElement('td'); tdN.textContent = c.nombre; tr.appendChild(tdN);
      var tdO = document.createElement('td'); tdO.textContent = esc(c.orden); tr.appendChild(tdO);
      var tdU = document.createElement('td'); tdU.textContent = c.enUso ? c.enUso + ' app(s)' : '—'; tr.appendChild(tdU);
      var tdA = document.createElement('td'); tdA.className = 'actions';
      var bE = document.createElement('button');
      bE.type = 'button'; bE.className = 'btn btn-ghost btn-small'; bE.textContent = 'Editar';
      bE.addEventListener('click', function () { openCatForm(c); });
      var bD = document.createElement('button');
      bD.type = 'button'; bD.className = 'btn btn-danger btn-small'; bD.textContent = 'Eliminar';
      bD.addEventListener('click', function () { delCat(c); });
      // Solo admin puede escribir (el backend lo refuerza con 403).
      if (!isAdmin()) { bE.disabled = true; bD.disabled = true; }
      tdA.appendChild(bE); tdA.appendChild(document.createTextNode(' ')); tdA.appendChild(bD);
      tr.appendChild(tdA);
      catsTbody.appendChild(tr);
    });
    if (state.categories.length === 0) {
      var tr = document.createElement('tr');
      var td = document.createElement('td');
      td.colSpan = 4;
      td.textContent = state.catPortal
        ? 'Sin categorías en /' + state.catPortal + '/. Crea la primera con “+ Nueva categoría”.'
        : 'Sin categorías. Crea la primera con “+ Nueva categoría”.';
      tr.appendChild(td); catsTbody.appendChild(tr);
    }
  }

  function openCatForm(c) {
    var portal = c ? c.portal_slug : state.catPortal;
    catFormTitulo.textContent = c ? 'Editar categoría' : 'Nueva categoría';
    $('c-rowid').value = c ? c.id : '';
    $('c-portal').value = portal || '';
    $('cat-portal-hint').textContent = portal
      ? 'Se guardará en el portal /' + portal + '/.' + (c ? ' (El portal no se puede cambiar; borra y recrea para moverla.)' : '')
      : 'Sin portal seleccionado.';
    $('c-nombre').value = c ? c.nombre : '';
    // Al crear, sugiere el siguiente orden disponible del portal (máx + 1).
    var sugerido = '';
    if (!c) {
      var max = 0, hay = false;
      state.categories.forEach(function (x) {
        if (Number.isInteger(x.orden) && x.orden >= max) { max = x.orden; hay = true; }
      });
      sugerido = hay ? max + 1 : 1;
    } else {
      sugerido = c.orden;
    }
    $('c-orden').value = sugerido;
    secCatForm.hidden = false;
    secCatForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* Espejo de la validación del backend (routes/categories.js). */
  function collectCatPayload() {
    var nombre = $('c-nombre').value.trim();
    if (nombre.length < 2) { $('c-nombre').focus(); throw new Error('El nombre requiere mínimo 2 caracteres.'); }
    if (nombre.length > 40) { $('c-nombre').focus(); throw new Error('El nombre admite máximo 40 caracteres.'); }
    var ordenRaw = $('c-orden').value.trim();
    var orden;
    if (ordenRaw !== '') {
      orden = Number(ordenRaw);
      if (!Number.isInteger(orden) || orden < 0) {
        $('c-orden').focus();
        throw new Error('El orden debe ser un número entero ≥ 0 (o vacío para ir al final).');
      }
    }
    return { nombre: nombre, orden: orden };
  }

  function delCat(c) {
    msg('');
    var go = function (reassignTo) {
      var opts = { method: 'DELETE' };
      if (reassignTo) opts.body = JSON.stringify({ reassign_to: reassignTo });
      api('/categories/' + c.id, opts)
        .then(function (data) {
          msg(data && data.reasignadas
            ? 'Categoría eliminada. ' + data.reasignadas + ' app(s) reasignada(s) a "' + reassignTo + '".'
            : 'Categoría eliminada.');
          return loadCategories().then(loadApps).then(function () {
            return cargarDropdownCategorias(state.catPortal || state.slug); // dropdown 100% actualizado
          }); // las apps pudieron cambiar de nombre de categoría
        })
        .catch(function (e) { msg(e.message === 'auth' ? 'Sesión expirada, ingresa de nuevo.' : e.message, true); });
    };
    if (c.enUso > 0) {
      var others = state.categories.filter(function (x) { return x.id !== c.id; });
      var sugerencia = others.length ? others[0].nombre : '';
      var dest = window.prompt(
        'La categoría "' + c.nombre + '" está en uso por ' + c.enUso + ' app(s).\n' +
        'Escribe la categoría destino para reasignarlas (debe existir):', sugerencia);
      if (dest === null) return; // cancelado
      dest = (dest || '').trim();
      if (!dest) { msg('Indica una categoría destino existente para reasignar las apps.', true); return; }
      if (dest.toLowerCase() === String(c.nombre).toLowerCase()) { msg('El destino no puede ser la misma categoría.', true); return; }
      go(dest);
    } else {
      if (!window.confirm('¿Eliminar la categoría "' + c.nombre + '"?')) return;
      go(null);
    }
  }

  // --- Eventos ---
  $('form-login').addEventListener('submit', function (e) {
    e.preventDefault();
    msg('');
    api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: $('login-user').value.trim(), password: $('login-pass').value })
    }).then(function (data) {
      state.user = data.user;
      $('login-pass').value = '';
      // Marca IT: la landing (/) no interceptará a este navegador.
      try { localStorage.setItem('goportal_is_admin', 'true'); } catch (_) {}
      paintSession();
      return loadPortals().then(loadApps).then(loadCategories).then(function () {
        return actualizarDashboard();
      });
    }).catch(function (err) {
      msg(err.message === 'auth' ? 'Credenciales inválidas.' : err.message, true);
    });
  });

  btnLogout.addEventListener('click', function () {
    api('/auth/logout', { method: 'POST' }).catch(function () {}).then(function () {
      state.user = null;
      // Limpia las claves de persistencia (NO los cachés offline goportal:<slug>).
      try {
        localStorage.removeItem('goportal_is_admin');
        localStorage.removeItem('goportal_assigned_portal');
      } catch (_) {}
      paintSession();
    });
  });

  selPortal.addEventListener('change', function () {
    state.slug = selPortal.value;
    secForm.hidden = true;
    secPortalForm.hidden = true;
    // Al cambiar de portal se reinician los filtros de apps.
    state.appsFiltro.q = '';
    state.appsFiltro.cat = '';
    if ($('filtro-apps-q')) $('filtro-apps-q').value = '';
    if ($('filtro-apps-cat')) $('filtro-apps-cat').value = '';
    // La pestaña de categorías sigue al portal por defecto.
    state.catPortal = selPortal.value;
    selCatPortal.value = selPortal.value;
    secCatForm.hidden = true;
    loadApps().then(loadCategories).catch(function (e) { msg(e.message, true); });
  });

  selCatPortal.addEventListener('change', function () {
    state.catPortal = selCatPortal.value || null;
    secCatForm.hidden = true;
    loadCategories().catch(function (e) { msg(e.message, true); });
  });

  $('btn-nuevo-portal').addEventListener('click', function () { msg(''); openPortalForm('create'); });

  $('tab-enlaces').addEventListener('click', function () { activarTab('pane-enlaces'); });
  $('tab-categorias').addEventListener('click', function () { msg(''); activarTab('pane-categorias'); });
  $('tab-preview').addEventListener('click', function () { msg(''); activarTab('pane-preview'); });
  $('btn-refresh-dash').addEventListener('click', function () {
    actualizarDashboard().catch(function (e) { msg(e.message, true); });
  });
  selPreview.addEventListener('change', function () {
    state.previewSlug = selPreview.value || null;
    cargarPreview().catch(function (e) { msg(e.message, true); });
  });
  $('btn-editar-portal').addEventListener('click', function () { msg(''); openPortalForm('edit'); });
  $('btn-zona-borrar').addEventListener('click', function () { abrirModalBorrar(); });
  $('modal-borrar-cancelar').addEventListener('click', function () { cerrarModalBorrar(); });
  $('modal-borrar').addEventListener('click', function (e) {
    if (e.target === $('modal-borrar')) cerrarModalBorrar(); // clic fuera del diálogo
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !$('modal-borrar').hidden) cerrarModalBorrar();
  });
  $('modal-borrar-input').addEventListener('input', function (e) {
    // Solo el texto exacto "ELIMINAR" habilita la confirmación roja.
    $('modal-borrar-confirmar').disabled = e.target.value !== 'ELIMINAR';
  });
  $('modal-borrar-confirmar').addEventListener('click', function () {
    if ($('modal-borrar-input').value !== 'ELIMINAR') return;
    delPortal();
  });
  $('btn-cancelar-portal').addEventListener('click', function () { secPortalForm.hidden = true; });
  $('p-slug').addEventListener('input', function (e) {
    $('p-slug-preview').textContent = (e.target.value.trim().toLowerCase() || 'nuevo');
  });

  $('form-portal').addEventListener('submit', function (e) {
    e.preventDefault();
    msg('');
    var collected;
    try {
      collected = collectPortalPayload();
    } catch (err) { msg(err.message, true); return; }
    var req = collected.original
      ? api('/portals/' + encodeURIComponent(collected.original), { method: 'PUT', body: JSON.stringify(collected.payload) })
      : api('/portals', { method: 'POST', body: JSON.stringify(collected.payload) });
    req.then(function (data) {
      state.slug = data.portal.slug;
      secPortalForm.hidden = true;
      msg(collected.original ? 'Portal actualizado.' : 'Portal /' + data.portal.slug + '/ creado. Ya puedes abrirlo y agregarle apps.');
      return loadPortals().then(loadApps).then(function () { return actualizarDashboard(); });
    }).catch(function (err) {
      msg(err.message === 'auth' ? 'Sesión expirada, ingresa de nuevo.' : err.message, true);
    });
  });

  $('btn-nueva').addEventListener('click', function () { openForm(null); });
  $('btn-cancelar').addEventListener('click', function () { secForm.hidden = true; });

  // Filtros de aplicaciones: búsqueda instantánea + categoría.
  if ($('filtro-apps-q')) {
    $('filtro-apps-q').addEventListener('input', function (e) {
      state.appsFiltro.q = e.target.value || '';
      renderTable();
    });
  }
  if ($('filtro-apps-cat')) {
    $('filtro-apps-cat').addEventListener('change', function (e) {
      state.appsFiltro.cat = e.target.value || '';
      renderTable();
    });
  }
  if ($('btn-limpiar-filtros')) {
    $('btn-limpiar-filtros').addEventListener('click', function () { limpiarFiltrosApps(); });
  }

  $('btn-nueva-cat').addEventListener('click', function () { msg(''); openCatForm(null); });
  $('btn-cancelar-cat').addEventListener('click', function () { secCatForm.hidden = true; });

  $('form-cat').addEventListener('submit', function (e) {
    e.preventDefault();
    msg('');
    var rowId = $('c-rowid').value;
    var payload;
    try {
      payload = collectCatPayload();
    } catch (err) { msg(err.message, true); return; }
    var body = rowId ? payload : { nombre: payload.nombre };
    if (!rowId && payload.orden !== undefined) body.orden = payload.orden;
    if (!rowId) {
      body.portal_slug = $('c-portal').value.trim();
      if (!body.portal_slug) { msg('Selecciona un portal para la categoría.', true); return; }
    }
    var req = rowId
      ? api('/categories/' + rowId, { method: 'PUT', body: JSON.stringify(payload) })
      : api('/categories', { method: 'POST', body: JSON.stringify(body) });
    req.then(function () {
      secCatForm.hidden = true;
      msg('Categoría guardada.');
      return loadCategories().then(loadApps).then(function () {
        return cargarDropdownCategorias(state.catPortal || state.slug); // el rename pudo cambiar apps
      });
    }).catch(function (err) {
      msg(err.message === 'auth' ? 'Sesión expirada, ingresa de nuevo.' : err.message, true);
    });
  });

  /* Valida y empaqueta los 6 campos editables de la tarjeta. Espejo de
   * validateApp() del backend para fallar rápido con mensajes claros.
   * Hace foco en el campo inválido antes de lanzar el Error. */
  function collectAppPayload() {
    var nombre = $('f-nombre').value.trim();
    if (nombre.length < 2) { $('f-nombre').focus(); throw new Error('El nombre requiere mínimo 2 caracteres.'); }
    var url = $('f-url').value.trim();
    if (!URL_RE.test(url)) {
      $('f-url').focus();
      throw new Error('La URL debe iniciar con http:// o https:// e incluir un dominio (ej. https://intranet/).');
    }
    var categoria = $('app-categoria').value.trim();
    if (categoria.length < 2) { $('app-categoria').focus(); throw new Error('Selecciona una categoría de la lista.'); }
    var ordenRaw = $('f-orden').value.trim();
    var orden;
    if (ordenRaw !== '') {
      orden = Number(ordenRaw);
      if (!Number.isInteger(orden) || orden < 0) {
        $('f-orden').focus();
        throw new Error('El orden debe ser un número entero ≥ 0 (o vacío para automático).');
      }
    }
    return {
      nombre: nombre,
      url: url,
      categoria: categoria,
      descripcion: $('f-descripcion').value.trim(),
      destacado: $('f-destacado').checked,
      orden: orden
    };
  }

  $('form-app').addEventListener('submit', function (e) {
    e.preventDefault();
    msg('');
    var rowId = $('f-rowid').value;
    var payload;
    try {
      payload = collectAppPayload();
    } catch (err) { msg(err.message, true); return; }
    var req = rowId
      ? api('/apps/' + rowId, { method: 'PUT', body: JSON.stringify(payload) })
      : api('/portals/' + encodeURIComponent(state.slug) + '/apps', { method: 'POST', body: JSON.stringify(payload) });
    req.then(function () {
      secForm.hidden = true;
      msg('Guardado correctamente.');
      return loadApps().then(loadCategories).then(function () {
        if (!$('pane-preview').hidden) return cargarPreview(); // preview en vivo
      });
    }).catch(function (err) {
      msg(err.message === 'auth' ? 'Sesión expirada, ingresa de nuevo.' : err.message, true);
    });
  });

  // --- Arranque: ¿hay sesión? ---
  api('/auth/me').then(function (data) {
    state.user = data.user;
  }).catch(function () { state.user = null; })
    .then(function () {
      paintSession();
      if (state.user) return loadPortals().then(loadApps).then(loadCategories).then(function () {
        return actualizarDashboard();
      });
    }).catch(function (e) { msg(e.message, true); });
})();
