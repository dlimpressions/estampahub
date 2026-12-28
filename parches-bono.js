/* ============================================================
   parches-bono.js
   - Rediseña completamente el bono OC (canvas 1080x680)
   - Texto grande, ticket con muescas, barcode, código único
   - Captura los datos del formulario OC automáticamente
   Cargar en index.html, mobile.html y termofijadoras.html
   (antes de </body>)
   ============================================================ */
(function () {
  'use strict';

  var orderData = null;

  // Captura de datos del formulario OC antes de que se resetee
  document.addEventListener('submit', function (e) {
    if (!e.target || e.target.id !== 'oc-form') return;
    var g = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ''; };
    orderData = {
      name: g('oc-name'),
      email: g('oc-email'),
      phone: g('oc-phone'),
      city: g('oc-city'),
      product: g('oc-product'),
      qty: parseInt(g('oc-qty'), 10) || 1,
      cashback: 20000
    };
    window.__ehLastOrder = orderData;
  }, true);

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function hashStr(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return ('00000000' + (h >>> 0).toString(16).toUpperCase()).slice(-6);
  }

  function fitText(ctx, text, maxWidth, maxSize, minSize, weight, family) {
    var size = maxSize;
    while (size > minSize) {
      ctx.font = (weight || 700) + ' ' + size + 'px ' + (family || '"Exo 2", sans-serif');
      if (ctx.measureText(text).width <= maxWidth) return size;
      size -= 2;
    }
    return minSize;
  }

  function drawBarcode(ctx, x, y, w, h, str, color) {
    ctx.save();
    var seed = 0;
    for (var i = 0; i < str.length; i++) seed = (seed * 31 + str.charCodeAt(i)) >>> 0;
    function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
    var cx = x;
    ctx.fillStyle = color || '#ffffff';
    while (cx < x + w) {
      var bw = 2 + Math.floor(rnd() * 4) * 2;
      if (cx + bw > x + w) bw = x + w - cx;
      var gap = 2 + Math.floor(rnd() * 2) * 2;
      ctx.fillRect(cx, y, bw, h);
      cx += bw + gap;
    }
    ctx.restore();
  }

  function drawProBono(canvas, data) {
    if (!canvas) return;
    var W = 1080, H = 680;
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, W, H);

    data = data || orderData || window.__ehLastOrder || {
      name: 'Cliente EstampaHub', email: '', phone: '', city: '',
      product: 'Termofijadora plana profesional', qty: 1, cashback: 20000
    };
    var cash = Number(data.cashback) || 20000;
    var now = new Date();
    var dateStr = now.toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric' });
    var code = 'EH-' + hashStr(data.name + dateStr + data.phone) + '-20K';

    // Fondo fuera del ticket transparente; dibujamos sombra del ticket
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 12;
    rr(ctx, 26, 22, W - 52, H - 44, 36);
    var bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#060b1a');
    bg.addColorStop(0.45, '#0b1733');
    bg.addColorStop(1, '#160b2c');
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.restore();

    // Muescas de ticket a los lados
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath(); ctx.arc(26, H / 2, 28, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(W - 26, H / 2, 28, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Re-dibujar borde del ticket (con muescas)
    ctx.save();
    ctx.strokeStyle = 'rgba(0,212,255,0.45)';
    ctx.lineWidth = 2.5;
    rr(ctx, 26, 22, W - 52, H - 44, 36);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,209,102,0.35)';
    ctx.lineWidth = 1;
    rr(ctx, 36, 32, W - 72, H - 64, 28);
    ctx.stroke();
    ctx.restore();

    // Resplandores decorativos
    var g1 = ctx.createRadialGradient(180, 80, 0, 180, 80, 320);
    g1.addColorStop(0, 'rgba(0,212,255,0.16)');
    g1.addColorStop(1, 'transparent');
    ctx.fillStyle = g1;
    ctx.fillRect(40, 30, 420, 300);

    var g2 = ctx.createRadialGradient(W - 160, 120, 0, W - 160, 120, 300);
    g2.addColorStop(0, 'rgba(123,47,255,0.18)');
    g2.addColorStop(1, 'transparent');
    ctx.fillStyle = g2;
    ctx.fillRect(W - 460, 30, 420, 300);

    // Header: logo + título + badge
    ctx.save();
    rr(ctx, 64, 54, 54, 54, 14);
    var lg = ctx.createLinearGradient(64, 54, 118, 108);
    lg.addColorStop(0, '#00d4ff');
    lg.addColorStop(1, '#7b2fff');
    ctx.fillStyle = lg;
    ctx.fill();
    ctx.fillStyle = '#02101c';
    ctx.font = '900 18px "Exo 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('DTF', 91, 82);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 22px "Exo 2", sans-serif';
    ctx.fillText('ESTAMPAHUB', 132, 76);
    ctx.fillStyle = '#8fa8c8';
    ctx.font = '500 12px "DM Mono", monospace';
    ctx.fillText('TERMOFIJADORAS PROFESIONALES', 132, 96);

    // Badge derecho
    rr(ctx, W - 320, 56, 256, 38, 19);
    ctx.fillStyle = 'rgba(0,255,159,0.10)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,255,159,0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#baffdf';
    ctx.font = '700 13px "DM Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('BONO OFICIAL · ' + code, W - 192, 80);
    ctx.restore();

    // Monto principal
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8fe9ff';
    ctx.font = '700 17px "DM Mono", monospace';
    ctx.fillText('BONO CASHBACK PARA IMPRESIÓN DTF', W / 2, 158);

    var amount = '$' + cash.toLocaleString('es-CO');
    var grad = ctx.createLinearGradient(W / 2 - 280, 0, W / 2 + 280, 0);
    grad.addColorStop(0, '#fff3c4');
    grad.addColorStop(0.35, '#ffbc42');
    grad.addColorStop(0.65, '#ffd166');
    grad.addColorStop(1, '#fff8dc');
    ctx.shadowColor = 'rgba(255,188,66,0.55)';
    ctx.shadowBlur = 32;
    ctx.fillStyle = grad;
    ctx.font = '900 128px "Exo 2", sans-serif';
    ctx.fillText(amount, W / 2, 268);
    ctx.shadowBlur = 0;

    // COP al lado
    ctx.fillStyle = 'rgba(255,243,196,0.8)';
    ctx.font = '700 28px "Exo 2", sans-serif';
    ctx.fillText('COP', W / 2 + 320, 258);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 20px "Exo 2", sans-serif';
    ctx.fillText('Por la compra de tu termofijadora plana profesional', W / 2, 310);
    ctx.restore();

    // Línea divisoria tipo ticket punteado
    ctx.save();
    ctx.strokeStyle = 'rgba(0,212,255,0.28)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(72, 334);
    ctx.lineTo(W - 72, 334);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Panel izquierdo: datos del cliente
    ctx.save();
    rr(ctx, 64, 356, 636, 250, 18);
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,212,255,0.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#7dd3fc';
    ctx.font = '700 12px "DM Mono", monospace';
    ctx.fillText('DATOS DEL BENEFICIARIO', 88, 386);

    // Nombre
    var nameSize = fitText(ctx, data.name || 'Cliente', 560, 28, 16, 800, '"Exo 2", sans-serif');
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 ' + nameSize + 'px "Exo 2", sans-serif';
    ctx.fillText((data.name || 'Cliente').toUpperCase(), 88, 424);

    // Ciudad y teléfono
    ctx.fillStyle = '#9ab0cf';
    ctx.font = '500 13px "DM Mono", monospace';
    ctx.fillText('CIUDAD', 88, 458);
    ctx.fillText('WHATSAPP', 360, 458);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 20px "Exo 2", sans-serif';
    ctx.fillText(data.city || '—', 88, 484);
    ctx.fillText(data.phone || '—', 360, 484);

    // Equipo + cantidad
    ctx.fillStyle = '#9ab0cf';
    ctx.font = '500 13px "DM Mono", monospace';
    ctx.fillText('EQUIPO ADQUIRIDO', 88, 522);
    var prodLine = (data.product || 'Termofijadora plana') + '  ·  ' + (data.qty || 1) + ' ud.';
    var prodSize = fitText(ctx, prodLine, 560, 20, 13, 700, '"Exo 2", sans-serif');
    ctx.fillStyle = '#d7f6ff';
    ctx.font = '700 ' + prodSize + 'px "Exo 2", sans-serif';
    ctx.fillText(prodLine, 88, 550);

    // Fecha emisión
    ctx.fillStyle = '#9ab0cf';
    ctx.font = '500 13px "DM Mono", monospace';
    ctx.fillText('FECHA DE EMISIÓN', 88, 584);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 17px "Exo 2", sans-serif';
    ctx.fillText(dateStr, 260, 584);
    ctx.restore();

    // Panel derecho: código de bono + barcode
    ctx.save();
    rr(ctx, 716, 356, 300, 250, 18);
    ctx.fillStyle = 'rgba(255,188,66,0.06)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,188,66,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.font = '700 12px "DM Mono", monospace';
    ctx.fillText('CÓDIGO DE REDENCIÓN', 866, 386);

    drawBarcode(ctx, 740, 404, 252, 82, code, '#ffd166');
    ctx.strokeStyle = 'rgba(255,209,102,0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(740, 404, 252, 82);

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 24px "DM Mono", monospace';
    ctx.fillText(code, 866, 518);

    ctx.fillStyle = '#9ab0cf';
    ctx.font = '500 12px "DM Mono", monospace';
    ctx.fillText('Presenta este bono al enviar', 866, 552);
    ctx.fillText('tu próximo montaje DTF', 866, 570);
    ctx.restore();

    // Footer
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(154,176,207,0.7)';
    ctx.font = '500 12px "DM Mono", monospace';
    ctx.fillText('*Bono personal e intransferible · Válido para impresión DTF · EstampaHub', W / 2, 644);
    ctx.restore();
  }

  window.__ehDrawProBono = drawProBono;

  function hookBono() {
    var canvas = document.getElementById('oc-bono-canvas');
    var resultCard = document.getElementById('oc-result-card');
    if (!canvas || !resultCard) return;

    // Asegurar tamaño correcto siempre
    canvas.width = 1080;
    canvas.height = 680;
    canvas.style.width = '100%';
    canvas.style.height = 'auto';
    canvas.style.maxWidth = '100%';

    // Observar cuando aparece el resultado
    if (!resultCard.__ehBonoObs) {
      resultCard.__ehBonoObs = true;
      var obs = new MutationObserver(function () {
        if (resultCard.style.display && resultCard.style.display !== 'none') {
          setTimeout(function () {
            drawProBono(canvas, orderData || window.__ehLastOrder);
          }, 60);
        }
      });
      obs.observe(resultCard, { attributes: true, attributeFilter: ['style'] });
    }

    // Redibujar justo antes de descargar
    var dl = document.getElementById('oc-download');
    if (dl && !dl.__ehBonoDl) {
      dl.__ehBonoDl = true;
      dl.addEventListener('click', function () {
        drawProBono(canvas, orderData || window.__ehLastOrder);
      }, true);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hookBono);
  else hookBono();

  var tries = 0;
  var iv = setInterval(function () {
    hookBono();
    if (++tries > 40) clearInterval(iv);
  }, 250);
})();
