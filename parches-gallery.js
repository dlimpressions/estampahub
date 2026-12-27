/* ============================================================
   parches-gallery.js v4
   - Desktop: miniaturas wsrv + shuffle + búsqueda visual limitada (300) con thumbs
   - Mobile: miniaturas wsrv (hook img src) + shuffle + preview ligera al lienzo
             + export con originales on-demand + selección ds-grid + throttle rAF
   Cargar después de gallery.js y parches.js, antes de </body>
   ============================================================ */
(function () {
  'use strict';

  const WSERVER = 'https://wsrv.nl/?url=';
  const MAX_VISUAL_COMPARE = 300;

  function wsrv(url, params) {
    if (!url) return '';
    if (/wsrv\.nl/i.test(url)) return url;
    return WSERVER + encodeURIComponent(url) + '&' + params;
  }
  function thumbSquare(url, size) {
    size = size || 220;
    return wsrv(url, 'w=' + size + '&h=' + size + '&fit=cover&q=65&output=webp&n=-1');
  }
  function previewInside(url, size) {
    size = size || 300;
    return wsrv(url, 'w=' + size + '&h=' + size + '&fit=inside&q=75&output=webp&n=-1');
  }
  function thumbFor(design) {
    if (!design) return '';
    return design.thumb_url || thumbSquare(design.url, 220);
  }
  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  /* ============================================================
     DESKTOP (index.html)
     ============================================================ */
  function patchDesktop() {
    if (typeof window.render !== 'function') {
      if ((patchDesktop._n = (patchDesktop._n || 0) + 1) > 100) return;
      return setTimeout(patchDesktop, 100);
    }
    if (window.__ehGalleryPatchedV4) return;
    window.__ehGalleryPatchedV4 = true;

    // Shuffle al abrir
    document.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('#open-imgbb-gallery, #tb-imgbb-btn') : null;
      if (t) window.__ehShufflePending = true;
    }, true);

    // Render con miniaturas
    var origRender = window.render;
    window.render = function () {
      if (window.__ehShufflePending && typeof allDesigns !== 'undefined' && allDesigns.length > 1) {
        shuffle(allDesigns);
        window.__ehShufflePending = false;
      }
      origRender.apply(this, arguments);
      document.querySelectorAll('#imgbb-designs-grid .gal-item').forEach(function (item) {
        var url = item.dataset.url;
        if (!url) return;
        var design = (typeof allDesigns !== 'undefined') ? allDesigns.find(function (d) { return d.url === url; }) : null;
        var thumb = design ? thumbFor(design) : thumbSquare(url, 220);
        var img = item.querySelector('img');
        if (!img) return;
        if (img.dataset.src) img.dataset.src = thumb;
        img.dataset.fallback = url;
      });
    };

    // Búsqueda visual limitada a 300 y usando miniaturas
    window.runVisualSearch = async function (file) {
      vsScores.clear();
      searchAbortFlag = false;
      visualSearchMode = false;
      showModalProgress('📷 Cargando imagen de búsqueda...', 5);

      var queryImg;
      try {
        queryImg = await new Promise(function (res, rej) {
          var img = new Image();
          var url = URL.createObjectURL(file);
          img.onload = function () { URL.revokeObjectURL(url); res(img); };
          img.onerror = function (e) { URL.revokeObjectURL(url); rej(e); };
          img.src = url;
        });
      } catch (e) {
        showModalProgress('❌ Error al cargar la imagen', 0);
        setTimeout(function () { render(); }, 1500);
        return;
      }

      showModalProgress('🎨 Analizando paleta de colores...', 15);
      var queryHist = getFastHistogram(queryImg);
      var queryHistFast = getUltraFastHistogram(queryImg);
      if (!queryHist) {
        showModalProgress('⚠️ No se pudo analizar la imagen', 0);
        setTimeout(function () { render(); }, 1500);
        return;
      }

      var list = allDesigns.slice(0, Math.min(allDesigns.length, MAX_VISUAL_COMPARE));
      var total = list.length;
      var done = 0;
      var BATCH = 5;

      for (var i = 0; i < list.length && !searchAbortFlag; i += BATCH) {
        var batch = list.slice(i, i + BATCH);
        await Promise.all(batch.map(function (d) {
          return new Promise(function (resolve) {
            if (searchAbortFlag) return resolve();
            if (histCache.has(d.url)) {
              var h = histCache.get(d.url);
              vsScores.set(d.url, h ? histogramDistance(queryHist, h) : 999);
              done++; updateProgress(done, total); return resolve();
            }
            var img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = function () {
              if (searchAbortFlag) return resolve();
              var ultra = getUltraFastHistogram(img);
              if (ultra) {
                var ultraDist = histogramDistance(queryHistFast, ultra);
                if (ultraDist > 0.6) {
                  vsScores.set(d.url, 999);
                  done++; updateProgress(done, total); return resolve();
                }
              }
              var full = getFastHistogram(img);
              histCache.set(d.url, full);
              vsScores.set(d.url, full ? histogramDistance(queryHist, full) : 999);
              done++; updateProgress(done, total); resolve();
            };
            img.onerror = function () {
              vsScores.set(d.url, 999);
              done++; updateProgress(done, total); resolve();
            };
            img.src = thumbFor(d); // ← miniatura
          });
        }));
      }

      if (done === 0) {
        showModalProgress('⚠️ No se pudo comparar ningún diseño', 0);
        setTimeout(function () { render(); }, 1500);
        return;
      }

      allDesigns.forEach(function (d) {
        if (!vsScores.has(d.url)) vsScores.set(d.url, 999);
      });

      visualSearchMode = true;
      currentPage = 1;
      var clearBtn = document.getElementById('vs-clear');
      if (clearBtn) clearBtn.style.display = 'inline-flex';
      showModalProgress('✅ Mostrando resultados similares...', 100);
      setTimeout(function () { render(); }, 500);
    };
  }

  /* ============================================================
     MOBILE (mobile.html)
     ============================================================ */
  var thumbMap = new Map(); // url original -> thumb cuadrado (galería)

  function buildMapFromDesigns(arr) {
    if (!Array.isArray(arr)) return;
    for (var i = 0; i < arr.length; i++) {
      var d = arr[i];
      if (d && d.url) thumbMap.set(d.url, thumbFor(d));
    }
  }

  function installMobileSrcHook() {
    if (window.__ehMobileSrcHook) return;
    window.__ehMobileSrcHook = true;
    var desc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
    if (!desc || !desc.set) return;
    Object.defineProperty(HTMLImageElement.prototype, 'src', {
      configurable: true,
      enumerable: desc.enumerable,
      get: desc.get,
      set: function (value) {
        try {
          if (typeof value === 'string' && /^https?:\/\//i.test(value) && !/wsrv\.nl/i.test(value)) {
            var t = thumbMap.get(value);
            if (t) {
              this.dataset.ehOrigSrc = value;
              if (!this.__ehErrBound) {
                this.__ehErrBound = true;
                this.addEventListener('error', function () {
                  try {
                    if (this.dataset && this.dataset.ehOrigSrc) {
                      desc.set.call(this, this.dataset.ehOrigSrc);
                    }
                  } catch (e) {}
                }, { once: true });
              }
              value = t;
            }
          }
        } catch (e) {}
        return desc.set.call(this, value);
      }
    });
  }

  var BRIDGE_CODE = `(function(){
    if (window.__ehMobileThumbBridge__) return;
    window.__ehMobileThumbBridge__ = true;

    window.__mobSelectDesign = function(id) {
      try {
        selectedDesignId = id;
        if (typeof updateDesignsList === 'function') updateDesignsList();
        if (typeof updateControls === 'function') updateControls();
        if (typeof drawCanvas === 'function') drawCanvas();
      } catch(e) {}
    };

    window.__ehAddDesignFromThumb = function(originalUrl, previewUrl, doneCb) {
      try {
        var img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = function() {
          try {
            var maxThumb = 200;
            var w = img.width, h = img.height;
            if (w > maxThumb || h > maxThumb) {
              if (w > h) { h = (h * maxThumb) / w; w = maxThumb; }
              else { w = (w * maxThumb) / h; h = maxThumb; }
            }
            var tc = document.createElement('canvas');
            tc.width = Math.max(1, Math.round(w));
            tc.height = Math.max(1, Math.round(h));
            tc.getContext('2d').drawImage(img, 0, 0, tc.width, tc.height);
            var id = 'mob-' + Date.now() + Math.random().toString(36).slice(2,5);
            var d = new Design(id, tc, canvas.width/2, canvas.height/2);
            d.imageOriginal = null;
            d.imageOriginalUrl = originalUrl;
            d.highResWidth = 0;
            d.highResHeight = 0;
            var maxW = canvas.width - 40, maxH = canvas.height - 40;
            d.scale = Math.min(1, Math.min(maxW / d.width, maxH / d.height));
            designs.push(d);
            if (typeof syncDesignsRef === 'function') syncDesignsRef(); else window.designs = designs;
            selectedDesignId = id;
            if (typeof updateDesignsList === 'function') updateDesignsList();
            if (typeof updateControls === 'function') updateControls();
            if (typeof drawCanvas === 'function') drawCanvas();
            if (doneCb) doneCb(null, id);
          } catch(err) { if (doneCb) doneCb(err); }
        };
        img.onerror = function() { if (doneCb) doneCb(new Error('preview_load_failed')); };
        img.src = previewUrl;
      } catch(e) { if (doneCb) doneCb(e); }
    };

    window.__ehMobDuplicateDesign = function() {
      var d = (typeof getSelectedDesign === 'function') ? getSelectedDesign() : null;
      if (!d) return false;
      var id = 'dup-' + Date.now() + Math.random().toString(36).slice(2,5);
      var dup = new Design(id, d.image, d.x + 12, d.y + 12);
      dup.imageOriginal = null;
      dup.imageOriginalUrl = d.imageOriginalUrl || '';
      dup.highResWidth = 0;
      dup.highResHeight = 0;
      dup.scale = d.scale; dup.rotation = d.rotation; dup.opacity = d.opacity;
      designs.push(dup);
      if (typeof syncDesignsRef === 'function') syncDesignsRef(); else window.designs = designs;
      selectedDesignId = id;
      if (typeof updateDesignsList === 'function') updateDesignsList();
      if (typeof updateControls === 'function') updateControls();
      if (typeof drawCanvas === 'function') drawCanvas();
      return true;
    };

    function loadOriginalForDesign(d) {
      return new Promise(function(resolve) {
        if (!d) return resolve(null);
        var alreadyW = d.imageOriginal && (d.imageOriginal.naturalWidth || d.imageOriginal.width);
        if (alreadyW && alreadyW > 300) return resolve(d.imageOriginal);
        var src = d.imageOriginalUrl || '';
        if (!src) return resolve(d.imageOriginal || d.image);
        var img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = function() { d.imageOriginal = img; d.highResWidth = img.naturalWidth || img.width; d.highResHeight = img.naturalHeight || img.height; resolve(img); };
        img.onerror = function() { resolve(d.imageOriginal || d.image); };
        img.src = src;
      });
    }
    function natDims(img) { return { w: img.naturalWidth || img.width, h: img.naturalHeight || img.height }; }

    async function renderExportCanvas(dpi) {
      var W = (typeof CANVAS_WIDTH_CM !== 'undefined') ? CANVAS_WIDTH_CM : 58;
      var H = (typeof CANVAS_HEIGHT_CM !== 'undefined') ? CANVAS_HEIGHT_CM : 100;
      var PPM = 0.3937007874;
      var pw = Math.round(W * PPM * dpi), ph = Math.round(H * PPM * dpi);
      var out = document.createElement('canvas'); out.width = pw; out.height = ph;
      var octx = out.getContext('2d');
      octx.imageSmoothingEnabled = true; octx.imageSmoothingQuality = 'high';
      octx.clearRect(0, 0, pw, ph);
      var scaleX = pw / canvas.width, scaleY = ph / canvas.height;
      for (var i = 0; i < designs.length; i++) {
        var d = designs[i];
        var img = await loadOriginalForDesign(d);
        if (!img) continue;
        var dims = natDims(img);
        var thumbW = d.width || dims.w;
        var thumbH = d.height || dims.h;
        var kx = (d.scale || 1) * scaleX * (thumbW / dims.w);
        var ky = (d.scale || 1) * scaleY * (thumbH / dims.h);
        octx.save();
        octx.globalAlpha = d.opacity;
        octx.translate(d.x * scaleX, d.y * scaleY);
        octx.rotate((d.rotation || 0) * Math.PI / 180);
        octx.scale(kx, ky);
        octx.drawImage(img, -dims.w / 2, -dims.h / 2, dims.w, dims.h);
        octx.restore();
        d.imageOriginal = null; // liberar memoria
      }
      return out;
    }

    window.exportPNG = async function() {
      try {
        if (!designs || designs.length === 0) { if (window.showMessage) window.showMessage('No hay diseños','warning'); return; }
        var dpi = parseInt((document.getElementById('quality-select')||{}).value || '150', 10);
        if (window.showMessage) window.showMessage('Preparando PNG...', 'loading', 0);
        var out = await renderExportCanvas(dpi);
        out.toBlob(function(blob) {
          if (!blob) { if (window.showMessage) window.showMessage('Error al generar PNG','error'); return; }
          var a = document.createElement('a'); a.download = 'montaje-dtf.png'; a.href = URL.createObjectURL(blob); a.click();
          setTimeout(function(){ URL.revokeObjectURL(a.href); }, 2000);
          if (window.showMessage) window.showMessage('✅ PNG descargado con alta calidad','success');
        }, 'image/png', 1.0);
      } catch(e) { if (window.showMessage) window.showMessage('Error: ' + e.message, 'error'); }
    };

    window.exportPDF = async function() {
      try {
        if (!designs || designs.length === 0) { if (window.showMessage) window.showMessage('No hay diseños','warning'); return; }
        var dpi = Math.min(parseInt((document.getElementById('quality-select')||{}).value || '150', 10), 150);
        if (window.showMessage) window.showMessage('Preparando PDF...', 'loading', 0);
        var out = await renderExportCanvas(dpi);
        var blob = await new Promise(function(resolve){ out.toBlob(resolve, 'image/png', 1.0); });
        var imgData = await new Promise(function(resolve){ var r = new FileReader(); r.onload = function(){ resolve(r.result); }; r.readAsDataURL(blob); });
        var jsPDF = window.jspdf.jsPDF;
        var W = (typeof CANVAS_WIDTH_CM !== 'undefined') ? CANVAS_WIDTH_CM : 58;
        var H = (typeof CANVAS_HEIGHT_CM !== 'undefined') ? CANVAS_HEIGHT_CM : 100;
        var mmW = W * 10, mmH = H * 10;
        var doc = new jsPDF({ orientation: mmW < mmH ? 'portrait' : 'landscape', unit: 'mm', format: [mmW, mmH] });
        doc.addImage(imgData, 'PNG', 0, 0, mmW, mmH, undefined, 'FAST');
        doc.save('montaje-dtf.pdf');
        if (window.showMessage) window.showMessage('✅ PDF generado con alta calidad','success');
      } catch(e) { if (window.showMessage) window.showMessage('Error: ' + e.message, 'error'); }
    };
  })();`;

  function injectEditorBridge(ew) {
    if (!ew || ew.__ehMobileThumbBridge__) return;
    try {
      var s = ew.document.createElement('script');
      s.textContent = BRIDGE_CODE;
      ew.document.head.appendChild(s);
    } catch (e) {}
  }

  function ensureMobileWrapped() {
    var iframe = document.getElementById('editor-iframe');
    if (!iframe) return;
    var ew; try { ew = iframe.contentWindow; } catch (e) { return; }
    if (!ew) return;
    if (typeof ew.__mobAddDesign === 'function' && !ew.__ehMobWrappedV4) {
      injectEditorBridge(ew);
      if (typeof ew.__ehAddDesignFromThumb === 'function') {
        ew.__ehMobWrappedV4 = true;
        ew.__mobAddDesign = function (originalUrl, cb) {
          var prev = previewInside(originalUrl, 300);
          ew.__ehAddDesignFromThumb(originalUrl, prev, function (err, id) {
            if (!err) { if (cb) cb(null, id); return; }
            // fallback: intentar original (solo si wsrv falla)
            ew.__ehAddDesignFromThumb(originalUrl, originalUrl, cb);
          });
        };
        if (typeof ew.__ehMobDuplicateDesign === 'function') {
          ew.__mobDuplicate = ew.__ehMobDuplicateDesign;
        }
      }
    }
  }

  function patchMobile() {
    if (!document.getElementById('editor-iframe')) return;
    if (window.__ehMobileGalleryPatchedV4) return;
    window.__ehMobileGalleryPatchedV4 = true;

    // Throttle rAF (bucle espejo ~25fps) para bajar CPU en móvil
    (function () {
      if (window.__ehRafThrottled) return;
      window.__ehRafThrottled = true;
      var orig = window.requestAnimationFrame && window.requestAnimationFrame.bind(window);
      if (!orig) return;
      var last = 0;
      window.requestAnimationFrame = function (cb) {
        var now = performance.now();
        var min = 40; // ms
        var wait = Math.max(0, min - (now - last));
        if (wait > 0) {
          return setTimeout(function () { last = performance.now(); orig(cb); }, wait);
        }
        last = now;
        return orig(cb);
      };
    })();

    installMobileSrcHook();

    // Click capture: abrir galería (shuffle + map) y seleccionar en ds-grid
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;

      if (t.closest('#ac-gallery')) {
        try {
          var iframe = document.getElementById('editor-iframe');
          var ew = iframe && iframe.contentWindow;
          if (ew && ew.allDesigns && Array.isArray(ew.allDesigns)) {
            buildMapFromDesigns(ew.allDesigns);
            if (ew.allDesigns.length > 1) shuffle(ew.allDesigns);
          }
        } catch (err) {}
      }

      var dst = t.closest('#ds-grid .dst');
      if (dst) {
        try {
          var grid = dst.parentElement;
          var items = Array.prototype.slice.call(grid.querySelectorAll('.dst'));
          var idx = items.indexOf(dst);
          var iframe2 = document.getElementById('editor-iframe');
          var ew2 = iframe2 && iframe2.contentWindow;
          if (ew2 && ew2.__mobSelectDesign && ew2.designs && ew2.designs[idx]) {
            ew2.__mobSelectDesign(ew2.designs[idx].id);
          }
        } catch (err) {}
      }
    }, true);

    // Interceptar fetch de la galería: barajar y construir mapa de thumbs
    if (window.fetch && !window.__ehMobileGalFetchV4) {
      window.__ehMobileGalFetchV4 = true;
      var _f = window.fetch.bind(window);
      window.fetch = function (input, init) {
        var url = typeof input === 'string' ? input : (input && input.url) || '';
        var method = (init && init.method ? String(init.method) : 'GET').toUpperCase();
        if (url.indexOf('AKfycbz2PEEG') !== -1 && method === 'GET') {
          return _f(input, init).then(function (r) { return r.json(); }).then(function (json) {
            if (Array.isArray(json)) {
              buildMapFromDesigns(json);
              if (json.length > 1) shuffle(json);
            }
            return new Response(JSON.stringify(json), { status: 200, headers: { 'Content-Type': 'application/json' } });
          });
        }
        return _f(input, init);
      };
    }

    setInterval(function () {
      try {
        var iframe = document.getElementById('editor-iframe');
        var ew = iframe && iframe.contentWindow;
        if (ew && ew.allDesigns && Array.isArray(ew.allDesigns)) {
          buildMapFromDesigns(ew.allDesigns);
        }
      } catch (e) {}
      ensureMobileWrapped();
    }, 300);
  }

  /* ============================================================
     RUN
     ============================================================ */
  if (document.getElementById('editor-iframe')) {
    patchMobile();
  } else if (document.getElementById('canvas')) {
    patchDesktop();
  }

  window.__EH_GALLERY_PATCHED__ = 'v4';
})();
