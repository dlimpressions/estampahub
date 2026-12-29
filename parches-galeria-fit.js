/* ============================================================
   parches-galeria-fit.js
   Corrige que las miniaturas de la galería móvil se vean
   recortadas dentro del cuadro. Fuerza width/height 100% y
   object-fit: contain sobre el <img>.
   Cargar en mobile.html DESPUÉS de parches-style.js
   ============================================================ */
(function () {
  'use strict';

  function inject() {
    var old = document.getElementById('__ehGalFitV1');
    if (old) old.remove();

    var st = document.createElement('style');
    st.id = '__ehGalFitV1';
    st.textContent = [
      /* Caja del cuadro: mantener cuadrado y sin padding/border que rompa el 100% */
      '#gal-modal #gal-grid .gi{',
      '  position: relative !important;',
      '  height: 0 !important;',
      '  padding-bottom: 100% !important;',
      '  box-sizing: content-box !important;',
      '  overflow: hidden !important;',
      '}',

      /* Imagen: estirada al área disponible del cuadro (dejando 24px abajo para el nombre) */
      '#gal-modal #gal-grid .gi img{',
      '  position: absolute !important;',
      '  top: 4px !important;',
      '  left: 4px !important;',
      '  right: auto !important;',
      '  bottom: auto !important;',
      '  width: calc(100% - 8px) !important;',
      '  height: calc(100% - 28px) !important;',
      '  max-width: none !important;',
      '  max-height: none !important;',
      '  min-width: 0 !important;',
      '  min-height: 0 !important;',
      '  object-fit: contain !important;',
      '  object-position: center center !important;',
      '  margin: 0 !important;',
      '  padding: 0 !important;',
      '  display: block !important;',
      '  opacity: 1 !important;',
      '  background: transparent !important;',
      '}',

      /* Barrita de nombre debajo de la imagen */
      '#gal-modal #gal-grid .gi-name{',
      '  position: absolute !important;',
      '  left: 0 !important;',
      '  right: 0 !important;',
      '  bottom: 0 !important;',
      '  height: 22px !important;',
      '  line-height: 22px !important;',
      '  z-index: 2 !important;',
      '}'
    ].join('\n');

    document.head.appendChild(st);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', inject);
  } else {
    inject();
  }

  // Re-inyectar por si el grid se re-renderiza y algún estilo se limpia
  var tries = 0;
  var iv = setInterval(function () {
    if (!document.getElementById('__ehGalFitV1')) inject();
    if (++tries > 20) clearInterval(iv);
  }, 500);
})();
