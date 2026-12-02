/* ==========================================================================
   Hydrochrome Design Veracruz · v2
   Sin librerías. Cada efecto es opcional: si algo falla, la página se ve completa.
   ========================================================================== */
(function () {
  'use strict';

  /* Único lugar donde vive el número de WhatsApp (formato internacional, sin +).
     Si queda vacío, los botones y el formulario de WhatsApp se ocultan solos. */
  var WHATSAPP = '522291173629';

  var doc = document.documentElement;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var mqDesk = window.matchMedia('(min-width: 900px)');
  var mqNav = window.matchMedia('(min-width: 1280px)');
  var HEADER = 68;

  function safe(fn) { try { fn(); } catch (e) { if (window.console) console.warn('[hc]', e); } }
  function clamp(n, a, b) { return Math.min(b, Math.max(a, n)); }
  function waUrl(msg) { return 'https://wa.me/' + WHATSAPP + (msg ? '?text=' + encodeURIComponent(msg) : ''); }
  function openUrl(url) {
    var a = document.createElement('a');
    a.href = url; a.target = '_blank'; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
  }

  /* ---------- WhatsApp: todos los botones leen el número de la constante ---------- */
  function initWhatsApp() {
    var links = $$('[data-wa]');
    if (!WHATSAPP) {
      links.forEach(function (a) { a.hidden = true; });
      var f = $('#form-wa'); if (f) f.hidden = true;
      return;
    }
    links.forEach(function (a) {
      a.href = waUrl(a.getAttribute('data-wa'));
      a.target = '_blank'; a.rel = 'noopener';
    });
  }

  /* ---------- Cargador (máximo 2.2 s) ---------- */
  function initLoader() {
    var loader = $('#loader');
    var pct = $('#loader-pct');
    var hero = $('.hero');
    var done = false;
    var t0 = performance.now();
    function finish() {
      if (done) return; done = true;
      if (loader) {
        loader.classList.add('is-done');
        setTimeout(function () { if (loader.parentNode) loader.parentNode.removeChild(loader); }, 700);
      }
      if (hero) hero.classList.add('go');
    }
    function tick(now) {
      var t = clamp((now - t0) / 1700, 0, 1);
      var e = 1 - Math.pow(1 - t, 3);
      if (pct) pct.textContent = String(Math.round(e * 100)).padStart(3, '0');
      if (t < 1 && !done) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
    var loaded = new Promise(function (res) {
      if (document.readyState === 'complete') res(); else window.addEventListener('load', res, { once: true });
    });
    var wait = new Promise(function (res) { setTimeout(res, reduce ? 150 : 1500); });
    Promise.all([loaded, wait]).then(finish);
    setTimeout(finish, 2200); /* tope duro */
  }

  /* ---------- Menú móvil + sección actual ---------- */
  function initMenu() {
    var burger = $('#burger'), nav = $('#nav');
    if (!burger || !nav) return;
    function set(open) {
      nav.classList.toggle('open', open);
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
      burger.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
      document.body.style.overflow = open ? 'hidden' : '';
    }
    burger.addEventListener('click', function () { set(!nav.classList.contains('open')); });
    $$('a', nav).forEach(function (a) { a.addEventListener('click', function () { set(false); }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && nav.classList.contains('open')) { set(false); burger.focus(); } });
    var onChange = function () { if (mqNav.matches) set(false); };
    if (mqNav.addEventListener) mqNav.addEventListener('change', onChange); else mqNav.addListener(onChange);

    /* sección actual */
    if (!('IntersectionObserver' in window)) return;
    var links = $$('.nav__list a');
    var map = {};
    links.forEach(function (a) { map[a.hash.slice(1)] = a; });
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var a = map[en.target.id];
        if (!a || !en.isIntersecting) return;
        links.forEach(function (l) { l.classList.remove('is-cur'); });
        a.classList.add('is-cur');
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(map).forEach(function (id) { var s = document.getElementById(id); if (s) spy.observe(s); });
  }

  /* ---------- Revelado al hacer scroll (con respaldo por geometría) ---------- */
  function initReveal() {
    var els = $$('.rv');
    function show(el) { el.classList.add('in'); }
    if (!('IntersectionObserver' in window) || reduce) { els.forEach(show); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { show(en.target); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
    els.forEach(function (el) { io.observe(el); });
    function sweep() {
      var h = window.innerHeight;
      els.forEach(function (el) {
        if (el.classList.contains('in')) return;
        var r = el.getBoundingClientRect();
        if (r.top < h * 0.97 && r.bottom > 0) { show(el); io.unobserve(el); }
      });
    }
    var raf = 0;
    function req() { if (raf) return; raf = requestAnimationFrame(function () { raf = 0; sweep(); }); }
    window.addEventListener('scroll', req, { passive: true });
    window.addEventListener('resize', req);
    window.addEventListener('load', req);
    setTimeout(sweep, 2000);
    sweep();
  }

  /* ---------- Scroll: barra de progreso + escena del cromado ---------- */
  function initScroll() {
    var bar = $('#progress');
    var stage = $('#stage');
    var enabled = false;
    function ease(t) { return 1 - Math.pow(1 - t, 3); }
    function applyStage() {
      if (!stage) return;
      enabled = mqDesk.matches && !reduce;
      stage.classList.toggle('stage--on', enabled);
      if (!enabled) ['--cy', '--cx', '--sc', '--co'].forEach(function (p) { stage.style.removeProperty(p); });
      update();
    }
    function update() {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      if (bar) bar.style.transform = 'scaleX(' + (max > 0 ? clamp(window.scrollY / max, 0, 1) : 0).toFixed(4) + ')';
      if (stage && enabled) {
        var r = stage.getBoundingClientRect();
        var pin = window.innerHeight - HEADER;
        var total = r.height - pin;
        var p = total > 0 ? clamp((HEADER - r.top) / total, 0, 1) : 1;
        var e = ease(clamp(p / 0.78, 0, 1));
        stage.style.setProperty('--cy', (20 * (1 - e)).toFixed(2) + '%');
        stage.style.setProperty('--cx', (27 * (1 - e)).toFixed(2) + '%');
        stage.style.setProperty('--sc', (1.14 - 0.14 * e).toFixed(4));
        stage.style.setProperty('--co', clamp((p - 0.45) / 0.3, 0, 1).toFixed(3));
      }
    }
    var raf = 0;
    function req() { if (raf) return; raf = requestAnimationFrame(function () { raf = 0; update(); }); }
    window.addEventListener('scroll', req, { passive: true });
    window.addEventListener('resize', function () { applyStage(); });
    if (mqDesk.addEventListener) mqDesk.addEventListener('change', applyStage);
    applyStage();
  }

  /* ---------- Portada: marcadores de la foto ---------- */
  function initHero() {
    var marks = $$('.mk'), items = $$('#legend li');
    if (!marks.length) return;
    var cur = 1, hover = false;
    function set(k) {
      k = String(k);
      marks.forEach(function (m) { m.classList.toggle('is-on', m.getAttribute('data-k') === k); });
      items.forEach(function (li) { li.classList.toggle('is-on', li.getAttribute('data-k') === k); });
    }
    set(1);
    if (!reduce) setInterval(function () { if (hover || document.hidden) return; cur = cur % 5 + 1; set(cur); }, 2400);
    marks.concat(items).forEach(function (el) {
      var k = el.getAttribute('data-k');
      el.addEventListener('mouseenter', function () { hover = true; cur = +k; set(k); });
      el.addEventListener('mouseleave', function () { hover = false; });
      el.addEventListener('focus', function () { hover = true; cur = +k; set(k); });
      el.addEventListener('blur', function () { hover = false; });
      el.addEventListener('click', function () { cur = +k; set(k); });
    });
  }

  /* ---------- Estado abierto / cerrado (horario L-V 10:00 a 19:00, hora del centro de México) ---------- */
  function initStatus() {
    var el = $('#status');
    if (!el || !window.Intl || !Intl.DateTimeFormat) return;
    var txt = $('span', el);
    var fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Mexico_City', weekday: 'short', hour: 'numeric', minute: 'numeric', hour12: false });
    function update() {
      var parts = fmt.formatToParts(new Date());
      var get = function (t) { var p = parts.filter(function (x) { return x.type === t; })[0]; return p ? p.value : ''; };
      var wd = get('weekday');
      var h = parseInt(get('hour'), 10); if (h === 24) h = 0;
      var m = parseInt(get('minute'), 10);
      var mins = h * 60 + m;
      var open = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].indexOf(wd) > -1 && mins >= 600 && mins < 1140;
      el.classList.toggle('open', open);
      txt.textContent = open ? 'Abierto ahora · atendemos hasta las 19:00' : 'Fuera de horario · atendemos L–V de 10:00 a 19:00';
    }
    update();
    setInterval(update, 60000);
  }

  /* ---------- Proceso Hydrographics (esquema animado en bucle) ---------- */
  function initProcess() {
    var svg = $('#proc'), list = $('#steps');
    if (!svg || !list) return;
    var items = $$('li', list);
    var CYCLE = 3800;
    var cur = 1, paused = false, visible = true, timer = 0;
    list.style.setProperty('--cycle', CYCLE + 'ms');
    function go(n) {
      cur = n;
      svg.setAttribute('data-step', String(n));
      items.forEach(function (li) { li.classList.toggle('is-on', +li.getAttribute('data-s') === n); });
      list.classList.remove('cycle');
      void list.offsetWidth;
      if (!reduce && !paused) list.classList.add('cycle');
    }
    function advance() { if (!paused && visible && !document.hidden) go(cur % 4 + 1); }
    function restart() { clearInterval(timer); if (!reduce) timer = setInterval(advance, CYCLE); }
    items.forEach(function (li) {
      $('button', li).addEventListener('click', function () { go(+li.getAttribute('data-s')); restart(); });
    });
    list.addEventListener('mouseenter', function () { paused = true; list.classList.remove('cycle'); });
    list.addEventListener('mouseleave', function () { paused = false; go(cur); restart(); });
    list.addEventListener('focusin', function () { paused = true; list.classList.remove('cycle'); });
    list.addEventListener('focusout', function () { paused = false; go(cur); restart(); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible) go(cur); }, { threshold: 0.2 }).observe(svg);
    }
    if (reduce) list.classList.add('static');
    go(1);
    restart();
  }

  /* ---------- Catálogo de patrones: vista previa ---------- */
  function initPatterns() {
    var list = $('#pat-list'), prev = $('.pat__prev'), img = $('#pat-img'), none = $('#pat-none');
    if (!list || !prev || !img || !none) return;
    var home = prev.parentNode;
    var btns = $$('button', list);
    var current = btns[0];
    function place() {
      var li = current.closest('li');
      if (mqDesk.matches) { if (prev.parentNode !== home) home.appendChild(prev); }
      else if (prev.parentNode !== li) li.appendChild(prev);
    }
    function set(btn) {
      current = btn;
      btns.forEach(function (b) { b.classList.toggle('is-on', b === btn); });
      var src = btn.getAttribute('data-img');
      if (src) {
        none.hidden = true; img.hidden = false;
        if (img.getAttribute('src') !== src) {
          img.style.opacity = '0';
          img.onload = img.onerror = function () { img.style.opacity = '1'; };
          img.src = src;
          img.alt = btn.getAttribute('data-alt') || '';
        }
      } else { img.hidden = true; none.hidden = false; }
      place();
    }
    btns.forEach(function (b) {
      b.addEventListener('click', function () { set(b); });
      b.addEventListener('focus', function () { if (mqDesk.matches) set(b); });
      b.addEventListener('mouseenter', function () { if (mqDesk.matches) set(b); });
    });
    var onMq = function () { place(); };
    if (mqDesk.addEventListener) mqDesk.addEventListener('change', onMq); else mqDesk.addListener(onMq);
    set(btns[0]);
  }

  /* ---------- Cromado: colores espejo + miniaturas de equipos ---------- */
  function swapImage(img, src, alt, cb) {
    img.classList.add('swap');
    var pre = new Image();
    pre.onload = pre.onerror = function () {
      setTimeout(function () { img.src = src; img.alt = alt || ''; if (cb) cb(); img.classList.remove('swap'); }, 200);
    };
    pre.src = src;
  }
  function initChips() {
    var chips = $$('.chip'), img = $('#chrome-img'), cap = $('#chrome-cap');
    if (!chips.length || !img) return;
    chips.forEach(function (c) {
      c.addEventListener('click', function () {
        chips.forEach(function (x) { x.classList.toggle('is-on', x === c); });
        swapImage(img, c.getAttribute('data-img'), c.getAttribute('data-alt'), function () { if (cap) cap.textContent = c.getAttribute('data-cap'); });
      });
    });
  }
  function initThumbs() {
    $$('.thumbs').forEach(function (box) {
      var target = document.getElementById(box.getAttribute('data-target'));
      var btns = $$('button', box);
      if (!target) return;
      btns.forEach(function (b) {
        b.addEventListener('click', function () {
          btns.forEach(function (x) { x.classList.toggle('is-on', x === b); });
          target.style.transition = 'opacity .25s';
          swapImage(target, b.getAttribute('data-img'), b.getAttribute('data-alt'));
        });
      });
    });
  }

  /* ---------- Visor de fotos (lo comparten la galería y el catálogo de películas) ----------
     Cada elemento de la lista es { src, alt, sys, cap, wa }; «wa» (opcional) muestra el botón de WhatsApp. */
  var viewer = null;
  function initViewer() {
    var lb = $('#lb');
    if (!lb) return;
    var img = $('#lb-img'), sys = $('#lb-sys'), cap = $('#lb-cap'), cnt = $('#lb-c'), wa = $('#lb-wa');
    var list = [], idx = 0, opener = null;
    function show(i) {
      idx = (i + list.length) % list.length;
      var it = list[idx];
      img.src = it.src;
      img.alt = it.alt || '';
      sys.textContent = it.sys || '';
      cap.textContent = it.cap || '';
      cnt.textContent = (idx + 1) + ' / ' + list.length;
      if (wa) {
        wa.hidden = !(it.wa && WHATSAPP);
        if (!wa.hidden) wa.href = waUrl(it.wa);
      }
    }
    function open(items, i, from) {
      list = items;
      opener = from || null;
      lb.hidden = false;
      document.body.style.overflow = 'hidden';
      show(i);
      $('#lb-x').focus();
    }
    function close() {
      lb.hidden = true;
      document.body.style.overflow = '';
      if (opener) opener.focus();
    }
    $('#lb-x').addEventListener('click', close);
    $('#lb-p').addEventListener('click', function () { show(idx - 1); });
    $('#lb-n').addEventListener('click', function () { show(idx + 1); });
    lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
    document.addEventListener('keydown', function (e) {
      if (lb.hidden) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') show(idx - 1);
      else if (e.key === 'ArrowRight') show(idx + 1);
      else if (e.key === 'Tab') {
        var f = $$('button', lb);
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    viewer = { open: open };
  }

  /* ---------- Galería: filtros + visor ---------- */
  function initGallery() {
    var gal = $('#gal');
    if (!gal) return;
    var items = $$('li', gal);
    var filters = $$('.filters button');
    filters.forEach(function (b) {
      b.addEventListener('click', function () {
        var f = b.getAttribute('data-f');
        filters.forEach(function (x) { x.classList.toggle('is-on', x === b); });
        items.forEach(function (li) { li.hidden = !(f === 'all' || li.getAttribute('data-g') === f); });
      });
    });
    gal.addEventListener('click', function (e) {
      var btn = e.target.closest('button');
      if (!btn || !viewer) return;
      var btns = items.filter(function (li) { return !li.hidden; }).map(function (li) { return $('button', li); });
      var list = btns.map(function (b) {
        var im = $('img', b);
        return { src: im.currentSrc || im.src, alt: im.alt, sys: b.getAttribute('data-sys'), cap: b.getAttribute('data-cap') };
      });
      viewer.open(list, btns.indexOf(btn), btn);
    });
  }

  /* ---------- Catálogo de películas: se muestra por tandas, se busca por número y abre el visor ----------
     Los números salen de data-codes; cada diseño tiene miniatura (peliculas/mini/NNN.webp) y foto grande (peliculas/NNN.webp). */
  function initCatalog() {
    var grid = $('#cat-grid');
    if (!grid) return;
    var all = (grid.getAttribute('data-codes') || '').split(',').filter(function (c) { return /^\d{3}$/.test(c); });
    var more = $('#cat-more'), cnt = $('#cat-c'), q = $('#cat-q'), none = $('#cat-none');
    var STEP = 24, list = all, shown = 0;
    var DIR = 'assets/img/peliculas/';

    function tile(code, i) {
      var li = document.createElement('li');
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('data-i', i);
      b.setAttribute('aria-label', 'Ver en grande el diseño ' + code);
      var im = document.createElement('img');
      im.src = DIR + 'mini/' + code + '.webp';
      im.width = 320; im.height = 320;
      im.loading = 'lazy'; im.decoding = 'async';
      im.alt = 'Muestra de película Hydrographics, diseño ' + code;
      var n = document.createElement('span');
      n.textContent = 'Nº ' + code;
      b.appendChild(im); b.appendChild(n); li.appendChild(b);
      return li;
    }
    function render(reset) {
      if (reset) { grid.textContent = ''; shown = 0; }
      var frag = document.createDocumentFragment();
      var end = Math.min(list.length, shown + STEP);
      for (var i = shown; i < end; i++) frag.appendChild(tile(list[i], i));
      grid.appendChild(frag);
      shown = end;
      none.hidden = list.length > 0;
      more.hidden = shown >= list.length;
      cnt.textContent = list.length
        ? 'Mostrando ' + shown + ' de ' + list.length + (list === all ? ' diseños' : ' resultados')
        : '';
    }
    more.addEventListener('click', function () {
      var first = shown;
      render(false);
      var b = $('button[data-i="' + first + '"]', grid);
      if (b) b.focus({ preventScroll: true });
    });
    q.addEventListener('input', function () {
      var v = q.value.replace(/\D/g, '');
      if (q.value !== v) q.value = v;
      var exact = ('000' + v).slice(-3);
      list = v
        ? all.filter(function (c) { return c.indexOf(v) !== -1 || c === exact; })
            .sort(function (a, b) { return (b === exact) - (a === exact); })
        : all;
      render(true);
    });
    grid.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b || !viewer) return;
      var items = list.map(function (c) {
        return {
          src: DIR + c + '.webp',
          alt: 'Muestra de película Hydrographics, diseño ' + c,
          sys: 'Película Hydrographics',
          cap: 'Diseño Nº ' + c,
          wa: 'Hola, me interesa la película Hydrographics diseño número ' + c + '.'
        };
      });
      viewer.open(items, +b.getAttribute('data-i'), b);
    });
    render(true);
  }

  /* ---------- Videos: la miniatura carga el iframe real de YouTube al hacer clic ---------- */
  function initVideos() {
    document.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.vfac__btn') : null;
      if (!btn) return;
      var host = btn.closest('.vfac');
      var id = host && host.getAttribute('data-yt');
      if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id)) return;
      var f = document.createElement('iframe');
      f.className = 'yt';
      f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0&modestbranding=1';
      f.title = 'Video: ' + (host.getAttribute('data-title') || 'Hydrochrome Design');
      f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      f.referrerPolicy = 'strict-origin-when-cross-origin';
      f.allowFullscreen = true;
      host.textContent = '';
      host.appendChild(f);
      f.focus();
    });
  }

  /* ---------- Formulario: arma el mensaje y abre WhatsApp ---------- */
  function initForm() {
    var form = $('#form-wa');
    if (!form || !WHATSAPP) return;
    var input = $('#f-nombre'), err = $('#e-nombre');
    input.addEventListener('input', function () { err.hidden = true; input.parentNode.classList.remove('bad'); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var nombre = input.value.trim();
      if (!nombre) {
        err.hidden = false; input.parentNode.classList.add('bad'); input.focus();
        return;
      }
      var interes = $('#f-interes').value;
      var msg = $('#f-msg').value.trim();
      var texto = 'Hola, soy ' + nombre + '. Me interesa ' + interes + '.' + (msg ? ' ' + msg : '') + ' (Mensaje enviado desde el sitio web.)';
      openUrl(waUrl(texto));
    });
  }

  /* ---------- Arranque ---------- */
  function boot() {
    [initWhatsApp, initLoader, initMenu, initReveal, initScroll, initHero, initStatus, initProcess,
      initPatterns, initChips, initThumbs, initViewer, initGallery, initCatalog, initVideos, initForm].forEach(safe);
    doc.classList.add('ready');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
