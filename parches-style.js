/* ============================================================
   parches-style.js v4
   - Normaliza URLs wsrv.nl: fit=cover -> fit=inside (no recorta)
   - Galería mobile y desktop: celdas cuadradas + imagen completa (contain)
   - Legibilidad de botones en mobile
   - Botón "Recortar lienzo al contenido" en mobile
   ============================================================ */
(function () {
  'use strict';
  var isMobilePage = !!document.getElementById('editor-iframe');

  /* ===== 1) Hook para reescribir fit=cover -> fit=inside en wsrv.nl ===== */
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

  function injectStyles() {
    if (document.getElementById('__ehStyleV7')) return;
    var st = document.createElement('style');
    st.id = '__ehStyleV7';
    st.textContent = [
      /* ===== Galería DESKTOP: tarjeta cuadrada, imagen completa ===== */
      '#imgbb-designs-grid{',
      '  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)) !important;',
      '  gap: 10px !important;',
      '  padding: 8px !important;',
      '  align-items: start !important;',
      '}',
      '#imgbb-designs-grid .gal-item{',
      '  aspect-ratio: 1 / 1 !important;',
      '  height: auto !important;',
      '  display: flex !important;',
      '  flex-direction: column !important;',
      '  padding: 4px !important;',
      '  box-sizing: border-box !important;',
      '  overflow: hidden !important;',
      '  min-width: 0 !important;',
      '}',
      '#imgbb-designs-grid .gal-item > div{',
      '  flex: 1 1 auto !important;',
      '  min-height: 0 !important;',
      '  width: 100% !important;',
      '  height: auto !important;',
      '  aspect-ratio: auto !important;',
      '  background: #0f172a !important;',
      '  border-radius: 8px !important;',
      '  overflow: hidden !important;',
      '  position: relative !important;',
      '  display: flex !important;',
      '  align-items: center !important;',
      '  justify-content: center !important;',
      '}',
      '#imgbb-designs-grid .gal-item img{',
      '  width: 100% !important;',
      '  height: 100% !important;',
      '  object-fit: contain !important;',
      '  object-position: center !important;',
      '  display: block !important;',
      '  opacity: 1 !important;',
      '  background: transparent !important;',
      '}',
      '#imgbb-designs-grid .gal-item small{',
      '  flex: 0 0 auto !important;',
      '  margin-top: 3px !important;',
      '  font-size: 0.66rem !important;',
      '  text-align: center !important;',
      '  overflow: hidden !important;',
      '  text-overflow: ellipsis !important;',
      '  white-space: nowrap !important;',
      '}',

      /* ===== Galería MOBILE: tarjeta cuadrada, imagen completa ===== */
      '#gal-grid{',
      '  grid-template-columns: repeat(auto-fill, minmax(105px, 1fr)) !important;',
      '  gap: 8px !important;',
      '  padding: 10px 12px !important;',
      '}',
      '#gal-grid .gi{',
      '  position: relative !important;',
      '  aspect-ratio: 1 / 1 !important;',
      '  overflow: hidden !important;',
      '  padding: 0 !important;',
      '  box-sizing: border-box !important;',
      '  background: #0f172a !important;',
      '  display: block !important;',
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
      '  opacity: 1 !important;',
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
      '.slbl{ font-size: 0.62rem !important; color: #b4c6dd !important; }'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ===== Botón "Recortar lienzo al contenido" en mobile ===== */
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
    if (packBtn && packBtn.parentNode) {
      packBtn.parentNode.insertBefore(btn, packBtn);
    } else {
      var body = shCanvas.querySelector('.sh-body');
      if (body) body.appendChild(btn);
    }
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
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();

  try { window.__EH_STYLE_V7 = true; } catch (e) {}
})();
