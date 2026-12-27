/* ============================================================
   parches-desktop-perf.js
   - Cachea una miniatura para Design.draw() → acelera el editor
     con diseños de alta resolución (sin tocar la calidad de export).
   - Sincroniza #tb-width-input / #tb-height-input al cambiar de diseño.
   Cargar en index.html DESPUÉS del <script> inline principal.
   ============================================================ */
(function () {
  'use strict';

  var MAX_DRAW_DIM = 800;

  /* ---- 1) Cache de miniatura para Design.draw() ---- */
  function patchDesignDraw() {
    if (typeof Design === 'undefined' || !Design.prototype) return false;
    if (Design.prototype.__ehPatchedDraw) return true;
    var origDraw = Design.prototype.draw;
    Design.prototype.draw = function () {
      var img = this.image;
      if (!img) return origDraw.call(this);
      var w = img.naturalWidth || img.width || 0;
      var h = img.naturalHeight || img.height || 0;
      if (!w || !h || (w <= MAX_DRAW_DIM && h <= MAX_DRAW_DIM)) {
        return origDraw.call(this);
      }
      if (!this._ehDrawThumb || this._ehDrawThumbFor !== img) {
        var scale = MAX_DRAW_DIM / Math.max(w, h);
        var tc = document.createElement('canvas');
        tc.width  = Math.max(1, Math.round(w * scale));
        tc.height = Math.max(1, Math.round(h * scale));
        tc.getContext('2d').drawImage(img, 0, 0, tc.width, tc.height);
        this._ehDrawThumb = tc;
        this._ehDrawThumbFor = img;
      }
      var saved = this.image;
      this.image = this._ehDrawThumb;
      try { return origDraw.call(this); }
      finally { this.image = saved; }
    };
    Design.prototype.__ehPatchedDraw = true;
    return true;
  }

  /* ---- 2) Wrapper de updateControls: sincroniza tb inputs ---- */
  function patchUpdateControls() {
    if (typeof window.updateControls !== 'function') return false;
    if (window.__ehUpdateControlsPatched) return true;
    var orig = window.updateControls;
    window.updateControls = function () {
      orig.apply(this, arguments);
      try {
        var wi = document.getElementById('width-input');
        var hi = document.getElementById('height-input');
        var tbW = document.getElementById('tb-width-input');
        var tbH = document.getElementById('tb-height-input');
        if (wi && tbW && tbW.value !== wi.value) tbW.value = wi.value;
        if (hi && tbH && tbH.value !== hi.value) tbH.value = hi.value;
      } catch (e) {}
    };
    window.__ehUpdateControlsPatched = true;
    return true;
  }

  /* ---- 3) Sincroniza tb-height cuando lock-proportion calcula el alto ---- */
  function patchLockHeightSync() {
    if (window.__ehLockHeightSyncPatched) return;
    var hi = document.getElementById('height-input');
    var tbH = document.getElementById('tb-height-input');
    if (!hi || !tbH) return;
    var sync = function () {
      if (hi.value !== tbH.value) tbH.value = hi.value;
    };
    ['width-input', 'height-input'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener('input', function () { setTimeout(sync, 0); });
    });
    window.__ehLockHeightSyncPatched = true;
  }

  function applyAll() {
    var a = patchDesignDraw();
    var b = patchUpdateControls();
    patchLockHeightSync();
    return a && b;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', applyAll);
  } else {
    applyAll();
  }

  var tries = 0;
  var iv = setInterval(function () {
    if (applyAll() || ++tries > 50) clearInterval(iv);
  }, 200);
})();
