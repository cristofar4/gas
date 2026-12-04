/* Petrava Petroleum: interactions.
   Everything is vanilla JS, no build step. Each feature is self-contained and fails quietly. */
{
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const fmt = (n, d = 0) => n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const TOTAL_DEPTH = 4850;
  const body = document.body;

  /* ================= DATA ================= */
  const BARREL = [ // U.S. EIA, 2023, gallons from one 42-gallon barrel. `o` = stacking order (lightest on top).
    { k: 'Gasoline', d: 'Cars, motorbikes and generators', v: 19.57, c: '#ff5b2e', o: 4 },
    { k: 'Diesel & heating oil', d: 'Distillate fuel: trucks, trains, ships, farms', v: 12.47, c: '#e9b65c', o: 2 },
    { k: 'Jet fuel', d: 'Kerosene-type fuel for aviation', v: 4.41, c: '#2fd1c5', o: 3 },
    { k: 'Other products', d: 'Asphalt, gas liquids, lubricants, residual fuel, feedstocks', v: 4.81, c: '#3d6a6e', o: 0 },
    { k: 'Petroleum coke', d: 'Solid fuel, and carbon anodes for aluminium', v: 2.06, c: '#8a7360', o: 1 },
    { k: 'Still gas', d: 'Fuel gas burned inside the refinery', v: 1.68, c: '#9fb7b5', o: 5 },
  ];
  const SITES = [
    { n: 'Gulf of Mexico', k: 'Deepwater', lat: 27.5, lon: -90.5, d: 'Three floating production platforms tied back to subsea wells in up to 1,800 m of water.', s: '96,000 boe/d' },
    { n: 'Permian Basin', k: 'Onshore unconventional', lat: 31.8, lon: -102.4, d: '410 horizontal wells drilled from shared pads, now mostly on grid power.', s: '58,000 boe/d' },
    { n: 'Texas Gulf Coast', k: 'Refining', lat: 29.7, lon: -95.0, d: 'A coastal refinery making road fuels, jet fuel and lubricants.', s: '150,000 bbl/d' },
    { n: 'North Sea', k: 'Offshore', lat: 57.5, lon: 1.5, d: 'Two fixed platforms, with power from shore under construction.', s: '44,000 boe/d' },
    { n: 'Rotterdam', k: 'Refining & terminal', lat: 51.9, lon: 4.2, d: 'A refinery and deepwater terminal supplying northwest Europe.', s: '210,000 bbl/d' },
    { n: 'Niger Delta', k: 'Onshore & shallow water', lat: 4.8, lon: 6.5, d: 'Oil and gas fields, and a power plant running on gas that used to be flared.', s: '71,000 boe/d' },
    { n: 'Santos Basin', k: 'Pre-salt', lat: -25.5, lon: -43.0, d: 'A floating production vessel over reservoirs sealed beneath two kilometres of salt.', s: '62,000 boe/d' },
    { n: 'Arabian Gulf', k: 'Refining & trading', lat: 24.2, lon: 53.0, d: 'Our largest refinery, and the hub for crude and product trading.', s: '280,000 bbl/d' },
    { n: 'Caspian', k: 'Onshore', lat: 47.1, lon: 51.9, d: 'Mature fields given new life with waterflooding and infill wells.', s: '27,000 boe/d' },
    { n: 'Western Australia', k: 'LNG', lat: -20.6, lon: 116.7, d: 'Offshore gas fields feeding an onshore liquefaction train.', s: '60,600 boe/d · 4.2 Mtpa' },
  ];
  const ROUTES = [[5, 4], [0, 2], [6, 2], [3, 4], [7, 9], [8, 4], [7, 4]];
  const DIALS = [
    { l: 'Net production', v: 418.6, max: 500, u: 'k boe/d', d: 1, n: 'Up 6% on 2025' },
    { l: 'Reserve life', v: 11.8, max: 20, u: 'years', d: 1, n: 'Proved reserves divided by annual production' },
    { l: 'Recordable injury rate', v: 0.21, max: 1, u: 'per 200k hrs', d: 2, n: 'Employees and contractors combined. Lower is better.' },
    { l: 'Methane intensity', v: 0.08, max: .3, u: '%', d: 2, n: 'Share of marketed gas lost as methane' },
  ];
  const MILESTONES = [
    { y: 1974, t: 'First well spudded', d: 'One land rig, forty people and a hunch about a buried anticline. It flowed 1,900 barrels on day one.', img: 'worker-bw' },
    { y: 1983, t: 'Into the North Sea', d: 'Our first offshore licence, and our first platform designed for hundred-year storms.', img: 'harbor-rigs-dusk' },
    { y: 1991, t: 'Our first refinery', d: 'We bought a struggling coastal refinery and rebuilt its crude unit in eighteen months.', img: 'refinery-golden' },
    { y: 1999, t: 'Deepwater Gulf of Mexico', d: 'A floating platform in 1,200 metres of water, our deepest at the time.', img: 'platform-dusk' },
    { y: 2008, t: 'Gas-to-power, Niger Delta', d: 'Gas that used to be flared began generating electricity for nearby towns.', img: 'pumpjacks-field' },
    { y: 2014, t: 'Pre-salt Brazil', d: 'First oil from beneath two kilometres of salt in the Santos Basin.', img: 'jackup-portrait' },
    { y: 2019, t: 'Zero routine flaring pledge', d: 'We committed to end routine flaring by 2030, and began publishing methane data every quarter.', img: 'pumpjack-reflection' },
    { y: 2024, t: 'First CO₂ injection', d: 'Captured carbon dioxide went back underground, into a depleted reservoir that once held gas.', img: 'refinery-towers' },
    { y: 2026, t: 'Fifty-two years in', d: '418,600 barrels of oil equivalent a day, 11,000 people, and the safest year in our history.', img: 'pumpjack-orange' },
  ];
  const JOBS = [
    { t: 'Subsea Controls Engineer', f: 'Engineering', l: 'Aberdeen, UK', ty: 'Full time' },
    { t: 'Reservoir Geoscientist', f: 'Geoscience', l: 'Houston, US', ty: 'Full time' },
    { t: 'Drilling Supervisor', f: 'Operations', l: 'Port Harcourt, NG', ty: '28/28 rotation' },
    { t: 'Process Safety Engineer', f: 'Engineering', l: 'Rotterdam, NL', ty: 'Full time' },
    { t: 'Data Scientist, Production Optimisation', f: 'Digital', l: 'Remote, UK/EU hours', ty: 'Full time' },
    { t: 'LNG Operations Technician', f: 'Operations', l: 'Karratha, AU', ty: 'Fly-in fly-out' },
    { t: 'Petrophysicist', f: 'Geoscience', l: 'Abu Dhabi, AE', ty: 'Full time' },
    { t: 'Graduate Engineer Programme 2027', f: 'Engineering', l: 'Several locations', ty: 'Graduate' },
  ];

  /* ================= PRELOADER ================= */
  const loader = $('#loader');
  const heroImg = $('.hero__img');
  (() => {
    const pct = $('#loaderPct'), bar = $('.loader__pipe i');
    let target = 0, shown = 0, finished = false, settled = 0;
    const jobs = [
      new Promise(r => (heroImg.complete ? r() : (heroImg.addEventListener('load', r, { once: true }), heroImg.addEventListener('error', r, { once: true })))),
      document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve(),
    ];
    jobs.forEach(p => p.then(() => { settled++; }));
    const t0 = performance.now();
    const finish = () => {
      if (finished) return;
      finished = true;
      loader.classList.add('is-done');
      body.classList.remove('is-loading');
      setTimeout(() => body.classList.add('is-ready'), 250);
      setTimeout(() => loader.classList.add('is-gone'), 1400);
      window.dispatchEvent(new Event('petrava:ready'));
    };
    if (REDUCE) { pct.textContent = '100'; finish(); return; }
    const step = now => {
      const elapsed = now - t0;
      const floor = Math.min(90, elapsed / 9);
      target = settled === jobs.length ? 100 : Math.max(target, floor);
      shown = lerp(shown, target, .16);
      if (target === 100 && shown > 98.5) shown = 100;
      pct.textContent = Math.round(shown);
      bar.style.setProperty('--p', (shown / 100).toFixed(3));
      if (shown >= 100 || elapsed > 2600) { setTimeout(finish, 120); return; }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  })();

  /* ================= HERO: oil-sheen ripple (WebGL) ================= */
  (() => {
    const c = $('#heroGl'), hero = $('#surface');
    if (!c || REDUCE) return;
    const gl = c.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false });
    if (!gl) return;
    const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
    const FS = `precision mediump float;
      varying vec2 v; uniform sampler2D tex; uniform vec2 res; uniform vec2 img; uniform float time; uniform float zoom; uniform float par; uniform vec4 pts[16];
      vec3 iri(float x){return .5+.5*cos(6.28318*(vec3(0.,.33,.67)+x));}
      void main(){
        vec2 uv=v; vec2 off=vec2(0.); float sheen=0.;
        for(int i=0;i<16;i++){
          vec4 P=pts[i]; if(P.w<=0.) continue;
          vec2 d=(uv-P.xy)*res/min(res.x,res.y); float r=length(d)+1e-4; float a=P.z;
          float ring=sin(r*48.-a*16.)*exp(-r*7.)*(1.-a)*(1.-a)*P.w;
          off+=d/r*ring*.009; sheen+=abs(ring);
        }
        vec2 sc=res/img; float s=max(sc.x,sc.y); vec2 size=img*s; vec2 o=(size-res)*.5;
        vec2 t=((uv+off)*res+o)/size; t=(t-.5)/zoom+.5; t.y+=par;
        vec3 col=texture2D(tex,clamp(t,0.001,.999)).rgb;
        col+=iri(sheen*1.6+time*.04+uv.x*.6)*sheen*.3;
        gl_FragColor=vec4(col,1.);
      }`;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
    const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) return;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = n => gl.getUniformLocation(prog, n);
    const uRes = U('res'), uImg = U('img'), uTime = U('time'), uZoom = U('zoom'), uPar = U('par'), uPts = U('pts');
    const pts = [], arr = new Float32Array(64);
    let ready = false, visible = true, zoom = 1.14, last = { x: -1, y: -1, t: 0 };

    const img = new Image();
    img.src = heroImg.currentSrc || heroImg.src;
    img.decode().then(() => {
      try {
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
        [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(p => gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.uniform2f(uImg, img.naturalWidth, img.naturalHeight);
        ready = true;
        resize();
        requestAnimationFrame(frame);
        setTimeout(() => c.classList.add('is-ready'), 60);
      } catch (e) { /* tainted or unsupported: keep the plain photo */ }
    }).catch(() => {});

    const resize = () => {
      const dpr = Math.min(devicePixelRatio || 1, innerWidth < 700 ? 1 : 1.5);
      c.width = Math.round(c.clientWidth * dpr); c.height = Math.round(c.clientHeight * dpr);
      gl.viewport(0, 0, c.width, c.height);
      gl.uniform2f(uRes, c.width, c.height);
    };
    addEventListener('resize', resize);

    const drop = (x, y, w) => { pts.push({ x, y, w, b: performance.now() }); if (pts.length > 16) pts.shift(); };
    hero.addEventListener('pointermove', e => {
      const r = c.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = 1 - (e.clientY - r.top) / r.height;
      const now = performance.now(), dist = Math.hypot(x - last.x, y - last.y);
      if (dist > .03 || now - last.t > 140) {
        drop(x, y, clamp(.45 + dist * 8, .45, 1));
        last = { x, y, t: now };
      }
    });
    hero.addEventListener('pointerdown', e => {
      const r = c.getBoundingClientRect();
      drop((e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height, 1.3);
    });
    let ambient = 0;
    new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible && ready) requestAnimationFrame(frame); }).observe(hero);

    function frame(now) {
      if (!visible) return;
      if (now - ambient > 2400) { ambient = now; drop(.25 + Math.random() * .6, .25 + Math.random() * .4, .35); }
      zoom = lerp(zoom, body.classList.contains('is-loading') ? 1.14 : 1.02, .02);
      arr.fill(0);
      for (let i = pts.length - 1; i >= 0; i--) if ((now - pts[i].b) / 2200 >= 1) pts.splice(i, 1);
      pts.forEach((p, i) => { arr.set([p.x, p.y, (now - p.b) / 2200, p.w], i * 4); });
      gl.uniform4fv(uPts, arr);
      gl.uniform1f(uTime, now / 1000);
      gl.uniform1f(uZoom, zoom);
      gl.uniform1f(uPar, -clamp(scrollY / innerHeight, 0, 1.2) * .06);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      requestAnimationFrame(frame);
    }
  })();

  /* ================= TICKER: seamless loop ================= */
  (() => {
    const t = $('#tickerTrack');
    if (t) t.innerHTML += t.innerHTML.replace(/<span>/g, '<span aria-hidden="true">');
  })();

  /* ================= COUNTERS ================= */
  const countUp = (el, to, dur = 1600, dec = 0, suffix = '') => {
    if (REDUCE) { el.textContent = fmt(to, dec) + suffix; return; }
    const t0 = performance.now();
    const step = now => {
      const p = clamp((now - t0) / dur, 0, 1);
      el.textContent = fmt(to * easeOut(p), dec) + suffix;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  addEventListener('petrava:ready', () => {
    $$('.hero [data-count]').forEach(el => setTimeout(() => countUp(el, +el.dataset.count), 700));
  });
  (() => { // gently "live" production readout
    const el = $('#liveBoe'); if (!el) return;
    let v = 418600;
    setInterval(() => {
      if (document.hidden) return;
      v = clamp(v + Math.round((Math.random() - .45) * 60), 418200, 419100);
      el.textContent = fmt(v);
    }, 2200);
  })();

  /* ================= REVEAL ================= */
  const onView = (els, fn, opts = { threshold: .18 }) => {
    const io = new IntersectionObserver(entries => entries.forEach(e => { if (e.isIntersecting) { fn(e.target); io.unobserve(e.target); } }), opts);
    els.forEach(el => el && io.observe(el));
  };
  onView($$('[data-reveal]'), el => el.classList.add('is-in'), { threshold: .12, rootMargin: '0px 0px -6% 0px' });

  /* ================= MANIFESTO: words light up as you read ================= */
  const manifesto = $('#manifesto');
  let words = [];
  if (manifesto) {
    manifesto.innerHTML = manifesto.textContent.trim().split(/\s+/).map(w => `<span class="w">${w}</span>`).join(' ');
    words = $$('.w', manifesto);
    if (REDUCE) words.forEach(w => w.classList.add('is-lit'));
  }
  const updateManifesto = vh => {
    if (!words.length || REDUCE) return;
    const r = manifesto.getBoundingClientRect();
    const p = clamp((vh * .82 - r.top) / (r.height + vh * .25), 0, 1);
    const lit = Math.round(p * words.length);
    words.forEach((w, i) => w.classList.toggle('is-lit', i < lit));
  };

  /* ================= THE DESCENT: drillable cross-section ================= */
  const descent = (() => {
    const sec = $('#descent'), svg = $('#xsec');
    if (!sec || !svg) return null;
    const NS = 'http://www.w3.org/2000/svg';
    const g = x => Math.exp(-(((x - 330) / 190) ** 2));
    const B = [
      () => 90,
      x => 130 + 3 * Math.sin(x / 37),
      x => 300 + 8 * Math.sin(x / 90 + 1) - 10 * g(x),
      x => 600 - 80 * g(x),
      x => 665 - 80 * g(x),
      x => 830 - 80 * g(x),
      () => 1700,
    ];
    const LAYERS = [
      { n: 'Soil', f: '#pSoil' }, { n: 'Sandstone aquifer', f: '#pSand', dark: 1 }, { n: 'Shale', f: '#pShale' },
      { n: 'Cap rock', f: '#pLime', dark: 1 }, { n: 'Reservoir', f: '#pRes' }, { n: 'Basement', f: '#pBase' },
    ];
    const X0 = -900, X1 = 1500, STEP = 12;
    const edge = f => { const a = []; for (let x = X0; x <= X1; x += STEP) a.push([x, f(x).toFixed(1)]); return a; };
    const band = (top, bot) => {
      const t = edge(top), b = edge(bot).reverse();
      return 'M' + t.map(p => p.join(' ')).join('L') + 'L' + b.map(p => p.join(' ')).join('L') + 'Z';
    };
    const layersG = $('#xLayers'), fluidsG = $('#xFluids'), tagsG = $('#xTags'), axisG = $('#xAxis');
    const el = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };
    LAYERS.forEach((L, i) => {
      layersG.appendChild(el('path', { d: band(B[i], B[i + 1]), fill: `url(${L.f})` }));
      layersG.appendChild(el('path', { d: 'M' + edge(B[i + 1]).map(p => p.join(' ')).join('L'), fill: 'none', stroke: 'rgba(0,0,0,.35)', 'stroke-width': 1.2 }));
    });
    $('#resClip').setAttribute('d', band(B[4], B[5]));
    const GOC = 625, OWC = 740;
    fluidsG.append(
      el('rect', { x: X0, y: 0, width: X1 - X0, height: GOC, fill: '#9fc7c2', opacity: .32 }),
      el('rect', { x: X0, y: GOC, width: X1 - X0, height: OWC - GOC, fill: '#050403', opacity: .55 }),
      el('rect', { class: 'oil-glow', id: 'oilGlow', x: X0, y: GOC, width: X1 - X0, height: OWC - GOC, fill: 'url(#gOil)', opacity: .2 }),
      el('rect', { x: X0, y: GOC - 1.5, width: X1 - X0, height: 3, fill: 'url(#gOil)' }),
      el('rect', { x: X0, y: OWC, width: X1 - X0, height: 1000, fill: '#11454b', opacity: .75 }),
    );
    const lbl = (x, y, t, cls = '') => { const e = el('text', { x, y, class: cls }); e.textContent = t; return e; };
    fluidsG.append(lbl(330, 612, 'Gas cap'), lbl(150, 704, 'Oil'), lbl(470, 772, 'Water'));
    fluidsG.querySelectorAll('text').forEach(t => { t.setAttribute('text-anchor', 'middle'); t.setAttribute('style', 'font:600 14px var(--f-sans);fill:rgba(239,238,232,.85)'); });

    // formation tags at the right edge of the current view
    const TAGY = [114, 215, 440, 620, 668, 940];
    const tags = LAYERS.map((L, i) => { const t = lbl(590, TAGY[i], L.n, L.dark ? 'dark' : ''); t.setAttribute('text-anchor', 'end'); if (i === 5) t.style.display = 'none'; tagsG.appendChild(t); return t; });

    const well = $('#well'), bit = $('#bit'), glow = () => $('#oilGlow');
    const LEN = well.getTotalLength();
    const SCALE = TOTAL_DEPTH / LEN;
    well.style.strokeDasharray = LEN;
    well.style.strokeDashoffset = LEN;

    // depth axis (TVD)
    for (let m = 0; m <= 5000; m += 500) {
      const y = 90 + m / SCALE;
      axisG.appendChild(el('line', { x1: 0, x2: m % 1000 ? 6 : 12, y1: y, y2: y }));
      if (m % 1000 === 0) axisG.appendChild(lbl(16, y + 3.5, m ? `${fmt(m)} m` : '0 m'));
    }

    const stages = $$('#stages .stage');
    const hudMd = $('#hudMd'), hudTvd = $('#hudTvd'), hudLayer = $('#hudLayer');
    let stageIdx = -1, view = { w: 600, h: 1000 };
    const fig = $('.descent__fig');
    const measure = () => { view.w = fig.clientWidth || 600; view.h = fig.clientHeight || 1000; };
    measure();
    new ResizeObserver(measure).observe(fig);

    return vh => {
      const r = sec.getBoundingClientRect();
      if (r.bottom < -vh || r.top > vh * 2) return;
      const p = clamp(-r.top / (r.height - vh), 0, 1);
      const dist = p * LEN;
      const pt = well.getPointAtLength(dist);
      well.style.strokeDashoffset = LEN - dist;
      bit.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);

      // camera: show the whole well where there is room, otherwise follow the bit
      const s = Math.max(view.h / 1000, Math.min(.8, view.h / 560));
      const H = view.h / s, W = view.w / s;
      const x0 = 330 - W / 2;
      const y0 = H >= 1000 ? (1000 - H) / 2 : clamp(pt.y - H * .45, -30, 1000 - H);
      svg.setAttribute('viewBox', `${x0.toFixed(1)} ${y0.toFixed(1)} ${W.toFixed(1)} ${H.toFixed(1)}`);
      tags.forEach(t => t.setAttribute('x', (x0 + W - 14).toFixed(1)));
      axisG.setAttribute('transform', `translate(${(x0 + 8).toFixed(1)} 0)`);

      let idx = 0;
      for (let i = 1; i <= 4; i++) if (pt.y > B[i](pt.x)) idx = i;
      hudMd.textContent = fmt(dist * SCALE);
      hudTvd.textContent = fmt(Math.max(0, (pt.y - 90) * SCALE));
      hudLayer.textContent = idx === 4 ? (pt.y < GOC ? 'Gas cap' : 'Oil leg') : LAYERS[idx].n;
      if (idx !== stageIdx) {
        stageIdx = idx;
        stages.forEach((st, i) => st.classList.toggle('is-on', i === idx));
        tags.forEach((t, i) => t.classList.toggle('is-dim', i !== idx));
        glow().classList.toggle('is-on', idx === 4);
      }
    };
  })();

  /* ================= NAV: hide/show, solid, gooey indicator, scroll-spy ================= */
  const nav = $('#nav');
  const goo = $('.goo'), gooA = $('.goo__a'), gooB = $('.goo__b');
  const links = $$('[data-link]');
  let activeLink = null, hoverLink = null;
  const placeGoo = a => {
    links.forEach(l => l.classList.toggle('is-lit', l === a));
    if (!a) { goo.classList.remove('is-on'); return; }
    goo.classList.add('is-on');
    [gooA, gooB].forEach(b => { b.style.transform = `translateX(${a.offsetLeft}px)`; b.style.width = `${a.offsetWidth}px`; });
  };
  links.forEach(a => {
    a.addEventListener('mouseenter', () => { hoverLink = a; placeGoo(a); });
    a.addEventListener('focus', () => placeGoo(a));
  });
  $('.nav__links').addEventListener('mouseleave', () => { hoverLink = null; placeGoo(activeLink); });
  const linkTargets = links.map(a => $(a.getAttribute('href')));
  let lastY = scrollY;
  const updateNav = (y, vh) => {
    nav.classList.toggle('is-solid', y > 40);
    if (!body.classList.contains('menu-open')) nav.classList.toggle('is-hidden', y > lastY && y > vh * .6);
    lastY = y;
    let cur = null;
    linkTargets.forEach((s, i) => { if (s && s.getBoundingClientRect().top < vh * .45 && s.getBoundingClientRect().bottom > vh * .45) cur = links[i]; });
    if (cur !== activeLink) { activeLink = cur; if (!hoverLink) placeGoo(cur); }
  };

  /* ================= MENU: core sample ================= */
  (() => {
    const btn = $('#menuBtn'), menu = $('#menu');
    const strata = $$('.stratum', menu);
    strata.forEach((s, i) => s.style.setProperty('--i', i));
    const open = () => {
      menu.hidden = false;
      body.classList.add('menu-open');
      btn.setAttribute('aria-expanded', 'true');
      btn.querySelector('.menu-btn__txt').textContent = 'Close';
      requestAnimationFrame(() => requestAnimationFrame(() => menu.classList.add('is-open')));
      setTimeout(() => strata[0].focus({ preventScroll: true }), 300);
    };
    const close = (then) => {
      menu.classList.remove('is-open');
      body.classList.remove('menu-open');
      btn.setAttribute('aria-expanded', 'false');
      btn.querySelector('.menu-btn__txt').textContent = 'Index';
      setTimeout(() => { menu.hidden = true; if (then) then(); }, REDUCE ? 0 : 380);
    };
    btn.addEventListener('click', () => (menu.hidden ? open() : close(() => btn.focus())));
    strata.forEach(s => s.addEventListener('click', e => {
      e.preventDefault();
      const target = $(s.getAttribute('href'));
      close(() => target && target.scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth' }));
    }));
    addEventListener('keydown', e => {
      if (menu.hidden) return;
      if (e.key === 'Escape') close(() => btn.focus());
      if (e.key === 'Tab') {
        const f = [btn, ...strata], i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    });
  })();

  /* ================= DEPTH GAUGE ================= */
  const gauge = (() => {
    const g = $('#gauge'), track = $('#gaugeTrack'), fill = $('#gaugeFill'), bitEl = $('#gaugeBit');
    const num = $('#gaugeNum'), name = $('#gaugeName'), bar = $('#progressBar');
    const secs = $$('[data-depth]');
    let ticks = [], drillTimer = 0, curName = '';
    const build = () => {
      ticks.forEach(t => t.remove());
      const max = document.documentElement.scrollHeight - innerHeight;
      ticks = secs.map(s => {
        const b = document.createElement('button');
        b.className = 'gauge__tick';
        b.style.top = `${clamp(s.offsetTop / max, 0, 1) * 100}%`;
        b.innerHTML = `<span>${s.dataset.depth}</span>`;
        b.setAttribute('aria-label', `Go to ${s.dataset.depth}`);
        b.addEventListener('click', () => s.scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth' }));
        b._f = s.offsetTop / max;
        track.appendChild(b);
        return b;
      });
    };
    build();
    addEventListener('load', build);
    addEventListener('petrava:ready', () => setTimeout(build, 400));
    addEventListener('resize', build);
    return (y, vh) => {
      const max = document.documentElement.scrollHeight - vh;
      const p = clamp(y / max, 0, 1);
      fill.style.transform = `scaleY(${p})`;
      bitEl.style.transform = `translateY(${p * track.clientHeight}px)`;
      if (bar) bar.style.transform = `scaleX(${p})`;
      num.textContent = fmt(Math.round(p * TOTAL_DEPTH));
      let n = secs[0].dataset.depth;
      secs.forEach(s => { if (s.getBoundingClientRect().top < vh * .4) n = s.dataset.depth; });
      if (n !== curName) { curName = n; name.textContent = n; }
      ticks.forEach(t => t.classList.toggle('is-past', p + .001 >= t._f));
      g.classList.add('is-drilling');
      clearTimeout(drillTimer);
      drillTimer = setTimeout(() => g.classList.remove('is-drilling'), 160);
    };
  })();

  /* ================= SCROLL LOOP ================= */
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = scrollY, vh = innerHeight;
      updateNav(y, vh);
      gauge(y, vh);
      updateManifesto(vh);
      if (descent) descent(vh);
      ticking = false;
    });
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  /* ================= OPERATIONS: expanding panels ================= */
  (() => {
    const panels = $$('#opsPanels .panel');
    const openP = p => panels.forEach(x => x.classList.toggle('is-open', x === p));
    panels.forEach(p => {
      let t;
      p.addEventListener('mouseenter', () => { if (FINE && innerWidth > 900) { clearTimeout(t); t = setTimeout(() => openP(p), 90); } });
      p.addEventListener('mouseleave', () => clearTimeout(t));
      p.addEventListener('click', () => openP(p));
      p.addEventListener('focus', () => openP(p));
      p.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openP(p); } });
    });
  })();

  /* ================= BARREL ================= */
  (() => {
    const legend = $('#legend'), fill = $('#drumFill'), drum = $('#drum');
    if (!legend) return;
    const total = BARREL.reduce((a, b) => a + b.v, 0);
    let unit = 'gal', on = -1, pinned = -1;
    const conv = v => (unit === 'gal' ? v : v * 3.78541);
    const val = $('#calloutVal'), cu = $('#calloutUnit'), cn = $('#calloutName');
    const unitWord = () => (unit === 'gal' ? 'gallons' : 'litres');
    legend.innerHTML = BARREL.map((b, i) => `<li><button data-i="${i}" style="--c:${b.c}"><i></i><span>${b.k}<small>${b.d}</small></span><b data-v="${i}"></b></button></li>`).join('');
    fill.innerHTML = BARREL.map((b, i) => ({ b, i })).sort((a, z) => a.b.o - z.b.o)
      .map(({ b, i }) => `<div class="drum__seg" data-i="${i}" style="--c:${b.c};height:${(b.v / total * 100).toFixed(2)}%"><span>${Math.round(b.v / total * 100)}%</span></div>`).join('');
    const segs = $$('.drum__seg', fill), btns = $$('button', legend);
    const render = () => {
      $$('[data-v]', legend).forEach(el => { el.textContent = `${fmt(conv(BARREL[+el.dataset.v].v), 1)} ${unit === 'gal' ? 'gal' : 'L'}`; });
      const i = on;
      legend.classList.toggle('has-focus', i > -1);
      drum.classList.toggle('has-focus', i > -1);
      btns.forEach(b => b.classList.toggle('is-on', +b.dataset.i === i));
      segs.forEach(s => s.classList.toggle('is-on', +s.dataset.i === i));
      if (i > -1) {
        val.textContent = fmt(conv(BARREL[i].v), 1);
        cu.textContent = `${unitWord()} of ${BARREL[i].k.toLowerCase()}`;
        cn.textContent = `${Math.round(BARREL[i].v / total * 100)}% of everything in the barrel`;
      } else {
        val.textContent = fmt(conv(total), 1);
        cu.textContent = `${unitWord()} of product`;
        cn.textContent = `from one ${unit === 'gal' ? '42-gallon' : '159-litre'} barrel of crude`;
      }
    };
    const set = i => { on = i; render(); };
    [...btns, ...segs].forEach(el => {
      const i = +el.dataset.i;
      el.addEventListener('mouseenter', () => set(i));
      el.addEventListener('mouseleave', () => set(pinned));
      el.addEventListener('focus', () => set(i));
      el.addEventListener('blur', () => set(pinned));
      el.addEventListener('click', () => { pinned = pinned === i ? -1 : i; set(pinned); });
    });
    $$('.unit-toggle button').forEach(b => b.addEventListener('click', () => {
      unit = b.dataset.unit;
      $$('.unit-toggle button').forEach(x => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-pressed', x === b); });
      render();
    }));
    render();
    onView([drum], d => d.classList.add('is-full'), { threshold: .35 });
  })();

  /* ================= GLOBE ================= */
  (() => {
    const cv = $('#globe'), wrap = $('#globeWrap');
    if (!cv || !window.PETRAVA_LAND) return;
    const ctx = cv.getContext('2d');
    const D = Math.PI / 180;
    const L = window.PETRAVA_LAND, N = L.length / 2;
    const P = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const la = L[i * 2] / 10 * D, lo = L[i * 2 + 1] / 10 * D;
      P[i * 3] = Math.cos(la) * Math.sin(lo); P[i * 3 + 1] = Math.sin(la); P[i * 3 + 2] = Math.cos(la) * Math.cos(lo);
    }
    const vec = (lat, lon) => [Math.cos(lat * D) * Math.sin(lon * D), Math.sin(lat * D), Math.cos(lat * D) * Math.cos(lon * D)];
    const SV = SITES.map(s => vec(s.lat, s.lon));
    let rotY = -10 * D, rotX = 22 * D, tY = null, tX = null, vY = 0, vX = 0;
    let W = 0, H = 0, R = 0, dpr = 1, visible = false, sel = 5, idleUntil = 0, dragging = false;
    const rot = (v) => {
      const cy = Math.cos(rotY), sy = Math.sin(rotY), cx = Math.cos(rotX), sx = Math.sin(rotX);
      const x = v[0] * cy + v[2] * sy, z0 = -v[0] * sy + v[2] * cy;
      return [x, v[1] * cx - z0 * sx, v[1] * sx + z0 * cx];
    };
    const proj = v => [W / 2 + v[0] * R, H / 2 - v[1] * R];
    const resize = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = wrap.clientWidth * dpr; H = wrap.clientHeight * dpr; R = Math.min(W, H) * .42;
      cv.width = W; cv.height = H;
    };
    new ResizeObserver(resize).observe(wrap);
    resize();

    // region list + card
    const list = $('#regions');
    list.innerHTML = SITES.map((s, i) => `<button class="region" role="listitem" data-i="${i}"><b>${s.n}</b><small>${s.k}</small></button>`).join('');
    const rb = $$('.region', list);
    const card = { k: $('#siteKind'), n: $('#siteName'), d: $('#siteDesc'), s: $('#siteStat') };
    const select = (i, spin = true) => {
      sel = i;
      const s = SITES[i];
      card.k.textContent = s.k; card.n.textContent = s.n; card.d.textContent = s.d; card.s.textContent = s.s;
      rb.forEach(b => b.classList.toggle('is-on', +b.dataset.i === i));
      if (spin) {
        tY = -s.lon * D; tX = clamp(s.lat * D, -1, 1);
        let d = tY - rotY; d = Math.atan2(Math.sin(d), Math.cos(d)); tY = rotY + d;
        idleUntil = performance.now() + 7000;
      }
    };
    rb.forEach(b => b.addEventListener('click', () => select(+b.dataset.i)));
    select(sel, false);

    // drag to rotate, tap a marker to select
    let sx = 0, sy = 0, lx = 0, ly = 0, moved = 0;
    cv.addEventListener('pointerdown', e => { dragging = true; moved = 0; sx = lx = e.clientX; sy = ly = e.clientY; cv.setPointerCapture(e.pointerId); tY = tX = null; });
    cv.addEventListener('pointermove', e => {
      if (!dragging) return;
      const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY;
      moved += Math.abs(dx) + Math.abs(dy);
      vY = dx * .006; vX = dy * .006;
      rotY += vY; rotX = clamp(rotX + vX, -1.1, 1.1);
      idleUntil = performance.now() + 5000;
    });
    const up = e => {
      if (!dragging) return;
      dragging = false;
      if (moved < 6) {
        const r = cv.getBoundingClientRect();
        const mx = (e.clientX - r.left) * dpr, my = (e.clientY - r.top) * dpr;
        let best = -1, bd = 26 * dpr;
        SV.forEach((v, i) => { const q = rot(v); if (q[2] <= 0) return; const [px, py] = proj(q); const d = Math.hypot(px - mx, py - my); if (d < bd) { bd = d; best = i; } });
        if (best > -1) select(best);
      }
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', () => { dragging = false; });

    new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) requestAnimationFrame(draw); }, { rootMargin: '100px' }).observe(wrap);

    const slerpArc = (a, b, n = 48) => {
      const dot = clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1), om = Math.acos(dot), so = Math.sin(om) || 1;
      const out = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n, k1 = Math.sin((1 - t) * om) / so, k2 = Math.sin(t * om) / so, lift = 1 + .18 * Math.sin(Math.PI * t) * Math.min(1, om);
        out.push([(a[0] * k1 + b[0] * k2) * lift, (a[1] * k1 + b[1] * k2) * lift, (a[2] * k1 + b[2] * k2) * lift]);
      }
      return out;
    };
    const ARCS = ROUTES.map(([a, b]) => slerpArc(SV[a], SV[b]));
    let lastT = performance.now();

    function draw(now) {
      if (!visible) return;
      const dt = Math.min(50, now - lastT); lastT = now;
      if (!dragging) {
        if (tY !== null) {
          rotY = lerp(rotY, tY, .06); rotX = lerp(rotX, tX, .06);
          if (Math.abs(rotY - tY) < .001 && Math.abs(rotX - tX) < .001) tY = tX = null;
        } else if (Math.abs(vY) > .0002 || Math.abs(vX) > .0002) {
          rotY += vY; rotX = clamp(rotX + vX, -1.1, 1.1); vY *= .94; vX *= .94;
        } else if (now > idleUntil && !REDUCE) {
          rotY += dt * .00008;
        }
      }
      ctx.clearRect(0, 0, W, H);
      // atmosphere + body
      const cx = W / 2, cy = H / 2;
      let gr = ctx.createRadialGradient(cx, cy, R * .9, cx, cy, R * 1.25);
      gr.addColorStop(0, 'rgba(47,209,197,.16)'); gr.addColorStop(1, 'rgba(47,209,197,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(cx, cy, R * 1.25, 0, 7); ctx.fill();
      gr = ctx.createRadialGradient(cx - R * .35, cy - R * .4, R * .1, cx, cy, R);
      gr.addColorStop(0, '#11454b'); gr.addColorStop(1, '#041a1d');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(239,238,232,.12)'; ctx.lineWidth = dpr; ctx.stroke();

      // land dots, bucketed by depth for cheap alpha
      const cyR = Math.cos(rotY), syR = Math.sin(rotY), cxR = Math.cos(rotX), sxR = Math.sin(rotX);
      const buckets = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
      const back = new Path2D();
      const ds = 1.35 * dpr * (R / (300 * dpr)) + .4;
      for (let i = 0; i < N; i++) {
        const x0 = P[i * 3], y0 = P[i * 3 + 1], z0 = P[i * 3 + 2];
        const x = x0 * cyR + z0 * syR, zz = -x0 * syR + z0 * cyR;
        const y = y0 * cxR - zz * sxR, z = y0 * sxR + zz * cxR;
        const px = cx + x * R, py = cy - y * R;
        if (z > 0) { const b = Math.min(3, (z * 4) | 0); buckets[b].rect(px - ds / 2, py - ds / 2, ds, ds); }
        else if (z > -.6) back.rect(px - .5 * dpr, py - .5 * dpr, dpr, dpr);
      }
      ctx.fillStyle = 'rgba(239,238,232,.06)'; ctx.fill(back);
      ['.3', '.5', '.72', '.92'].forEach((a, i) => { ctx.fillStyle = `rgba(239,238,232,${a})`; ctx.fill(buckets[i]); });

      // routes
      const phase = (now / 2600) % 1;
      ctx.lineCap = 'round';
      ARCS.forEach((arc, ai) => {
        const pts = arc.map(v => { const q = rot(v); return [proj(q), q[2]]; });
        ctx.lineWidth = 1.2 * dpr; ctx.strokeStyle = 'rgba(255,91,46,.32)';
        ctx.beginPath();
        let pen = false;
        pts.forEach(([p, z]) => { if (z > -.05) { pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); pen = true; } else pen = false; });
        ctx.stroke();
        const head = ((phase + ai * .17) % 1) * (pts.length - 1);
        const h0 = Math.floor(head);
        ctx.lineWidth = 2.4 * dpr; ctx.strokeStyle = 'rgba(255,138,61,.95)';
        ctx.beginPath(); pen = false;
        for (let k = Math.max(0, h0 - 6); k <= h0; k++) { const [p, z] = pts[k]; if (z > -.05) { pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); pen = true; } }
        ctx.stroke();
      });

      // markers
      SV.forEach((v, i) => {
        const q = rot(v); if (q[2] <= 0) return;
        const [px, py] = proj(q);
        const on = i === sel, pulse = (now / 1400 + i * .13) % 1;
        ctx.beginPath(); ctx.arc(px, py, (on ? 7 : 4) * dpr + pulse * 14 * dpr, 0, 7);
        ctx.strokeStyle = `rgba(255,91,46,${(1 - pulse) * .7})`; ctx.lineWidth = 1.5 * dpr; ctx.stroke();
        ctx.beginPath(); ctx.arc(px, py, (on ? 6 : 3.6) * dpr, 0, 7);
        ctx.fillStyle = on ? '#ff5b2e' : '#ff8a3d'; ctx.fill();
        if (on) {
          ctx.lineWidth = 2 * dpr; ctx.strokeStyle = '#efeee8'; ctx.stroke();
          ctx.font = `600 ${13 * dpr}px Geist, system-ui, sans-serif`;
          const tw = ctx.measureText(SITES[i].n).width, bx = px + 14 * dpr, by = py - 30 * dpr;
          ctx.fillStyle = 'rgba(239,238,232,.95)';
          ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, tw + 20 * dpr, 24 * dpr, 12 * dpr) : ctx.rect(bx, by, tw + 20 * dpr, 24 * dpr); ctx.fill();
          ctx.fillStyle = '#071a1c'; ctx.fillText(SITES[i].n, bx + 10 * dpr, by + 16.5 * dpr);
        }
      });
      requestAnimationFrame(draw);
    }
  })();

  /* ================= PERFORMANCE DIALS ================= */
  (() => {
    const host = $('#dials'); if (!host) return;
    const C = 110, Rr = 88, A0 = 150, SW = 240;
    const pt = (a, r) => [C + r * Math.cos(a * Math.PI / 180), C + r * Math.sin(a * Math.PI / 180)];
    const arcLen = Rr * SW * Math.PI / 180;
    const [sx, sy] = pt(A0, Rr), [ex, ey] = pt(A0 + SW, Rr);
    const arcD = `M${sx.toFixed(1)} ${sy.toFixed(1)}A${Rr} ${Rr} 0 1 1 ${ex.toFixed(1)} ${ey.toFixed(1)}`;
    let ticks = '';
    for (let i = 0; i <= 24; i++) {
      const a = A0 + i * 10, major = i % 4 === 0;
      const [x1, y1] = pt(a, 72), [x2, y2] = pt(a, major ? 60 : 66);
      ticks += `<line class="dial__tick${major ? ' major' : ''}" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`;
    }
    host.innerHTML = DIALS.map(d => `
      <div class="dial" data-reveal>
        <svg viewBox="0 0 220 175" aria-hidden="true">
          <path class="dial__track" d="${arcD}"/>
          <path class="dial__arc" d="${arcD}" stroke="url(#dialGrad)" style="stroke-dasharray:${arcLen.toFixed(1)};stroke-dashoffset:${arcLen.toFixed(1)}"/>
          ${ticks}
          <g class="dial__needle" style="transform:rotate(${A0}deg)"><path d="M110 105.5 182 110 110 114.5Z"/></g>
          <circle class="dial__hub" cx="110" cy="110" r="8"/>
        </svg>
        <span class="dial__val"><span data-dial>0</span><small>${d.u}</small></span>
        <span class="dial__lbl">${d.l}</span>
        <span class="dial__note">${d.n}</span>
      </div>`).join('');
    const dials = $$('.dial', host);
    onView(dials, el => el.classList.add('is-in'), { threshold: .12 });
    onView(dials, el => {
      const d = DIALS[dials.indexOf(el)], f = clamp(d.v / d.max, 0, 1);
      el.querySelector('.dial__arc').style.strokeDashoffset = (arcLen * (1 - f)).toFixed(1);
      el.querySelector('.dial__needle').style.transform = `rotate(${A0 + SW * f}deg)`;
      countUp(el.querySelector('[data-dial]'), d.v, 2000, d.d);
    }, { threshold: .5 });
  })();

  /* ================= TRANSITION ================= */
  (() => {
    const t = $('#targets'); if (t) onView([t], el => el.classList.add('is-in'), { threshold: .3 });
    const cmp = $('#compare'), range = $('#compareRange');
    if (!cmp || !range) return;
    const set = v => cmp.style.setProperty('--c', `${v}%`);
    range.addEventListener('input', () => set(range.value));
    set(range.value);
    if (!REDUCE) onView([cmp], () => {
      const keys = [[0, 50], [900, 78], [1900, 26], [2800, 50]], t0 = performance.now();
      const step = now => {
        const e = now - t0;
        let i = keys.findIndex(k => k[0] > e);
        if (i === -1) { set(50); range.value = 50; return; }
        const [a0, v0] = keys[i - 1], [a1, v1] = keys[i];
        const v = lerp(v0, v1, easeOut((e - a0) / (a1 - a0)));
        set(v); range.value = v;
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, { threshold: .55 });
  })();

  /* ================= HERITAGE TIMELINE ================= */
  (() => {
    const tl = $('#timeline'); if (!tl) return;
    const STRATA = ['#c7a77b', '#a7834f', '#5d4936', '#3a4547', '#8b8676', '#2a3536', '#1a1310'];
    tl.innerHTML = MILESTONES.map((m, i) => {
      let seed = m.y, core = '';
      for (let k = 0; k < 6; k++) { seed = (seed * 9301 + 49297) % 233280; core += `<i style="--c:${STRATA[(seed + k) % STRATA.length]};--w:${1 + (seed % 5)}"></i>`; }
      return `<article class="tl-card">
        <div class="tl-card__core" aria-hidden="true">${core}</div>
        <div class="tl-card__img"><img src="assets/img/${m.img}.webp" alt="" loading="lazy" decoding="async"></div>
        <div class="tl-card__body"><span class="tl-card__year">${m.y}</span><h3>${m.t}</h3><p>${m.d}</p></div>
      </article>`;
    }).join('');
    const stepBy = dir => {
      const card = tl.querySelector('.tl-card'); if (!card) return;
      tl.scrollBy({ left: dir * (card.offsetWidth + 18), behavior: REDUCE ? 'auto' : 'smooth' });
    };
    $('#tlPrev').addEventListener('click', () => stepBy(-1));
    $('#tlNext').addEventListener('click', () => stepBy(1));
    tl.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') { e.preventDefault(); stepBy(1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); stepBy(-1); }
    });
  })();

  /* ================= CAREERS ================= */
  (() => {
    const list = $('#jobs'); if (!list) return;
    const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m0 0-6-6m6 6-6 6"/></svg>';
    list.innerHTML = JOBS.map(j => `<li class="job" data-f="${j.f}"><a href="#contact">
      <span class="job__title">${j.t}</span><span class="job__meta">${j.f}</span><span class="job__meta">${j.l} · ${j.ty}</span><span class="job__arrow">${arrow}</span></a></li>`).join('');
    const chips = $$('#chips .chip');
    chips.forEach(c => c.addEventListener('click', () => {
      chips.forEach(x => { x.classList.toggle('is-on', x === c); x.setAttribute('aria-pressed', x === c); });
      $$('.job', list).forEach(j => j.classList.toggle('is-out', c.dataset.f !== 'all' && j.dataset.f !== c.dataset.f));
    }));
  })();

  /* ================= FIELD NOTES: image follows the cursor ================= */
  (() => {
    const fl = $('#notesFloat'), im = $('#notesFloatImg'), list = $('#notesList');
    if (!fl || !FINE) return;
    $$('a', list).forEach(a => { const p = new Image(); p.src = a.dataset.img; });
    let x = 0, y = 0, tx = 0, ty = 0, on = false, raf = 0;
    const loop = () => {
      const vx = tx - x; x = lerp(x, tx, .14); y = lerp(y, ty, .14);
      fl.style.transform = `translate(${x - 150}px, ${y - 105}px) rotate(${clamp(vx * .08, -10, 10)}deg)`;
      raf = on || Math.abs(vx) > .5 ? requestAnimationFrame(loop) : 0;
    };
    list.addEventListener('pointermove', e => { tx = e.clientX + 40; ty = e.clientY; if (!raf) raf = requestAnimationFrame(loop); });
    $$('a', list).forEach(a => a.addEventListener('pointerenter', e => {
      if (!on) { x = tx = e.clientX + 40; y = ty = e.clientY; }
      im.src = a.dataset.img; on = true; fl.classList.add('is-on');
      if (!raf) raf = requestAnimationFrame(loop);
    }));
    list.addEventListener('pointerleave', () => { on = false; fl.classList.remove('is-on'); });
    $$('a', list).forEach(a => a.addEventListener('click', e => e.preventDefault()));
  })();

  /* ================= CONTACT FORM ================= */
  (() => {
    const f = $('#form'), msg = $('#formMsg'); if (!f) return;
    f.addEventListener('submit', e => {
      e.preventDefault();
      let ok = true;
      $$('[required]', f).forEach(inp => {
        const bad = !inp.value.trim() || (inp.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inp.value));
        inp.closest('.field').classList.toggle('is-bad', bad);
        if (bad) ok = false;
      });
      if (!ok) { msg.classList.remove('is-ok'); msg.textContent = 'Please fill in the highlighted fields.'; f.querySelector('.is-bad input, .is-bad select, .is-bad textarea').focus(); return; }
      const name = $('#fName').value.trim().split(' ')[0];
      msg.classList.add('is-ok');
      msg.textContent = `Thanks, ${name}. This demo form isn't connected yet, so nothing was sent. Hook it up to your email service or CRM to start receiving messages.`;
      f.reset();
    });
    $$('input, textarea, select', f).forEach(i => i.addEventListener('input', () => i.closest('.field').classList.remove('is-bad')));
  })();

  /* ================= FOOTER ================= */
  onView([$('.wordmark')], el => el.classList.add('is-in'), { threshold: .3 });
  $('#toTop').addEventListener('click', () => scrollTo({ top: 0, behavior: REDUCE ? 'auto' : 'smooth' }));

  /* ================= MAGNETIC BUTTONS + FILL ORIGIN ================= */
  $$('.btn, .surface-btn').forEach(b => b.addEventListener('pointerenter', e => {
    const r = b.getBoundingClientRect();
    b.style.setProperty('--x', `${e.clientX - r.left}px`); b.style.setProperty('--y', `${e.clientY - r.top}px`);
  }));
  if (FINE && !REDUCE) {
    $$('.magnetic').forEach(m => {
      m.addEventListener('pointermove', e => {
        const r = m.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        m.style.transition = 'transform .15s';
        m.style.transform = `translate(${dx * .22}px, ${dy * .32}px)`;
      });
      m.addEventListener('pointerleave', () => { m.style.transition = 'transform .7s cubic-bezier(.22,1,.36,1)'; m.style.transform = ''; });
    });
  }

  /* ================= CURSOR + OIL-SHEEN TRAIL ================= */
  if (FINE && !REDUCE) {
    body.classList.add('has-cursor');
    const cur = $('#cursor'), lab = $('#cursorLabel'), cv = $('#trail'), ctx = cv.getContext('2d');
    let mx = -100, my = -100, cx = -100, cy = -100, trail = [], dpr = 1, running = false;
    const size = () => { dpr = Math.min(devicePixelRatio || 1, 2); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; };
    size(); addEventListener('resize', size);
    const kick = () => { if (!running) { running = true; requestAnimationFrame(loop); } };
    addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      mx = e.clientX; my = e.clientY;
      trail.push({ x: mx, y: my, t: performance.now() });
      if (trail.length > 40) trail.shift();
      kick();
    }, { passive: true });
    document.addEventListener('pointerover', e => {
      const t = e.target.closest('[data-cursor], a, button, input, select, textarea, label');
      const dc = t && t.closest('[data-cursor]');
      const label = dc && !dc.classList.contains('is-open') ? dc.dataset.cursor : '';
      cur.classList.toggle('has-label', !!label);
      cur.classList.toggle('is-hover', !!t && !label);
      lab.textContent = label;
    });
    document.addEventListener('pointerleave', () => { mx = my = -100; });
    function loop(now) {
      cx = lerp(cx, mx, .22); cy = lerp(cy, my, .22);
      cur.style.transform = `translate(${cx}px, ${cy}px)`;
      ctx.clearRect(0, 0, cv.width, cv.height);
      trail = trail.filter(p => now - p.t < 520);
      if (trail.length > 1) {
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (let i = 1; i < trail.length; i++) {
          const a = trail[i - 1], b = trail[i], life = 1 - (now - b.t) / 520;
          const hue = (175 + i * 6 + now * .05) % 360;
          ctx.strokeStyle = `hsla(${hue}, 85%, 62%, ${life * .55})`;
          ctx.lineWidth = life * 7 * dpr;
          ctx.beginPath(); ctx.moveTo(a.x * dpr, a.y * dpr); ctx.lineTo(b.x * dpr, b.y * dpr); ctx.stroke();
        }
      }
      if (trail.length || Math.abs(cx - mx) > .3 || Math.abs(cy - my) > .3) requestAnimationFrame(loop);
      else running = false;
    }
    kick();
  }
}
