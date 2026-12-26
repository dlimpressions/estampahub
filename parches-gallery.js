/* ============================================================
   parches-gallery.js v2 — optimizado para 7000+ diseños
   Cargar después de gallery.js y parches.js
   ============================================================ */
(function () {
  'use strict';

  const WSERVER = 'https://wsrv.nl/?url=';
  const MAX_VISUAL_COMPARE = 300;  // ← límite para búsqueda visual

  function thumbUrl(url, w) {
    if (!url) return '';
    if (/wsrv\.nl|res\.cloudinary\.com/.test(url)) return url;
    w = w || 220;
    return WSERVER + encodeURIComponent(url) + '&w=' + w + '&q=65&output=webp';
  }
  window.__ehThumbUrl = thumbUrl;

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  // ============ Desktop ============
  function patchDesktop() {
    if (typeof window.render !== 'function') {
      if ((patchDesktop._n = (patchDesktop._n || 0) + 1) > 100) return;
      return setTimeout(patchDesktop, 100);
    }
    if (window.__ehGalleryPatched) return;
    window.__ehGalleryPatched = true;

    // Shuffle al abrir
    document.addEventListener('click', e => {
      const t = e.target.closest?.('#open-imgbb-gallery, #tb-imgbb-btn');
      if (t) window.__ehShufflePending = true;
    }, true);

    // Render con miniaturas (reemplaza el original)
    const origRender = window.render;
    window.render = function () {
      if (window.__ehShufflePending && typeof allDesigns !== 'undefined' && allDesigns.length > 1) {
        shuffle(allDesigns);
        window.__ehShufflePending = false;
      }
      // Llamada al render original pero con miniaturas inyectadas
      // Para no duplicar lógica, parcheamos los <img> después de que se creen
      origRender.apply(this, arguments);
      // Reemplazar src de las imágenes por miniaturas (después del render)
      document.querySelectorAll('#imgbb-designs-grid .gal-item img').forEach(img => {
        const orig = img.dataset.src || img.src;
        if (orig && !img.dataset.thumbApplied) {
          img.dataset.thumbApplied = '1';
          const thumb = thumbUrl(orig, 220);
          if (img.dataset.src) img.dataset.src = thumb;
          else img.src = thumb;
        }
      });
    };

    // Búsqueda visual: limitar a MAX_VISUAL_COMPARE
    const origVS = window.runVisualSearch;
    if (origVS) {
      window.runVisualSearch = async function (file) {
        // Limitar allDesigns temporalmente para que origVS no recorra 7000
        const all = (typeof allDesigns !== 'undefined') ? allDesigns : [];
        if (all.length > MAX_VISUAL_COMPARE) {
          const subset = all.slice(0, MAX_VISUAL_COMPARE);
          const original = window.allDesigns;
          window.allDesigns = subset;
          try { return await origVS(file); }
          finally { window.allDesigns = original; }
        }
        return origVS(file);
      };
    }
  }

  // ============ Mobile ============
  function patchMobile() {
    if (!document.getElementById('editor-iframe')) return;
    if (window.__ehMobileGalleryPatched) return;
    window.__ehMobileGalleryPatched = true;

    // Shuffle al abrir galería
    document.addEventListener('click', e => {
      if (!e.target.closest?.('#ac-gallery')) return;
      try {
        const ew = document.getElementById('editor-iframe')?.contentWindow;
        if (ew?.allDesigns && ew.allDesigns.length > 1) shuffle(ew.allDesigns);
      } catch (err) {}
    }, true);

    // Interceptar fetch de galería para barajar la primera carga
    if (window.fetch && !window.__ehMobileGalFetch) {
      window.__ehMobileGalFetch = true;
      const _f = window.fetch.bind(window);
      window.fetch = function (input, init) {
        const url = typeof input === 'string' ? input : input?.url || '';
        if (url.includes('AKfycbz2PEEG') && (init?.method || 'GET').toUpperCase() === 'GET') {
          return _f(input, init).then(r => r.json()).then(j => {
            if (Array.isArray(j) && j.length > 1) shuffle(j);
            return new Response(JSON.stringify(j), { status: 200, headers: { 'Content-Type': 'application/json' } });
          });
        }
        return _f(input, init);
      };
    }
  }

  // ============ Run ============
  if (document.getElementById('editor-iframe')) patchMobile();
  else if (document.getElementById('canvas')) patchDesktop();

  window.__EH_GALLERY_PATCHED__ = 'v2';
})();
