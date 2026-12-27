/* ============================================================
   parches-style.js v5
   - Galería desktop: imagen completa (contain)
   - Galería mobile: celdas cuadradas reales + scroll interno
   - Mobile: legibilidad de botones + botón "Recortar lienzo al contenido"
   - Desktop: barra de carga global + overlay spinner para galería/acciones
   ============================================================ */
(function () {
  'use strict';

  var isMobilePage   = !!document.getElementById('editor-iframe');
  var isDesktopEditor = !isMobilePage && !!document.getElementById('canvas');

  /* ===== 1) Reescribir fit=cover -> fit=inside en wsrv.nl ===== */
  (function patchWsrvSrc() {
    if (window.__ehWsrvFitPatched) return;
    window.__ehWsrvFitPatched = true;
    var desc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
    if (!desc || !desc.set) return;
    Object.defineProperty(HTMLImageElement.prototype, 'src', {
      configurable: true,
      enumerable: desc.enumerable,
      get: desc.get,
      set: function (value) {
        try {
          if (typeof value === 'string' && /wsrv\.nl/i.test(value) && /fit=cover/i.test(value)) {
            value = value.replace(/fit=cover/gi, 'fit=inside');
          }
        } catch (e) {}
        return desc.set.call(this, value);
      }
    });
  })();

  /* ===== 2) Estilos ===== */
  function injectStyles() {
    if (document.getElementById('__ehStyleV8')) return;
    var st = document.createElement('style');
    st.id = '__ehStyleV8';
    st.textContent = [
      /* ===== Galería DESKTOP: imagen completa ===== */
      '#imgbb-designs-grid .gal-item img{',
      '  object-fit: contain !important;',
      '  object-position: center !important;',
      '  background: transparent !important;',
      '}',
      '#imgbb-designs-grid .gal-item > div{',
      '  background: #0f172a !important;',
      '}',
      '#imgbb-designs-grid .gal-item small{',
      '  color: #9ab0cf !important;',
      '}',

      /* ===== Galería MOBILE: layout + scroll correcto ===== */
      '#gal-modal .galcard{',
      '  height: 90dvh !important;',
      '  max-height: 90dvh !important;',
      '  min-height: 0 !important;',
      '  display: flex !important;',
      '  flex-direction: column !important;',
      '  overflow: hidden !important;',
      '}',
      '#gal-grid{',
      '  flex: 1 1 0% !important;',
      '  min-height: 0 !important;',
      '  overflow-y: auto !important;',
      '  -webkit-overflow-scrolling: touch !important;',
      '  overscroll-behavior: contain !important;',
      '  grid-template-columns: repeat(auto-fill, minmax(105px, 1fr)) !important;',
      '  gap: 8px !important;',
      '  padding: 10px 12px !important;',
      '  align-content: start !important;',
      '  display: grid !important;',
      '}',
      '#gal-grid .gi{',
      '  position: relative !important;',
      '  display: block !important;',
      '  width: 100% !important;',
      '  height: auto !important;',
      '  aspect-ratio: auto !important;',
      '  overflow: hidden !important;',
      '  background: #0f172a !important;',
      '  border-radius: 16px !important;',
      '  box-sizing: border-box !important;',
      '  padding: 0 !important;',
      '}',
      '#gal-grid .gi::before{',
      '  content: "";',
      '  display: block;',
      '  padding-top: 100%;',
      '}',
      '#gal-grid .gi img{',
      '  position: absolute !important;',
      '  top: 4px !important;',
      '  left: 4px !important;',
      '  width: calc(100% - 8px) !important;',
      '  height: calc(100% - 26px) !important;',
      '  object-fit: contain !important;',
      '  object-position: center !important;',
      '  display: block !important;',
      '  background: transparent !important;',
      '  transition: opacity 0.2s !important;',
      '}',
      '#gal-grid .gi-name{',
      '  position: absolute !important;',
      '  left: 0 !important;',
      '  right: 0 !important;',
      '  bottom: 0 !important;',
      '  height: 22px !important;',
      '  line-height: 22px !important;',
      '  padding: 0 6px !important;',
      '  font-size: 0.62rem !important;',
      '  text-align: center !important;',
      '  background: rgba(15,23,42,0.95) !important;',
      '  color: #cbd5e1 !important;',
      '  overflow: hidden !important;',
      '  text-overflow: ellipsis !important;',
      '  white-space: nowrap !important;',
      '}',
      '#gal-grid .gi-chk{',
      '  position: absolute !important;',
      '  top: 6px !important;',
      '  right: 6px !important;',
      '  z-index: 2 !important;',
      '}',

      /* ===== Mobile: legibilidad de botones ===== */
      '.pill{',
      '  font-size: 0.82rem !important;',
      '  font-weight: 700 !important;',
      '  color: #eaf4ff !important;',
      '  text-shadow: 0 1px 2px rgba(0,0,0,0.55) !important;',
      '  white-space: nowrap !important;',
      '  overflow: hidden !important;',
      '  text-overflow: ellipsis !important;',
      '  min-width: 95px !important;',
      '  padding: 11px 8px !important;',
      '  letter-spacing: 0.2px !important;',
      '}',
      '.pill.red{ color: #ff6088 !important; }',
      '.pill.grn{ color: #001018 !important; text-shadow: none !important; }',
      '.pill.prp{ color: #d9b3ff !important; }',
      '.pill.amb{ color: #ffd166 !important; }',
      '.pill.acc{ color: #00e5ff !important; }',
      '.ntab .nl{ font-size: 0.62rem !important; color: #b4c6dd !important; }',
      '.ntab.active .nl{ color: #00d4ff !important; }',

      /* ===== Mobile: botones de galería ===== */
      '.galx, #gal-imgbtn, #gal-load-sel, #gal-clear-sel, #gal-pag button{',
      '  font-size: 0.85rem !important;',
      '  font-weight: 700 !important;',
      '  padding: 8px 14px !important;',
      '  min-height: 36px !important;',
      '}',
      '.galx{ color: #ff7a9c !important; border-color: rgba(255,51,102,0.5) !important; }',
      '#gal-imgbtn{ color: #d9b3ff !important; border-color: rgba(168,85,247,0.55) !important; }',
      '#gal-load-sel{ background: #00d4ff !important; color: #001018 !important; }',
      '#gal-clear-sel{ color: #ff7a9c !important; border-color: rgba(255,51,102,0.5) !important; }',
      '.ni{ font-size: 0.9rem !important; padding: 12px 13px !important; }',
      '.slbl{ font-size: 0.62rem !important; color: #b4c6dd !important; }',

      /* ===== Desktop: barra global + overlay loader ===== */
      '#eh-loader-bar{',
      '  position: fixed; top: 0; left: 0; right: 0; height: 3px;',
      '  background: rgba(14,165,233,0.12); z-index: 99999; display: none;',
      '}',
      '#eh-loader-bar-fill{',
      '  height: 100%; width: 0%;',
      '  background: linear-gradient(90deg, transparent 0%, #0ea5e9 45%, #6366f1 55%, transparent 100%);',
      '  background-size: 200% 100%;',
      '  box-shadow: 0 0 8px rgba(14,165,233,0.7);',
      '  transition: width 0.25s ease;',
      '}',
      '#eh-loader-bar-fill.eh-indet{',
      '  width: 100% !important;',
      '  animation: ehslide 1.1s linear infinite;',
      '}',
      '@keyframes ehslide{',
      '  0%{background-position: 200% 0;}',
      '  100%{background-position: -200% 0;}',
      '}',
      '#eh-loader-overlay{',
      '  position: fixed; inset: 0; z-index: 100000;',
      '  background: rgba(2,4,10,0.72); backdrop-filter: blur(6px);',
      '  display: none; align-items: center; justify-content: center; flex-direction: column; gap: 14px;',
      '}',
      '#eh-loader-overlay.visible{ display: flex; }',
      '.eh-loader-spinner{',
      '  width: 48px; height: 48px;',
      '  border: 4px solid rgba(0,212,255,0.18);',
      '  border-top-color: #00d4ff;',
      '  border-radius: 50%;',
      '  animation: ehspin 0.8s linear infinite;',
      '}',
      '@keyframes ehspin{ to{ transform: rotate(1turn); } }',
      '.eh-loader-text{',
      '  font-family: "DM Mono", monospace;',
      '  font-size: 0.88rem;',
      '  color: #cfe8ff;',
      '  text-align: center;',
      '  padding: 0 18px;',
      '}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ===== 3) Botón "Recortar lienzo al contenido" en mobile ===== */
  function injectMobileCanvasCropButton() {
    if (!isMobilePage) return;
    if (document.getElementById('p-autocrop-canvas')) return;
    var shCanvas = document.getElementById('sh-canvas');
    if (!shCanvas) return;

    var btn = document.createElement('button');
    btn.className = 'pill amb';
    btn.id = 'p-autocrop-canvas';
    btn.style.cssText = 'width:100%;margin-bottom:8px;';
    btn.textContent = '✂️ Recortar lienzo al contenido';

    btn.addEventListener('click', function () {
      try {
        var iframe = document.getElementById('editor-iframe');
        var ew = iframe && iframe.contentWindow;
        if (!ew) { alert('Editor no disponible'); return; }
        if (typeof ew.autoCropCanvasToContent === 'function') {
          ew.autoCropCanvasToContent(0.8);
          try { ew.showMessage && ew.showMessage('✂️ Lienzo recortado al contenido', 'success', 1800); } catch (e) {}
        } else if (ew.document) {
          var tb = ew.document.getElementById('tb-auto-crop-canvas');
          if (tb) tb.click();
        }
        setTimeout(function () {
          try {
            var mc = document.getElementById('mc');
            var cvh = document.getElementById('cv-h');
            if (mc && cvh && mc.height) {
              var cm = Math.round((mc.height / 10) * 10) / 10;
              cvh.value = cm;
            }
          } catch (e) {}
        }, 400);
      } catch (e) {
        try {
          var iframe2 = document.getElementById('editor-iframe');
          var ew2 = iframe2 && iframe2.contentWindow;
          ew2 && ew2.showMessage && ew2.showMessage('Error: ' + e.message, 'error', 2000);
        } catch (err) {}
      }
    });

    var packBtn = document.getElementById('p-pack');
    if (packBtn && packBtn.parentNode) packBtn.parentNode.insertBefore(btn, packBtn);
    else {
      var body = shCanvas.querySelector('.sh-body');
      if (body) body.appendChild(btn);
    }
  }

  /* ===== 4) Desktop: loader global + wrappers ===== */
  function initDesktopLoader() {
    if (!isDesktopEditor) return;
    if (window.__ehDesktopLoaderInit) return;
    window.__ehDesktopLoaderInit = true;

    // DOM
    if (!document.getElementById('eh-loader-bar')) {
      var bar = document.createElement('div');
      bar.id = 'eh-loader-bar';
      bar.innerHTML = '<div id="eh-loader-bar-fill"></div>';
      document.body.appendChild(bar);
    }
    if (!document.getElementById('eh-loader-overlay')) {
      var ov = document.createElement('div');
      ov.id = 'eh-loader-overlay';
      ov.innerHTML =
        '<div class="eh-loader-spinner"></div>' +
        '<div class="eh-loader-text" id="eh-loader-text">Cargando...</div>';
      document.body.appendChild(ov);
    }

    var barEl  = document.getElementById('eh-loader-bar');
    var fillEl = document.getElementById('eh-loader-bar-fill');
    var ovEl   = document.getElementById('eh-loader-overlay');
    var txtEl  = document.getElementById('eh-loader-text');

    var barHideTimer = null;

    var EHLoader = {
      barShow: function (indeterminate) {
        clearTimeout(barHideTimer);
        barEl.style.display = 'block';
        fillEl.classList.remove('eh-indet');
        fillEl.style.width = '0%';
        if (indeterminate) {
          fillEl.classList.add('eh-indet');
        }
      },
      barProgress: function (p) {
        clearTimeout(barHideTimer);
        fillEl.classList.remove('eh-indet');
        fillEl.style.width = Math.max(0, Math.min(100, p)) + '%';
      },
      barHide: function () {
        fillEl.classList.remove('eh-indet');
        fillEl.style.width = '100%';
        barHideTimer = setTimeout(function () {
          barEl.style.display = 'none';
          fillEl.style.width = '0%';
        }, 320);
      },
      overlayShow: function (text) {
        txtEl.textContent = text || 'Cargando...';
        ovEl.classList.add('visible');
      },
      overlayHide: function () {
        ovEl.classList.remove('visible');
      }
    };
    window.EHLoader = EHLoader;

    // Wrap fetch: barra superior tras la primera interacción del usuario
    if (window.fetch && !window.__ehFetchLoaderWrapped) {
      window.__ehFetchLoaderWrapped = true;
      var interacted = false;
      ['click', 'touchstart', 'keydown'].forEach(function (ev) {
        window.addEventListener(ev, function () { interacted = true; }, { capture: true, once: true });
      });
      var origFetch = window.fetch.bind(window);
      var activeFetch = 0;
      window.fetch = function () {
        activeFetch++;
        if (interacted && activeFetch === 1) EHLoader.barShow(true);
        return origFetch.apply(this, arguments).finally(function () {
          activeFetch = Math.max(0, activeFetch - 1);
          if (activeFetch === 0) EHLoader.barHide();
        });
      };
    }

    // Rebind del botón "Cargar al canvas" después de cada updateMultiBar
    function bindLoadButton() {
      var btn = document.getElementById('gal-load-sel');
      if (!btn) return;
      btn.onclick = function (e) {
        e.preventDefault();
        if (window.loadSelected) window.loadSelected();
      };
    }
    var triesRebind = 0;
    var rebindIv = setInterval(function () {
      bindLoadButton();
      if (++triesRebind > 100) clearInterval(rebindIv);
    }, 300);

    // Wrap updateMultiBar si existe para re-bind inmediato
    function wrapUpdateMultiBar() {
      if (typeof window.updateMultiBar === 'function' && !window.__ehUpdateMultiBarWrapped) {
        var orig = window.updateMultiBar;
        window.updateMultiBar = function () {
          orig.apply(this, arguments);
          bindLoadButton();
        };
        window.__ehUpdateMultiBarWrapped = true;
        return true;
      }
      return false;
    }

    // Wrap loadSelected
    function wrapLoadSelected() {
      if (typeof window.loadSelected !== 'function' || window.__ehLoadSelectedWrapped) return false;
      var origLoad = window.loadSelected;
      window.loadSelected = async function () {
        if (window.__ehLoadingSelected) return;
        var btn = document.getElementById('gal-load-sel');
        if (!btn || btn.style.display === 'none') {
          return origLoad.apply(this, arguments);
        }
        window.__ehLoadingSelected = true;
        var origText = btn.innerHTML;
        btn.disabled = true;
        btn.style.opacity = '0.65';
        btn.innerHTML = '⏳ Cargando...';
        EHLoader.overlayShow('Cargando diseños al lienzo...');
        EHLoader.barShow(true);
        try {
          await origLoad.apply(this, arguments);
        } finally {
          EHLoader.overlayHide();
          EHLoader.barHide();
          btn.disabled = false;
          btn.style.opacity = '';
          btn.innerHTML = origText || '⬆️ Cargar al canvas';
          window.__ehLoadingSelected = false;
          try { if (typeof window.updateMultiBar === 'function') window.updateMultiBar(); } catch (e) {}
        }
      };
      window.__ehLoadSelectedWrapped = true;
      return true;
    }

    // Wrap loadOne (doble clic en un diseño)
    function wrapLoadOne() {
      if (typeof window.loadOne !== 'function' || window.__ehLoadOneWrapped) return false;
      var origLoadOne = window.loadOne;
      window.loadOne = function (url) {
        if (window.__ehLoadingOne) return;
        window.__ehLoadingOne = true;
        EHLoader.overlayShow('Cargando diseño al lienzo...');
        EHLoader.barShow(true);
        var overlayEl = document.getElementById('imgbb-gallery-overlay');
        var finished = false;
        var obs = null;
        function finish() {
          if (finished) return;
          finished = true;
          window.__ehLoadingOne = false;
          EHLoader.overlayHide();
          EHLoader.barHide();
          if (obs) obs.disconnect();
        }
        if (overlayEl && window.MutationObserver) {
          obs = new MutationObserver(function () {
            if (!overlayEl.style.display || overlayEl.style.display === 'none') finish();
          });
          obs.observe(overlayEl, { attributes: true, attributeFilter: ['style'] });
        }
        setTimeout(finish, 6000);
        try {
          return origLoadOne.apply(this, arguments);
        } catch (e) {
          finish();
        }
      };
      window.__ehLoadOneWrapped = true;
      return true;
    }

    // Barra al abrir galería si aún no hay datos cargados
    document.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('#open-imgbb-gallery, #tb-imgbb-btn') : null;
      if (!btn) return;
      var empty = false;
      try { empty = (typeof allDesigns !== 'undefined') && allDesigns.length === 0; } catch (err) {}
      if (!empty) return;
      EHLoader.barShow(true);
      var tries = 0;
      var iv = setInterval(function () {
        tries++;
        var loaded = false;
        try { loaded = (typeof allDesigns !== 'undefined') && allDesigns.length > 0; } catch (err) {}
        if (loaded || tries > 150) {
          clearInterval(iv);
          EHLoader.barHide();
        }
      }, 200);
    }, true);

    // Reintentar wraps hasta que gallery.js esté listo
    var tries = 0;
    var wrapIv = setInterval(function () {
      var ok1 = wrapUpdateMultiBar();
      var ok2 = wrapLoadSelected();
      var ok3 = wrapLoadOne();
      bindLoadButton();
      if ((ok1 && ok2 && ok3) || ++tries > 100) clearInterval(wrapIv);
    }, 200);
  }

  function run() {
    injectStyles();
    if (isMobilePage) {
      injectMobileCanvasCropButton();
      var tries = 0;
      var iv = setInterval(function () {
        if (document.getElementById('p-autocrop-canvas')) { clearInterval(iv); return; }
        if (++tries > 30) { clearInterval(iv); return; }
        injectMobileCanvasCropButton();
      }, 200);
    }
    if (isDesktopEditor) {
      initDesktopLoader();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();

  try { window.__EH_STYLE_V8 = true; } catch (e) {}
})();
