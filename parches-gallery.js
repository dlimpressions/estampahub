/* ============================================================
   parches-gallery.js v3 — usa thumb_url del Sheet si existe
   Cargar después de gallery.js y parches.js
   ============================================================ */
(function () {
  'use strict';

  const WSERVER = 'https://wsrv.nl/?url=';
  const MAX_VISUAL_COMPARE = 300;

  function buildThumb(url, size) {
    if (!url) return '';
    if (/wsrv\.nl|res\.cloudinary\.com/i.test(url)) return url;
    size = size || 220;
    return WSERVER + encodeURIComponent(url) +
      '&w=' + size + '&h=' + size + '&fit=cover&q=65&output=webp';
  }
  window.__ehThumbUrl = buildThumb;

  function thumbFor(design) {
    return design.thumb_url || buildThumb(design.url, 220);
  }

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  /* ── Desktop ── */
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

    // Render: usa thumb_url del Sheet si está, si no, arma uno
    const origRender = window.render;
    window.render = function () {
      if (window.__ehShufflePending &&
          typeof allDesigns !== 'undefined' && allDesigns.length > 1) {
        shuffle(allDesigns);
        window.__ehShufflePending = false;
      }
      origRender.apply(this, arguments);

      // Reemplazar src por thumbnails en los <img> recién creados
      document.querySelectorAll('#imgbb-designs-grid .gal-item').forEach(item => {
        const url = item.dataset.url;
        if (!url) return;
        const design = allDesigns.find(d => d.url === url);
        if (!design) return;
        const thumb = thumbFor(design);
        const img = item.querySelector('img');
        if (!img) return;
        if (img.dataset.src) img.dataset.src = thumb;
        img.dataset.fallback = design.url; // si wsrv falla, cae al original
      });
    };

    // Búsqueda visual: limitada a 300 y usando thumbs
    const origVS = window.runVisualSearch;
    if (origVS) {
      window.runVisualSearch = async function (file) {
        // Interceptar Image.src temporalmente para que use thumb en vez de URL original
        const desc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
        window.__ehInVS = true;
        if (desc && desc.set) {
          Object.defineProperty(HTMLImageElement.prototype, 'src', {
            configurable: true,
            get: desc.get,
            set: function (v) {
              if (window.__ehInVS && typeof v === 'string' && !/^data:/.test(v)) {
                const d = allDesigns.find(x => x.url === v);
                if (d) v = thumbFor(d);
              }
              desc.set.call(this, v);
            }
          });
        }
        // Limitar a 300
        const origAll = (typeof window.allDesigns !== 'undefined') ? window.allDesigns : [];
        const limited = origAll.length > MAX_VISUAL_COMPARE;
        if (limited) window.allDesigns = origAll.slice(0, MAX_VISUAL_COMPARE);
        try {
          return await origVS(file);
        } finally {
          if (limited) window.allDesigns = origAll;
          window.__ehInVS = false;
          if (desc) Object.defineProperty(HTMLImageElement.prototype, 'src', desc);
        }
      };
    }
  }

  /* ── Mobile ── */
  function patchMobile() {
    if (!document.getElementById('editor-iframe')) return;
    if (window.__ehMobileGalleryPatched) return;
    window.__ehMobileGalleryPatched = true;

    // Shuffle al abrir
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
        const url = typeof input === 'string' ? input : (input && input.url) || '';
        if (url.includes('AKfycbz2PEEG') && (init?.method || 'GET').toUpperCase() === 'GET') {
          return _f(input, init).then(r => r.json()).then(j => {
            if (Array.isArray(j) && j.length > 1) shuffle(j);
            return new Response(JSON.stringify(j), {
              status: 200, headers: { 'Content-Type': 'application/json' }
            });
          });
        }
        return _f(input, init);
      };
    }
  }

  if (document.getElementById('editor-iframe')) patchMobile();
  else if (document.getElementById('canvas')) patchDesktop();

  window.__EH_GALLERY_PATCHED__ = 'v3';
})();
