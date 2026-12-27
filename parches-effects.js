/* ============================================================
   parches-effects.js v2
   Efectos DTF/estampado: Halftone, Contorno, BORDADO, Grunge,
   Duotono, Sombra. Desktop + mobile.
   ============================================================ */
(function () {
  'use strict';

  var MAX_EFFECT_DIM = 1500;
  var THUMB_MAX = 200;

  /* ===== Utilities ===== */
  function capDim(c, maxDim) {
    var w = c.width || c.naturalWidth || 0;
    var h = c.height || c.naturalHeight || 0;
    if (Math.max(w, h) <= maxDim) return c;
    var s = maxDim / Math.max(w, h);
    var o = document.createElement('canvas');
    o.width = Math.round(w * s);
    o.height = Math.round(h * s);
    o.getContext('2d').drawImage(c, 0, 0, o.width, o.height);
    return o;
  }
  function getImgData(ctx, w, h) {
    try { return ctx.getImageData(0, 0, w, h); }
    catch (e) { throw new Error('No se puede aplicar efecto (CORS). Sube la imagen localmente.'); }
  }
  function hexToRgb(hex) {
    return [
      parseInt(hex.slice(1, 3), 16),
      parseInt(hex.slice(3, 5), 16),
      parseInt(hex.slice(5, 7), 16)
    ];
  }

  /* ===== Halftone ===== */
  function applyHalftone(img, params) {
    var size = Math.max(4, Math.round(params.size || 10));
    var angle = ((params.angle || 0) * Math.PI) / 180;
    var src = img;
    var w0 = img.naturalWidth || img.width;
    var h0 = img.naturalHeight || img.height;
    if (Math.max(w0, h0) > MAX_EFFECT_DIM) src = capDim(img, MAX_EFFECT_DIM);
    var w = src.width || src.naturalWidth;
    var h = src.height || src.naturalHeight;
    var sc = document.createElement('canvas');
    sc.width = w; sc.height = h;
    var sctx = sc.getContext('2d', { willReadFrequently: true });
    sctx.drawImage(src, 0, 0);
    var srcData = getImgData(sctx, w, h).data;
    var out = document.createElement('canvas');
    out.width = w; out.height = h;
    var octx = out.getContext('2d');
    octx.imageSmoothingEnabled = true;
    octx.save();
    octx.translate(w / 2, h / 2);
    octx.rotate(angle);
    octx.translate(-w / 2, -h / 2);
    var half = size / 2;
    var maxR = Math.sqrt(2) * half;
    for (var y = 0; y < h; y += size) {
      for (var x = 0; x < w; x += size) {
        var sumR = 0, sumG = 0, sumB = 0, sumA = 0, count = 0;
        var yEnd = Math.min(h, y + size), xEnd = Math.min(w, x + size);
        for (var py = y; py < yEnd; py++) {
          for (var px = x; px < xEnd; px++) {
            var idx = (py * w + px) * 4;
            var a = srcData[idx + 3];
            if (a < 30) continue;
            sumR += srcData[idx] * a;
            sumG += srcData[idx + 1] * a;
            sumB += srcData[idx + 2] * a;
            sumA += a; count++;
          }
        }
        if (count === 0) continue;
        var r = sumR / sumA, g = sumG / sumA, b = sumB / sumA;
        var aAvg = sumA / count / 255;
        var lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        var dotR = (1 - lum) * maxR;
        if (dotR < 0.5) continue;
        octx.fillStyle = 'rgba(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ',' + aAvg.toFixed(2) + ')';
        octx.beginPath();
        octx.arc(x + half, y + half, dotR, 0, Math.PI * 2);
        octx.fill();
      }
    }
    octx.restore();
    return out;
  }

  /* ===== Outline ===== */
  function applyOutline(img, params) {
    var width = Math.max(1, Math.round(params.width || 5));
    var color = params.color || '#000000';
    var src = img;
    var w0 = img.naturalWidth || img.width;
    var h0 = img.naturalHeight || img.height;
    if (Math.max(w0, h0) > MAX_EFFECT_DIM) src = capDim(img, MAX_EFFECT_DIM);
    var w = src.width || src.naturalWidth;
    var h = src.height || src.naturalHeight;
    var pad = width;
    var outW = w + pad * 2;
    var outH = h + pad * 2;
    var sc = document.createElement('canvas');
    sc.width = w; sc.height = h;
    var sctx = sc.getContext('2d', { willReadFrequently: true });
    sctx.drawImage(src, 0, 0);
    var srcData = getImgData(sctx, w, h).data;
    var rgb = hexToRgb(color);
    var maskCanvas = document.createElement('canvas');
    maskCanvas.width = outW; maskCanvas.height = outH;
    var mctx = maskCanvas.getContext('2d', { willReadFrequently: true });
    var maskData = mctx.createImageData(outW, outH);
    var r2 = width * width;
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var idx = (y * w + x) * 4;
        if (srcData[idx + 3] < 128) continue;
        var oyBase = y + pad, oxBase = x + pad;
        for (var dy = -width; dy <= width; dy++) {
          for (var dx = -width; dx <= width; dx++) {
            if (dx * dx + dy * dy > r2) continue;
            var oy = oyBase + dy, ox = oxBase + dx;
            if (oy < 0 || oy >= outH || ox < 0 || ox >= outW) continue;
            var oidx = (oy * outW + ox) * 4;
            maskData.data[oidx] = rgb[0];
            maskData.data[oidx + 1] = rgb[1];
            maskData.data[oidx + 2] = rgb[2];
            maskData.data[oidx + 3] = 255;
          }
        }
      }
    }
    mctx.putImageData(maskData, 0, 0);
    mctx.drawImage(src, pad, pad, w, h);
    return maskCanvas;
  }

  /* ===== BORDADO (embroidery) ===== */
  function applyEmbroidery(img, params) {
    var stitchSize = Math.max(3, Math.round(params.stitchSize || 5));
    var angle = ((params.angle || 45) * Math.PI) / 180;
    var depth = Math.max(0, Math.min(10, params.depth || 3));
    var intensity = Math.max(0, Math.min(1, (params.intensity || 60) / 100));
    var style = params.style || 'satin';

    var src = img;
    var w0 = img.naturalWidth || img.width;
    var h0 = img.naturalHeight || img.height;
    if (Math.max(w0, h0) > MAX_EFFECT_DIM) src = capDim(img, MAX_EFFECT_DIM);
    var w = src.width || src.naturalWidth;
    var h = src.height || src.naturalHeight;

    var sc = document.createElement('canvas');
    sc.width = w; sc.height = h;
    var sctx = sc.getContext('2d', { willReadFrequently: true });
    sctx.drawImage(src, 0, 0);
    var srcData = getImgData(sctx, w, h);
    var data = srcData.data;

    var cosA = Math.cos(angle), sinA = Math.sin(angle);
    var freq = (Math.PI * 2) / stitchSize;

    // Lookups de coseno para textura de hilo
    var k1max = Math.ceil(w * cosA + h * sinA) + 2;
    var lookup1 = new Float32Array(k1max);
    for (var k = 0; k < k1max; k++) lookup1[k] = Math.cos(k * freq);

    var offset2 = Math.ceil(w * sinA) + 2;
    var k2max = offset2 + Math.ceil(h * cosA) + 2;
    var lookup2 = new Float32Array(k2max);
    for (var k2 = 0; k2 < k2max; k2++) lookup2[k2] = Math.cos((k2 - offset2) * freq);

    // Mapa de luminancia (para emboss)
    var lum = new Float32Array(w * h);
    for (var i = 0, j = 0; i < data.length; i += 4, j++) {
      if (data[i + 3] > 0) {
        lum[j] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      } else {
        lum[j] = -1;
      }
    }

    var out = sctx.createImageData(w, h);
    var outData = out.data;
    var depthFactor = depth * 0.15;
    var isCross = (style === 'cross');

    for (var y = 0; y < h; y++) {
      var ySinA = y * sinA;
      var yCosA = y * cosA;
      for (var x = 0; x < w; x++) {
        var idx = (y * w + x) * 4;
        var alpha = data[idx + 3];
        if (alpha === 0) { outData[idx + 3] = 0; continue; }

        // 1) Textura de hilo
        var thread;
        if (isCross) {
          var kk1 = Math.round(x * cosA + ySinA);
          var t1 = (kk1 >= 0 && kk1 < k1max) ? lookup1[kk1] : 0;
          var kk2 = Math.round(-x * sinA + yCosA) + offset2;
          var t2 = (kk2 >= 0 && kk2 < k2max) ? lookup2[kk2] : 0;
          thread = 1.0 + intensity * (0.25 * (t1 + t2) - 0.25);
        } else {
          var kk = Math.round(x * cosA + ySinA);
          var t = (kk >= 0 && kk < k1max) ? lookup1[kk] : 0;
          thread = 1.0 + intensity * (0.5 * t - 0.25);
        }

        // 2) Emboss (luz desde arriba-izquierda)
        var lCurr = lum[y * w + x];
        var lTL = lCurr;
        if (x > 0 && y > 0) {
          var tlIdx = (y - 1) * w + (x - 1);
          if (lum[tlIdx] >= 0) lTL = lum[tlIdx];
        }
        var lBR = lCurr;
        if (x < w - 1 && y < h - 1) {
          var brIdx = (y + 1) * w + (x + 1);
          if (lum[brIdx] >= 0) lBR = lum[brIdx];
        }
        var emboss = (lTL - lBR) * depthFactor;

        // 3) Combinar
        var r = data[idx], g = data[idx + 1], b = data[idx + 2];
        outData[idx]     = Math.max(0, Math.min(255, r * thread + emboss));
        outData[idx + 1] = Math.max(0, Math.min(255, g * thread + emboss));
        outData[idx + 2] = Math.max(0, Math.min(255, b * thread + emboss));
        outData[idx + 3] = alpha;
      }
    }

    var outCanvas = document.createElement('canvas');
    outCanvas.width = w; outCanvas.height = h;
    outCanvas.getContext('2d').putImageData(out, 0, 0);
    return outCanvas;
  }

  /* ===== Grunge ===== */
  function applyGrunge(img, params) {
    var intensity = Math.max(0.05, Math.min(0.95, params.intensity || 0.5));
    var src = img;
    var w0 = img.naturalWidth || img.width;
    var h0 = img.naturalHeight || img.height;
    if (Math.max(w0, h0) > MAX_EFFECT_DIM) src = capDim(img, MAX_EFFECT_DIM);
    var w = src.width || src.naturalWidth;
    var h = src.height || src.naturalHeight;
    var nScale = 4;
    var nw = Math.ceil(w / nScale), nh = Math.ceil(h / nScale);
    var noise = document.createElement('canvas');
    noise.width = nw; noise.height = nh;
    var nctx = noise.getContext('2d', { willReadFrequently: true });
    var nData = nctx.createImageData(nw, nh);
    var seed = 12345 + Math.floor(Math.random() * 10000);
    function rand() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
    for (var i = 0; i < nData.data.length; i += 4) {
      var v = Math.round(rand() * 255);
      nData.data[i] = v; nData.data[i + 1] = v; nData.data[i + 2] = v; nData.data[i + 3] = 255;
    }
    nctx.putImageData(nData, 0, 0);
    var bigNoise = document.createElement('canvas');
    bigNoise.width = w; bigNoise.height = h;
    var bnctx = bigNoise.getContext('2d', { willReadFrequently: true });
    bnctx.imageSmoothingEnabled = true;
    bnctx.drawImage(noise, 0, 0, w, h);
    var bnData = getImgData(bnctx, w, h).data;
    var sc = document.createElement('canvas');
    sc.width = w; sc.height = h;
    var sctx = sc.getContext('2d', { willReadFrequently: true });
    sctx.drawImage(src, 0, 0);
    var srcData = getImgData(sctx, w, h);
    var threshold = intensity * 255;
    for (var jj = 0; jj < srcData.data.length; jj += 4) {
      if (srcData.data[jj + 3] === 0) continue;
      if (bnData[jj] < threshold) srcData.data[jj + 3] = 0;
    }
    sctx.putImageData(srcData, 0, 0);
    return sc;
  }

  /* ===== Duotono ===== */
  function applyDuotone(img, params) {
    var shadowHex = params.shadow || '#000000';
    var highlightHex = params.highlight || '#FFFFFF';
    var src = img;
    var w0 = img.naturalWidth || img.width;
    var h0 = img.naturalHeight || img.height;
    if (Math.max(w0, h0) > MAX_EFFECT_DIM) src = capDim(img, MAX_EFFECT_DIM);
    var w = src.width || src.naturalWidth;
    var h = src.height || src.naturalHeight;
    var sc = document.createElement('canvas');
    sc.width = w; sc.height = h;
    var sctx = sc.getContext('2d', { willReadFrequently: true });
    sctx.drawImage(src, 0, 0);
    var data = getImgData(sctx, w, h);
    var sRgb = hexToRgb(shadowHex), hRgb = hexToRgb(highlightHex);
    for (var i = 0; i < data.data.length; i += 4) {
      var lum = (0.299 * data.data[i] + 0.587 * data.data[i + 1] + 0.114 * data.data[i + 2]) / 255;
      data.data[i]     = Math.round(sRgb[0] + (hRgb[0] - sRgb[0]) * lum);
      data.data[i + 1] = Math.round(sRgb[1] + (hRgb[1] - sRgb[1]) * lum);
      data.data[i + 2] = Math.round(sRgb[2] + (hRgb[2] - sRgb[2]) * lum);
    }
    sctx.putImageData(data, 0, 0);
    return sc;
  }

  /* ===== Sombra ===== */
  function applyShadow(img, params) {
    var offsetX = Math.round(params.offsetX || 5);
    var offsetY = Math.round(params.offsetY || 5);
    var blur = Math.max(0, Math.round(params.blur || 5));
    var color = params.color || '#000000';
    var src = img;
    var w0 = img.naturalWidth || img.width;
    var h0 = img.naturalHeight || img.height;
    if (Math.max(w0, h0) > MAX_EFFECT_DIM) src = capDim(img, MAX_EFFECT_DIM);
    var w = src.width || src.naturalWidth;
    var h = src.height || src.naturalHeight;
    var padL = Math.max(0, -offsetX) + blur * 2 + 2;
    var padR = Math.max(0, offsetX) + blur * 2 + 2;
    var padT = Math.max(0, -offsetY) + blur * 2 + 2;
    var padB = Math.max(0, offsetY) + blur * 2 + 2;
    var outW = w + padL + padR;
    var outH = h + padT + padB;
    var out = document.createElement('canvas');
    out.width = outW; out.height = outH;
    var octx = out.getContext('2d');
    octx.save();
    try { octx.filter = 'blur(' + blur + 'px)'; } catch (e) {}
    octx.drawImage(src, padL + offsetX, padT + offsetY, w, h);
    octx.filter = 'none';
    octx.globalCompositeOperation = 'source-in';
    octx.fillStyle = color;
    octx.fillRect(0, 0, outW, outH);
    octx.restore();
    octx.drawImage(src, padL, padT, w, h);
    return out;
  }

  var EFFECT_FNS = {
    halftone: applyHalftone,
    outline: applyOutline,
    embroidery: applyEmbroidery,
    grunge: applyGrunge,
    duotone: applyDuotone,
    shadow: applyShadow
  };

  /* ===== Manager ===== */
  function getSelected() {
    try { return (typeof getSelectedDesign === 'function') ? getSelectedDesign() : null; }
    catch (e) { return null; }
  }
  function isMobileDesign(d) {
    return !!(d && d.imageOriginal && d.image && d.imageOriginal !== d.image);
  }
  function makeThumb(img, maxDim) {
    var w = img.width || img.naturalWidth;
    var h = img.height || img.naturalHeight;
    var s = Math.min(1, maxDim / Math.max(w, h));
    var tc = document.createElement('canvas');
    tc.width = Math.max(1, Math.round(w * s));
    tc.height = Math.max(1, Math.round(h * s));
    tc.getContext('2d').drawImage(img, 0, 0, tc.width, tc.height);
    return tc;
  }
  function setDesignImage(d, result) {
    var isMob = isMobileDesign(d) || (window.Design && window.Design.name === 'OptimizedDesign');
    if (isMob) {
      d.imageOriginal = result;
      var thumb = makeThumb(result, THUMB_MAX);
      d.image = thumb;
      d.width = thumb.width;
      d.height = thumb.height;
      d.originalWidth = thumb.width;
      d.originalHeight = thumb.height;
      d.highResWidth = result.width || result.naturalWidth;
      d.highResHeight = result.height || result.naturalHeight;
    } else {
      d.image = result;
      d.width = result.width || result.naturalWidth;
      d.height = result.height || result.naturalHeight;
      d.originalWidth = d.width;
      d.originalHeight = d.height;
    }
    d.aspectRatio = d.width / d.height;
  }
  function recompute(d) {
    if (!d || !d._sourceImage) return;
    var result = d._sourceImage;
    var list = d.effects || [];
    for (var i = 0; i < list.length; i++) {
      var fn = EFFECT_FNS[list[i].type];
      if (!fn) continue;
      try { result = fn(result, list[i].params || {}); }
      catch (e) { console.error('[EF] ' + list[i].type, e); }
    }
    setDesignImage(d, result);
    try { if (typeof updateControls === 'function') updateControls(); } catch (e) {}
    try { if (typeof updateDesignsList === 'function') updateDesignsList(); } catch (e) {}
    try { if (typeof drawCanvas === 'function') drawCanvas(); } catch (e) {}
  }
  function ensureSource(d) {
    if (d._sourceImage) return;
    d._sourceImage = isMobileDesign(d) ? d.imageOriginal : d.image;
  }
  function applyEffect(d, type, params) {
    if (!d || !EFFECT_FNS[type]) return;
    ensureSource(d);
    if (!d.effects) d.effects = [];
    d.effects = d.effects.filter(function (e) { return e.type !== type; });
    d.effects.push({ type: type, params: params || {} });
    recompute(d);
  }
  function removeEffect(d, type) {
    if (!d || !d.effects) return;
    d.effects = d.effects.filter(function (e) { return e.type !== type; });
    if (d.effects.length === 0) {
      if (d._sourceImage) setDesignImage(d, d._sourceImage);
      d._sourceImage = null;
      try { if (typeof updateControls === 'function') updateControls(); } catch (e) {}
      try { if (typeof updateDesignsList === 'function') updateDesignsList(); } catch (e) {}
      try { if (typeof drawCanvas === 'function') drawCanvas(); } catch (e) {}
    } else recompute(d);
  }
  function removeAllEffects(d) {
    if (!d) return;
    d.effects = [];
    if (d._sourceImage) {
      setDesignImage(d, d._sourceImage);
      d._sourceImage = null;
    }
    try { if (typeof updateControls === 'function') updateControls(); } catch (e) {}
    try { if (typeof updateDesignsList === 'function') updateDesignsList(); } catch (e) {}
    try { if (typeof drawCanvas === 'function') drawCanvas(); } catch (e) {}
  }

  /* ===== UI ===== */
  var EFFECT_UI = {
    halftone: {
      label: '🔘 Semitonos',
      fields: [
        { name: 'size',  label: 'Tamaño de punto', type: 'range', min: 4, max: 20, step: 1, value: 10 },
        { name: 'angle', label: 'Ángulo (°)',     type: 'range', min: 0, max: 90, step: 5, value: 45 }
      ]
    },
    outline: {
      label: '⬛ Contorno',
      fields: [
        { name: 'width', label: 'Grosor (px)', type: 'range', min: 2, max: 20, step: 1, value: 5 },
        { name: 'color', label: 'Color',       type: 'color', value: '#000000' }
      ]
    },
    embroidery: {
      label: '🧵 Bordado',
      fields: [
        { name: 'style',      label: 'Estilo de puntada', type: 'select', value: 'satin',
          options: [
            { value: 'satin', label: 'Satín (paralelo)' },
            { value: 'cross', label: 'Cruzado (cross-stitch)' }
          ]
        },
        { name: 'stitchSize', label: 'Tamaño de puntada (px)', type: 'range', min: 3, max: 12, step: 1, value: 5 },
        { name: 'angle',      label: 'Ángulo (°)',             type: 'range', min: 0, max: 90, step: 5, value: 45 },
        { name: 'depth',      label: 'Relieve 3D',             type: 'range', min: 0, max: 10, step: 1, value: 3 },
        { name: 'intensity',  label: 'Intensidad del hilo (%)',type: 'range', min: 0, max: 100, step: 10, value: 60 }
      ]
    },
    grunge: {
      label: '🌫 Grunge',
      fields: [
        { name: 'intensity', label: 'Intensidad', type: 'range', min: 0.1, max: 0.9, step: 0.05, value: 0.5 }
      ]
    },
    duotone: {
      label: '🎭 Duotono',
      fields: [
        { name: 'shadow',    label: 'Color oscuro', type: 'color', value: '#000000' },
        { name: 'highlight', label: 'Color claro',  type: 'color', value: '#FFFFFF' }
      ]
    },
    shadow: {
      label: '💨 Sombra',
      fields: [
        { name: 'offsetX', label: 'Offset X',   type: 'range', min: -20, max: 20, step: 1, value: 5 },
        { name: 'offsetY', label: 'Offset Y',   type: 'range', min: -20, max: 20, step: 1, value: 5 },
        { name: 'blur',    label: 'Difuminado', type: 'range', min: 0,   max: 30, step: 1, value: 5 },
        { name: 'color',   label: 'Color',      type: 'color', value: '#000000' }
      ]
    }
  };

  function injectStyles() {
    if (document.getElementById('ef-styles')) return;
    var st = document.createElement('style');
    st.id = 'ef-styles';
    st.textContent = [
      '.ef-modal{position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.75);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center}',
      '.ef-modal-card{background:#0b0d17;border:1px solid rgba(0,212,255,.4);border-radius:16px;padding:22px;width:min(430px,92vw);max-height:90vh;overflow-y:auto;box-shadow:0 20px 60px rgba(0,0,0,.8);color:#e2e8f0;font-family:"Exo 2",sans-serif}',
      '.ef-modal-card h3{margin:0 0 14px;font-size:1.1rem;color:#00d4ff}',
      '.ef-field{margin-bottom:12px}',
      '.ef-field label{display:flex;justify-content:space-between;align-items:center;font-size:.85rem;color:#a0b0cc;margin-bottom:5px;font-family:"DM Mono",monospace}',
      '.ef-field label .ef-val{color:#00d4ff;font-weight:600}',
      '.ef-field input[type="range"]{width:100%;accent-color:#00d4ff}',
      '.ef-field input[type="color"]{width:60px;height:32px;border-radius:6px;padding:2px;border:1px solid rgba(0,212,255,.4);background:transparent;cursor:pointer}',
      '.ef-field select{width:100%;padding:8px 10px;border-radius:8px;background:#0f1220;color:#e2e8f0;border:1px solid rgba(0,212,255,.4);font-family:inherit;font-size:.85rem;outline:none;cursor:pointer}',
      '.ef-actions{display:flex;gap:8px;margin-top:16px;justify-content:flex-end;flex-wrap:wrap}',
      '.ef-btn{padding:8px 16px;border-radius:8px;cursor:pointer;font-family:inherit;font-size:.85rem;font-weight:600;border:1px solid rgba(255,255,255,.15);background:rgba(255,255,255,.05);color:#e2e8f0}',
      '.ef-btn:hover{background:rgba(255,255,255,.1)}',
      '.ef-btn.primary{background:linear-gradient(135deg,#0ea5e9,#6366f1);border:none;color:#fff}',
      '.ef-btn.danger{border-color:rgba(244,63,94,.4);color:#f43f5e}',
      '.ef-btn.danger:hover{background:rgba(244,63,94,.15)}'
    ].join('');
    document.head.appendChild(st);
  }

  function openParamsModal(type, currentParams) {
    injectStyles();
    var ui = EFFECT_UI[type];
    if (!ui) return;
    var old = document.getElementById('ef-modal');
    if (old) old.remove();
    var modal = document.createElement('div');
    modal.id = 'ef-modal';
    modal.className = 'ef-modal';
    var params = Object.assign({}, currentParams || {});
    ui.fields.forEach(function (f) {
      if (params[f.name] === undefined) params[f.name] = f.value;
    });
    var fieldsHtml = ui.fields.map(function (f) {
      var v = params[f.name];
      if (f.type === 'range') {
        return '<div class="ef-field"><label>' + f.label +
          ' <span class="ef-val" id="ef-val-' + f.name + '">' + v + '</span></label>' +
          '<input type="range" id="ef-inp-' + f.name + '" min="' + f.min +
          '" max="' + f.max + '" step="' + f.step + '" value="' + v + '"></div>';
      }
      if (f.type === 'select') {
        var opts = (f.options || []).map(function (o) {
          return '<option value="' + o.value + '"' + (v === o.value ? ' selected' : '') + '>' + o.label + '</option>';
        }).join('');
        return '<div class="ef-field"><label>' + f.label +
          '</label><select id="ef-inp-' + f.name + '">' + opts + '</select></div>';
      }
      return '<div class="ef-field"><label>' + f.label +
        '</label><input type="color" id="ef-inp-' + f.name + '" value="' + v + '"></div>';
    }).join('');

    var d = getSelected();
    var hasCurrent = d && d.effects && d.effects.find(function (e) { return e.type === type; });

    modal.innerHTML =
      '<div class="ef-modal-card">' +
        '<h3>' + ui.label + '</h3>' +
        fieldsHtml +
        '<div class="ef-actions">' +
          (hasCurrent ? '<button class="ef-btn danger" id="ef-remove-btn">Quitar efecto</button>' : '') +
          '<button class="ef-btn" id="ef-cancel-btn">Cancelar</button>' +
          '<button class="ef-btn primary" id="ef-apply-btn">Aplicar</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(modal);

    ui.fields.forEach(function (f) {
      if (f.type === 'range') {
        var inp = modal.querySelector('#ef-inp-' + f.name);
        var lbl = modal.querySelector('#ef-val-' + f.name);
        inp.addEventListener('input', function () { lbl.textContent = inp.value; });
      }
    });

    modal.querySelector('#ef-apply-btn').addEventListener('click', function () {
      var finalParams = {};
      ui.fields.forEach(function (f) {
        var inp = modal.querySelector('#ef-inp-' + f.name);
        finalParams[f.name] = f.type === 'range' ? parseFloat(inp.value) : inp.value;
      });
      var d2 = getSelected();
      if (!d2) { alert('Selecciona un diseño primero'); return; }
      var btn = modal.querySelector('#ef-apply-btn');
      btn.disabled = true;
      btn.textContent = 'Aplicando...';
      setTimeout(function () {
        try {
          applyEffect(d2, type, finalParams);
          modal.remove();
        } catch (e) {
          console.error(e);
          alert('Error al aplicar efecto: ' + e.message);
          btn.disabled = false;
          btn.textContent = 'Aplicar';
        }
      }, 100);
    });
    modal.querySelector('#ef-cancel-btn').addEventListener('click', function () { modal.remove(); });
    var rmBtn = modal.querySelector('#ef-remove-btn');
    if (rmBtn) {
      rmBtn.addEventListener('click', function () {
        var d3 = getSelected();
        if (d3) removeEffect(d3, type);
        modal.remove();
      });
    }
    modal.addEventListener('click', function (e) { if (e.target === modal) modal.remove(); });
  }

  function injectToolbarTab() {
    if (document.getElementById('panel-effects')) return true;
    var tabs = document.querySelector('.toolbar-tabs');
    var panels = document.querySelector('.toolbar-panels');
    if (!tabs || !panels) return false;

    var tab = document.createElement('button');
    tab.className = 'tab-btn';
    tab.dataset.panel = 'panel-effects';
    tab.textContent = '✨ Efectos';
    tabs.appendChild(tab);

    var panel = document.createElement('div');
    panel.className = 'toolbar-panel';
    panel.id = 'panel-effects';
    panel.innerHTML =
      '<button class="tb-btn" data-ef="halftone">🔘 Semitonos</button>' +
      '<button class="tb-btn" data-ef="outline">⬛ Contorno</button>' +
      '<button class="tb-btn" data-ef="embroidery">🧵 Bordado</button>' +
      '<button class="tb-btn" data-ef="grunge">🌫 Grunge</button>' +
      '<button class="tb-btn" data-ef="duotone">🎭 Duotono</button>' +
      '<button class="tb-btn" data-ef="shadow">💨 Sombra</button>' +
      '<div class="tb-sep"></div>' +
      '<button class="tb-btn danger" id="ef-removeall-btn">↺ Quitar todos</button>';
    panels.appendChild(panel);

    tab.addEventListener('click', function () {
      document.querySelectorAll('.tab-btn').forEach(function (b) { b.classList.remove('active'); });
      document.querySelectorAll('.toolbar-panel').forEach(function (p) { p.classList.remove('active'); });
      tab.classList.add('active');
      panel.classList.add('active');
    });

    panel.querySelectorAll('[data-ef]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var type = btn.dataset.ef;
        var d = getSelected();
        if (!d) { alert('Selecciona un diseño primero'); return; }
        var cur = d.effects && d.effects.find(function (e) { return e.type === type; });
        openParamsModal(type, cur ? cur.params : null);
      });
    });

    panel.querySelector('#ef-removeall-btn').addEventListener('click', function () {
      var d = getSelected();
      if (!d) return;
      removeAllEffects(d);
    });
    return true;
  }

  function init() {
    if (!document.getElementById('canvas')) return;
    injectToolbarTab();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
  var tries = 0;
  var iv = setInterval(function () {
    if (document.getElementById('panel-effects')) { clearInterval(iv); return; }
    if (++tries > 50) { clearInterval(iv); return; }
    init();
  }, 200);

  window.__EH_EFFECTS__ = { apply: applyEffect, remove: removeEffect, removeAll: removeAllEffects };
})();
