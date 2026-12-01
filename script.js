/* ==========================================================================
   HYDROCHROME DESIGN VERACRUZ · «Del agua al espejo»
   Un solo motor de scroll + canvas (mercurio y fx) + interacciones.
   Todo es mejora progresiva: el contenido es visible aunque nada de esto corra.
   ========================================================================== */
(function () {
  'use strict';

  /* Único lugar donde vive el número de WhatsApp (formato internacional sin +). */
  const WHATSAPP_NUMBER = "522291173629";

  const root = document.documentElement;
  root.classList.add('ready');

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(pointer:fine)').matches;
  const isMobile = () => window.innerWidth < 768;

  /* ---------------------------------------------------------------- WhatsApp */
  const waUrl = (msg) => 'https://wa.me/' + WHATSAPP_NUMBER + '?text=' + encodeURIComponent(msg);
  function setupWA() {
    $$('[data-wa]').forEach((a) => {
      if (!WHATSAPP_NUMBER) { a.hidden = true; return; }
      a.href = waUrl(a.getAttribute('data-wa'));
      a.target = '_blank';
      a.rel = 'noopener';
    });
    if (!WHATSAPP_NUMBER) {
      const fb = $('#formBtn'); if (fb) { fb.hidden = true; }
    }
  }
  setupWA();

  /* ---------------------------------------------------------------- Cargador */
  const loader = $('#loader');
  const loaderCount = $('#loaderCount');
  let loaderDone = false;
  function finishLoader() {
    if (loaderDone || !loader) return;
    loaderDone = true;
    if (loaderCount) loaderCount.textContent = '100%';
    loader.classList.add('is-out');
    root.classList.add('loaded');
    setTimeout(() => { loader.hidden = true; loader.style.display = 'none'; }, 950);
  }
  if (loader) {
    if (reduce) {
      setTimeout(finishLoader, 300);
    } else {
      const t0 = performance.now();
      const tick = (now) => {
        const p = clamp((now - t0) / 1500);
        if (loaderCount) loaderCount.textContent = String(Math.round(p * 100)).padStart(3, '0') + '%';
        if (p < 1 && !loaderDone) requestAnimationFrame(tick); else finishLoader();
      };
      requestAnimationFrame(tick);
      setTimeout(finishLoader, 1650); /* por si rAF se pausa (pestaña en segundo plano) */
    }
  }

  /* ------------------------------------------------------------ Revelados */
  function reveal(el) {
    if (el.classList.contains('is-in')) return;
    el.classList.add('is-in');
    if (el.classList.contains('ecard')) setTimeout(() => el.removeAttribute('data-rv'), 1500);
  }
  const revealables = $$('[data-rv]');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => { if (e.isIntersecting) { reveal(e.target); io.unobserve(e.target); } });
    }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });
    revealables.forEach((el) => io.observe(el));
  }
  /* Respaldo por geometría: lo que ya está dentro de la ventana se revela sí o sí. */
  function revealByGeometry() {
    const vh = window.innerHeight;
    revealables.forEach((el) => {
      if (el.classList.contains('is-in')) return;
      const r = el.getBoundingClientRect();
      if (r.top < vh * 0.96 && r.bottom > 0) reveal(el);
    });
  }
  setTimeout(revealByGeometry, 2000);
  setTimeout(revealByGeometry, 4000);

  /* ------------------------------------------------- Utilidad: bucle visible */
  function runner(el, fn) {
    let vis = true, tab = !document.hidden, raf = 0;
    const loop = (t) => { raf = 0; if (vis && tab) { fn(t / 1000); raf = requestAnimationFrame(loop); } };
    const kick = () => { if (!raf && vis && tab && !reduce) raf = requestAnimationFrame(loop); };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((es) => { vis = es[0].isIntersecting; kick(); }).observe(el);
    }
    document.addEventListener('visibilitychange', () => { tab = !document.hidden; kick(); });
    if (reduce) fn(2); else kick();
  }

  /* ----------------------------------------------------- Mercurio (metaballs) */
  const PAL = (function () {
    const stops = [[0, 5, 8, 13], [.25, 28, 124, 196], [.5, 199, 208, 218], [.75, 255, 255, 255], [1, 70, 80, 92]];
    const lut = new Uint8Array(256 * 3);
    for (let i = 0; i < 256; i++) {
      const v = i / 255; let k = 0;
      while (k < stops.length - 2 && v > stops[k + 1][0]) k++;
      const a = stops[k], b = stops[k + 1];
      const f = clamp((v - a[0]) / (b[0] - a[0]));
      lut[i * 3] = a[1] + (b[1] - a[1]) * f;
      lut[i * 3 + 1] = a[2] + (b[2] - a[2]) * f;
      lut[i * 3 + 2] = a[3] + (b[3] - a[3]) * f;
    }
    return lut;
  })();

  function makeMercury(canvas, opt) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const off = document.createElement('canvas');
    const octx = off.getContext('2d');
    let w = 0, h = 0, img = null;
    let px = 0.5, py = 0.5, tx = 0.5, ty = 0.5, lastMove = -99;
    let blobs = [];

    function build() {
      const n = isMobile() ? opt.mobN : opt.n;
      blobs = [];
      for (let i = 0; i < n; i++) {
        blobs.push({
          cx: 0.15 + 0.7 * ((i * 0.382) % 1), cy: 0.2 + 0.6 * ((i * 0.618 + 0.13) % 1),
          ax: 0.12 + 0.14 * ((i * 0.29) % 1), ay: 0.1 + 0.14 * ((i * 0.43 + 0.2) % 1),
          fx: 0.25 + (i % 4) * 0.07, fy: 0.21 + (i % 3) * 0.09, ph: i * 1.7,
          r: 0.08 + 0.08 * ((i * 0.53) % 1)
        });
      }
    }
    function resize() {
      const r = canvas.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return;
      const div = isMobile() ? 6 : 4;
      w = Math.max(24, Math.min(opt.maxW, Math.round(r.width / div)));
      h = Math.max(24, Math.round(w * r.height / r.width));
      canvas.width = Math.round(r.width); canvas.height = Math.round(r.height);
      off.width = w; off.height = h;
      img = octx.createImageData(w, h);
      build();
    }
    function point(clientX, clientY, t) {
      const r = canvas.getBoundingClientRect();
      tx = clamp((clientX - r.left) / r.width); ty = clamp((clientY - r.top) / r.height);
      lastMove = t;
    }
    let bx = [], by = [], r2 = [];
    function draw(t) {
      if (!img) return;
      const m = Math.min(w, h), n = blobs.length;
      for (let i = 0; i < n; i++) {
        const b = blobs[i];
        bx[i] = (b.cx + b.ax * Math.sin(t * b.fx + b.ph)) * w;
        by[i] = (b.cy + b.ay * Math.cos(t * b.fy + b.ph * 0.7)) * h;
        const rr = b.r * m; r2[i] = rr * rr;
      }
      if (opt.pointer && (now() - lastMove) > 2.5) { tx = 0.5 + 0.3 * Math.cos(t * 0.5); ty = 0.5 + 0.25 * Math.sin(t * 0.7); }
      px = lerp(px, tx, 0.06); py = lerp(py, ty, 0.06);
      const total = opt.pointer ? n + 1 : n;
      if (opt.pointer) { bx[n] = px * w; by[n] = py * h; const rr = 0.11 * m; r2[n] = rr * rr; }
      const d = img.data, eps = 2;
      let o = 0;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++, o += 4) {
          let f = 0, gx = 0, gy = 0;
          for (let k = 0; k < total; k++) {
            const dx = x - bx[k], dy = y - by[k];
            const dd = dx * dx + dy * dy + eps;
            const q = r2[k] / dd;
            f += q;
            const c = -2 * q / dd;
            gx += c * dx; gy += c * dy;
          }
          if (f < 1) { d[o + 3] = 0; continue; }
          const gl = Math.sqrt(gx * gx + gy * gy) + 1e-9;
          const nx = gx / gl, ny = gy / gl;
          const v = 0.5 + 0.5 * Math.sin(5 * (nx * 0.7 + ny * 0.8) + t * 0.4);
          const li = ((v * 255) | 0) * 3;
          let r = PAL[li], g = PAL[li + 1], b = PAL[li + 2];
          if (f < 1.14) { const e = (1.14 - f) / 0.14; r += (255 - r) * e; g += (255 - g) * e; b += (255 - b) * e; }
          d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255;
        }
      }
      octx.putImageData(img, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(off, 0, 0, canvas.width, canvas.height);
    }
    resize();
    return { draw, resize, point };
  }
  const now = () => performance.now() / 1000;

  /* ----------------------------------------------------- Capa de efectos (hero) */
  function makeFX(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let W = 0, H = 0, parts = [], ripples = [], nextAuto = 0, lastT = 0, lastSpawn = -9;
    function resize() {
      const r = canvas.getBoundingClientRect();
      W = canvas.width = Math.max(2, Math.round(r.width * dpr));
      H = canvas.height = Math.max(2, Math.round(r.height * dpr));
      const n = isMobile() ? 18 : 40;
      parts = [];
      for (let i = 0; i < n; i++) {
        parts.push({ x: Math.random() * W, y: Math.random() * H, r: (1 + Math.random() * 2.4) * dpr, sp: (8 + Math.random() * 18) * dpr, ph: Math.random() * 6.28, blue: Math.random() > 0.5 });
      }
    }
    function spawn(cx, cy, t) {
      const r = canvas.getBoundingClientRect();
      ripples.push({ x: (cx - r.left) * dpr, y: (cy - r.top) * dpr, t0: t });
      if (ripples.length > 12) ripples.shift();
    }
    function move(cx, cy, t) { if (t - lastSpawn > 0.14) { lastSpawn = t; spawn(cx, cy, t); } }
    function draw(t) {
      const dt = lastT ? Math.min(0.05, t - lastT) : 0.016; lastT = t;
      ctx.clearRect(0, 0, W, H);
      if (t > nextAuto) { nextAuto = t + 2.4; ripples.push({ x: Math.random() * W, y: Math.random() * H, t0: t }); }
      const dur = 2.6;
      ripples = ripples.filter((rp) => t - rp.t0 < dur);
      ripples.forEach((rp) => {
        const k = (t - rp.t0) / dur, e = 1 - Math.pow(1 - k, 3), rad = 280 * dpr * e;
        for (let j = 0; j < 3; j++) {
          const rr = rad * (1 - j * 0.22); if (rr <= 1) continue;
          ctx.beginPath(); ctx.arc(rp.x, rp.y, rr, 0, 6.2832);
          ctx.strokeStyle = 'rgba(53,199,255,' + ((1 - k) * (0.5 - j * 0.14)).toFixed(3) + ')';
          ctx.lineWidth = (2 - j * 0.5) * dpr; ctx.stroke();
        }
      });
      parts.forEach((p) => {
        p.y -= p.sp * dt; p.x += Math.sin(t * 0.8 + p.ph) * 0.35 * dpr;
        if (p.y < -10) { p.y = H + 10; p.x = Math.random() * W; }
        const a = Math.sin(clamp(p.y / H) * Math.PI) * 0.75;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.2832);
        ctx.fillStyle = p.blue ? 'rgba(53,199,255,' + a.toFixed(3) + ')' : 'rgba(255,255,255,' + a.toFixed(3) + ')';
        ctx.fill();
      });
    }
    resize();
    return { draw, resize, spawn, move };
  }

  /* ----------------------------------------------------------- Hero en vivo */
  const hero = $('#inicio');
  const merc = $('#mercurio') ? makeMercury($('#mercurio'), { n: 7, mobN: 5, maxW: 400, pointer: true }) : null;
  const fx = $('#fx') ? makeFX($('#fx')) : null;
  const logoIn = $('#logo3dIn');
  let lrx = 0, lry = 0, trx = 0, tryy = 0, heroPointerAt = -99, orient = false;

  if (hero && (merc || fx)) {
    const onMove = (e) => {
      const t = now();
      if (merc) merc.point(e.clientX, e.clientY, t);
      if (fx) fx.move(e.clientX, e.clientY, t);
      const nx = e.clientX / window.innerWidth, ny = e.clientY / window.innerHeight;
      tryy = (nx - 0.5) * 20; trx = -(ny - 0.5) * 20; heroPointerAt = t;
    };
    hero.addEventListener('pointermove', onMove, { passive: true });
    hero.addEventListener('pointerdown', (e) => { if (fx) fx.spawn(e.clientX, e.clientY, now()); onMove(e); }, { passive: true });
    window.addEventListener('deviceorientation', (e) => {
      if (e.gamma == null) return;
      orient = true; tryy = clamp(e.gamma / 3, -10, 10); trx = clamp(((e.beta || 45) - 45) / 4, -10, 10);
    }, { passive: true });

    runner(hero, (t) => {
      if (merc) merc.draw(t);
      if (fx) fx.draw(t);
      if (logoIn) {
        if (!orient && (now() - heroPointerAt) > 2.5) { tryy = Math.cos(t * 0.5) * 8; trx = Math.sin(t * 0.6) * 5; }
        lrx = lerp(lrx, trx, 0.08); lry = lerp(lry, tryy, 0.08);
        logoIn.style.setProperty('--rx', lrx.toFixed(2) + 'deg');
        logoIn.style.setProperty('--ry', lry.toFixed(2) + 'deg');
      }
    });
  }
  const merc2 = $('#mercurio2') ? makeMercury($('#mercurio2'), { n: 3, mobN: 3, maxW: 200, pointer: false }) : null;
  if (merc2) runner($('#cierre'), (t) => merc2.draw(t));

  /* ------------------------------------------------------- Scrub de palabras */
  const scrubEl = $('[data-scrub]');
  let words = [];
  if (scrubEl && !reduce) {
    const walk = (node) => {
      Array.from(node.childNodes).forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) frag.appendChild(document.createTextNode(part));
            else { const s = document.createElement('span'); s.className = 'w'; s.textContent = part; frag.appendChild(s); words.push(s); }
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(scrubEl);
  }

  /* --------------------------------------------------------------- Contadores */
  function countUp(el) {
    const to = parseFloat(el.dataset.to), dec = parseInt(el.dataset.dec || '0', 10), suf = el.dataset.suf || '';
    if (isNaN(to) || reduce) return;
    const t0 = performance.now(), dur = 1400;
    const step = (t) => {
      const p = clamp((t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = (to * e).toFixed(dec) + suf;
      if (p < 1) requestAnimationFrame(step); else el.textContent = to.toFixed(dec) + suf;
    };
    requestAnimationFrame(step);
  }
  if ('IntersectionObserver' in window) {
    const cio = new IntersectionObserver((es) => {
      es.forEach((e) => { if (e.isIntersecting) { countUp(e.target); cio.unobserve(e.target); } });
    }, { threshold: 0.6 });
    $$('[data-to]').forEach((el) => cio.observe(el));
  }

  /* ---------------------------------------------------- Header, menú móvil */
  const header = $('#header'), burger = $('#burger'), menu = $('#menu');
  function setMenu(open) {
    if (!burger || !menu) return;
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    menu.classList.toggle('is-open', open);
    menu.setAttribute('aria-hidden', String(!open));
    document.body.classList.toggle('is-locked', open);
  }
  if (burger) {
    burger.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
    $$('a', menu).forEach((a) => a.addEventListener('click', () => setMenu(false)));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
  }

  /* ---------------------------------------------------------- Hangar (pin) */
  const hangar = $('#equipos'), hVp = $('#hangarVp'), hTrack = $('#hangarTrack');
  const hBar = $('.hangar__bar i'), hDots = $$('#hangarDots i');
  let hDist = 0, hPinned = false;
  function setupHangar() {
    if (!hangar || !hTrack) return;
    hPinned = window.innerWidth >= 1100 && !reduce;
    hangar.classList.toggle('is-pinned', hPinned);
    if (hPinned) {
      hTrack.style.transform = '';
      const trackW = hTrack.scrollWidth;
      hDist = Math.max(0, trackW - window.innerWidth);
      hangar.style.height = (hDist + window.innerHeight) + 'px';
    } else {
      hangar.style.height = ''; hTrack.style.transform = '';
    }
  }
  if (hVp) {
    hVp.addEventListener('scroll', () => {
      if (hPinned) return;
      const cards = $$('.card', hTrack);
      if (!cards.length) return;
      const step = cards[0].offsetWidth + 16;
      const idx = clamp(Math.round(hVp.scrollLeft / step), 0, cards.length - 1);
      hDots.forEach((d, i) => d.classList.toggle('on', i === idx));
    }, { passive: true });
  }
  $$('.card.spot').forEach((c) => {
    c.addEventListener('pointermove', (e) => {
      const r = c.getBoundingClientRect();
      c.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      c.style.setProperty('--my', (e.clientY - r.top) + 'px');
    });
  });

  /* ------------------------------------------ Transformación (pasos / capas) */
  const steps = $$('.step'), layers = $$('.layer'), stageNum = $('#stageNum'), stageLine = $('#stageLine');
  let activeStep = -1;
  function setStep(idx) {
    if (idx === activeStep) return;
    activeStep = idx;
    layers.forEach((l, i) => l.classList.toggle('is-on', i <= idx));
    if (stageNum) stageNum.textContent = String(idx + 1).padStart(2, '0');
    if (stageLine) stageLine.style.transform = 'scaleY(' + ((idx + 1) / layers.length) + ')';
  }

  /* ----------------------------------------------- Secciones con progreso */
  const expand = $('#resultados');
  const hydroScroll = $('#hydroScroll'), hydroStage = $('#hydroStage');
  const tl = $('#timeline'), tlItems = $$('.tl__item');
  const procFrame = $('.process__frame'), procImg = $('#procImg');
  const bigword = $('#bigword'), footer = $('#footer');
  const manifest = $('#manifiesto');
  const progress = $('#progress i');
  const waFloat = $('#waFloat');
  const rail = $('#rail'), railLinks = $$('#rail a');
  const secIds = railLinks.map((a) => a.dataset.s);
  const secEls = secIds.map((id) => document.getElementById(id));
  const lightIds = ['manifiesto', 'transformacion', 'capacitacion', 'proceso', 'contacto'];
  const cards = $$('.card');
  let lastWp = -1;

  let ticking = false;
  function req() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }

  function update() {
    ticking = false;
    const vh = window.innerHeight, vw = window.innerWidth, sy = window.scrollY;
    const docH = document.documentElement.scrollHeight;

    if (progress) progress.style.transform = 'scaleX(' + clamp(sy / Math.max(1, docH - vh)).toFixed(4) + ')';
    if (header) header.classList.toggle('is-solid', sy > 40);
    if (waFloat) waFloat.classList.toggle('is-past', sy > vh * 0.8);

    /* Riel */
    if (rail && vw >= 1100) {
      let active = 0;
      secEls.forEach((el, i) => { if (el && el.getBoundingClientRect().top <= vh * 0.5) active = i; });
      railLinks.forEach((a, i) => a.classList.toggle('is-active', i === active));
      rail.classList.toggle('on-light', lightIds.indexOf(secIds[active]) > -1);
    }

    /* Manifiesto: scrub de palabras */
    if (manifest && words.length) {
      const r = manifest.getBoundingClientRect();
      const p = clamp((vh * 0.8 - r.top) / (r.height * 0.65));
      if (Math.abs(p - lastWp) > 0.002) {
        lastWp = p;
        const n = words.length;
        for (let i = 0; i < n; i++) words[i].style.setProperty('--wp', clamp((p * (n + 6) - i) / 6).toFixed(3));
      }
    }

    /* Hangar */
    if (hangar && hPinned) {
      const r = hangar.getBoundingClientRect();
      const p = clamp(-r.top / Math.max(1, r.height - vh));
      hTrack.style.transform = 'translate3d(' + (-p * hDist).toFixed(1) + 'px,0,0)';
      if (hBar) hBar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
    }
    cards.forEach((c) => {
      if (c.classList.contains('is-seen')) return;
      const r = c.getBoundingClientRect();
      if (r.left < vw * 0.9 && r.right > vw * 0.1 && r.top < vh && r.bottom > 0) c.classList.add('is-seen');
    });

    /* Transformación */
    if (steps.length) {
      const ref = vw >= 768 ? vh * 0.5 : vh * 0.72;
      let best = 0, bestD = Infinity;
      steps.forEach((s, i) => {
        const r = s.getBoundingClientRect();
        const d = Math.abs(r.top + r.height / 2 - ref);
        if (d < bestD) { bestD = d; best = i; }
      });
      setStep(best);
    }

    /* Expansión */
    if (expand) {
      const r = expand.getBoundingClientRect();
      const e = reduce ? 1 : clamp((vh * 0.8 - r.top) / (vh * 1.3));
      expand.style.setProperty('--e', e.toFixed(4));
      expand.classList.toggle('is-open', e > 0.7);
    }

    /* Hydrographics: el agua sube */
    if (hydroScroll && hydroStage) {
      const r = hydroScroll.getBoundingClientRect();
      const p = clamp(-r.top / Math.max(1, r.height - vh));
      const w = reduce ? 1 : clamp(p / 0.85);
      const y = (1 - w) * (hydroStage.offsetHeight + 60) - 60;
      hydroStage.style.setProperty('--y', y.toFixed(1) + 'px');
    }

    /* Proceso: trazo y nodos */
    if (tl) {
      const r = tl.getBoundingClientRect();
      const p = clamp((vh * 0.7 - r.top) / r.height);
      tl.style.setProperty('--p', p.toFixed(4));
      tlItems.forEach((it) => { it.classList.toggle('is-lit', it.getBoundingClientRect().top < vh * 0.7); });
    }
    if (procFrame && procImg && !reduce) {
      const r = procFrame.getBoundingClientRect();
      const t = clamp((r.top + r.height / 2 - vh / 2) / (vh / 2 + r.height / 2), -1, 1);
      procImg.style.setProperty('--py', (-t * 40).toFixed(1) + 'px');
    }

    /* HYDROCHROME del pie */
    if (bigword) {
      const r = bigword.getBoundingClientRect();
      bigword.style.setProperty('--p', clamp((vh - r.top) / (r.height * 1.05)).toFixed(3));
    }

    revealByGeometry();
  }
  window.addEventListener('scroll', req, { passive: true });

  let rzT = 0;
  window.addEventListener('resize', () => {
    clearTimeout(rzT);
    rzT = setTimeout(() => {
      setupHangar();
      if (merc) merc.resize();
      if (fx) fx.resize();
      if (merc2) merc2.resize();
      lensMeasure();
      req();
    }, 120);
    req();
  });

  /* Ola de hydrographics (--wx) */
  if (hydroStage && !reduce) runner(hydroStage, (t) => { hydroStage.style.setProperty('--wx', (-((t * 60) % 800)).toFixed(1) + 'px'); });

  /* ------------------------------------------------------------------ Lupa */
  const lensFrame = $('#lensFrame'), lensImg = $('#lensImg'), lens = $('#lens');
  const ZOOM = 2.3;
  let lf = { w: 0, h: 0, dw: 0, dh: 0, ox: 0, oy: 0, r: 65 }, lensHover = false, lensX = 0, lensY = 0;
  function lensMeasure() {
    if (!lensFrame || !lensImg || !lens) return;
    const fw = lensFrame.clientWidth, fh = lensFrame.clientHeight;
    const nw = lensImg.naturalWidth || fw, nh = lensImg.naturalHeight || fh;
    const s = Math.max(fw / nw, fh / nh);
    const dw = nw * s, dh = nh * s;
    lf = { w: fw, h: fh, dw, dh, ox: (fw - dw) * 0.45, oy: (fh - dh) * 0.38, r: lens.offsetWidth / 2 };
    lens.style.backgroundImage = 'url("' + (lensImg.currentSrc || lensImg.src) + '")';
    lens.style.backgroundSize = (dw * ZOOM).toFixed(1) + 'px ' + (dh * ZOOM).toFixed(1) + 'px';
  }
  function lensMove(x, y) {
    lensX = x; lensY = y;
    lens.style.setProperty('--lx', x.toFixed(1) + 'px');
    lens.style.setProperty('--ly', y.toFixed(1) + 'px');
    const bx = lf.r - (x - lf.ox) * ZOOM, by = lf.r - (y - lf.oy) * ZOOM;
    lens.style.backgroundPosition = bx.toFixed(1) + 'px ' + by.toFixed(1) + 'px';
  }
  if (lensFrame && lensImg && lens) {
    if (lensImg.complete) lensMeasure(); else lensImg.addEventListener('load', lensMeasure);
    const follow = (e) => {
      const r = lensFrame.getBoundingClientRect();
      lensHover = true; lensMove(clamp(e.clientX - r.left, 0, r.width), clamp(e.clientY - r.top, 0, r.height));
    };
    lensFrame.addEventListener('pointerenter', follow);
    lensFrame.addEventListener('pointermove', follow);
    lensFrame.addEventListener('pointerleave', () => { lensHover = false; });
    lensFrame.addEventListener('pointerup', () => { lensHover = false; });
    lensFrame.addEventListener('pointercancel', () => { lensHover = false; });
    lensMove(lf.w * 0.5, lf.h * 0.4);
    runner(lensFrame, (t) => {
      if (lensHover) return;
      if (!lf.w) lensMeasure();
      lensMove(lf.w * (0.5 + 0.3 * Math.sin(t * 0.7)), lf.h * (0.45 + 0.3 * Math.sin(t * 1.1 + 1)));
    });
  }

  /* ----------------------------------------------- Inclinación 3D y magnetismo */
  $$('.tilt').forEach((c) => {
    if (!fine) return;
    c.addEventListener('pointermove', (e) => {
      const r = c.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width - 0.5, ny = (e.clientY - r.top) / r.height - 0.5;
      c.style.setProperty('--try', (nx * 16).toFixed(2) + 'deg');
      c.style.setProperty('--trx', (-ny * 16).toFixed(2) + 'deg');
    });
    c.addEventListener('pointerleave', () => { c.style.setProperty('--try', '0deg'); c.style.setProperty('--trx', '0deg'); });
  });
  if (fine && !reduce) {
    $$('.btn').forEach((b) => {
      b.addEventListener('pointermove', (e) => {
        const r = b.getBoundingClientRect();
        const dx = clamp(((e.clientX - r.left) / r.width - 0.5) * 12, -6, 6);
        const dy = clamp(((e.clientY - r.top) / r.height - 0.5) * 12, -6, 6);
        b.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
      });
      b.addEventListener('pointerleave', () => { b.style.transform = ''; });
    });
  }

  /* ----------------------------------------------------------------- Cursor */
  const dot = $('#curDot'), ring = $('#curRing');
  if (fine && dot && ring && !reduce) {
    let mx = -100, my = -100, rx = -100, ry = -100;
    window.addEventListener('pointermove', (e) => {
      mx = e.clientX; my = e.clientY;
      dot.style.transform = 'translate3d(' + mx + 'px,' + my + 'px,0)';
    }, { passive: true });
    const hov = 'a,button,summary,select,.lens-frame';
    document.addEventListener('pointerover', (e) => { if (e.target.closest && e.target.closest(hov)) ring.classList.add('is-big'); });
    document.addEventListener('pointerout', (e) => { if (e.target.closest && e.target.closest(hov)) ring.classList.remove('is-big'); });
    const loop = () => {
      rx = lerp(rx, mx, 0.16); ry = lerp(ry, my, 0.16);
      ring.style.transform = 'translate3d(' + rx.toFixed(1) + 'px,' + ry.toFixed(1) + 'px,0)';
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  /* ------------------------------------------------------------------ Video */
  const cinema = $('#cinema'), cPoster = $('#cinemaPoster'), cImg = $('#cinemaImg'), cTitle = $('#cinemaTitle'), playBtn = $('#playBtn');
  let curVideo = 'oSVGp5aAx_0', curTitle = 'Cromado';
  function resetCinema() {
    const f = $('iframe', cinema); if (f) f.remove();
    cinema.classList.remove('is-playing');
    cPoster.hidden = false;
  }
  if (cinema && playBtn) {
    playBtn.addEventListener('click', () => {
      const f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + curVideo + '?autoplay=1&rel=0';
      f.title = 'Video: ' + curTitle;
      f.allow = 'autoplay; encrypted-media; picture-in-picture';
      f.allowFullscreen = true;
      cinema.appendChild(f);
      cinema.classList.add('is-playing');
      cPoster.hidden = true;
    });
    playBtn.setAttribute('aria-label', 'Reproducir video: ' + curTitle);
    $$('.thumb').forEach((t) => {
      t.addEventListener('click', () => {
        if (t.classList.contains('is-active')) return;
        $$('.thumb').forEach((x) => x.classList.toggle('is-active', x === t));
        curVideo = t.dataset.id; curTitle = t.dataset.title;
        resetCinema();
        cPoster.classList.add('is-swap');
        setTimeout(() => {
          cImg.src = t.dataset.poster; cImg.alt = t.dataset.alt || '';
          cTitle.textContent = curTitle;
          playBtn.setAttribute('aria-label', 'Reproducir video: ' + curTitle);
          cPoster.classList.remove('is-swap');
        }, 320);
      });
    });
    if (fine && !reduce) {
      cinema.addEventListener('pointermove', (e) => {
        const r = cinema.getBoundingClientRect();
        cPoster.style.setProperty('--px', (-((e.clientX - r.left) / r.width - 0.5) * 24).toFixed(1) + 'px');
        cPoster.style.setProperty('--py', (-((e.clientY - r.top) / r.height - 0.5) * 16).toFixed(1) + 'px');
      });
    }
  }

  /* -------------------------------------------------------------------- FAQ */
  $$('.qa').forEach((d) => {
    const s = $('summary', d);
    s.addEventListener('click', (e) => {
      e.preventDefault();
      if (reduce) { d.open = !d.open; d.classList.toggle('is-open', d.open); return; }
      if (!d.open) {
        d.open = true;
        requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('is-open')));
      } else {
        d.classList.remove('is-open');
        setTimeout(() => { if (!d.classList.contains('is-open')) d.open = false; }, 420);
      }
    });
  });

  /* ------------------------------------------------------------- Formulario */
  const form = $('#form');
  if (form) {
    const err = $('#formErr'), ok = $('#formOk');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      err.textContent = '';
      const nombre = form.nombre.value.trim();
      const tel = form.tel.value.trim();
      const interes = form.interes.value;
      const mensaje = form.mensaje.value.trim();
      if (nombre.length < 2) { err.textContent = 'Escribe tu nombre para poder atenderte.'; form.nombre.focus(); return; }
      if (tel && tel.replace(/\D/g, '').length < 8) { err.textContent = 'Revisa tu teléfono: parece incompleto.'; form.tel.focus(); return; }
      if (!WHATSAPP_NUMBER) { err.textContent = 'El envío por WhatsApp no está disponible por ahora.'; return; }
      let msg = 'Hola, soy ' + nombre + '. Me interesa: ' + interes + '.';
      if (mensaje) msg += ' ' + mensaje + (/[.!?]$/.test(mensaje) ? '' : '.');
      if (tel) msg += ' Mi teléfono: ' + tel + '.';
      msg += ' Los encontré en su página web.';
      const url = waUrl(msg);
      window.open(url, '_blank', 'noopener');
      const link = $('a', ok); if (link) { link.href = url; link.target = '_blank'; link.rel = 'noopener'; link.removeAttribute('data-wa'); }
      ok.hidden = false;
      requestAnimationFrame(() => ok.classList.add('is-on'));
    });
  }

  /* -------------------------------------------------------------- Arranque */
  function init() {
    setupHangar();
    if (merc) merc.resize();
    if (fx) fx.resize();
    if (merc2) merc2.resize();
    lensMeasure();
    req();
    if (reduce) { if (merc) merc.draw(2); if (fx) fx.draw(2); if (merc2) merc2.draw(2); }
  }
  init();
  window.addEventListener('load', () => { setupHangar(); lensMeasure(); req(); setTimeout(revealByGeometry, 300); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { setupHangar(); req(); });
})();
