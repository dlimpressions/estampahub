/* ============================================================
   parches-nav.js
   - Si entran a index.html directo en escritorio -> redirige a inicio.html
   - Si entran desde inicio.html o con ?editor=1 -> permite editor
   - Si es celular -> redirige automáticamente a mobile.html
   - Dentro de iframe (mobile.html) NO redirige (evita bucle)
   Cargar en <head> de index.html y de inicio.html
   ============================================================ */
(function () {
  'use strict';

  var ua = navigator.userAgent || '';
  var isMobile = /Mobi|Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua)
    || (window.innerWidth <= 820 && (('ontouchstart' in window) || navigator.maxTouchPoints > 0));

  var isTop = (window.self === window.top);
  var path = (location.pathname || '').toLowerCase();
  var isIndexPage = /(^|\/)index\.html?$/.test(path) || path.endsWith('/');
  var isInicioPage = /inicio\.html?$/.test(path);
  var isMobileFile = /mobile\.html?$/.test(path);

  // ── 1) index.html en primer nivel ──
  if (isTop && isIndexPage && !isMobileFile) {
    if (isMobile) {
      location.replace('mobile.html' + (location.search || ''));
      return;
    }
    var hasForce = /[?&](editor|edit|force)=1/i.test(location.search) || /editor/i.test(location.hash);
    var fromInicio = /inicio\.html/i.test(document.referrer || '');
    try {
      if (!fromInicio && sessionStorage.getItem('eh_enter_editor') === '1') fromInicio = true;
    } catch (e) {}
    if (!hasForce && !fromInicio) {
      location.replace('inicio.html');
      return;
    }
    try { sessionStorage.setItem('eh_enter_editor', '1'); } catch (e) {}
  }

  // ── 2) inicio.html: interceptar enlaces al editor ──
  if (isTop && isInicioPage) {
    document.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!a) return;
      var href = a.getAttribute('href') || '';
      if (/index\.html?/i.test(href)) {
        try { sessionStorage.setItem('eh_enter_editor', '1'); } catch (err) {}
        if (isMobile) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          location.href = href.replace(/index\.html?/i, 'mobile.html');
        }
      }
    }, true);

    if (isMobile && window.open) {
      var origOpen = window.open.bind(window);
      window.open = function (url) {
        if (typeof url === 'string' && /index\.html?/i.test(url)) {
          url = url.replace(/index\.html?/i, 'mobile.html');
        }
        return origOpen(url, arguments[1], arguments[2]);
      };
    }
  }
})();
