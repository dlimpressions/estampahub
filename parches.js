/* ============================================================
   parches.js — v2 con autenticación por token para crowdsourcing
   Cargar SIEMPRE al final del <body>, después de todos los scripts.
   ============================================================ */
(function () {
  'use strict';

  const FORM_SCRIPT_ID  = 'AKfycbyg5T9tQG4NeQYydRAYSPHFgDiUHDtR8HnT9P84yNHW1G4eGLa3Z_niQxDlKVo_Keitdg';
  const CROWD_SCRIPT_ID = 'AKfycby7tPsabkyiBcVdoLOHzVadzuF2KLnodP7plV0Rl2Oa8GBDK-ZXR96AEzzqSRDiA8YvKw';

  function normalizeBooleans(obj) {
    if (!obj || typeof obj !== 'object') return obj;
    if (Array.isArray(obj)) { obj.forEach(normalizeBooleans); return obj; }
    for (const k in obj) {
      if (!Object.prototype.hasOwnProperty.call(obj, k)) continue;
      const v = obj[k];
      if (k === 'pagado' || k === 'seleccionada') {
        obj[k] = (v === true || v === 'true' || v === 'TRUE' || v === 1 || v === '1' || v === 'si' || v === 'SI');
      } else if (v && typeof v === 'object') {
        normalizeBooleans(v);
      }
    }
    return obj;
  }

  /* 1) Wrapper de fetch:
        - DTF/OC (form): detecta success:false y lanza error real
        - Crowdsourcing: guarda token en sessionStorage, lo añade a
          siguientes peticiones, normaliza booleanos, guarda email del
          diseñador para evitar el prompt()                            */
  if (window.fetch && !window.__ehPatchedFetch) {
    window.__ehPatchedFetch = true;
    const _fetch = window.fetch.bind(window);

    window.fetch = function (input, init) {
      let urlStr = typeof input === 'string' ? input : (input && input.url) || '';
      const isCrowd = urlStr.indexOf(CROWD_SCRIPT_ID) !== -1;
      const isForm  = urlStr.indexOf(FORM_SCRIPT_ID)  !== -1;
      const method  = (init && init.method ? String(init.method) : 'GET').toUpperCase();

      // 1.a) Añadir token a peticiones de crowdsourcing si existe
      if (isCrowd && typeof input === 'string' && !/[?&]token=/.test(urlStr)) {
        try {
          const t = sessionStorage.getItem('eh_crowd_token');
          if (t) {
            urlStr += (urlStr.indexOf('?') === -1 ? '?' : '&') + 'token=' + encodeURIComponent(t);
            input = urlStr;
          }
        } catch (e) {}
      }

      return _fetch(input, init).then(async function (res) {
        try {
          if (isForm && method === 'POST') {
            const clone = res.clone();
            const text = await clone.text();
            let json = null;
            try { json = text ? JSON.parse(text) : null; } catch (e) {}
            if (json && json.success === false) {
              throw new Error(json.message || json.error || 'El servidor rechazó el envío');
            }
            return res;
          }

          if (isCrowd) {
            const clone = res.clone();
            const text = await clone.text();
            let json = null;
            try { json = text ? JSON.parse(text) : null; } catch (e) { return res; }

            normalizeBooleans(json);

            if (json && json.token) {
              try {
                sessionStorage.setItem('eh_crowd_token', String(json.token));
                sessionStorage.setItem('eh_crowd_role', String(json.rol || ''));
              } catch (e) {}
            }
            if (json && json.email) {
              try { window.__ehLastDesignerEmail = String(json.email).trim(); } catch (e) {}
            }

            return new Response(JSON.stringify(json), {
              status: 200,
              statusText: 'OK',
              headers: { 'Content-Type': 'application/json' }
            });
          }
        } catch (err) {
          if (err && /El servidor rechazó el envío/.test(err.message || '')) throw err;
        }
        return res;
      });
    };
  }

  /* 2) prompt() del correo del diseñador: si el backend ya devuelve email, no pregunta */
  if (!window.__ehPatchedPrompt) {
    window.__ehPatchedPrompt = true;
    const _prompt = window.prompt ? window.prompt.bind(window) : null;
    window.prompt = function (msg, def) {
      try {
        if (window.__ehLastDesignerEmail && /correo/i.test(String(msg || ''))) {
          const e = window.__ehLastDesignerEmail;
          window.__ehLastDesignerEmail = '';
          return e;
        }
      } catch (e) {}
      return _prompt ? _prompt(msg, def) : def;
    };
  }

  function defineBridge(name, getter, setter) {
    try {
      Object.defineProperty(window, name, {
        configurable: true, enumerable: false, get: getter, set: setter
      });
    } catch (e) {}
  }

  /* 3) Editor (index.html) */
  const isEditor = !!document.getElementById('canvas') && typeof window.drawCanvas === 'function';
  if (isEditor) {
    let okDesigns = false; try { void designs; okDesigns = true; } catch (e) {}
    if (okDesigns) defineBridge('designs', function () { return designs; }, function (v) { designs = v; });

    let okSel = false; try { void selectedDesignId; okSel = true; } catch (e) {}
    if (okSel) defineBridge('selectedDesignId', function () { return selectedDesignId; }, function (v) { selectedDesignId = v; });

    let okZoom = false; try { void canvasZoom; okZoom = true; } catch (e) {}
    if (okZoom) defineBridge('canvasZoom', function () { return canvasZoom; }, function (v) { canvasZoom = v; });

    let okAll = false; try { void allDesigns; okAll = true; } catch (e) {}
    if (okAll) defineBridge('allDesigns', function () { return allDesigns; }, function (v) { allDesigns = v; });

    const rb = document.getElementById('remove-btn');
    if (rb) {
      rb.addEventListener('click', function () {
        setTimeout(function () {
          try { if (typeof syncDesignsRef === 'function') syncDesignsRef(); } catch (e) {}
        }, 0);
      });
    }

    const ocCanvas = document.getElementById('oc-bono-canvas');
    if (ocCanvas) {
      ocCanvas.width = 1080;
      ocCanvas.height = 680;
      ocCanvas.style.width = '100%';
      ocCanvas.style.height = 'auto';
      ocCanvas.style.maxWidth = '100%';
      ocCanvas.style.borderRadius = '18px';
      ocCanvas.style.background = '#111827';
    }

    const tbLP = document.getElementById('tb-lock-proportion');
    const origLP = document.getElementById('lock-proportion');
    if (tbLP && origLP) {
      tbLP.addEventListener('change', function () {
        origLP.checked = tbLP.checked;
        origLP.dispatchEvent(new Event('change', { bubbles: true }));
      });
      origLP.addEventListener('change', function () {
        tbLP.checked = origLP.checked;
      });
    }

    if (!document.querySelector('.status-bar-new')) {
      const host = document.getElementById('app-root') || document.body;
      const footer = host.querySelector('footer');
      const bar = document.createElement('div');
      bar.className = 'status-bar-new';
      bar.innerHTML =
        '<div class="status-item-n"><span class="status-dot-n"></span><span>Listo</span></div>' +
        '<div class="status-item-n"><span>Lienzo:</span><span class="val" id="status-canvas-size">58cm × 100cm</span></div>' +
        '<div class="status-item-n"><span>Diseño:</span><span class="val" id="status-design-size">—</span></div>' +
        '<div class="status-item-n"><span>Total:</span><span class="val" id="status-design-count">0</span></div>' +
        '<div class="status-spacer-n"></div>' +
        '<div class="status-keys-n">Ctrl+D duplicar · Supr eliminar · Flechas mover · Ctrl+Rueda zoom</div>';
      if (footer && footer.parentNode) footer.parentNode.insertBefore(bar, footer);
      else host.appendChild(bar);
    }

    setInterval(function () {
      try {
        const count = document.getElementById('status-design-count');
        if (count) {
          let n = 0;
          try { n = Array.isArray(designs) ? designs.length : 0; }
          catch (e) { n = (window.designs && window.designs.length) || 0; }
          count.textContent = String(n);
        }
        const size = document.getElementById('status-design-size');
        const origSize = document.getElementById('size-info');
        if (size && origSize) size.textContent = origSize.textContent || '—';
        const canv = document.getElementById('status-canvas-size');
        const origCanv = document.getElementById('canvas-size-label');
        if (canv && origCanv) canv.textContent = origCanv.textContent;
      } catch (e) {}
    }, 500);
  }

  /* 4) Página móvil (mobile.html) */
  const isMobilePage = !!document.getElementById('editor-iframe');
  if (isMobilePage) {
    document.addEventListener('click', function (e) {
      const t = e.target && e.target.closest ? e.target.closest('#l-oc') : null;
      if (t) {
        e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
        window.location.href = 'termofijadoras.html?oc=1';
      }
    }, true);

    function redirectIfMobOC() {
      const oc = document.getElementById('mob-oc-overlay');
      if (oc && oc.style.display && oc.style.display !== 'none') {
        window.location.href = 'termofijadoras.html?oc=1';
      }
    }
    try {
      new MutationObserver(redirectIfMobOC).observe(document.body, {
        childList: true, subtree: true, attributes: true, attributeFilter: ['style']
      });
      setInterval(redirectIfMobOC, 1500);
    } catch (e) {}

    document.addEventListener('submit', function (e) {
      const form = e.target;
      if (!form || form.tagName !== 'FORM') return;
      const wrap = form.closest ? form.closest('#mob-dtf-overlay, #mob-oc-overlay') : null;
      if (!wrap) return;
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();

      if (wrap.id === 'mob-oc-overlay') {
        window.location.href = 'termofijadoras.html?oc=1';
        return;
      }

      const iframe = document.getElementById('editor-iframe');
      const ew = iframe && iframe.contentWindow;
      if (!ew) { alert('Editor no disponible'); return; }

      const origId = wrap.id.replace(/^mob-/, '');
      const origWrap = ew.document.getElementById(origId);
      if (!origWrap) { alert('Formulario no disponible'); return; }
      const origForm = origWrap.querySelector('form');
      if (!origForm) { alert('Formulario no disponible'); return; }

      const elems = form.querySelectorAll('input,textarea,select');
      elems.forEach(function (el) {
        const key = el.id || el.name;
        if (!key) return;
        const orig = ew.document.getElementById(key) || origForm.querySelector('[name="' + key + '"]');
        if (!orig) return;

        if (el.type === 'file') {
          if (el.files && el.files.length) {
            try {
              const dt = new DataTransfer();
              for (let i = 0; i < el.files.length; i++) dt.items.add(el.files[i]);
              orig.files = dt.files;
            } catch (err) {}
          }
        } else if (el.type === 'checkbox' || el.type === 'radio') {
          orig.checked = el.checked;
        } else {
          orig.value = el.value;
        }
        try {
          orig.dispatchEvent(new Event('input', { bubbles: true }));
          orig.dispatchEvent(new Event('change', { bubbles: true }));
        } catch (err) {}
      });

      const cloneStatus = wrap.querySelector('#dtf-status');
      const origStatus  = origWrap.querySelector('#dtf-status');
      if (origId === 'dtf-overlay' && cloneStatus) {
        cloneStatus.textContent = '⏳ Enviando...';
        const iv = setInterval(function () {
          if (origStatus && origStatus.textContent) {
            cloneStatus.textContent = origStatus.textContent;
            if (/✅|❌/.test(origStatus.textContent)) clearInterval(iv);
          }
        }, 300);
        setTimeout(function () { clearInterval(iv); }, 20000);
      }

      try {
        origForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      } catch (err) {
        alert('Error al enviar: ' + (err && err.message ? err.message : err));
      }
    }, true);

    function syncMobProfile() {
      const mob = document.getElementById('mob-profile-overlay');
      if (!mob || !mob.style.display || mob.style.display === 'none') return;
      const iframe = document.getElementById('editor-iframe');
      const ew = iframe && iframe.contentWindow;
      if (!ew) return;
      setTimeout(function () {
        mob.querySelectorAll('[id^="profile-"]').forEach(function (dst) {
          if (dst.id === 'profile-photo') return;
          const src = ew.document.getElementById(dst.id);
          if (src) dst.textContent = src.textContent;
        });
        const dstPhoto = mob.querySelector('#profile-photo');
        const srcPhoto = ew.document.getElementById('profile-photo');
        if (dstPhoto && srcPhoto && srcPhoto.src) dstPhoto.src = srcPhoto.src;
      }, 120);
    }
    try {
      new MutationObserver(syncMobProfile).observe(document.body, {
        childList: true, subtree: true, attributes: true, attributeFilter: ['style']
      });
      setInterval(syncMobProfile, 1200);
    } catch (e) {}
  }

  /* 5) termofijadoras.html: ?oc=1 → abrir formulario */
  if (document.getElementById('oc-overlay') && !isMobilePage && !isEditor) {
    try {
      const p = new URLSearchParams(location.search);
      if (p.get('oc') === '1') {
        setTimeout(function () {
          const b = document.getElementById('open-oc-btn');
          if (b) b.click();
        }, 150);
      }
    } catch (e) {}
  }

  try { window.__EH_PARCHES_LOADED__ = 'v2'; } catch (e) {}
})();
