/* GoPortal — Theme light/dark (vanilla) */
(function (global) {
  'use strict';
  var KEY = 'goportal_theme';
  var LOGO_DARK = '/shared/assets/logo.svg';
  var LOGO_WHITE = '/shared/assets/logo.svg';

  function preferido() {
    try {
      var guardado = localStorage.getItem(KEY);
      if (guardado === 'dark' || guardado === 'light') return guardado;
    } catch (_) {}
    try { if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark'; } catch (_) {}
    return 'light';
  }

  function pintarBotones() {
    var oscuro = document.documentElement.getAttribute('data-theme') === 'dark';
    var botones = document.querySelectorAll('[data-theme-toggle]');
    for (var i = 0; i < botones.length; i++) {
      botones[i].setAttribute('aria-label', oscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
      botones[i].setAttribute('aria-pressed', oscuro ? 'true' : 'false');
    }
  }

  function aplicar(tema) {
    var oscuro = tema === 'dark';
    if (oscuro) document.documentElement.setAttribute('data-theme', 'dark');
    else document.documentElement.removeAttribute('data-theme');
    pintarBotones();
  }

  function guardar(tema) { try { localStorage.setItem(KEY, tema); } catch (_) {} }
  function actual() { return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }
  function alternar() {
    var siguiente = actual() === 'dark' ? 'light' : 'dark';
    guardar(siguiente); aplicar(siguiente); return siguiente;
  }
  function cablear() {
    var botones = document.querySelectorAll('[data-theme-toggle]');
    for (var i = 0; i < botones.length; i++) botones[i].addEventListener('click', alternar);
    pintarBotones();
  }
  function initTheme() { aplicar(preferido()); cablear(); }

  global.GoPortalTheme = {
    init: initTheme, get: actual,
    set: function (tema) { tema = tema === 'dark' ? 'dark' : 'light'; guardar(tema); aplicar(tema); },
    toggle: alternar
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initTheme);
  else initTheme();
})(window);
