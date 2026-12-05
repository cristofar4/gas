/* PetroNova: interactions and motion.
   GSAP + ScrollTrigger + SplitText for motion, Lenis for smooth scrolling, NovaGL (nova-gl.js) for WebGL. */
(() => {
  'use strict';

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const root = document.documentElement;
  const body = document.body;
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const pad = n => String(n).padStart(2, '0');
  const IMG = n => `assets/img/nova/${n}.webp`;
  const EARTH = sfx => ({
    day: `assets/img/earth/earth-day${sfx}.webp`, night: `assets/img/earth/earth-night${sfx}.webp`,
    clouds: `assets/img/earth/earth-clouds${sfx}.webp`, water: `assets/img/earth/earth-water${sfx}.webp`,
  });
  const GL = window.NovaGL;

  // Without GSAP nothing below can run: show everything as a plain page.
  if (!window.gsap || !window.ScrollTrigger) {
    root.classList.remove('js'); body.classList.remove('is-loading');
    const l = $('#loader'); if (l) l.remove();
    return;
  }
  gsap.registerPlugin(ScrollTrigger, SplitText);
  ScrollTrigger.config({ ignoreMobileResize: true });
  const mm = gsap.matchMedia();

  /* ---------------- smooth scroll ---------------- */
  let lenis = null;
  if (!RM && window.Lenis) {
    lenis = new Lenis({ lerp: .09, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
  }
  let locks = 0;
  const lock = on => {
    locks = Math.max(0, locks + (on ? 1 : -1));
    const l = locks > 0;
    if (lenis) l ? lenis.stop() : lenis.start();
    body.style.overflow = l ? 'hidden' : '';
  };
  function goTo(el) {
    if (!el) return;
    const top = el.id === 'home';
    if (lenis) lenis.scrollTo(top ? 0 : el, { duration: 1.6, easing: t => 1 - Math.pow(1 - t, 4) });
    else if (top) window.scrollTo({ top: 0, behavior: RM ? 'auto' : 'smooth' });
    else el.scrollIntoView({ behavior: RM ? 'auto' : 'smooth' });
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    el.focus({ preventScroll: true });
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    const el = document.getElementById(id.slice(1));
    if (!el) return;
    e.preventDefault();
    closePortal(); closeMenu();
    goTo(el);
  });

  /* ---------------- helpers ---------------- */
  const fmt = (v, dec) => dec ? v.toFixed(dec) : Math.round(v).toLocaleString('en-US');
  // Counters are odometers: every digit is a reel that spins and settles, left to right.
  // Screen readers get the plain figure; the reels are hidden from them.
  function buildOdo(el) {
    const str = fmt(parseFloat(el.dataset.count), +el.dataset.dec || 0), suf = el.dataset.suffix || '';
    const box = document.createElement('span');
    box.className = 'odo'; box.setAttribute('aria-hidden', 'true');
    const digits = [...str].filter(c => /\d/.test(c)).length;
    const reels = [];
    let k = 0;
    for (const c of str) {
      if (!/\d/.test(c)) { const s = document.createElement('span'); s.className = 'odo__s'; s.textContent = c; box.appendChild(s); continue; }
      const loops = k === digits - 1 ? 2 : 1, seq = [];
      for (let l = 0; l < loops; l++) for (let n = 0; n < 10; n++) seq.push(n);
      for (let n = 0; n <= +c; n++) seq.push(n);
      const r = document.createElement('span');
      r.className = 'odo__c';
      r.innerHTML = seq.map(n => `<i>${n}</i>`).join('');
      box.appendChild(r); reels.push({ r, n: seq.length, k: k++ });
    }
    const sr = document.createElement('span'); sr.className = 'sr-only'; sr.textContent = str + suf;
    el.textContent = '';
    el.append(box);
    if (suf) { const s = document.createElement('span'); s.setAttribute('aria-hidden', 'true'); s.textContent = suf; el.append(s); }
    el.append(sr);
    el.classList.add('has-odo');
    el._odo = { reels, digits };
  }
  function countUp(el, dur = 2) {
    if (RM) { el.textContent = fmt(parseFloat(el.dataset.count), +el.dataset.dec || 0) + (el.dataset.suffix || ''); return; }
    if (!el._odo) buildOdo(el);
    const { reels, digits } = el._odo;
    reels.forEach(({ r, n, k }) => gsap.fromTo(r, { yPercent: 0 }, {
      yPercent: -100 * (n - 1) / n, ease: 'power4.out', overwrite: true,
      duration: dur * (.7 + .3 * (digits > 1 ? k / (digits - 1) : 1)), delay: k * .06,
    }));
  }
  function scramble(el, text, dur = .7) {
    if (RM) { el.textContent = text; return; }
    const pool = '0123456789%+−.';
    const o = { p: 0 };
    gsap.to(o, {
      p: 1, duration: dur, ease: 'none',
      onUpdate: () => {
        const n = Math.floor(o.p * text.length);
        let s = text.slice(0, n);
        for (let i = n; i < text.length; i++) s += text[i] === ' ' ? ' ' : pool[(Math.random() * pool.length) | 0];
        el.textContent = s;
      },
      onComplete: () => { el.textContent = text; },
    });
  }
  // Skyline reveal: the photo rises out of the ground as a refinery silhouette (thin stacks first,
  // then towers and tank blocks), with a molten rim leading the edge. Built once per element.
  const expoIO = gsap.parseEase('expo.inOut');
  function skyline(el) {
    const img = $(':scope > img', el);
    if (!img) return null;
    const wrap = document.createElement('span'), glow = document.createElement('span');
    wrap.className = 'sky__in'; glow.className = 'sky__glow';
    el.insertBefore(glow, img); el.insertBefore(wrap, img); wrap.appendChild(img);
    const W = el.offsetWidth || 400, n = clamp(Math.round(W / 34), 9, 22);
    let seed = 1 + Math.abs((W * 131 + n * 7919) % 2147483646);
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const cols = [];
    for (let i = 0; i < n; i++) {
      const r = rnd();
      const kind = r < .3 ? 0 : r < .75 ? 1 : 2; // 0 stack, 1 tower, 2 tank block
      cols.push({ w: [.38, 1, 1.75][kind], lag: [0, .1, .2][kind] + rnd() * [.1, .18, .2][kind] });
    }
    const tw = cols.reduce((a, c) => a + c.w, 0);
    let x = 0;
    cols.forEach(c => { c.x0 = x; x += c.w / tw * 100; c.x1 = x; });
    const span = .58, rim = 3.2; // rim height in % of the photo, only while a column is moving
    const poly = (t, glowing) => {
      const pts = ['0% 100%'];
      cols.forEach(c => {
        const p = expoIO(clamp((t - c.lag) / span, 0, 1));
        const y = Math.max(0, 100 - p * 100 - (glowing ? rim * Math.sin(Math.PI * p) : 0)).toFixed(2);
        pts.push(`${c.x0.toFixed(2)}% ${y}%`, `${c.x1.toFixed(2)}% ${y}%`);
      });
      pts.push('100% 100%');
      return `polygon(${pts.join(',')})`;
    };
    const o = { t: 0 };
    const draw = () => { wrap.style.clipPath = poly(o.t, false); glow.style.clipPath = poly(o.t, true); };
    draw();
    return gsap.to(o, {
      t: 1, duration: 2.1, ease: 'none', paused: true, onUpdate: draw,
      onComplete: () => { wrap.style.clipPath = 'none'; glow.remove(); },
    });
  }

  /* =========================================================
     PRELOADER
     ========================================================= */
  const loader = $('#loader');
  function runLoader(done) {
    if (RM || !loader) { if (loader) loader.remove(); body.classList.remove('is-loading'); lenis && lenis.start(); done(); return; }
    const ring = $('#loaderRing'), pct = $('#loaderPct');
    const t0 = performance.now();
    const jobs = [
      document.fonts ? document.fonts.ready : Promise.resolve(),
      ...[IMG('hero-rig-dusk'), EARTH('-sm').day].map(src => new Promise(r => { const i = new Image(); i.onload = i.onerror = r; i.src = src; })),
    ];
    let n = 0, finished = false, shown = 0;
    jobs.forEach(p => p.then(() => { n++; }));
    Promise.race([Promise.all(jobs), new Promise(r => setTimeout(r, 4000))])
      .then(() => setTimeout(() => { finished = true; }, Math.max(0, 1200 - (performance.now() - t0))));
    let tPrev = performance.now();
    const tick = () => {
      const now = performance.now(), t = (now - t0) / 1000, dt = Math.min(.25, (now - tPrev) / 1000); tPrev = now;
      const target = finished ? 1 : Math.min(.92, (n / jobs.length) * .6 + Math.min(.5, t * .35));
      shown += (target - shown) * (1 - Math.exp(-dt * 6)); // time-based, so slow devices don't stall
      if (finished && shown > .99) shown = 1;
      ring.style.strokeDashoffset = 578 * (1 - shown);
      pct.textContent = Math.round(shown * 100);
      if (shown < 1) requestAnimationFrame(tick); else exit();
    };
    requestAnimationFrame(tick);

    function exit() {
      const flare = document.createElement('span');
      flare.className = 'loader__flare'; body.appendChild(flare);
      const R = Math.hypot(innerWidth / 2, innerHeight * .54) + 40;
      const st = { r: 0 };
      gsap.timeline({ onComplete: () => { loader.remove(); flare.remove(); } })
        .to('.loader__core', { scale: .82, duration: .4, ease: 'power3.in' })
        .to(['.loader__txt', '.loader__sub'], { opacity: 0, y: 12, duration: .35, ease: 'power2.in' }, '<')
        .add(() => { body.classList.remove('is-loading'); lenis && lenis.start(); done(); })
        .to(st, {
          r: R, duration: 1.5, ease: 'expo.inOut',
          onUpdate: () => {
            loader.style.setProperty('--r', st.r + 'px');
            flare.style.cssText = `width:${st.r * 2}px;height:${st.r * 2}px;margin:${-st.r}px;opacity:${Math.min(1, st.r / 30) * (1 - st.r / R)}`;
          },
        }, '-=.05');
    }
  }

  /* =========================================================
     HEADER: orbit nav, scroll states, portal, mobile menu
     ========================================================= */
  const hdr = $('#hdr'), orbit = $('#orbit');
  const navItems = $$('.orbit__item', orbit);
  const ind = $('#orbitInd');
  let activeNav = navItems[0], rim = () => 0, itemH = 50;
  const indPos = { x: 0, lastX: 0 };

  function layoutOrbit() {
    if (!orbit || !orbit.offsetWidth) return;
    const W = orbit.offsetWidth, H = orbit.offsetHeight;
    rim = x => { const d = clamp((x - W / 2) / (W / 2), -1, 1); return H / 2 + (H / 2) * Math.sqrt(1 - d * d); };
    itemH = navItems[0].offsetHeight;
    navItems.forEach(it => {
      const cx = it.offsetLeft + it.offsetWidth / 2;
      it._cx = cx;
      it.style.setProperty('--y', (rim(cx) - 12 - itemH) + 'px');
    });
    placeInd(activeNav._cx);
    indPos.x = activeNav._cx;
  }
  const indY = x => rim(x) - 12 - itemH / 2;
  function placeInd(x) {
    const v = x - indPos.lastX; indPos.lastX = x;
    const s = clamp(Math.abs(v) * .012, 0, .28);
    gsap.set(ind, { x, y: indY(x), scaleX: 1 + s, scaleY: 1 - s * .6 });
  }
  function moveInd(item) {
    if (!item || item._cx == null) return;
    gsap.to(indPos, { x: item._cx, duration: RM ? 0 : .9, ease: 'expo.out', overwrite: true, onUpdate: () => placeInd(indPos.x), onComplete: () => placeInd(indPos.x) });
  }
  function setNav(key) {
    const it = navItems.find(i => i.dataset.nav === key);
    if (!it || it === activeNav) return;
    activeNav.classList.remove('is-active'); activeNav.removeAttribute('aria-current');
    activeNav = it; it.classList.add('is-active'); it.setAttribute('aria-current', 'true');
    if (!orbit.matches(':hover')) moveInd(it);
  }
  navItems.forEach(it => it.addEventListener('mouseenter', () => moveInd(it)));
  orbit.addEventListener('mouseleave', () => moveInd(activeNav));
  activeNav.setAttribute('aria-current', 'true');

  // header states: the header stays put; it only firms up its glass and tracks reading progress
  const hdrProg = $('#hdrProg');
  ScrollTrigger.create({
    start: 0, end: 'max',
    onUpdate: self => {
      hdr.classList.toggle('is-scrolled', self.scroll() > 60);
      hdrProg.style.width = (self.progress * 100).toFixed(2) + '%';
    },
  });

  // current-section label in the bar (tablet and phone): the old name rolls out, the new one rolls in
  const NOW = { home: 'Home', about: 'Our Energy', services: 'Services', chain: 'Value Chain', projects: 'Projects', presence: 'Presence', innovation: 'Innovation', sustainability: 'Net Zero', careers: 'Careers', insights: 'Insights', connect: 'Connect' };
  const nowN = $('#hdrNowN'), nowRoll = $('#hdrNow .hdr__roll');
  const mLinks = $$('.mnav__links a');
  let nowB = $('b', nowRoll), nowId = 'home';
  function setNow(sec, i, dir) {
    if (sec.id === nowId) return;
    nowId = sec.id;
    const cur = mLinks.find(a => a.hash === '#' + sec.id) || mLinks.find(a => a.hash === '#' + sec.dataset.section);
    mLinks.forEach(a => a.classList.toggle('is-cur', a === cur));
    const nb = document.createElement('b');
    nb.textContent = NOW[sec.id] || sec.id;
    nowN.textContent = pad(i + 1);
    if (RM) { nowB.replaceWith(nb); nowB = nb; return; }
    const d = dir < 0 ? -1 : 1, old = nowB, w0 = nowRoll.offsetWidth;
    old.classList.add('is-out');
    nowRoll.appendChild(nb); nowB = nb;
    gsap.fromTo(nowRoll, { width: w0 }, { width: nb.offsetWidth, duration: .7, ease: 'expo.out', clearProps: 'width' });
    gsap.fromTo(nb, { yPercent: 105 * d, opacity: 0 }, { yPercent: 0, opacity: 1, duration: .7, ease: 'expo.out' });
    gsap.to(old, { yPercent: -105 * d, opacity: 0, duration: .5, ease: 'expo.out', onComplete: () => old.remove() });
    gsap.fromTo(nowN, { scale: .4, rotate: -120 * d }, { scale: 1, rotate: 0, duration: .8, ease: 'back.out(2.2)' });
  }

  // section spy
  const secs = $$('[data-section]');
  secs.forEach((sec, i) => ScrollTrigger.create({
    // the last section owns everything down to the footer
    trigger: sec, start: 'top 50%', end: i === secs.length - 1 ? 'max' : 'bottom 50%',
    onToggle: self => { if (self.isActive) { setNav(sec.dataset.section); setNow(sec, i, self.direction); } },
  }));

  // nav globe (small textures: it is only 112px wide)
  let navGlobe = null;
  const makeNavGlobe = () => {
    if (navGlobe || !GL || !orbit.offsetWidth) return;
    navGlobe = GL.globe($('#navGlobe'), { tex: EARTH('-sm'), radius: .8, dprCap: 2, speed: .00016, lat: 12, lon: 5, sun: [-.55, .45, .7] });
  };

  // portal dropdown
  const pBtn = $('#portalBtn'), pMenu = $('#portalMenu');
  function openPortal() {
    pMenu.hidden = false; pBtn.setAttribute('aria-expanded', 'true');
    gsap.fromTo(pMenu, { opacity: 0, y: -10, scale: .96 }, { opacity: 1, y: 0, scale: 1, duration: RM ? 0 : .5, ease: 'expo.out' });
    gsap.fromTo($$('a', pMenu), { opacity: 0, x: 14 }, { opacity: 1, x: 0, duration: RM ? 0 : .5, stagger: .05, ease: 'expo.out', delay: .05 });
  }
  function closePortal() {
    if (pMenu.hidden) return;
    pBtn.setAttribute('aria-expanded', 'false');
    gsap.to(pMenu, { opacity: 0, y: -6, duration: RM ? 0 : .2, onComplete: () => { pMenu.hidden = true; } });
  }
  pBtn.addEventListener('click', e => { e.stopPropagation(); pMenu.hidden ? openPortal() : closePortal(); });
  document.addEventListener('click', e => { if (!e.target.closest('.portal')) closePortal(); });

  // mobile menu
  const burger = $('#burger'), mnav = $('#mnav');
  function openMenu() {
    mnav.hidden = false; burger.setAttribute('aria-expanded', 'true'); burger.setAttribute('aria-label', 'Close menu');
    lock(true);
    gsap.fromTo(mnav, { clipPath: 'circle(0px at calc(100% - 41px) 41px)' }, { clipPath: `circle(${Math.hypot(innerWidth, innerHeight) * 1.1}px at calc(100% - 41px) 41px)`, duration: RM ? 0 : .9, ease: 'expo.inOut' });
    gsap.fromTo($$('.mnav__links a, .mnav .btn', mnav), { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: RM ? 0 : .8, ease: 'expo.out', stagger: .05, delay: .25 });
    gsap.fromTo('.mnav__orbit i', { scale: .6, opacity: 0 }, { scale: 1, opacity: 1, duration: RM ? 0 : 1.4, stagger: .1, ease: 'expo.out' });
  }
  function closeMenu() {
    if (mnav.hidden) return;
    burger.setAttribute('aria-expanded', 'false'); burger.setAttribute('aria-label', 'Open menu');
    gsap.to(mnav, { clipPath: 'circle(0px at calc(100% - 41px) 41px)', duration: RM ? 0 : .7, ease: 'expo.inOut', onComplete: () => { mnav.hidden = true; } });
    lock(false);
  }
  burger.addEventListener('click', () => mnav.hidden ? openMenu() : closeMenu());
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (!pMenu.hidden) { closePortal(); pBtn.focus(); }
    if (!mnav.hidden) { closeMenu(); burger.focus(); }
  });

  /* =========================================================
     HERO
     ========================================================= */
  const heroSrcs = ['hero-rig-dusk', 'hero-sun-rig', 'hero-refinery-moon'].map(IMG);
  const heroAlts = [
    'An offshore drilling rig lit up at dusk, framed by harbour cranes',
    'The sun setting into the sea behind a distant production platform',
    'A refinery lit gold at night under a full moon',
  ];
  const heroCv = $('#heroGl'), heroFb = $('#heroFallback');
  const scenes = GL && !RM ? GL.heroScenes(heroCv, heroSrcs, { onReady: () => heroCv.classList.add('is-ready') }) : null;
  const sceneBtns = $$('.scene');
  const SCENE_S = 7;
  let sceneI = 0, sceneBusy = false, sceneBar = null;

  function sceneProgress() {
    if (RM) return;
    sceneBar && sceneBar.kill();
    $$('.scene__bar i').forEach(i => gsap.set(i, { scaleX: 0 }));
    sceneBar = gsap.to($('.scene__bar i', sceneBtns[sceneI]), { scaleX: 1, duration: SCENE_S, ease: 'none', onComplete: () => goScene((sceneI + 1) % heroSrcs.length) });
    if (!heroVisible || reelOpen) sceneBar.pause();
  }
  function goScene(i) {
    if (i === sceneI || sceneBusy) return;
    const gl = scenes && heroCv.classList.contains('is-ready');
    if (gl && !scenes.has(i)) { sceneProgress(); return; } // photo still loading: try next cycle
    sceneBusy = true;
    sceneI = i;
    sceneBtns.forEach((b, k) => { b.classList.toggle('is-on', k === i); b.setAttribute('aria-selected', k === i); });
    heroFb.alt = heroAlts[i];
    const finish = () => { sceneBusy = false; sceneProgress(); };
    if (gl) {
      scenes.prepare(i);
      const o = { p: 0 };
      gsap.to(o, { p: 1, duration: 1.9, ease: 'power2.inOut', onUpdate: () => scenes.setProgress(o.p), onComplete: () => { scenes.commit(); finish(); } });
    } else {
      gsap.to(heroFb, { opacity: 0, duration: .45, onComplete: () => { heroFb.src = heroSrcs[i]; gsap.to(heroFb, { opacity: 1, duration: .8 }); finish(); } });
    }
  }
  sceneBtns.forEach(b => b.addEventListener('click', () => goScene(+b.dataset.i)));

  let heroVisible = true, reelOpen = false;
  ScrollTrigger.create({
    trigger: '.hero', start: 'top top', end: 'bottom top',
    onToggle: self => { heroVisible = self.isActive; if (sceneBar) self.isActive && !reelOpen ? sceneBar.resume() : sceneBar.pause(); },
  });
  if (scenes && FINE) $('.hero').addEventListener('pointermove', e => scenes.setMouse(e.clientX / innerWidth, 1 - e.clientY / innerHeight), { passive: true });

  // embers
  function embers() {
    const cv = $('#embers'); if (!cv || RM) return;
    const ctx = cv.getContext('2d');
    const sprite = document.createElement('canvas'); sprite.width = sprite.height = 32;
    const sc = sprite.getContext('2d'), g = sc.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,240,200,1)'); g.addColorStop(.25, 'rgba(255,170,60,.9)'); g.addColorStop(1, 'rgba(255,80,20,0)');
    sc.fillStyle = g; sc.fillRect(0, 0, 32, 32);
    let W = 0, H = 0, run = true;
    const N = innerWidth < 760 ? 28 : 64;
    const P = [];
    const spawn = (p, init) => {
      p.x = W * (.35 + Math.random() * .65); p.y = init ? Math.random() * H : H * (.75 + Math.random() * .3);
      p.vx = (Math.random() - .5) * .25; p.vy = -(.25 + Math.random() * .7); p.s = 2 + Math.random() * 6;
      p.l = 0; p.L = 220 + Math.random() * 380; p.w = Math.random() * 6.28;
      return p;
    };
    const size = () => { W = cv.width = cv.offsetWidth; H = cv.height = cv.offsetHeight; };
    size(); addEventListener('resize', size);
    for (let i = 0; i < N; i++) P.push(spawn({}, true));
    ScrollTrigger.create({ trigger: '.hero', start: 'top top', end: 'bottom top', onToggle: s => { run = s.isActive; } });
    gsap.ticker.add(() => {
      if (!run) return;
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      for (const p of P) {
        p.l++; p.w += .03;
        p.x += p.vx + Math.sin(p.w) * .35; p.y += p.vy;
        const a = Math.sin(Math.PI * Math.min(1, p.l / p.L));
        if (p.l > p.L || p.y < -20) spawn(p);
        ctx.globalAlpha = a * .85;
        ctx.drawImage(sprite, p.x - p.s, p.y - p.s, p.s * 2, p.s * 2);
      }
      ctx.globalAlpha = 1;
    });
  }

  // hero intro (runs as the loader opens)
  let flameFix = () => {};
  function heroIntro() {
    const title = $('#heroTitle');
    gsap.set(title, { opacity: 1 });
    const flame = $('.flame-text', title);
    if (RM) { gsap.set('[data-h]', { opacity: 1 }); $$('.stats__page:first-child [data-count]').forEach(el => countUp(el)); return; }
    const split = new SplitText($$('.hero__l1, .hero__l2', title), { type: 'words,chars', wordsClass: 'hw', charsClass: 'ch' });
    // the flame gradient must run across the whole word, not restart on every letter
    const fchars = $$('.ch', flame);
    flameFix = () => {
      gsap.set(split.chars, { clearProps: 'transform' });
      const fr = flame.getBoundingClientRect();
      flame.style.setProperty('--fw', fr.width + 'px');
      fchars.forEach(c => c.style.setProperty('--sx', (c.getBoundingClientRect().left - fr.left) + 'px'));
    };
    flameFix();
    const tl = gsap.timeline({ delay: .15 });
    tl.from(split.chars, {
      yPercent: 115, rotateX: -95, opacity: 0, filter: 'blur(12px)', transformOrigin: '50% 100% -40px',
      duration: 1.4, ease: 'expo.out', stagger: .032,
      onComplete: () => { gsap.set(split.chars, { clearProps: 'filter' }); flame.classList.add('is-live'); },
    })
      .from(hdr.children, { y: -40, opacity: 0, duration: 1.1, ease: 'expo.out', stagger: .08, clearProps: 'transform,opacity' }, .1)
      .fromTo('[data-h]', { opacity: 0, y: 34 }, { opacity: 1, y: 0, duration: 1.2, ease: 'expo.out', stagger: .1, clearProps: 'transform' }, .45)
      .from('.nz__bar i', { scaleX: 0, duration: 1.6, ease: 'expo.inOut' }, 1)
      .add(() => $$('.stats__page:first-child [data-count]').forEach(el => countUp(el, 2.2)), .9)
      .add(sceneProgress, 1);
    // on tablets and phones the glass bar opens out from its centre like a capsule
    if (matchMedia('(max-width: 1120px)').matches) {
      tl.fromTo(hdr, { clipPath: 'inset(0% 46% 0% 46% round 24px)' }, { clipPath: 'inset(0% 0% 0% 0% round 24px)', duration: 1.3, ease: 'expo.inOut', clearProps: 'clipPath' }, 0);
    }
    embers();
  }

  /* ---------------- stats capsule ---------------- */
  const sTrack = $('#statsTrack');
  const sPages = $$('.stats__page', sTrack);
  let sPage = 0;
  const statsAuto = gsap.delayedCall(8, () => statsGo(sPage + 1)).pause();
  function statsGo(i) {
    sPage = (i + sPages.length) % sPages.length;
    sTrack.style.transform = `translateX(${-50 * sPage}%)`;
    sPages.forEach((p, k) => p.setAttribute('aria-hidden', k !== sPage));
    $$('[data-count]', sPages[sPage]).forEach(el => countUp(el, 1.6));
    if (!RM) gsap.fromTo($$('.stat', sPages[sPage]), { opacity: 0, x: 30 }, { opacity: 1, x: 0, duration: 1, ease: 'expo.out', stagger: .07 });
    statsAuto.restart(true);
  }
  sPages.forEach((p, k) => p.setAttribute('aria-hidden', k !== 0));
  $('#statsPrev').addEventListener('click', () => statsGo(sPage - 1));
  $('#statsNext').addEventListener('click', () => statsGo(sPage + 1));
  const capEl = $('.stats__cap');
  capEl.addEventListener('mouseenter', () => statsAuto.pause());
  capEl.addEventListener('mouseleave', () => statsAuto.resume());

  /* =========================================================
     GLOBAL MOTION: reveals, counters, parallax
     ========================================================= */
  function reveals() {
    if (RM) {
      gsap.set('[data-fade], [data-split]', { opacity: 1 });
      $$('[data-count]').forEach(el => { if (!el.closest('.stats')) countUp(el); });
      return;
    }
    // headings: words rise out of masked lines
    $$('[data-split]').forEach(el => {
      gsap.set(el, { opacity: 1 });
      SplitText.create(el, {
        type: 'lines,words', linesClass: 'sl', wordsClass: 'sw', autoSplit: true,
        onSplit: self => gsap.from(self.words, {
          yPercent: 125, rotate: 5, duration: 1.25, ease: 'expo.out', stagger: .055,
          scrollTrigger: { trigger: el, start: 'top 86%', once: true },
          onComplete: () => el.classList.add('is-in'),
        }),
      });
    });
    ScrollTrigger.batch('[data-fade]', {
      start: 'top 90%', once: true,
      onEnter: els => {
        // after a long jump the batch holds everything passed on the way: show those at once,
        // and keep the stagger short for what is actually on screen
        const on = els.filter(e => e.getBoundingClientRect().bottom > 0);
        gsap.set(els.filter(e => !on.includes(e)), { opacity: 1 });
        gsap.fromTo(on, { opacity: 0, y: 44 }, { opacity: 1, y: 0, duration: 1.2, ease: 'expo.out', stagger: Math.min(.09, .5 / on.length), clearProps: 'transform' });
      },
    });
    $$('[data-clip]').forEach(el => {
      const img = $(':scope > img', el), rise = skyline(el);
      if (!rise) return;
      const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: 'top 82%', once: true } });
      tl.add(rise.play(), 0)
        .from(img, { scale: 1.3, duration: 2.4, ease: 'expo.out' }, .15);
      gsap.fromTo(img, { yPercent: -6 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: el, scrub: true } });
    });
    $$('[data-sky]').forEach((el, i) => {
      const rise = skyline(el);
      if (rise) ScrollTrigger.create({ trigger: el, start: 'top 88%', once: true, onEnter: () => gsap.delayedCall((i % 3) * .14, () => rise.play()) });
    });
    // long reads light up word by word as you scroll; the lit edge glows like an ember
    $$('[data-lit]').forEach(el => SplitText.create(el, {
      type: 'words', wordsClass: 'lw', autoSplit: true,
      onSplit: self => gsap.fromTo(self.words, { opacity: .16, color: '#ff9a2e' }, {
        opacity: 1, color: '#dde5f7', ease: 'none', stagger: .25, duration: 1,
        scrollTrigger: { trigger: el, start: 'top 84%', end: 'bottom 52%', scrub: .5 },
      }),
    }));
    $$('[data-float]').forEach((el, i) => gsap.to(el, { y: i % 2 ? 12 : -14, duration: 3.2 + i * .6, ease: 'sine.inOut', yoyo: true, repeat: -1 }));
    gsap.from('.about__portrait', { xPercent: -30, opacity: 0, rotate: -6, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: '.about__visual', start: 'top 70%', once: true } });
    gsap.from('.about__badge', { scale: 0, rotate: -120, duration: 1.4, ease: 'back.out(1.6)', scrollTrigger: { trigger: '.about__visual', start: 'top 70%', once: true } });

    // other counters
    $$('[data-count]').forEach(el => {
      if (el.closest('.stats') || el.closest('.ring')) return;
      ScrollTrigger.create({ trigger: el, start: 'top 90%', once: true, onEnter: () => countUp(el) });
    });

    // service cards: a light scan crosses each card as it arrives (on touch screens, where there is no hover spotlight)
    const scan = card => {
      if (FINE) return;
      const spot = $('.card__spot', card);
      gsap.timeline()
        .set(spot, { opacity: 1 })
        .fromTo(card, { '--mx': '-30%', '--my': '0%' }, { '--mx': '130%', '--my': '100%', duration: 1.5, ease: 'power2.inOut' })
        .to(spot, { opacity: 0, duration: .6, clearProps: 'opacity' }, '-=.5');
    };
    const cards = $$('.card');
    // wide screens: the four cards deal in from below together
    mm.add('(min-width: 761px), (max-height: 559px)', () => {
      gsap.from(cards, {
        y: 120, opacity: 0, rotationX: -24, transformPerspective: 900, transformOrigin: '50% 100%',
        duration: 1.4, ease: 'expo.out', stagger: .1,
        scrollTrigger: { trigger: '#svcCards', start: 'top 86%', once: true },
        onStart: () => cards.forEach((c, i) => gsap.delayedCall(.5 + i * .12, () => scan(c))),
      });
    });
    // phones: the cards stick and stack; each one sinks back into the deck as the next slides over it
    mm.add('(max-width: 760px) and (min-height: 560px)', () => {
      // a stuck card reports its stuck position, so scroll positions come from the layout instead
      const deck = $('#svcCards');
      const base = () => deck.getBoundingClientRect().top + scrollY;
      const gap = () => parseFloat(getComputedStyle(deck).rowGap) || 0;
      const natTop = j => { let t = 0; for (let k = 0; k < j; k++) t += cards[k].offsetHeight + gap(); return base() + t; };
      const stick = j => parseFloat(getComputedStyle(cards[j]).top) || 90;
      cards.forEach((c, i) => {
        gsap.from(c, {
          y: 90, opacity: 0, rotationX: 16, transformPerspective: 900, duration: 1.3, ease: 'expo.out',
          scrollTrigger: { start: () => natTop(i) - innerHeight * .94, once: true, onEnter: () => gsap.delayedCall(.35, () => scan(c)) },
        });
        if (i < cards.length - 1) gsap.fromTo(c, { scale: 1, filter: 'brightness(1)' }, {
          scale: .9, filter: 'brightness(.45)', ease: 'none',
          scrollTrigger: { start: () => natTop(i + 1) - innerHeight, end: () => natTop(i + 1) - stick(i + 1), scrub: true },
        });
      });
    });

    // background parallax
    [['.connect__bg', 12], ['.road__bg', 14]].forEach(([s, d]) => {
      const el = $(s); if (!el) return;
      gsap.fromTo(el, { yPercent: -d / 2, scale: 1.15 }, { yPercent: d / 2, ease: 'none', scrollTrigger: { trigger: el.parentElement, scrub: true } });
    });
    gsap.to(['#heroGl', '#heroFallback'], { yPercent: 12, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.hero__inner', { yPercent: -14, opacity: .15, ease: 'none', scrollTrigger: { trigger: '.hero', start: '30% top', end: 'bottom top', scrub: true } });

    // footer wordmark fills with flame as you arrive
    gsap.to('.foot__word', { backgroundSize: '100% 100%', ease: 'none', scrollTrigger: { trigger: '.foot__word', start: 'top 95%', end: 'bottom 70%', scrub: .6 } });
  }

  /* ---------------- marquee (reacts to scroll speed) ---------------- */
  function marquee() {
    const row = $('#marquee'); if (!row) return;
    row.innerHTML += row.innerHTML;
    if (RM) return;
    const kids = row.children, period = () => kids[kids.length / 2].offsetLeft - kids[0].offsetLeft;
    let x = 0, half = period(), vel = 0, dir = 1, on = false;
    addEventListener('resize', () => { half = period(); });
    if (document.fonts) document.fonts.ready.then(() => { half = period(); });
    const skew = gsap.quickTo(row, 'skewX', { duration: .6, ease: 'power3' });
    ScrollTrigger.create({
      trigger: '.marquee', start: 'top bottom', end: 'bottom top',
      onToggle: s => { on = s.isActive; },
      onUpdate: s => { vel = s.getVelocity(); dir = s.direction; },
    });
    gsap.ticker.add((t, dt) => {
      if (!on) return;
      const v = 1 + Math.min(7, Math.abs(vel) / 260);
      x -= dir * v * dt * .055;
      if (x <= -half) x += half;
      if (x > 0) x -= half;
      gsap.set(row, { x });
      skew(clamp(vel / -180, -10, 10));
      vel *= .92;
    });
  }

  /* =========================================================
     VALUE CHAIN
     ========================================================= */
  const chain = $('#chain'), cTrack = $('#chainTrack'), cFlow = $('#chainFlow'), cNodes = $$('#chainNodes i'), cNow = $('#chainNow'), cTxt = $('.chain__txt');
  let cLast = -1;
  function paintChain(p) {
    cFlow.style.transform = `scaleX(${p})`;
    const idx = Math.min(5, Math.round(p * 5));
    cNodes.forEach((n, i) => n.classList.toggle('is-on', i <= idx));
    if (idx !== cLast) {
      cLast = idx; cNow.textContent = pad(idx + 1);
      if (!RM) gsap.fromTo(cNow, { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: .5, ease: 'expo.out' });
    }
  }
  cTrack.addEventListener('scroll', () => {
    if (chain.classList.contains('chain--pin')) return;
    paintChain(cTrack.scrollLeft / Math.max(1, cTrack.scrollWidth - cTrack.clientWidth));
  }, { passive: true });
  const railHint = FINE ? 'Scroll sideways to follow the flow' : 'Swipe to follow the flow';
  cTxt.textContent = railHint;
  paintChain(0);
  mm.add('(min-width: 901px) and (prefers-reduced-motion: no-preference)', () => {
    chain.classList.add('chain--pin'); cTxt.textContent = 'Scroll to follow the flow';
    const dist = () => Math.max(0, cTrack.scrollWidth - innerWidth);
    const tween = gsap.to(cTrack, {
      x: () => -dist(), ease: 'none',
      scrollTrigger: { trigger: chain, start: 'top top', end: () => '+=' + dist(), pin: true, scrub: .8, invalidateOnRefresh: true, anticipatePin: 1, onUpdate: s => paintChain(s.progress) },
    });
    $$('.step', cTrack).forEach((st, i) => {
      gsap.fromTo($('img', st), { xPercent: -6 }, { xPercent: 6, ease: 'none', scrollTrigger: { trigger: st, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } });
      if (i > 1) gsap.from(st, { scale: .82, opacity: .25, rotationY: -18, transformPerspective: 1200, transformOrigin: '0% 50%', ease: 'none', scrollTrigger: { trigger: st, containerAnimation: tween, start: 'left 105%', end: 'left 55%', scrub: true } });
    });
    gsap.from('.chain__head', { y: 40, opacity: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: chain, start: 'top 70%', once: true } });
    return () => { chain.classList.remove('chain--pin'); cTxt.textContent = railHint; gsap.set(cTrack, { clearProps: 'x' }); };
  });

  /* =========================================================
     PROJECTS: 3D card deck
     ========================================================= */
  const PJ = [
    { name: 'Deep Ocean Field', loc: 'Offshore Nigeria', tag: 'Upstream · Deepwater', img: 'sunset-platform', alt: 'A production platform at sea under a blazing orange sunset', stats: [['1,450 m', 'Water depth'], ['180k bbl/d', 'Peak output'], ['2027', 'First oil']] },
    { name: 'Nova LNG Export Hub', loc: 'Cabo Delgado, Mozambique', tag: 'Midstream · LNG', img: 'lng-ship', alt: 'An LNG carrier with large white gas tanks moored at a quay', stats: [['4.2 Mtpa', 'Capacity'], ['2 trains', 'Liquefaction'], ['2028', 'Start-up']] },
    { name: 'Trans-Valley Pipeline', loc: 'British Columbia, Canada', tag: 'Midstream · Pipeline', img: 'pipeline-river', alt: 'A pipeline route following a turquoise river through forest below snowy peaks', stats: [['1,120 km', 'Length'], ['42 in', 'Diameter'], ['Fibre-optic', 'Leak sensing']] },
    { name: 'Harbour Refinery Upgrade', loc: 'Rotterdam, Netherlands', tag: 'Downstream · Refining', img: 'tanks-night', alt: 'Storage tanks and a flare stack glowing orange over the water at night', stats: [['−30%', 'CO₂ per barrel'], ['400k bbl/d', 'Throughput'], ['2026', 'Complete']] },
    { name: 'North Sea Wind-to-Platform', loc: 'Utsira, Norway', tag: 'New Energy · Wind', img: 'wind-sea', alt: 'Offshore wind turbines standing in a blue sea under a clear sky', stats: [['88 MW', 'Floating wind'], ['5', 'Platforms powered'], ['200k t', 'CO₂ avoided a year']] },
  ];
  const stage = $('#pjStage');
  stage.innerHTML = PJ.map((p, i) => `
    <article class="pj" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${PJ.length}: ${p.name}">
      <img class="pj__img" src="${IMG(p.img)}" alt="${p.alt}" loading="lazy" decoding="async" draggable="false">
      <div class="pj__shade"></div>
      <div class="pj__in">
        <div class="pj__top"><span class="pj__tag">${p.tag}</span><span class="pj__no">${pad(i + 1)} <small>/ ${pad(PJ.length)}</small></span></div>
        <div class="pj__bot"><h3>${p.name}</h3><span class="pj__loc"><svg><use href="#i-pin"/></svg>${p.loc}</span>
          <div class="pj__stats">${p.stats.map(s => `<span><b>${s[0]}</b>${s[1]}</span>`).join('')}</div></div>
      </div>
    </article>`).join('');
  $('#pjTotal').textContent = pad(PJ.length);
  const cards = $$('.pj', stage), PN = cards.length;
  const SL = [
    { xPercent: 0, yPercent: 0, scale: 1, rotationY: 0, opacity: 1, filter: 'brightness(1)' },
    { xPercent: 6, yPercent: -3.5, scale: .9, rotationY: -9, opacity: .85, filter: 'brightness(.5)' },
    { xPercent: 11, yPercent: -7, scale: .8, rotationY: -15, opacity: .55, filter: 'brightness(.35)' },
    { xPercent: 15, yPercent: -10, scale: .72, rotationY: -19, opacity: 0, filter: 'brightness(.3)' },
  ];
  const OUT = { xPercent: -70, rotationY: 32, opacity: 0, scale: .92, filter: 'brightness(.6)' };
  let pi = 0, pjBusy = false;
  gsap.set(cards, { transformOrigin: '100% 50%', transformPerspective: 1800, skewX: -4 });
  gsap.set($$('.pj__img, .pj__in', stage), { skewX: 4 });
  const slot = i => (i - pi + PN) % PN;
  function lay(dur, skip) {
    cards.forEach((c, i) => {
      const k = slot(i);
      c.setAttribute('aria-hidden', k ? 'true' : 'false');
      if (c === skip) return;
      c.style.zIndex = PN - k;
      gsap.to(c, { ...SL[Math.min(k, 3)], x: 0, duration: dur, ease: 'expo.out', overwrite: 'auto' });
    });
  }
  lay(0);
  const pjBar = $('#pjBar'), pjNow = $('#pjNow');
  const pjAuto = gsap.fromTo(pjBar, { scaleX: 0 }, { scaleX: 1, duration: 6.5, ease: 'none', paused: true, onComplete: () => pjGo(1) });
  let pjInView = false, pjHover = false;
  const pjSync = () => { pjInView && !pjHover && !RM ? pjAuto.resume() : pjAuto.pause(); };
  function pjGo(dir) {
    if (pjBusy) return;
    pjBusy = true;
    const out = cards[pi];
    pi = (pi + dir + PN) % PN;
    const inc = cards[pi];
    const d = RM ? 0 : 1;
    if (dir > 0) {
      out.style.zIndex = PN + 1;
      gsap.to(out, { ...OUT, duration: .75 * d, ease: 'power3.in', onComplete: () => { out.style.zIndex = 0; gsap.set(out, { ...SL[3], x: 0 }); } });
      gsap.delayedCall(.12 * d, () => lay(1.2 * d, out));
    } else {
      gsap.set(inc, { ...OUT, x: 0 }); inc.style.zIndex = PN + 1;
      lay(1.2 * d, inc);
      gsap.to(inc, { ...SL[0], duration: 1.1 * d, ease: 'expo.out', onComplete: () => { inc.style.zIndex = PN; } });
    }
    if (!RM) {
      gsap.fromTo($('.pj__img', inc), { scale: 1.25 }, { scale: 1, duration: 1.8, ease: 'expo.out' });
      gsap.fromTo($$('.pj__bot > *, .pj__top > *', inc), { y: 26, opacity: 0 }, { y: 0, opacity: 1, duration: 1, ease: 'expo.out', stagger: .07, delay: .35 });
      gsap.fromTo(pjNow, { yPercent: dir * 70, opacity: 0 }, { yPercent: 0, opacity: 1, duration: .7, ease: 'expo.out' });
    }
    pjNow.textContent = pad(pi + 1);
    gsap.delayedCall(.8 * d + .05, () => { pjBusy = false; });
    pjAuto.restart(); pjSync();
  }
  $('#pjNext').addEventListener('click', () => pjGo(1));
  $('#pjPrev').addEventListener('click', () => pjGo(-1));
  stage.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { e.preventDefault(); pjGo(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); pjGo(-1); }
  });
  stage.addEventListener('mouseenter', () => { pjHover = true; pjSync(); });
  stage.addEventListener('mouseleave', () => { pjHover = false; pjSync(); });
  ScrollTrigger.create({ trigger: stage, start: 'top 85%', end: 'bottom 15%', onToggle: s => { pjInView = s.isActive; pjSync(); } });
  // drag / swipe
  let dX = 0, dStart = 0, dragging = false;
  stage.addEventListener('pointerdown', e => {
    if (pjBusy || e.button !== 0) return;
    dragging = true; dStart = e.clientX; dX = 0;
    stage.setPointerCapture(e.pointerId); pjAuto.pause();
  });
  stage.addEventListener('pointermove', e => {
    if (!dragging) return;
    dX = e.clientX - dStart;
    gsap.set(cards[pi], { x: dX * .7, rotationY: clamp(dX * .03, -14, 14) });
  });
  const dragEnd = () => {
    if (!dragging) return;
    dragging = false;
    if (Math.abs(dX) > 70) pjGo(dX < 0 ? 1 : -1);
    else { gsap.to(cards[pi], { x: 0, rotationY: 0, duration: .9, ease: 'elastic.out(1, .6)' }); pjSync(); }
  };
  stage.addEventListener('pointerup', dragEnd);
  stage.addEventListener('pointercancel', dragEnd);
  if (!RM) gsap.from(cards, { yPercent: 18, opacity: 0, rotationY: -30, duration: 1.6, ease: 'expo.out', stagger: .08, scrollTrigger: { trigger: stage, start: 'top 80%', once: true }, onComplete: () => lay(.6) });

  /* =========================================================
     GLOBAL PRESENCE: real Earth with live markers
     ========================================================= */
  const REG = [
    { name: 'Africa', d: 'Deepwater fields in the Gulf of Guinea and LNG on the Mozambique coast.', assets: 14, out: '420k boe/d', hub: [6.45, 3.4], view: [2, 12], sites: [[6.45, 3.4, 'Lagos'], [4.6, 6.6, 'Niger Delta'], [4.9, -1.75, 'Takoradi'], [-8.8, 13.2, 'Luanda'], [-12.3, 40.6, 'Cabo Delgado']] },
    { name: 'Europe', d: 'North Sea production, wind-powered platforms and a coastal refinery.', assets: 11, out: '260k boe/d', hub: [57.15, -2.1], view: [40, 4], sites: [[57.15, -2.1, 'Aberdeen'], [60.4, 5.3, 'Bergen'], [59.3, 4.9, 'Utsira'], [51.95, 4.1, 'Rotterdam'], [56.4, 2.6, 'Central North Sea']] },
    { name: 'Americas', d: "Gulf of Mexico deepwater, Canadian pipelines and Brazil's pre-salt basins.", assets: 17, out: '390k boe/d', hub: [29.76, -95.37], view: [22, -84], sites: [[29.76, -95.37, 'Houston'], [27.3, -90.6, 'Gulf of Mexico'], [53.9, -122.7, 'British Columbia'], [-23.9, -42.8, 'Santos Basin'], [10.65, -61.5, 'Trinidad']] },
    { name: 'Middle East', d: 'Gas processing and carbon capture hubs across the Gulf.', assets: 9, out: '310k boe/d', hub: [25.2, 55.27], view: [20, 52], sites: [[25.2, 55.27, 'Dubai'], [24.45, 54.4, 'Abu Dhabi'], [23.6, 58.4, 'Muscat'], [26.2, 50.6, 'Bahrain'], [25.3, 51.5, 'Ras Laffan']] },
    { name: 'Asia-Pacific', d: 'Offshore gas in Malaysia and LNG supply to Asian markets from Western Australia.', assets: 8, out: '180k boe/d', hub: [3.14, 101.69], view: [-6, 115], sites: [[3.14, 101.69, 'Kuala Lumpur'], [4.4, 113.99, 'Sarawak offshore'], [-20.3, 116.8, 'North West Shelf'], [-31.95, 115.86, 'Perth'], [1.29, 103.85, 'Singapore']] },
  ];
  let ri = 0, earth = null, regTouched = false;
  const regWrap = $('#regions');
  regWrap.innerHTML = REG.map((r, i) => `<button class="region" role="tab" aria-selected="false" data-i="${i}"><span class="region__n">${pad(i + 1)}</span><span class="region__t">${r.name}</span><span class="region__c">${r.assets} assets</span><svg><use href="#i-arrow"/></svg></button>`).join('');
  const regBtns = $$('.region', regWrap);
  const rc = { k: $('#rcK'), n: $('#rcN'), d: $('#rcD'), a: $('#rcA'), p: $('#rcP') };
  function fillCard(r, i) {
    rc.k.textContent = `Region ${pad(i + 1)} / ${pad(REG.length)}`; rc.n.textContent = r.name; rc.d.textContent = r.d;
    rc.a.textContent = r.assets; rc.p.textContent = r.out;
  }
  function setRegion(i, user) {
    if (user) { regTouched = true; regAuto.kill(); }
    ri = i;
    regBtns.forEach((b, k) => { b.classList.toggle('is-on', k === i); b.setAttribute('aria-selected', k === i); });
    const r = REG[i];
    if (earth) earth.focus(r.view[0], r.view[1]);
    const parts = ['#rcK', '#rcN', '#rcD', '.region-card__stats'];
    if (RM) return fillCard(r, i);
    gsap.timeline()
      .to(parts, { opacity: 0, y: -10, duration: .22, stagger: .03, ease: 'power2.in' })
      .add(() => fillCard(r, i))
      .to(parts, { opacity: 1, y: 0, duration: .7, stagger: .06, ease: 'expo.out' });
  }
  regBtns.forEach(b => b.addEventListener('click', () => setRegion(+b.dataset.i, true)));
  const regAuto = gsap.delayedCall(6.5, () => { setRegion((ri + 1) % REG.length); regAuto.restart(true); }).pause();
  fillCard(REG[0], 0); regBtns[0].classList.add('is-on'); regBtns[0].setAttribute('aria-selected', 'true');
  ScrollTrigger.create({
    trigger: '#presence', start: 'top 60%', end: 'bottom 40%',
    onToggle: s => { if (regTouched || RM) return; s.isActive ? regAuto.restart(true) : regAuto.pause(); },
  });
  $('#earthWrap').addEventListener('pointerdown', () => { regTouched = true; regAuto.kill(); });

  const fx = $('#earthFx'), fctx = fx.getContext('2d');
  function drawFx(api, now) {
    const { w, h } = api.size;
    if (fx.width !== w || fx.height !== h) { fx.width = w; fx.height = h; }
    fctx.clearRect(0, 0, w, h);
    const t = now / 1000, s = w / 640;
    const reg = REG[ri], hub = api.vec(reg.hub[0], reg.hub[1]);
    fctx.lineCap = 'round';
    // network links to the other regional hubs, then local links inside the region
    REG.forEach((r, k) => { if (k !== ri) arc(api, hub, api.vec(r.hub[0], r.hub[1]), t * .5 + k * .23, s, w, h, .45, 'rgba(79,209,255,'); });
    reg.sites.forEach((st, j) => { if (j) arc(api, hub, api.vec(st[0], st[1]), t + j * .31, s, w, h, 1, 'rgba(255,178,30,'); });
    // markers
    REG.forEach((r, k) => r.sites.forEach((st, j) => {
      const p = api.project(st[0], st[1]);
      if (p.z < .04) return;
      const a = clamp((p.z - .04) / .2, 0, 1), on = k === ri, x = p.x * w, y = p.y * h;
      if (on) {
        const f = (t * .7 + j * .27) % 1;
        fctx.beginPath(); fctx.arc(x, y, (5 + 22 * f) * s, 0, 6.283);
        fctx.strokeStyle = `rgba(255,178,30,${(1 - f) * .8 * a})`; fctx.lineWidth = 1.5 * s; fctx.stroke();
      }
      const g = fctx.createRadialGradient(x, y, 0, x, y, (on ? 12 : 8) * s);
      g.addColorStop(0, `rgba(255,220,140,${a})`); g.addColorStop(.3, `rgba(255,140,40,${.75 * a})`); g.addColorStop(1, 'rgba(255,90,20,0)');
      fctx.fillStyle = g; fctx.beginPath(); fctx.arc(x, y, (on ? 12 : 8) * s, 0, 6.283); fctx.fill();
      fctx.fillStyle = `rgba(255,255,255,${a})`; fctx.beginPath(); fctx.arc(x, y, (on ? 2.6 : 1.6) * s, 0, 6.283); fctx.fill();
    }));
    // hub label
    const hp = api.project(reg.hub[0], reg.hub[1]);
    if (hp.z > .15) {
      const x = hp.x * w + 16 * s, y = hp.y * h - 16 * s, txt = reg.sites[0][2];
      fctx.font = `600 ${13 * s}px "Plus Jakarta Sans", sans-serif`;
      const tw = fctx.measureText(txt).width;
      fctx.globalAlpha = clamp((hp.z - .15) / .2, 0, 1);
      fctx.fillStyle = 'rgba(5,12,32,.78)'; fctx.strokeStyle = 'rgba(255,178,30,.7)'; fctx.lineWidth = 1 * s;
      roundRect(fctx, x, y - 13 * s, tw + 22 * s, 26 * s, 13 * s); fctx.fill(); fctx.stroke();
      fctx.fillStyle = '#fff'; fctx.textBaseline = 'middle'; fctx.fillText(txt, x + 11 * s, y + .5 * s);
      fctx.globalAlpha = 1;
    }
  }
  function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function arc(api, a, b, t, s, w, h, alpha, col) {
    const ang = Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1));
    if (ang < .004) return;
    const N = 48, lift = .03 + ang * .2, sa = Math.sin(ang), pts = [];
    for (let i = 0; i <= N; i++) {
      const f = i / N, k1 = Math.sin((1 - f) * ang) / sa, k2 = Math.sin(f * ang) / sa, L = 1 + lift * Math.sin(Math.PI * f);
      const p = api.projectV((a[0] * k1 + b[0] * k2) * L, (a[1] * k1 + b[1] * k2) * L, (a[2] * k1 + b[2] * k2) * L);
      pts.push([p.x * w, p.y * h, p.z > 0 || p.vx * p.vx + p.vy * p.vy > 1]);
    }
    fctx.lineWidth = 1.5 * s;
    fctx.strokeStyle = col + (.5 * alpha) + ')';
    fctx.beginPath();
    let pen = false;
    for (const [x, y, v] of pts) { if (v) { pen ? fctx.lineTo(x, y) : fctx.moveTo(x, y); pen = true; } else pen = false; }
    fctx.stroke();
    // a pulse of light travelling along the link
    const f = (t * .4) % 1, j = Math.floor(f * N), q = pts[j];
    if (q && q[2]) {
      const g = fctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], 9 * s);
      g.addColorStop(0, col + alpha + ')'); g.addColorStop(1, col + '0)');
      fctx.fillStyle = g; fctx.beginPath(); fctx.arc(q[0], q[1], 9 * s, 0, 6.283); fctx.fill();
    }
  }
  function makeEarth() {
    if (earth || !GL) return;
    earth = GL.globe($('#earthGl'), {
      tex: EARTH(''), radius: .78, dprCap: 2, interactive: true, dragTarget: $('#earthWrap'),
      sun: [-.85, .3, .42], speed: .00004, lat: REG[0].view[0], lon: REG[0].view[1], onFrame: drawFx,
    });
  }

  /* =========================================================
     INNOVATION: holographic globe + tech switcher
     ========================================================= */
  const TECH = [
    { v: '−22%', k: 'Drilling time', d: 'Machine-learning models read sensor data while drilling and adjust weight and speed in real time.', a: ['1.1 Mt', 'CO₂ stored'], b: ['+18%', 'Energy efficiency'] },
    { v: '98.7%', k: 'Plant uptime', d: 'Live digital twins of every major facility flag failing equipment weeks before it breaks.', a: ['3,200', 'Sensors per site'], b: ['−35%', 'Unplanned downtime'] },
    { v: '1.1 Mt', k: 'CO₂ stored a year', d: 'Captured carbon is compressed and stored in depleted reservoirs, two kilometres below the seabed.', a: ['2 km', 'Storage depth'], b: ['3 hubs', 'In development'] },
    { v: '200 MW', k: 'Hydrogen pilot', d: 'Electrolysers powered by offshore wind make low-carbon hydrogen for our refineries.', a: ['−90%', 'CO₂ vs grey H₂'], b: ['2029', 'First production'] },
  ];
  const techBtns = $$('.tech__b');
  let techI = 0;
  function setTech(i) {
    if (i === techI) return;
    techI = i;
    techBtns.forEach((b, k) => { b.classList.toggle('is-on', k === i); b.setAttribute('aria-selected', k === i); });
    const t = TECH[i];
    scramble($('#techVal'), t.v);
    const kd = ['#techK', '#techD'];
    const chips = (A, B) => { $('#chipA').textContent = A[0]; $('#chipA').nextElementSibling.textContent = A[1]; $('#chipB').textContent = B[0]; $('#chipB').nextElementSibling.textContent = B[1]; };
    if (RM) { $('#techK').textContent = t.k; $('#techD').textContent = t.d; chips(t.a, t.b); return; }
    gsap.timeline()
      .to(kd, { opacity: 0, y: -8, duration: .2, stagger: .04 })
      .add(() => { $('#techK').textContent = t.k; $('#techD').textContent = t.d; })
      .to(kd, { opacity: 1, y: 0, duration: .6, ease: 'expo.out', stagger: .06 });
    gsap.timeline()
      .to('.chip', { scale: .85, opacity: 0, duration: .25, stagger: .06, ease: 'power2.in' })
      .add(() => chips(t.a, t.b))
      .to('.chip', { scale: 1, opacity: 1, duration: .8, stagger: .08, ease: 'back.out(1.8)' });
    gsap.fromTo('.holo__beam', { opacity: 1.6, scaleX: 1.15 }, { opacity: 1, scaleX: 1, duration: 1.2, ease: 'expo.out' });
  }
  techBtns.forEach(b => b.addEventListener('click', () => setTech(+b.dataset.i)));
  $('#tech').addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const n = (techI + (e.key === 'ArrowRight' ? 1 : -1) + techBtns.length) % techBtns.length;
    setTech(n); techBtns[n].focus();
  });
  let holo = null;
  const makeHolo = () => { if (!holo && GL) holo = GL.globe($('#holoGl'), { holo: true, tex: { water: EARTH('').water }, radius: .8, dprCap: 1.5, speed: .00018, lat: 18, lon: 10 }); };
  if (!RM) {
    gsap.fromTo('.holo__base', { rotationX: 74, scale: .4, opacity: 0 }, { rotationX: 74, scale: 1, opacity: 1, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: '#holo', start: 'top 75%', once: true } });
    gsap.from('.turbine', { yPercent: 40, opacity: 0, duration: 1.4, ease: 'expo.out', stagger: .15, scrollTrigger: { trigger: '#holo', start: 'top 75%', once: true } });
    gsap.from('.chip', { scale: .6, opacity: 0, duration: 1.1, ease: 'back.out(1.8)', stagger: .15, delay: .4, scrollTrigger: { trigger: '#holo', start: 'top 75%', once: true } });
    gsap.to('.chip--a', { y: -12, duration: 3, ease: 'sine.inOut', yoyo: true, repeat: -1 });
    gsap.to('.chip--b', { y: 10, duration: 3.6, ease: 'sine.inOut', yoyo: true, repeat: -1 });
  }

  /* =========================================================
     ROADMAP: rings + scrubbed timeline
     ========================================================= */
  ScrollTrigger.create({
    trigger: '#rings', start: 'top 88%', once: true,
    onEnter: () => $$('.ring').forEach((r, i) => {
      const p = +r.dataset.p;
      gsap.to($('.ring__fill', r), { strokeDashoffset: 326.7 * (1 - p / 100), duration: RM ? 0 : 2.2, ease: 'power3.out', delay: i * .15 });
      countUp($('[data-count]', r), 2.2);
    }),
  });
  const tlEl = $('#timeline'), tlFill = $('#tlFill'), tlHead = $('#tlHead'), mss = $$('.ms');
  mm.add({ vert: '(max-width: 900px)', wide: '(min-width: 901px)' }, ctx => {
    const vert = ctx.conditions.vert;
    const pos = () => mss.forEach(m => { m._p = vert ? m.offsetTop / tlEl.offsetHeight : m.offsetLeft / tlEl.offsetWidth; });
    const paint = p => {
      tlFill.style.transform = vert ? `scaleY(${p})` : `scaleX(${p})`;
      tlHead.style[vert ? 'top' : 'left'] = p * 100 + '%';
      tlHead.style[vert ? 'left' : 'top'] = '';
      mss.forEach(m => m.classList.toggle('is-on', p >= m._p - .002));
    };
    pos();
    if (RM) { paint(1); return; }
    const o = { p: 0 };
    paint(0);
    gsap.to(o, { p: 1, ease: 'none', onUpdate: () => paint(o.p), scrollTrigger: { trigger: tlEl, start: 'top 80%', end: vert ? 'bottom 55%' : 'top 30%', scrub: .6, onRefresh: pos } });
    gsap.from(mss, { y: 40, opacity: 0, duration: 1.1, ease: 'expo.out', stagger: .1, scrollTrigger: { trigger: tlEl, start: 'top 85%', once: true } });
  });

  /* =========================================================
     CAREERS: accordion gallery
     ========================================================= */
  const gal = $$('.g');
  let galT;
  const openG = g => {
    if (g.classList.contains('is-open')) return;
    gal.forEach(x => { x.classList.toggle('is-open', x === g); x.setAttribute('aria-expanded', x === g); });
    clearTimeout(galT); galT = setTimeout(() => ScrollTrigger.refresh(), 1100);
  };
  gal.forEach(g => {
    g.setAttribute('role', 'button'); g.setAttribute('aria-expanded', g.classList.contains('is-open'));
    g.addEventListener('mouseenter', () => { if (FINE) openG(g); });
    g.addEventListener('focus', () => openG(g));
    g.addEventListener('click', () => openG(g));
    g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openG(g); } });
  });
  if (!RM) gsap.from(gal, { yPercent: 25, opacity: 0, duration: 1.4, ease: 'expo.out', stagger: .1, scrollTrigger: { trigger: '#gallery', start: 'top 85%', once: true } });

  /* =========================================================
     FORMS (validate; this demo has no backend, and says so)
     ========================================================= */
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const form = $('#form'), fMsg = $('#formMsg');
  form.addEventListener('submit', e => {
    e.preventDefault();
    const fields = [$('#fName'), $('#fMail'), $('#fMsg')];
    let bad = null;
    fields.forEach(f => {
      const no = !f.value.trim() || (f.type === 'email' && !EMAIL.test(f.value.trim()));
      f.closest('.f').classList.toggle('is-bad', no);
      f.setAttribute('aria-invalid', no);
      if (no && !bad) bad = f;
    });
    if (bad) {
      fMsg.className = 'form__msg is-bad';
      fMsg.textContent = bad.id === 'fMail' && bad.value.trim() ? 'That email address doesn’t look right.' : 'Please fill in the highlighted fields.';
      bad.focus();
      if (!RM) gsap.fromTo(form, { x: -10 }, { x: 0, duration: .6, ease: 'elastic.out(1, .3)' });
      return;
    }
    const first = $('#fName').value.trim().split(/\s+/)[0];
    fMsg.className = 'form__msg is-note';
    fMsg.textContent = `Thanks, ${first}. This demo isn’t connected to an inbox yet, so your message hasn’t been sent anywhere.`;
  });
  form.addEventListener('input', e => { const f = e.target.closest('.f'); if (f) { f.classList.remove('is-bad'); e.target.removeAttribute('aria-invalid'); } });
  const nForm = $('#newsForm'), nMsg = $('#newsMsg');
  nForm.addEventListener('submit', e => {
    e.preventDefault();
    const v = $('#nMail').value.trim();
    if (!EMAIL.test(v)) { nMsg.className = 'form__msg is-bad'; nMsg.textContent = 'Please enter a valid email address.'; $('#nMail').focus(); return; }
    nMsg.className = 'form__msg is-note';
    nMsg.textContent = 'This demo isn’t connected to a mailing list yet, so nothing was sent.';
  });

  /* =========================================================
     SHOWREEL
     ========================================================= */
  const REEL = [['rig-night', 'Exploring'], ['rig-vessel', 'Producing'], ['pipeline-valley', 'Moving'], ['lng-ship', 'Exporting'], ['refinery-tower-night', 'Refining'], ['wind-blue', 'Transforming']];
  const reel = $('#reel'), rFrame = $('#reelFrame'), rN = $('#reelN'), rT = $('#reelT'), rBar = $('#reelBar'), rTog = $('#reelToggle'), rClose = $('#reelClose');
  let reelTl = null, reelFrom = null, reelZ = 1;
  const REEL_D = 4.2;
  function reelShow(i) {
    const imgs = $$('img', rFrame), im = imgs[i], prev = imgs[(i - 1 + imgs.length) % imgs.length];
    im.style.zIndex = ++reelZ; setCap(i);
    reelTl = gsap.timeline({ onComplete: () => reelShow((i + 1) % imgs.length) })
      .fromTo(im, { opacity: 0, scale: RM ? 1 : 1.2, xPercent: RM ? 0 : (i % 2 ? 4 : -4) }, { opacity: 1, duration: 1.3, ease: 'power2.inOut' }, 0)
      .to(im, { scale: 1, xPercent: 0, duration: REEL_D, ease: 'none' }, 0)
      .fromTo(rBar, { scaleX: 0 }, { scaleX: 1, duration: REEL_D, ease: 'none' }, 0);
    if (prev !== im) reelTl.set(prev, { opacity: 0 }, 1.3);
  }
  function openReel() {
    reelFrom = document.activeElement; reelOpen = true;
    if (!rFrame.children.length) REEL.forEach(([n]) => { const im = new Image(); im.src = IMG(n); im.alt = ''; im.decoding = 'async'; rFrame.appendChild(im); });
    reel.hidden = false; lock(true); sceneBar && sceneBar.pause();
    gsap.set($$('img', rFrame), { opacity: 0 });
    reelShow(0);
    gsap.fromTo(reel, { clipPath: 'inset(50% 0% 50% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: RM ? 0 : 1, ease: 'expo.inOut' });
    setToggle(false);
    rClose.focus();
  }
  function setCap(i) {
    rN.textContent = `${pad(i + 1)} / ${pad(REEL.length)}`;
    rT.textContent = REEL[i][1];
    if (!RM) gsap.fromTo(rT, { yPercent: 60, opacity: 0, filter: 'blur(8px)' }, { yPercent: 0, opacity: 1, filter: 'blur(0px)', duration: 1, ease: 'expo.out' });
  }
  function setToggle(paused) {
    rTog.setAttribute('aria-label', paused ? 'Play' : 'Pause');
    $('use', rTog).setAttribute('href', paused ? '#i-play' : '#i-pause');
  }
  function closeReel() {
    if (reel.hidden) return;
    gsap.to(reel, {
      clipPath: 'inset(50% 0% 50% 0%)', duration: RM ? 0 : .7, ease: 'expo.inOut',
      onComplete: () => { reel.hidden = true; reelTl && reelTl.kill(); reelTl = null; },
    });
    lock(false); reelOpen = false;
    if (heroVisible && sceneBar) sceneBar.resume();
    reelFrom && reelFrom.focus();
  }
  $('#playReel').addEventListener('click', openReel);
  rClose.addEventListener('click', closeReel);
  rTog.addEventListener('click', () => { if (!reelTl) return; const p = !reelTl.paused(); reelTl.paused(p); setToggle(p); });
  reel.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeReel();
    if (e.key === 'Tab') { // keep focus inside the dialog
      const f = [rTog, rClose], i = f.indexOf(document.activeElement);
      e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  });

  /* =========================================================
     POINTER FX: cursor, magnetic buttons, tilt
     ========================================================= */
  if (FINE && !RM) {
    root.classList.add('has-cursor');
    const cur = $('#cursor'), dot = $('.cursor__dot'), ring = $('.cursor__ring'), txt = $('#cursorTxt');
    gsap.set(cur, { opacity: 0 });
    const q = (el, p, d) => gsap.quickTo(el, p, { duration: d, ease: 'power3' });
    const dx = q(dot, 'x', .1), dy = q(dot, 'y', .1), rx = q(ring, 'x', .45), ry = q(ring, 'y', .45);
    let seen = false;
    addEventListener('pointermove', e => {
      if (!seen) { seen = true; gsap.set([dot, ring], { x: e.clientX, y: e.clientY }); gsap.to(cur, { opacity: 1, duration: .3 }); }
      dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY);
    }, { passive: true });
    document.addEventListener('pointerover', e => {
      const l = e.target.closest('[data-cursor]');
      const a = !l && e.target.closest('a, button, [role="tab"], label, .g, input, textarea');
      cur.classList.toggle('is-label', !!l); cur.classList.toggle('is-link', !!a);
      txt.textContent = l ? l.dataset.cursor : '';
    });
    document.documentElement.addEventListener('mouseleave', () => gsap.to(cur, { opacity: 0, duration: .3 }));
    document.documentElement.addEventListener('mouseenter', () => gsap.to(cur, { opacity: 1, duration: .3 }));
    addEventListener('pointerdown', () => gsap.to(ring, { scale: .8, duration: .2 }));
    addEventListener('pointerup', () => gsap.to(ring, { scale: 1, duration: .5, ease: 'elastic.out(1,.5)' }));

    $$('.magnetic').forEach(el => {
      const x = q(el, 'x', .6), y = q(el, 'y', .6);
      el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); x((e.clientX - r.left - r.width / 2) * .22); y((e.clientY - r.top - r.height / 2) * .32); });
      el.addEventListener('pointerleave', () => { x(0); y(0); });
    });
    $$('[data-tilt]').forEach(el => {
      const rX = q(el, 'rotationX', .8), rY = q(el, 'rotationY', .8);
      gsap.set(el, { transformPerspective: 900 });
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        rX((.5 - py) * 10); rY((px - .5) * 12);
        el.style.setProperty('--mx', px * 100 + '%'); el.style.setProperty('--my', py * 100 + '%');
      });
      el.addEventListener('pointerleave', () => { rX(0); rY(0); });
    });
  }

  /* ---------------- tap ripple: a soft flare spreads from where the button was pressed ---------------- */
  if (!RM) document.addEventListener('pointerdown', e => {
    const b = e.target.closest('.btn');
    if (!b) return;
    const r = b.getBoundingClientRect(), d = Math.hypot(r.width, r.height) * 2.2;
    const k = document.createElement('span');
    k.className = 'ripple';
    k.style.width = k.style.height = d + 'px';
    b.appendChild(k);
    gsap.fromTo(k, { x: e.clientX - r.left, y: e.clientY - r.top, xPercent: -50, yPercent: -50, scale: 0, opacity: .9 },
      { scale: 1, opacity: 0, duration: 1.1, ease: 'expo.out', onComplete: () => k.remove() });
  }, { passive: true });

  /* ---------------- back to top ---------------- */
  const totop = $('#totop'), totopP = $('#totopP');
  ScrollTrigger.create({
    start: 0, end: 'max',
    onUpdate: s => { totopP.style.strokeDashoffset = 132 * (1 - s.progress); totop.classList.toggle('is-on', s.scroll() > 700); },
  });
  totop.addEventListener('click', () => goTo($('#home')));

  /* ---------------- brand lockup: "Oil & Gas" spans the wordmark exactly ---------------- */
  function fitBrand() {
    const r = document.createRange();
    $$('.brand__txt').forEach(t => {
      const b = $('b', t), sm = $('small', t);
      if (!b || !sm || !b.offsetWidth) return;
      sm.style.letterSpacing = '0px'; sm.style.marginRight = '0px';
      r.selectNodeContents(b); const bw = r.getBoundingClientRect().width;
      r.selectNodeContents(sm); const sw = r.getBoundingClientRect().width;
      const n = sm.textContent.length;
      const ls = clamp((bw - sw) / (n - 1), 1, 14);
      sm.style.letterSpacing = ls.toFixed(2) + 'px'; sm.style.marginRight = -ls.toFixed(2) + 'px';
    });
  }

  /* =========================================================
     BOOT
     ========================================================= */
  fitBrand();
  layoutOrbit();
  makeNavGlobe();
  marquee();
  reveals();
  // heavy globes start only when their sections come near
  ScrollTrigger.create({ trigger: '#presence', start: 'top bottom+=700', once: true, onEnter: makeEarth });
  ScrollTrigger.create({ trigger: '#innovation', start: 'top bottom+=700', once: true, onEnter: makeHolo });

  let rT0;
  addEventListener('resize', () => {
    clearTimeout(rT0);
    rT0 = setTimeout(() => { layoutOrbit(); makeNavGlobe(); flameFix(); fitBrand(); }, 120);
  });
  // triggers were created out of page order (the nav spy exists before the pinned chain), so sort them
  // by position before measuring, otherwise everything after the pin is off by the pin's length
  const reflow = () => { ScrollTrigger.sort(); ScrollTrigger.refresh(); };
  reflow();
  if (document.fonts) document.fonts.ready.then(() => { layoutOrbit(); fitBrand(); reflow(); });
  addEventListener('load', reflow);

  runLoader(() => {
    heroIntro();
    gsap.to(ind, { opacity: 1, duration: .8, delay: .9 });
    statsAuto.restart(true);
  });
})();
