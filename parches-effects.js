/* ============================================================
   parches-effects.js v6
   - Halftone: modo prenda negra / prenda blanca / clásico.
     Colores cromáticos quedan SÓLIDOS, solo acromáticos se halftonean.
   - Bordado, Contorno, Grunge, Duotono, Sombra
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

  /* ===== HALFTONE v5 — modo prenda con detección de color ===== */
  function applyHalftone(img, params) {
    var size         = Math.max(4, Math.round(params.size || 10));
    var angle        = ((params.angle || 45) * Math.PI) / 180;
    var shape        = params.shape || 'circle';
    var garment      = params.garmentMode || 'all'; // 'all' | 'black' | 'white'
    var solidCutoff  = Math.max(0.5, Math.min(1, params.solidCutoff != null ? params.solidCutoff : 0.85));
    var emptyCutoff  = Math.max(0, Math.min(0.5, params.emptyCutoff != null ? params.emptyCutoff : 0.15));
    var satThreshold = Math.max(0.05, Math.min(0.5, params.satThreshold != null ? params.satThreshold : 0.15));
    var inkMode      = params.inkMode || 'auto';
    var inkColor     = params.inkColor || '#000000';
    var contrast     = Math.max(0.5, Math.min(2.5, params.contrast || 1));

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

    var cosA = Math.cos(angle), sinA = Math.sin(angle);
    var diag = Math.ceil(Math.sqrt(w * w + h * h));
    var half = size / 2;
    var inkRgb = hexToRgb(inkColor);
    var sampleR = Math.max(2, Math.floor(size / 3));
    var chromaThreshold = satThreshold * 255;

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

        // Saturación cromática (diferencia max-min)
        var maxC = Math.max(sample.r, sample.g, sample.b);
        var minC = Math.min(sample.r, sample.g, sample.b);
        var chroma = maxC - minC;
        var isAchromatic = chroma <= chromaThreshold;

        // Luminosidad
        var lum = (0.299 * sample.r + 0.587 * sample.g + 0.114 * sample.b) / 255;
        lum = 0.5 + (lum - 0.5) * contrast;
        lum = Math.max(0, Math.min(1, lum));

        // Color de relleno
        var fillR, fillG, fillB;
        if (inkMode === 'auto') {
          var sr = sample.r, sg = sample.g, sb = sample.b;
          var l2 = 0.299 * sr + 0.587 * sg + 0.114 * sb;
          var satBoost = 1.35;
          fillR = Math.min(255, l2 + (sr - l2) * satBoost);
          fillG = Math.min(255, l2 + (sg - l2) * satBoost);
          fillB = Math.min(255, l2 + (sb - l2) * satBoost);
        } else {
          fillR = inkRgb[0]; fillG = inkRgb[1]; fillB = inkRgb[2];
        }
        octx.fillStyle = 'rgba(' + Math.round(fillR) + ',' + Math.round(fillG) + ',' + Math.round(fillB) + ',' + sample.a.toFixed(2) + ')';

        function drawSolid() {
          octx.fillRect(pcx - half, pcy - half, size, size);
        }
        function drawDot(frac) {
          frac = Math.max(0, Math.min(1, frac));
          if (shape === 'circle') {
            var r = half * Math.sqrt(frac);
            if (r < 0.4) return;
            octx.beginPath();
            octx.arc(pcx, pcy, r, 0, Math.PI * 2);
            octx.fill();
          } else {
            var side = size * Math.sqrt(frac);
            if (side < 0.8) return;
            octx.fillRect(pcx - side / 2, pcy - side / 2, side, side);
          }
        }

        // Modo clásico: todo el diseño con halftone
        if (garment === 'all') {
          var inkDensityAll = 1 - lum;
          if (inkDensityAll < 0.04) continue;
          drawDot(inkDensityAll);
          continue;
        }

        // Modo prenda: colores cromáticos quedan SÓLIDOS
        if (!isAchromatic) {
          drawSolid();
          continue;
        }

        // Acromático en modo prenda
        var achromDensity;
        if (garment === 'black') {
          // Prenda negra: oscuro = transparente (tela se ve), claro = sólido
          achromDensity = lum;
        } else {
          // Prenda blanca: claro = transparente (tela se ve), oscuro = sólido
          achromDensity = 1 - lum;
        }

        if (achromDensity < emptyCutoff) continue;
        if (achromDensity >= solidCutoff) {
          drawSolid();
          continue;
        }

        var normDensity = (achromDensity - emptyCutoff) / (solidCutoff - emptyCutoff);
        drawDot(normDensity);
      }
    }
    octx.restore();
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

  /* ===== BORDADO ===== */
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
      hint: 'Prenda negra: solo se aplica halftone a los colores negros/oscuros, el resto de colores queda sólido. Prenda blanca: solo a los blancos/claros.',
      fields: [
        { name: 'garmentMode', label: 'Tipo de aplicación', type: 'select', value: 'black',
          options: [
            { value: 'black', label: 'Prenda negra — solo oscuros' },
            { value: 'white', label: 'Prenda blanca — solo claros' },
            { value: 'all',   label: 'Clásico — todo el diseño' }
          ]
        },
        { name: 'size',         label: 'Tamaño de punto (px)',   type: 'range', min: 4, max: 20, step: 1, value: 10 },
        { name: 'angle',        label: 'Ángulo (°)',             type: 'range', min: 0, max: 90, step: 5, value: 45 },
        { name: 'shape',        label: 'Forma', type: 'select', value: 'circle',
          options: [{ value: 'circle', label: 'Círculo' }, { value: 'square', label: 'Cuadrado' }] },
        { name: 'satThreshold', label: 'Sensibilidad al color (0–0.5)', type: 'range', min: 0.05, max: 0.5, step: 0.05, value: 0.15 },
        { name: 'solidCutoff',  label: 'Zona sólida desde (0.5–1)',    type: 'range', min: 0.5, max: 1,   step: 0.05, value: 0.85 },
        { name: 'emptyCutoff',  label: 'Zona vacía hasta (0–0.5)',     type: 'range', min: 0,   max: 0.5, step: 0.05, value: 0.15 },
        { name: 'contrast',     label: 'Contraste',                    type: 'range', min: 0.5, max: 2.5, step: 0.1,  value: 1.0 },
        { name: 'inkMode',      label: 'Color de tinta', type: 'select', value: 'auto',
          options: [{ value: 'auto', label: 'Automático (color del diseño)' }, { value: 'mono', label: 'Monocromo' }] },
        { name: 'inkColor',     label: 'Tinta (si monocromo)', type: 'color', value: '#000000' }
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

    var d = getSelected();
    var hasCurrent = d && d.effects && d.effects.find(function (e) { return e.type === type; });

    modal.innerHTML =
      '<div class="ef-modal-card">' +
        '<h3>' + ui.label + '</h3>' +
        hintHtml +
        presetsHtml +
        fieldsHtml +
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

    modal.querySelector('#ef-apply-btn').addEventListener('click', function () {
      var finalParams = {};
      ui.fields.forEach(function (f) {
        var inp = modal.querySelector('#ef-inp-' + f.name);
        if (!inp) return;
        finalParams[f.name] = f.type === 'range' ? parseFloat(inp.value) : inp.value;
      });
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
