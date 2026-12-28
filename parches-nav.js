/* ============================================================
   parches-nav.js v2
   - Si entran a index.html (o a /) desde escritorio sin venir de
     inicio.html -> redirige a inicio.html
   - Si es móvil -> redirige a mobile.html
   - En inicio.html: intercepta clicks a index.html para marcar
     el flag "vengo de inicio" y así permitir la entrada
   - Excepciones: ?editor=1, ?edit=1, ?force=1, ?stay=1
   - Diagnóstico: logs con prefijo [parches-nav]
   ============================================================ */
(function () {
  'use strict';

  var ua = navigator.userAgent || '';
  var isMobile = /Mobi|Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);

  var isTop = (window.self === window.top);
  if (!isTop) {
    console.log('[parches-nav] en iframe, no redirige');
    return;
  }

  var path   = (location.pathname || '').toLowerCase();
  var search = location.search || '';
  var hash   = location.hash || '';

  var isIndex      = /(^|\/)index\.html?$/.test(path) || path === '/' || path === '';
  var isInicio     = /inicio\.html?$/.test(path);
  var isMobileFile = /mobile\.html?$/.test(path);

  // ?reset=1 → borra flag y deja seguir
  if (/[?&]reset=1/i.test(search)) {
    try { sessionStorage.removeItem('eh_enter_editor'); } catch (e) {}
    console.log('[parches-nav] flag reseteado por ?reset=1');
  }

  console.log(
    '[parches-nav] path=' + path +
    ' search=' + search +
    ' isIndex=' + isIndex +
    ' isInicio=' + isInicio +
    ' isMobile=' + isMobile +
    ' ref=' + (document.referrer || '—')
  );

  /* ── 1) Móvil: index → mobile.html ── */
  if (isMobile && isIndex && !isMobileFile) {
    console.log('[parches-nav] → mobile.html');
    location.replace('mobile.html' + search);
    return;
  }

  /* ── 2) Escritorio: index → inicio.html ── */
  if (isIndex) {
    var allowEditor = /[?&](editor|edit|force|stay)=1/i.test(search)
                   || /(editor|edit|stay)/i.test(hash);
    var refInicio   = /inicio\.html/i.test(document.referrer || '');

    var flag = false;
    try {
      flag = sessionStorage.getItem('eh_enter_editor') === '1';
    } catch (e) {}

    console.log(
      '[parches-nav] allowEditor=' + allowEditor +
      ' refInicio=' + refInicio +
      ' flag=' + flag
    );

    if (!allowEditor && !refInicio && !flag) {
      console.log('[parches-nav] → inicio.html');
      location.replace('inicio.html');
      return;
    }

    // Si llegamos aquí: entramos legítimamente al editor.
    // Limpiamos el flag para que si el usuario vuelve a inicio y luego
    // tipea index.html sin venir del link, redirija correctamente.
    try { sessionStorage.removeItem('eh_enter_editor'); } catch (e) {}
    console.log('[parches-nav] editor permitido, flag limpiado');
  }

  /* ── 3) inicio.html: interceptar clicks a index.html ── */
  if (isInicio) {
    // Al cargar inicio.html limpiamos el flag:
    // así un acceso directo a index.html (tipeo, bookmark) redirige de nuevo.
    try { sessionStorage.removeItem('eh_enter_editor'); } catch (e) {}

    document.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!a) return;
      var href = a.getAttribute('href') || '';
      if (!/index\.html?/i.test(href)) return;

      // Seteamos flag para permitir la entrada al editor
      try { sessionStorage.setItem('eh_enter_editor', '1'); } catch (err) {}

      if (isMobile) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        location.href = href.replace(/index\.html?/i, 'mobile.html');
      }
      // En escritorio dejamos que el navegador navegue normal
    }, true);

    // window.open('index.html') → manejar igual
    if (window.open) {
      var origOpen = window.open;
      window.open = function (url, name, features) {
        if (typeof url === 'string' && /index\.html?/i.test(url)) {
          try { sessionStorage.setItem('eh_enter_editor', '1'); } catch (err) {}
          if (isMobile) {
            url = url.replace(/index\.html?/i, 'mobile.html');
          }
        }
        return origOpen.call(window, url, name, features);
      };
    }

    console.log('[parches-nav] inicio.html cargado, listener de clicks activo');
  }
})();
