/* ============================================================
   parches-effects.js v5
   - Halftone con MODO PRENDA + MÁSCARA pintable
   - Bordado mejorado (satín + cruzado, specular real)
   - Contorno, Grunge, Duotono, Sombra
   - Todos preservan las dimensiones del diseño
   ============================================================ */
(function () {
  'use strict';

  var THUMB_MAX = 200;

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

  /* ===== HALFTONE v4 (con máscara) ===== */
  function applyHalftone(img, params) {
    var size        = Math.max(4, Math.round(params.size || 10));
    var angle       = ((params.angle || 45) * Math.PI) / 180;
    var shape       = params.shape || 'circle';
    var garment     = params.garmentMode || 'all';
    var solidCutoff = Math.max(0.5, Math.min(1, params.solidCutoff != null ? params.solidCutoff : 0.85));
    var emptyCutoff = Math.max(0, Math.min(0.5, params.emptyCutoff != null ? params.emptyCutoff : 0.15));
    var inkMode     = params.inkMode || 'auto';
    var inkColor    = params.inkColor || '#000000';
    var bgMode      = params.bgMode || 'transparent';
    var bgColor     = params.bgColor || '#ffffff';
    var contrast    = Math.max(0.5, Math.min(2.5, params.contrast || 1));
    var maskCanvas  = params.maskCanvas || null;

    var w = img.naturalWidth || img.width;
    var h = img.naturalHeight || img.height;

    var sc = document.createElement('canvas');
    sc.width = w; sc.height = h;
    var sctx = sc.getContext('2d', { willReadFrequently: true });
    sctx.drawImage(img, 0, 0);
    var srcData = getImgData(sctx, w, h).data;

    var halftoneCanvas = document.createElement('canvas');
    halftoneCanvas.width = w; halftoneCanvas.height = h;
    var octx = halftoneCanvas.getContext('2d');

    if (garment === 'all' && bgMode === 'solid') {
      octx.fillStyle = bgColor;
      octx.fillRect(0, 0, w, h);
    }

    var cosA = Math.cos(angle), sinA = Math.sin(angle);
    var diag = Math.ceil(Math.sqrt(w * w + h * h));
    var half = size / 2;
    var inkRgb = hexToRgb(inkColor);
    var sampleR = Math.max(2, Math.floor(size / 3));

    function sampleColor(px, py, radius) {
      var sumR = 0, sumG = 0, sumB = 0, sumA = 0, count = 0;
      for (var ky = -radius; ky <= radius; ky++) {
        for (var kx = -radius; kx <= radius; kx++) {
          if (kx * kx + ky * ky > radius * radius) continue;
          var ix = Math.round(px + kx), iy = Math.round(py + ky);
          if (ix < 0 || ix >= w || iy < 0 || iy >= h) continue;
          var idx = (iy * w + ix) * 4;
          var a = srcData[idx + 3];
          if (a < 30) continue;
          sumR += srcData[idx] * a;
          sumG += srcData[idx + 1] * a;
          sumB += srcData[idx + 2] * a;
          sumA += a;
          count++;
        }
      }
      if (count === 0 || sumA === 0) return null;
      return { r: sumR / sumA, g: sumG / sumA, b: sumB / sumA, a: sumA / (count * 255) };
    }

    octx.save();
    octx.translate(w / 2, h / 2);
    octx.rotate(angle);
    octx.translate(-w / 2, -h / 2);

    for (var gy = -diag; gy < diag; gy += size) {
      for (var gx = -diag; gx < diag; gx += size) {
        var pcx = gx + half;
        var pcy = gy + half;
        var dx = pcx - w / 2, dy = pcy - h / 2;
        var canvasCx = dx * cosA - dy * sinA + w / 2;
        var canvasCy = dx * sinA + dy * cosA + h / 2;

        var sample = sampleColor(canvasCx, canvasCy, sampleR);
        if (!sample) continue;

        var lum = (0.299 * sample.r + 0.587 * sample.g + 0.114 * sample.b) / 255;
        lum = 0.5 + (lum - 0.5) * contrast;
        lum = Math.max(0, Math.min(1, lum));

        var inkDensity = (garment === 'black') ? lum : (1 - lum);

        var fillR, fillG, fillB;
        if (inkMode === 'auto') {
          var sr = sample.r, sg = sample.g, sb = sample.b;
          var l2 = 0.299 * sr + 0.587 * sg + 0.114 * sb;
          var sat = 1.35;
          fillR = Math.min(255, l2 + (sr - l2) * sat);
          fillG = Math.min(255, l2 + (sg - l2) * sat);
          fillB = Math.min(255, l2 + (sb - l2) * sat);
        } else {
          fillR = inkRgb[0]; fillG = inkRgb[1]; fillB = inkRgb[2];
        }
        octx.fillStyle = 'rgba(' + Math.round(fillR) + ',' + Math.round(fillG) + ',' + Math.round(fillB) + ',' + sample.a.toFixed(2) + ')';

        if (garment === 'all') {
          if (inkDensity < 0.04) continue;
          var areaFracAll = inkDensity;
          if (shape === 'circle') {
            var rA = half * Math.sqrt(areaFracAll);
            octx.beginPath();
            octx.arc(pcx, pcy, rA, 0, Math.PI * 2);
            octx.fill();
          } else {
            var sideA = size * Math.sqrt(areaFracAll);
            octx.fillRect(pcx - sideA / 2, pcy - sideA / 2, sideA, sideA);
          }
          continue;
        }

        if (inkDensity < emptyCutoff) continue;

        if (inkDensity >= solidCutoff) {
          if (shape === 'circle') {
            octx.beginPath();
            octx.arc(pcx, pcy, half, 0, Math.PI * 2);
            octx.fill();
          } else {
            octx.fillRect(pcx - half, pcy - half, size, size);
          }
          continue;
        }

        var normDensity = (inkDensity - emptyCutoff) / (solidCutoff - emptyCutoff);
        normDensity = Math.max(0, Math.min(1, normDensity));

        if (shape === 'circle') {
          var rH = half * Math.sqrt(normDensity);
          if (rH < 0.4) continue;
          octx.beginPath();
          octx.arc(pcx, pcy, rH, 0, Math.PI * 2);
          octx.fill();
        } else {
          var sideH = size * Math.sqrt(normDensity);
          if (sideH < 0.8) continue;
          octx.fillRect(pcx - sideH / 2, pcy - sideH / 2, sideH, sideH);
        }
      }
    }
    octx.restore();

    if (!maskCanvas) return halftoneCanvas;

    var out = document.createElement('canvas');
    out.width = w; out.height = h;
    var outCtx = out.getContext('2d');
    outCtx.imageSmoothingEnabled = false;

    // Capa 1: original en zonas NO pintadas
    var l1 = document.createElement('canvas');
    l1.width = w; l1.height = h;
    var l1ctx = l1.getContext('2d');
    l1ctx.imageSmoothingEnabled = false;
    l1ctx.drawImage(img, 0, 0);
    l1ctx.globalCompositeOperation = 'destination-out';
    l1ctx.drawImage(maskCanvas, 0, 0, w, h);

    // Capa 2: halftone en zonas pintadas
    var l2 = document.createElement('canvas');
    l2.width = w; l2.height = h;
    var l2ctx = l2.getContext('2d');
    l2ctx.imageSmoothingEnabled = false;
    l2ctx.drawImage(halftoneCanvas, 0, 0);
    l2ctx.globalCompositeOperation = 'destination-in';
    l2ctx.drawImage(maskCanvas, 0, 0, w, h);

    outCtx.drawImage(l1, 0, 0);
    outCtx.drawImage(l2, 0, 0);
    return out;
  }

  /* ===== OUTLINE (inner stroke) ===== */
  function applyOutline(img, params) {
    var width = Math.max(1, Math.round(params.width || 5));
    var color = params.color || '#000000';
    var w = img.naturalWidth || img.width;
    var h = img.naturalHeight || img.height;

    var sc = document.createElement('canvas');
    sc.width = w; sc.height = h;
    var sctx = sc.getContext('2d', { willReadFrequently: true });
    sctx.drawImage(img, 0, 0);
    var srcData = getImgData(sctx, w, h).data;

    var integral = new Int32Array((w + 1) * (h + 1));
    for (var y = 0; y < h; y++) {
      var rowSum = 0;
      for (var x = 0; x < w; x++) {
        var alpha = srcData[(y * w + x) * 4 + 3];
        rowSum += (alpha < 128) ? 1 : 0;
        integral[(y + 1) * (w + 1) + (x + 1)] = integral[y * (w + 1) + (x + 1)] + rowSum;
      }
    }
    function rectSum(x1, y1, x2, y2) {
      if (x1 < 0) x1 = 0; if (y1 < 0) y1 = 0;
      if (x2 >= w) x2 = w - 1; if (y2 >= h) y2 = h - 1;
      if (x1 > x2 || y1 > y2) return 0;
      return integral[(y2 + 1) * (w + 1) + (x2 + 1)]
           - integral[y1 * (w + 1) + (x2 + 1)]
           - integral[(y2 + 1) * (w + 1) + x1]
           + integral[y1 * (w + 1) + x1];
    }

    var out = document.createElement('canvas');
    out.width = w; out.height = h;
    var octx = out.getContext('2d');
    var outData = octx.createImageData(w, h);
    var rgb = hexToRgb(color);

    for (var yy = 0; yy < h; yy++) {
      for (var xx = 0; xx < w; xx++) {
        var idx = (yy * w + xx) * 4;
        var a = srcData[idx + 3];
        if (a < 128) { outData.data[idx + 3] = 0; continue; }
        var nearEdge = (xx < width || yy < width || xx >= w - width || yy >= h - width);
        var nearTrans = rectSum(xx - width, yy - width, xx + width, yy + width) > 0;
        if (nearEdge || nearTrans) {
          outData.data[idx] = rgb[0];
          outData.data[idx + 1] = rgb[1];
          outData.data[idx + 2] = rgb[2];
          outData.data[idx + 3] = 255;
        } else {
          outData.data[idx] = srcData[idx];
          outData.data[idx + 1] = srcData[idx + 1];
          outData.data[idx + 2] = srcData[idx + 2];
          outData.data[idx + 3] = a;
        }
      }
    }
    octx.putImageData(outData, 0, 0);
    return out;
  }

  /* ===== BORDADO v3 (specular real) ===== */
  function applyEmbroidery(img, params) {
    var stitchSize = Math.max(3, Math.round(params.stitchSize || 8));
    var angle = ((params.angle || 45) * Math.PI) / 180;
    var depth = Math.max(0, Math.min(10, params.depth != null ? params.depth : 7));
    var intensity = Math.max(0, Math.min(1, (params.intensity != null ? params.intensity : 85) / 100));
    var style = params.style || 'satin';
    var gapEvery = Math.max(2, Math.round(params.gapEvery || 5));
    var lightAngle = ((params.lightAngle != null ? params.lightAngle : 225) * Math.PI) / 180;

    var w = img.naturalWidth || img.width;
    var h = img.naturalHeight || img.height;

    var sc = document.createElement('canvas');
    sc.width = w; sc.height = h;
    var sctx = sc.getContext('2d', { willReadFrequently: true });
    sctx.drawImage(img, 0, 0);
    var srcData = getImgData(sctx, w, h).data;

    var out = document.createElement('canvas');
    out.width = w; out.height = h;
    var octx = out.getContext('2d');
    var outData = octx.createImageData(w, h);

    var cosA = Math.cos(angle), sinA = Math.sin(angle);
    var lx = Math.cos(lightAngle), ly = Math.sin(lightAngle);
    var lyr = -lx * sinA + ly * cosA;

    var depthNorm = depth / 10;
    var half = stitchSize / 2;

    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var idx = (y * w + x) * 4;
        var alpha = srcData[idx + 3];
        if (alpha === 0) { outData.data[idx + 3] = 0; continue; }

        var r0 = srcData[idx], g0 = srcData[idx + 1], b0 = srcData[idx + 2];
        var u = x * cosA + y * sinA;
        var v = -x * sinA + y * cosA;

        var diffuse = 1.0;
        var specular = 0.0;
        var outAlpha = alpha;

        if (style === 'cross') {
          var cellU = Math.floor(u / stitchSize);
          var cellV = Math.floor(v / stitchSize);
          var cu = (u - cellU * stitchSize) / stitchSize;
          var cv = (v - cellV * stitchSize) / stitchSize;

          var d1 = Math.abs(cu - cv);
          var d2 = Math.abs(cu + cv - 1);
          var hw = 0.28;

          var onD1 = d1 < hw;
          var onD2 = d2 < hw && !onD1;

          if (onD1) {
            var t = d1 / hw;
            var prof = Math.cos(t * Math.PI / 2);
            var t2 = t * t;
            var t4 = t2 * t2;
            var groove = 1 - (t4 * t4) * 0.55;
            var xS = t / 0.35;
            var spec = xS < 1 ? (1 - xS * xS) : 0;
            diffuse = 0.55 + 0.45 * prof * groove * (0.3 + 0.7 * depthNorm) * (0.4 + 0.6 * intensity);
            specular = 0.9 * spec * depthNorm * intensity;
          } else if (onD2) {
            var t2b = d2 / hw;
            var prof2 = Math.cos(t2b * Math.PI / 2);
            var u2 = t2b * t2b;
            var u4 = u2 * u2;
            var groove2 = 1 - (u4 * u4) * 0.55;
            var xS2 = t2b / 0.35;
            var spec2 = xS2 < 1 ? (1 - xS2 * xS2) : 0;
            diffuse = 0.45 + 0.45 * prof2 * groove2 * (0.3 + 0.7 * depthNorm) * (0.4 + 0.6 * intensity);
            specular = 0.7 * spec2 * depthNorm * intensity;
          } else {
            outAlpha = Math.round(alpha * 0.08);
            diffuse = 0.25;
            specular = 0;
          }
        } else {
          var threadPos = ((u % stitchSize) + stitchSize) % stitchSize;
          var d = Math.abs(threadPos - half) / half;

          var prof3 = Math.cos(d * Math.PI / 2);
          var d2b = d * d;
          var d4 = d2b * d2b;
          var groove3 = 1 - (d4 * d4) * 0.55;

          var centerShift = 0.1 * lyr;
          var dSpec = Math.abs(d - centerShift);
          var xS3 = dSpec / 0.35;
          var spec3 = xS3 < 1 ? (1 - xS3 * xS3) : 0;

          diffuse = 0.55 + 0.45 * prof3 * groove3 * (0.3 + 0.7 * depthNorm) * (0.4 + 0.6 * intensity);
          specular = 1.0 * spec3 * depthNorm * intensity;

          var stitchLen = stitchSize * gapEvery;
          var vMod = ((v % stitchLen) + stitchLen) % stitchLen;
          var gapW = Math.max(0.5, stitchSize * 0.13);
          var gapFade = 1;
          if (vMod < gapW) gapFade = 0.35 + 0.65 * (vMod / gapW);
          else if (vMod > stitchLen - gapW) gapFade = 0.35 + 0.65 * ((stitchLen - vMod) / gapW);
          diffuse *= gapFade;
          specular *= gapFade;
        }

        var rD = r0 * diffuse;
        var gD = g0 * diffuse;
        var bD = b0 * diffuse;
        var lum = 0.299 * rD + 0.587 * gD + 0.114 * bD;
        var sat = 1.0 + 0.3 * intensity;
        rD = lum + (rD - lum) * sat;
        gD = lum + (gD - lum) * sat;
        bD = lum + (bD - lum) * sat;

        var r = rD + 255 * specular;
        var g = gD + 255 * specular;
        var b = bD + 255 * specular;

        outData.data[idx] = Math.min(255, Math.max(0, r));
        outData.data[idx + 1] = Math.min(255, Math.max(0, g));
        outData.data[idx + 2] = Math.min(255, Math.max(0, b));
        outData.data[idx + 3] = Math.max(0, Math.min(255, Math.round(outAlpha)));
      }
    }
    octx.putImageData(outData, 0, 0);
    return out;
  }

  /* ===== GRUNGE ===== */
  function applyGrunge(img, params) {
    var intensity = Math.max(0.05, Math.min(0.95, params.intensity || 0.5));
    var w = img.naturalWidth || img.width;
    var h = img.naturalHeight || img.height;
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
    sctx.drawImage(img, 0, 0);
    var srcData = getImgData(sctx, w, h);
    var threshold = intensity * 255;
    for (var j = 0; j < srcData.data.length; j += 4) {
      if (srcData.data[j + 3] === 0) continue;
      if (bnData[j] < threshold) srcData.data[j + 3] = 0;
    }
    sctx.putImageData(srcData, 0, 0);
    return sc;
  }

  /* ===== DUOTONO ===== */
  function applyDuotone(img, params) {
    var shadowHex = params.shadow || '#000000';
    var highlightHex = params.highlight || '#FFFFFF';
    var w = img.naturalWidth || img.width;
    var h = img.naturalHeight || img.height;
    var sc = document.createElement('canvas');
    sc.width = w; sc.height = h;
    var sctx = sc.getContext('2d', { willReadFrequently: true });
    sctx.drawImage(img, 0, 0);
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

  /* ===== SOMBRA ===== */
  function applyShadow(img, params) {
    var offsetX = Math.round(params.offsetX || 5);
    var offsetY = Math.round(params.offsetY || 5);
    var blur = Math.max(0, Math.round(params.blur || 5));
    var color = params.color || '#000000';
    var w = img.naturalWidth || img.width;
    var h = img.naturalHeight || img.height;

    var out = document.createElement('canvas');
    out.width = w; out.height = h;
    var octx = out.getContext('2d');

    octx.save();
    try { octx.filter = 'blur(' + blur + 'px)'; } catch (e) {}
    octx.drawImage(img, offsetX, offsetY, w, h);
    octx.filter = 'none';
    octx.globalCompositeOperation = 'source-in';
    octx.fillStyle = color;
    octx.fillRect(0, 0, w, h);
    octx.restore();

    octx.globalCompositeOperation = 'source-over';
    octx.drawImage(img, 0, 0, w, h);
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
      d.highResWidth = result.width || result.naturalWidth;
      d.highResHeight = result.height || result.naturalHeight;
    } else {
      d.image = result;
    }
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
      hasMask: true,
      hint: 'En modo prenda, las zonas del color de la prenda se vuelven transparentes. Pinta una máscara para aplicar el efecto solo en algunas zonas.',
      fields: [
        { name: 'garmentMode', label: 'Tipo de aplicación', type: 'select', value: 'all',
          options: [
            { value: 'all',   label: 'Todo el diseño (halftone clásico)' },
            { value: 'black', label: 'Prenda negra (solo zonas oscuras)' },
            { value: 'white', label: 'Prenda blanca (solo zonas claras)' }
          ]
        },
        { name: 'size',        label: 'Tamaño de punto (px)', type: 'range', min: 4, max: 20, step: 1, value: 10 },
        { name: 'angle',       label: 'Ángulo (°)',           type: 'range', min: 0, max: 90, step: 5, value: 45 },
        { name: 'shape',       label: 'Forma', type: 'select', value: 'circle',
          options: [{ value: 'circle', label: 'Círculo' }, { value: 'square', label: 'Cuadrado' }] },
        { name: 'solidCutoff', label: 'Zona sólida desde (0–1)', type: 'range', min: 0.5, max: 1, step: 0.05, value: 0.85 },
        { name: 'emptyCutoff', label: 'Zona vacía hasta (0–1)',  type: 'range', min: 0, max: 0.5, step: 0.05, value: 0.15 },
        { name: 'contrast',    label: 'Contraste', type: 'range', min: 0.5, max: 2.5, step: 0.1, value: 1.0 },
        { name: 'inkMode',     label: 'Color de tinta', type: 'select', value: 'auto',
          options: [{ value: 'auto', label: 'Automático (color del diseño)' }, { value: 'mono', label: 'Monocromo' }] },
        { name: 'inkColor',    label: 'Tinta (si monocromo)', type: 'color', value: '#000000' },
        { name: 'bgMode',      label: 'Fondo (solo "Todo")', type: 'select', value: 'transparent',
          options: [{ value: 'transparent', label: 'Transparente' }, { value: 'solid', label: 'Sólido' }] },
        { name: 'bgColor',     label: 'Color de fondo', type: 'color', value: '#ffffff' }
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
      hasPresets: true,
      fields: [
        { name: 'style',      label: 'Estilo', type: 'select', value: 'satin',
          options: [{ value: 'satin', label: 'Satín (paralelo)' }, { value: 'cross', label: 'Cruzado (X)' }] },
        { name: 'stitchSize', label: 'Tamaño de puntada (px)', type: 'range', min: 3, max: 14, step: 1, value: 8 },
        { name: 'angle',      label: 'Ángulo (°)',             type: 'range', min: 0, max: 90, step: 5, value: 45 },
        { name: 'depth',      label: 'Relieve 3D',             type: 'range', min: 0, max: 10, step: 1, value: 7 },
        { name: 'intensity',  label: 'Intensidad (%)',         type: 'range', min: 0, max: 100, step: 5, value: 85 },
        { name: 'gapEvery',   label: 'Cada N puntadas',        type: 'range', min: 2, max: 8, step: 1, value: 5 },
        { name: 'lightAngle', label: 'Dirección de luz (°)',   type: 'range', min: 0, max: 360, step: 15, value: 225 }
      ]
    },
    grunge: {
      label: '🌫 Grunge',
      fields: [{ name: 'intensity', label: 'Intensidad', type: 'range', min: 0.1, max: 0.9, step: 0.05, value: 0.5 }]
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
      '.ef-modal-card{background:#0b0d17;border:1px solid rgba(0,212,255,.4);border-radius:16px;padding:22px;width:min(460px,94vw);max-height:92vh;overflow-y:auto;box-shadow:0 20px 60px rgba(0,0,0,.8);color:#e2e8f0;font-family:"Exo 2",sans-serif}',
      '.ef-modal-card h3{margin:0 0 10px;font-size:1.1rem;color:#00d4ff}',
      '.ef-hint{padding:8px 10px;margin-bottom:12px;font-size:.72rem;color:#a0b0cc;background:rgba(0,212,255,.08);border:1px solid rgba(0,212,255,.2);border-radius:8px;line-height:1.4}',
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
      '.ef-btn.danger:hover{background:rgba(244,63,94,.15)}',
      '.ef-presets{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px}'
    ].join('');
    document.head.appendChild(st);
  }

  /* ===== Editor de máscara (pintar zonas) ===== */
  function openMaskEditor(img, currentMask, onSave) {
    injectStyles();
    var maxW = Math.min(window.innerWidth - 40, 900);
    var maxH = Math.min(window.innerHeight - 260, 680);
    var imgW = img.naturalWidth || img.width;
    var imgH = img.naturalHeight || img.height;
    var scale = Math.min(maxW / imgW, maxH / imgH, 1);
    var dispW = Math.max(100, Math.round(imgW * scale));
    var dispH = Math.max(100, Math.round(imgH * scale));

    var modal = document.createElement('div');
    modal.className = 'ef-modal';
    modal.id = 'ef-mask-modal';
    modal.innerHTML =
      '<div class="ef-modal-card" style="width:min(940px,96vw);max-width:940px;">' +
        '<h3>✏️ Editar máscara de semitonos</h3>' +
        '<div class="ef-hint">Pinta (verde) las zonas donde quieres aplicar el semitono. Las zonas sin pintar quedan como el diseño original.</div>' +
        '<div style="text-align:center;">' +
          '<div style="position:relative;display:inline-block;line-height:0;background:#0f172a;border:1px solid rgba(0,212,255,.3);border-radius:8px;overflow:hidden;">' +
            '<img id="ef-mask-src" style="display:block;width:' + dispW + 'px;height:' + dispH + 'px;max-width:none;user-select:none;" draggable="false">' +
            '<canvas id="ef-mask-canvas" width="' + dispW + '" height="' + dispH + '" style="position:absolute;left:0;top:0;cursor:crosshair;touch-action:none;opacity:0.55;"></canvas>' +
          '</div>' +
        '</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:12px;">' +
          '<label style="display:flex;align-items:center;gap:6px;font-size:.85rem;color:#a0b0cc;font-family:\'DM Mono\',monospace;">' +
            'Pincel' +
            '<input type="range" id="ef-brush-size" min="8" max="140" value="40" style="width:110px;accent-color:#00d4ff;">' +
            '<span id="ef-brush-size-val" style="color:#00d4ff;min-width:24px;text-align:right;">40</span>' +
          '</label>' +
          '<label style="display:flex;align-items:center;gap:6px;font-size:.85rem;color:#a0b0cc;font-family:\'DM Mono\',monospace;cursor:pointer;">' +
            '<input type="checkbox" id="ef-mask-erase" style="accent-color:#f43f5e;">' +
            'Borrador' +
          '</label>' +
          '<button type="button" class="ef-btn" id="ef-mask-clear">Limpiar</button>' +
          '<button type="button" class="ef-btn" id="ef-mask-invert">Invertir</button>' +
          '<span style="flex:1;"></span>' +
          '<button type="button" class="ef-btn" id="ef-mask-cancel">Cancelar</button>' +
          '<button type="button" class="ef-btn primary" id="ef-mask-save">Guardar máscara</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(modal);

    var srcEl = modal.querySelector('#ef-mask-src');
    var maskCanvas = modal.querySelector('#ef-mask-canvas');
    var maskCtx = maskCanvas.getContext('2d');

    var tmp = document.createElement('canvas');
    tmp.width = dispW; tmp.height = dispH;
    tmp.getContext('2d').drawImage(img, 0, 0, dispW, dispH);
    srcEl.src = tmp.toDataURL('image/png');

    if (currentMask) {
      try { maskCtx.drawImage(currentMask, 0, 0, dispW, dispH); } catch (e) {}
    }

    var painting = false;
    var brushSize = 40;
    var eraseMode = false;
    var lastPos = null;

    function getPos(e) {
      var rect = maskCanvas.getBoundingClientRect();
      var cx, cy;
      if (e.touches && e.touches.length) { cx = e.touches[0].clientX; cy = e.touches[0].clientY; }
      else { cx = e.clientX; cy = e.clientY; }
      return {
        x: (cx - rect.left) * (maskCanvas.width / rect.width),
        y: (cy - rect.top) * (maskCanvas.height / rect.height)
      };
    }
    function paintLine(from, to) {
      if (!from || !to) return;
      maskCtx.save();
      maskCtx.globalCompositeOperation = eraseMode ? 'destination-out' : 'source-over';
      maskCtx.strokeStyle = '#00ff9f';
      maskCtx.fillStyle = '#00ff9f';
      maskCtx.lineWidth = brushSize;
      maskCtx.lineCap = 'round';
      maskCtx.lineJoin = 'round';
      maskCtx.beginPath();
      maskCtx.moveTo(from.x, from.y);
      maskCtx.lineTo(to.x, to.y);
      maskCtx.stroke();
      maskCtx.beginPath();
      maskCtx.arc(to.x, to.y, brushSize / 2, 0, Math.PI * 2);
      maskCtx.fill();
      maskCtx.restore();
    }
    function onStart(e) {
      e.preventDefault();
      painting = true;
      var pos = getPos(e);
      lastPos = pos;
      paintLine(pos, pos);
    }
    function onMove(e) {
      if (!painting) return;
      e.preventDefault();
      var pos = getPos(e);
      paintLine(lastPos, pos);
      lastPos = pos;
    }
    function onEnd() { painting = false; lastPos = null; }

    maskCanvas.addEventListener('mousedown', onStart);
    maskCanvas.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onEnd);
    maskCanvas.addEventListener('touchstart', onStart, { passive: false });
    maskCanvas.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onEnd);

    modal.querySelector('#ef-brush-size').addEventListener('input', function () {
      brushSize = parseInt(this.value, 10);
      modal.querySelector('#ef-brush-size-val').textContent = brushSize;
    });
    modal.querySelector('#ef-mask-erase').addEventListener('change', function () {
      eraseMode = this.checked;
    });
    modal.querySelector('#ef-mask-clear').addEventListener('click', function () {
      maskCtx.clearRect(0, 0, maskCanvas.width, maskCanvas.height);
    });
    modal.querySelector('#ef-mask-invert').addEventListener('click', function () {
      var imgData = maskCtx.getImageData(0, 0, maskCanvas.width, maskCanvas.height);
      var d = imgData.data;
      for (var i = 0; i < d.length; i += 4) {
        if (d[i + 3] > 128) {
          d[i + 3] = 0;
        } else {
          d[i] = 0; d[i + 1] = 255; d[i + 2] = 159; d[i + 3] = 255;
        }
      }
      maskCtx.putImageData(imgData, 0, 0);
    });
    modal.querySelector('#ef-mask-cancel').addEventListener('click', function () {
      modal.remove();
    });
    modal.querySelector('#ef-mask-save').addEventListener('click', function () {
      var imgData = maskCtx.getImageData(0, 0, maskCanvas.width, maskCanvas.height).data;
      var hasPaint = false;
      for (var i = 3; i < imgData.length; i += 4) {
        if (imgData[i] > 128) { hasPaint = true; break; }
      }
      if (!hasPaint) {
        onSave(null);
      } else {
        var fullMask = document.createElement('canvas');
        fullMask.width = imgW;
        fullMask.height = imgH;
        var fmctx = fullMask.getContext('2d');
        fmctx.imageSmoothingEnabled = false;
        fmctx.drawImage(maskCanvas, 0, 0, imgW, imgH);
        onSave(fullMask);
      }
      modal.remove();
    });
    modal.addEventListener('click', function (e) {
      if (e.target === modal) modal.remove();
    });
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
    ui.fields.forEach(function (f) { if (params[f.name] === undefined) params[f.name] = f.value; });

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

    var hintHtml = ui.hint ? '<div class="ef-hint">' + ui.hint + '</div>' : '';
    var presetsHtml = '';
    if (ui.hasPresets) {
      presetsHtml =
        '<div class="ef-presets">' +
          '<button type="button" class="ef-btn" data-preset="parche_satin">🧵 Parche satín</button>' +
          '<button type="button" class="ef-btn" data-preset="satin_diag">🧵 Satín diagonal</button>' +
          '<button type="button" class="ef-btn" data-preset="cross_classic">✖️ Cross clásico</button>' +
          '<button type="button" class="ef-btn" data-preset="cross_fine">✖️ Cross fino</button>' +
        '</div>';
    }
    var maskHtml = '';
    if (ui.hasMask) {
      maskHtml =
        '<div class="ef-mask-section" style="margin-top:12px;padding:10px;border:1px dashed rgba(0,212,255,.3);border-radius:8px;">' +
          '<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">' +
            '<span style="font-size:.85rem;color:#a0b0cc;font-family:\'DM Mono\',monospace;">Máscara (opcional)</span>' +
            '<span id="ef-mask-status" style="font-size:.72rem;color:#00d4ff;margin-left:auto;"></span>' +
          '</div>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
            '<button type="button" class="ef-btn" id="ef-mask-edit-btn">✏️ Editar máscara</button>' +
            '<button type="button" class="ef-btn danger" id="ef-mask-clear-btn" style="display:none;">🗑 Quitar máscara</button>' +
          '</div>' +
        '</div>';
    }

    var d = getSelected();
    var hasCurrent = d && d.effects && d.effects.find(function (e) { return e.type === type; });

    modal.innerHTML =
      '<div class="ef-modal-card">' +
        '<h3>' + ui.label + '</h3>' +
        hintHtml +
        presetsHtml +
        fieldsHtml +
        maskHtml +
        '<div class="ef-actions">' +
          (hasCurrent ? '<button type="button" class="ef-btn danger" id="ef-remove-btn">Quitar efecto</button>' : '') +
          '<button type="button" class="ef-btn" id="ef-cancel-btn">Cancelar</button>' +
          '<button type="button" class="ef-btn primary" id="ef-apply-btn">Aplicar</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(modal);

    ui.fields.forEach(function (f) {
      if (f.type === 'range') {
        var inp = modal.querySelector('#ef-inp-' + f.name);
        var lbl = modal.querySelector('#ef-val-' + f.name);
        if (inp && lbl) inp.addEventListener('input', function () { lbl.textContent = inp.value; });
      }
    });

    // Presets de bordado
    if (ui.hasPresets) {
      var presetsMap = {
        parche_satin:  { style: 'satin', stitchSize: 6,  angle: 0,  depth: 8, intensity: 90, gapEvery: 4, lightAngle: 225 },
        satin_diag:    { style: 'satin', stitchSize: 8,  angle: 45, depth: 7, intensity: 85, gapEvery: 5, lightAngle: 225 },
        cross_classic: { style: 'cross', stitchSize: 10, angle: 0,  depth: 7, intensity: 85, gapEvery: 3, lightAngle: 225 },
        cross_fine:    { style: 'cross', stitchSize: 6,  angle: 0,  depth: 6, intensity: 80, gapEvery: 3, lightAngle: 225 }
      };
      modal.querySelectorAll('[data-preset]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var preset = presetsMap[btn.dataset.preset];
          if (!preset) return;
          Object.keys(preset).forEach(function (k) {
            var inp = modal.querySelector('#ef-inp-' + k);
            if (inp) {
              inp.value = preset[k];
              var lbl = modal.querySelector('#ef-val-' + k);
              if (lbl) lbl.textContent = preset[k];
            }
          });
        });
      });
    }

    // Máscara: acciones
    if (ui.hasMask) {
      var maskEditBtn = modal.querySelector('#ef-mask-edit-btn');
      var maskClearBtn = modal.querySelector('#ef-mask-clear-btn');
      var maskStatus = modal.querySelector('#ef-mask-status');
      var updateMaskUI = function () {
        if (params.maskCanvas) {
          maskStatus.textContent = '✓ Máscara activa';
          maskStatus.style.color = '#00ff9f';
          maskClearBtn.style.display = 'inline-block';
        } else {
          maskStatus.textContent = 'Sin máscara';
          maskStatus.style.color = '#a0b0cc';
          maskClearBtn.style.display = 'none';
        }
      };
      updateMaskUI();

      maskEditBtn.addEventListener('click', function () {
        var d3 = getSelected();
        if (!d3) { alert('Selecciona un diseño primero'); return; }
        var baseImg = d3._sourceImage || (isMobileDesign(d3) ? d3.imageOriginal : d3.image);
        if (!baseImg) { alert('No hay imagen base'); return; }
        openMaskEditor(baseImg, params.maskCanvas || null, function (newMask) {
          params.maskCanvas = newMask;
          updateMaskUI();
        });
      });
      maskClearBtn.addEventListener('click', function () {
        params.maskCanvas = null;
        updateMaskUI();
      });
    }

    modal.querySelector('#ef-apply-btn').addEventListener('click', function () {
      var finalParams = {};
      ui.fields.forEach(function (f) {
        var inp = modal.querySelector('#ef-inp-' + f.name);
        if (!inp) return;
        finalParams[f.name] = f.type === 'range' ? parseFloat(inp.value) : inp.value;
      });
      if (ui.hasMask && params.maskCanvas) {
        finalParams.maskCanvas = params.maskCanvas;
      }
      var d2 = getSelected();
      if (!d2) { alert('Selecciona un diseño primero'); return; }
      var btn = modal.querySelector('#ef-apply-btn');
      btn.disabled = true;
      btn.textContent = 'Aplicando...';
      setTimeout(function () {
        try { applyEffect(d2, type, finalParams); modal.remove(); }
        catch (e) {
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
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  var tries = 0;
  var iv = setInterval(function () {
    if (document.getElementById('panel-effects')) { clearInterval(iv); return; }
    if (++tries > 50) { clearInterval(iv); return; }
    init();
  }, 200);

  window.__EH_EFFECTS__ = { apply: applyEffect, remove: removeEffect, removeAll: removeAllEffects };
})();
