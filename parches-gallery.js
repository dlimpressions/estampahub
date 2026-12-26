/* ============================================================
   parches-gallery.js
   - Miniaturas via wsrv.nl (WebP ~220px)
   - Shuffle al abrir la galería (desktop + móvil)
   - Búsqueda visual con miniaturas (mucho más rápida)
   Cargar DESPUÉS de gallery.js y de parches.js (antes de </body>)
   ============================================================ */
(function () {
  'use strict';

  // ============ Miniaturas ============
  const WSERVER = 'https://wsrv.nl/?url=';
  function thumbUrl(url, w) {
    if (!url) return '';
    if (String(url).indexOf('wsrv.nl') !== -1) return url;
    w = w || 220;
    return WSERVER + encodeURIComponent(url) + '&w=' + w + '&q=65&output=webp&n=-1';
  }
  window.__ehThumbUrl = thumbUrl;

  // ============ Shuffle ============
  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  // ============ Desktop (index.html) ============
  function patchDesktop() {
    if (typeof window.render !== 'function' || typeof window.runVisualSearch !== 'function') {
      if ((patchDesktop._n = (patchDesktop._n || 0) + 1) > 100) return;
      return setTimeout(patchDesktop, 100);
    }
    if (window.__ehGalleryPatched) return;
    window.__ehGalleryPatched = true;

    // Shuffle al abrir
    document.addEventListener('click', function (e) {
      const t = e.target && e.target.closest ? e.target.closest('#open-imgbb-gallery, #tb-imgbb-btn') : null;
      if (!t) return;
      window.__ehShufflePending = true;
    }, true);

    // Render con miniaturas
    window.render = function () {
      if (window.__ehShufflePending) {
        try {
          if (typeof allDesigns !== 'undefined' && Array.isArray(allDesigns) && allDesigns.length > 1) {
            shuffle(allDesigns);
            window.__ehShufflePending = false;
          }
        } catch (e) {}
      }

      const grid = document.getElementById('imgbb-designs-grid');
      if (!grid) return;
      grid.innerHTML = '';

      const list = getFilteredList();
      const totalPages = Math.ceil(list.length / itemsPerPage);
      const start = (currentPage - 1) * itemsPerPage;
      const page = list.slice(start, start + itemsPerPage);

      if (visualSearchMode && list.length === 0) {
        grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;color:#f59e0b;padding:50px;">🔍 No se encontraron diseños similares. Prueba con otra imagen.</div>';
        renderPagination(totalPages);
        return;
      }
      if (page.length === 0) {
        grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;color:#475569;padding:50px;">Sin resultados</div>';
        renderPagination(totalPages);
        return;
      }

      const io = new IntersectionObserver((entries, obs) => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          obs.unobserve(entry.target);
          const img = entry.target.querySelector('img[data-src]');
          if (img && img.dataset.src) {
            const src = img.dataset.src;
            const fb = img.dataset.fallback || '';
            const tmp = new Image();
            tmp.onload = () => { img.src = src; img.style.opacity = '1'; delete img.dataset.src; };
            tmp.onerror = () => {
              if (fb && fb !== src) img.src = fb;
              img.style.opacity = '1';
              delete img.dataset.src;
            };
            tmp.src = src;
          }
        });
      }, { rootMargin: '50px' });

      const maxDist = 1.5;
      page.forEach(d => {
        const url = d.url;
        const thumb = thumbUrl(url, 220);
        const isSel = selectedItems.has(url);
        let score = vsScores.get(url);
        let pct = 0;
        if (score !== undefined && score < 998) {
          if (score < 0.05) { score = 0; pct = 99; }
          else pct = Math.round(Math.max(0, 1 - (score / maxDist)) * 100);
        }
        const item = document.createElement('div');
        item.className = 'gal-item';
        item.dataset.url = url;
        item.dataset.sel = isSel ? '1' : '0';
        item.style.cssText = 'cursor:pointer;padding:7px;border-radius:8px;position:relative;border:2px solid ' +
          (isSel ? '#0ea5e9' : 'rgba(14,165,233,0.14)') + ';background:' +
          (isSel ? 'rgba(14,165,233,0.1)' : 'rgba(14,165,233,0.025)') +
          ';transition:border-color 0.15s,background 0.15s,transform 0.12s;';
        const badge = (visualSearchMode && pct > 0)
          ? '<div style="position:absolute;top:4px;left:6px;font-size:0.55rem;font-family:monospace;background:rgba(168,85,247,0.8);color:#fff;padding:1px 5px;border-radius:4px;z-index:2;">' + pct + '% similar</div>'
          : '';
        item.innerHTML =
          badge +
          '<div style="width:100%;aspect-ratio:1/1;border-radius:5px;overflow:hidden;background:#1e293b;position:relative;">' +
            '<img data-src="' + thumb + '" data-fallback="' + url + '" src="" ' +
              'style="width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .2s;" loading="lazy">' +
            '<div class="gal-chk" style="position:absolute;top:6px;right:6px;width:20px;height:20px;border-radius:50%;border:2px solid #0ea5e9;background:' +
              (isSel ? '#0ea5e9' : 'transparent') +
              ';color:#fff;display:flex;align-items:center;justify-content:center;font-size:11px;z-index:2;">' +
              (isSel ? '✓' : '') + '</div>' +
          '</div>' +
          '<small style="display:block;margin-top:4px;color:#64748b;font-size:0.62rem;text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' +
            (typeof escapeHtml === 'function' ? escapeHtml(d.nombre || '—') : (d.nombre || '—')) +
          '</small>';
        io.observe(item);
        item.addEventListener('mouseenter', () => { if (item.dataset.sel !== '1') item.style.transform = 'translateY(-2px)'; });
        item.addEventListener('mouseleave', () => { item.style.transform = 'none'; });
        item.addEventListener('click', () => {
          const s = item.dataset.sel === '1';
          if (s) { selectedItems.delete(url); item.dataset.sel = '0'; applySelStyle(item, false); }
          else { selectedItems.add(url); item.dataset.sel = '1'; applySelStyle(item, true); }
          updateMultiBar();
        });
        item.addEventListener('dblclick', e => { e.stopImmediatePropagation(); loadOne(url); });
        grid.appendChild(item);
      });
      renderPagination(totalPages);
    };

    // Búsqueda visual con miniaturas
    const origVS = window.runVisualSearch;
    window.runVisualSearch = async function (file) {
      const desc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
      window.__ehInVS = true;
      if (desc && desc.set) {
        Object.defineProperty(HTMLImageElement.prototype, 'src', {
          configurable: true,
          get: desc.get,
          set: function (v) {
            if (window.__ehInVS && typeof v === 'string' && /i\.ibb\.co/i.test(v)) {
              v = thumbUrl(v, 128);
            }
            desc.set.call(this, v);
          }
        });
      }
      try { return await origVS(file); }
      finally {
        window.__ehInVS = false;
        if (desc) Object.defineProperty(HTMLImageElement.prototype, 'src', desc);
      }
    };
  }

  // ============ Mobile (mobile.html) ============
  function patchMobile() {
    if (!document.getElementById('editor-iframe')) return;
    if (window.__ehMobileGalleryPatched) return;
    window.__ehMobileGalleryPatched = true;

    // Shuffle al abrir la galería desde el botón "Galería"
    document.addEventListener('click', function (e) {
      const btn = e.target && e.target.closest ? e.target.closest('#ac-gallery') : null;
      if (!btn) return;
      try {
        const iframe = document.getElementById('editor-iframe');
        const ew = iframe && iframe.contentWindow;
        if (ew && ew.allDesigns && Array.isArray(ew.allDesigns) && ew.allDesigns.length > 1) {
          shuffle(ew.allDesigns);
        }
      } catch (err) {}
    }, true);

    // Intercepta el fetch de la galería para barajar la primera carga
    if (window.fetch && !window.__ehMobileGalFetch) {
      window.__ehMobileGalFetch = true;
      const _f = window.fetch.bind(window);
      window.fetch = function (input, init) {
        const url = typeof input === 'string' ? input : (input && input.url) || '';
        const method = (init && init.method ? String(init.method) : 'GET').toUpperCase();
        if (url.indexOf('AKfycbz2PEEG') !== -1 && method === 'GET') {
          return _f(input, init).then(res => res.json()).then(json => {
            if (Array.isArray(json) && json.length > 1) shuffle(json);
            return new Response(JSON.stringify(json), {
              status: 200, headers: { 'Content-Type': 'application/json' }
            });
          });
        }
        return _f(input, init);
      };
    }
  }

  // ============ Run ============
  if (document.getElementById('editor-iframe')) {
    patchMobile();
  } else if (document.getElementById('canvas')) {
    patchDesktop();
  }

  try { window.__EH_GALLERY_PATCHED__ = 'v1'; } catch (e) {}
})();
