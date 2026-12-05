/* PetroNova promo: the motion composition.
   Every frame is a pure function of time. A paused GSAP timeline is seeked to t, then the procedural
   layers (screen recordings, odometers, captions, embers, grain, wipes, camera shake) are drawn from t.
   render.js calls window.__render(t) for each frame and screenshots the 1920x1080 stage. */
(() => {
'use strict';
const FPS = 30;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const EC = {}; const ez = n => EC[n] || (EC[n] = gsap.parseEase(n));
const rng = s => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
// keyframes [[t, v, ease], ...]: the ease shapes the segment that ends at that key
const K = (t, keys) => {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1, e] = keys[i];
    if (t <= t1) { const [t0, v0] = keys[i - 1]; const p = (t - t0) / (t1 - t0 || 1); return v0 + (v1 - v0) * (e ? ez(e)(p) : p); }
  }
  return keys[keys.length - 1][1];
};

/* ---------- scenes (visible windows, seconds) ---------- */
const SCENES = { s0: [0, 9.56], s1: [8.68, 17.2], s2: [17.2, 25.78], s3: [24.88, 33.32], s4: [32.95, 41.2],
  s5: [41.2, 49.46], s6: [49.0, 57.58], s7: [57.0, 65.2], s8: [65.2, 73.32], s9: [72.95, 999] };

/* ---------- screen recordings: frame = piecewise-linear map of t ---------- */
const CLIPS = [
  { sel: '#b1 .scr', clip: 'intro', sc: 's1', map: [[8.6, 52], [9.27, 66], [11.5, 133], [17.2, 224]] },
  { sel: '#burnFull', clip: 'burn', sc: 's2', map: [[20.0, 0], [25.5, 165]] },
  { sel: '#b3 .scr', clip: 'stats', sc: 's3', map: [[25.6, 0], [31.1, 165]] },
  { sel: '#orbitZoom', clip: 'orbit', sc: 's4', map: [[33.2, 0], [38.2, 150]] },
  { sel: '#b5 .scr', clip: 'chain', sc: 's5', map: [[41.2, 0], [49.2, 240]] },
  { sel: '#p5 .scr', clip: 'm_cards', sc: 's5', map: [[45.2, 40], [49.45, 205.75]] },
  { sel: '#globeZoom', clip: 'presence', sc: 's6', map: [[49.2, 0], [56.7, 225]] },
  { sel: '#b6 .scr', clip: 'projects', sc: 's6', map: [[53.2, 0], [59.2, 180]] },
  { sel: '#holoZoom', clip: 'innovation', sc: 's7', map: [[57.2, 0], [63.7, 195]] },
  { sel: '#nzWrap', clip: 'roadmap', sc: 's7', map: [[62.6, 56], [65.3, 137]] },
  { sel: '#b8 .scr', clip: 'burn', sc: 's8', map: [[65.2, 80], [66.4, 116], [73.4, 164]] },
  { sel: '#p8a .scr', clip: 'm_intro', sc: 's8', map: [[65.2, 40], [73.4, 194]] },
  { sel: '#p8b .scr', clip: 'm_menu', sc: 's8', map: [[65.2, 0], [68.7, 105]] },
];
const STROBE = [[39.2, 'about', 170], [39.7, 'services', 110], [40.2, 'presence', 150], [40.45, 'innovation', 80], [40.7, 'roadmap', 140], [40.95, 'footer', 140]];
const src = (clip, i) => `/frames/${clip}/${String(i).padStart(4, '0')}.jpg`;
const pwl = (t, m) => {
  if (t <= m[0][0]) return m[0][1];
  for (let i = 1; i < m.length; i++) if (t <= m[i][0]) { const [t0, v0] = m[i - 1], [t1, v1] = m[i]; return v0 + (v1 - v0) * (t - t0) / (t1 - t0); }
  return m[m.length - 1][1];
};

/* ---------- voice-over captions (words light up as they are spoken) ---------- */
const CAPS = [
  [9.7, 10.95, 'For more than half a century,'],
  [11.4, 15.46, 'PetroNova has turned that spark into energy that moves the world.'],
  [33.6, 35.66, 'And one promise, above everything else.'],
  [41.8, 44.58, 'From deepwater exploration to the fuel in your tank,'],
  [44.98, 46.74, 'we run every link in the chain.'],
  [49.6, 52.06, 'Our projects span five regions of the world,'],
  [52.45, 53.57, 'built to one standard,'],
  [53.85, 54.77, 'wherever we work.'],
  [57.4, 58.94, 'And we’re building what comes next.'],
];
const wordTimes = (text, t0, t1) => {
  const w = text.split(' '), wt = w.map(x => x.length + 1), tot = wt.reduce((a, b) => a + b, 0);
  let c = 0; return w.map((x, i) => { const at = t0 + (t1 - t0) * c / tot; c += wt[i]; return [x, at]; });
};

/* ---------- camera shake, flashes of light ---------- */
const SHAKES = [[17.2, 5, 6], [25.2, 3, 6], [41.2, 26, 3.2], [65.2, 16, 3.4]];
const nz = x => Math.sin(x) * .5 + Math.sin(x * 2.31 + 1.7) * .3 + Math.sin(x * 5.13 + .4) * .2;

/* ---------- skyline wipe ---------- */
const SKY_STEP = 4;
function skylineProfile(seed) {
  const r = rng(seed), n = 1920 / SKY_STEP + 1, h = new Float32Array(n);
  for (let i = 0; i < n; i++) h[i] = 38 + 16 * Math.sin(i * .045) + 9 * Math.sin(i * .13 + 1);
  const put = (x, w, hh) => { for (let i = Math.max(0, Math.floor(x / SKY_STEP)); i <= Math.min(n - 1, Math.floor((x + w) / SKY_STEP)); i++) h[i] = Math.max(h[i], hh); };
  for (let k = 0; k < 7; k++) { // storage tanks
    const cx = r() * 1920, w = 110 + r() * 120, hh = 70 + r() * 60;
    for (let i = 0; i < n; i++) { const d = (i * SKY_STEP - cx) / (w / 2); if (Math.abs(d) < 1) h[i] = Math.max(h[i], hh * Math.sqrt(1 - d * d * .35) * (Math.abs(d) < .96 ? 1 : .5)); }
  }
  for (let k = 0; k < 14; k++) put(r() * 1920, 40 + r() * 90, 100 + r() * 110); // plant blocks
  for (let k = 0; k < 6; k++) { const x = r() * 1920, hh = 230 + r() * 120; put(x, 44, hh); put(x - 16, 76, hh * .55); put(x + 18, 8, hh + 60); } // cracking towers
  for (let k = 0; k < 10; k++) put(r() * 1920, 10 + r() * 10, 270 + r() * 190); // stacks
  put(1380, 8, 520); put(420, 8, 470); // flare stacks
  return h;
}
const SKY = skylineProfile(11); let SKY_H = 0; SKY.forEach(v => { SKY_H = Math.max(SKY_H, v); });
const skyY = (p, i) => (1080 + SKY_H) * (1 - p) - SKY[i];
const skyClip = p => {
  const pts = ['0px 1080px', '1920px 1080px'];
  for (let i = SKY.length - 1; i >= 0; i--) pts.push(`${i * SKY_STEP}px ${skyY(p, i).toFixed(1)}px`);
  return `polygon(${pts.join(',')})`;
};
const skyRim = (p, w) => {
  const up = [], dn = [];
  for (let i = 0; i < SKY.length; i++) { const y = skyY(p, i); up.push(`${i * SKY_STEP}px ${(y - w).toFixed(1)}px`); dn.unshift(`${i * SKY_STEP}px ${(y + 2).toFixed(1)}px`); }
  return `polygon(${up.concat(dn).join(',')})`;
};
const diag = X => `polygon(0px 0px, ${X}px 0px, ${X - 520}px 1080px, 0px 1080px)`;
const diagBand = X => `polygon(${X - 44}px 0px, ${X + 4}px 0px, ${X - 516}px 1080px, ${X - 564}px 1080px)`;

/* ---------- state built once ---------- */
let tl, SC = {}, CL = [], ODOS = [], CAPEL = [], STR = [], GR = [], emb, ectx, spr, P = [];
let urlTxt = '', urlEl;

const split = (el, type = 'chars') => new SplitText(el, { type, charsClass: 'ch', tag: 'span', aria: 'none' })[type];
// gradient text across split characters: each char paints its slice of one gradient
const gradChars = (el, chars, grad) => {
  const pr = el.getBoundingClientRect();
  el.style.background = 'none';
  chars.forEach(c => {
    const r = c.getBoundingClientRect();
    Object.assign(c.style, { backgroundImage: grad, backgroundSize: `${pr.width}px 100%`, backgroundPosition: `${pr.left - r.left}px 0`, backgroundRepeat: 'no-repeat',
      webkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', webkitTextFillColor: 'transparent', paddingRight: '.1em', marginRight: '-.1em' });
  });
};
const FLAME = 'linear-gradient(100deg, #ffd23f 0%, #ffb21e 30%, #ff7a18 68%, #ff4d1a 100%)';
const SILVER = 'linear-gradient(180deg, #ffffff 30%, #b9c6e6)';
// spread "Oil & Gas" to the width of the wordmark above it
const textW = el => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().width; };
const fitUnder = (b, s) => {
  s.style.letterSpacing = '0px';
  const n = s.textContent.length, ls = (textW(b) - textW(s)) / (n - 1);
  s.style.marginRight = `${-ls}px`;
  return ls;
};

function buildOdo(el) {
  const txt = el.dataset.odo, fl = el.classList.contains('flame');
  el.textContent = '';
  const box = document.createElement('span'); box.className = 'odo' + (fl ? ' fl' : '');
  const reels = []; let di = 0;
  for (const c of txt) {
    if (/\d/.test(c)) {
      const d = +c, loops = 1 + di, seq = [];
      for (let L = 0; L < loops; L++) for (let k = 0; k < 10; k++) seq.push(k);
      for (let k = 0; k <= d; k++) seq.push(k);
      const col = document.createElement('span'); col.className = 'odo__c';
      col.innerHTML = seq.map(k => `<i>${k}</i>`).join('');
      box.appendChild(col); reels.push({ col, n: seq.length - 1 }); di++;
    } else { const s = document.createElement('span'); s.className = 'odo__s'; s.textContent = c; box.appendChild(s); }
  }
  el.appendChild(box);
  return reels;
}

async function build() {
  gsap.registerPlugin(SplitText);
  await Promise.all(['italic 800 100px Archivo', 'italic 700 100px Archivo', '600 40px "Plus Jakarta Sans"', '500 40px "Plus Jakarta Sans"']
    .map(f => document.fonts.load(f)));
  await document.fonts.ready;

  for (const id of Object.keys(SCENES)) SC[id] = { el: $('#' + id), vis: null };

  // recordings: two stacked images so slowed clips can blend between neighbouring frames
  for (const c of CLIPS) {
    const host = $(c.sel), a = new Image(), b = new Image();
    a.decoding = b.decoding = 'sync'; b.style.opacity = 0;
    host.append(a, b); CL.push({ ...c, a, b });
  }
  const strobe = $('#strobe');
  for (const [at, clip, f] of STROBE) { const im = new Image(); im.src = src(clip, f); strobe.appendChild(im); STR.push([at, im]); }

  // odometers
  const odoAt = { '#badge [data-odo]': [10.5, 1.6] };
  $$('[data-odo]').forEach(el => { const reels = buildOdo(el); ODOS.push({ el, reels, at: 999, dur: 1.5 }); });
  const odo = (el, at, dur) => { const o = ODOS.find(x => x.el === el); o.at = at; o.dur = dur; };
  odo($('#badge [data-odo]'), ...odoAt['#badge [data-odo]']);

  // the cold-open line, word by word with the voice
  const line0 = $('#line0');
  const W0 = wordTimes('Every great journey begins with a single spark.', 2.2, 4.85);
  W0.forEach(([w], i) => { const s = document.createElement('span'); s.className = 'wd' + (i === W0.length - 1 ? ' flame' : ''); s.textContent = w; line0.appendChild(s); });

  // captions
  const caps = $('#caps');
  CAPS.forEach(([t0, t1, text], k) => {
    const el = document.createElement('div'); el.className = 'cap';
    const words = wordTimes(text, t0, t1).map(([w, at]) => { const s = document.createElement('span'); s.className = 'cw'; s.textContent = w; return [s, at]; });
    words.forEach(([s], i) => { el.appendChild(s); if (i < words.length - 1) el.appendChild(document.createTextNode(' ')); });
    caps.appendChild(el);
    const next = CAPS[k + 1] ? CAPS[k + 1][0] - .14 : 1e9;
    CAPEL.push({ el, t0, t1: Math.min(t1 + .35, next), words });
  });

  // wordmark fits
  const ls0 = fitUnder($('#w0'), $('#w0s'));
  const ls9 = fitUnder($('#lock9 b'), $('#oag'));

  // url pill: fixed width so the address can type itself in
  urlEl = $('#urlTxt'); urlTxt = urlEl.textContent;
  const pill = $('#urlpill'); pill.style.width = pill.getBoundingClientRect().width + 'px';

  // extra light elements
  const wipe7 = document.createElement('div'); wipe7.className = 'wipe'; wipe7.id = 'wipe7'; $('#cam').appendChild(wipe7);
  const sweepB = $('#sweep8').cloneNode(); sweepB.id = 'sweepB'; $('#s8').appendChild(sweepB);
  const sweep9 = $('#sweep8').cloneNode(); sweep9.id = 'sweep9'; $('#s9').appendChild(sweep9);

  // split text (measure before any transforms are applied)
  const C = {};
  for (const id of ['w0', 'k2a', 'k2b', 'k2c', 'k4a', 'k4b', 'k7a', 'k7b', 'wmBase', 'wmFill', 'tagl']) C[id] = split($('#' + id));
  C.lock = split($('#lock9 b'));
  gradChars($('#k2a'), C.k2a, SILVER);
  for (const id of ['k2b', 'k4b', 'k7b', 'wmFill']) gradChars($('#' + id), C[id], FLAME);

  // handoff targets: the hero title lines of the live site at 1920x1080 (138px, left 300)
  const S2 = 138 / 236, LINE = [324.84, 449.03, 573.22];
  const H = ['#k2a', '#k2b', '#k2c'].map((id, i) => { const r = $(id).getBoundingClientRect(); return { x: 300 - r.left, y: LINE[i] - r.top, s: S2 }; });

  // embers
  emb = $('#embers'); ectx = emb.getContext('2d');
  spr = document.createElement('canvas'); spr.width = spr.height = 64;
  const sg = spr.getContext('2d'), g = sg.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,244,214,1)'); g.addColorStop(.22, 'rgba(255,190,80,.9)'); g.addColorStop(.55, 'rgba(255,110,25,.28)'); g.addColorStop(1, 'rgba(255,80,0,0)');
  sg.fillStyle = g; sg.fillRect(0, 0, 64, 64);
  const R = rng(7);
  P = Array.from({ length: 170 }, () => ({ x: R() * 2100, y: R() * 1300, v: 30 + R() * 110, s: .6 + R() * 1.6, a: 8 + R() * 40, f: .2 + R() * .9, ph: R() * 6.28, fl: 3 + R() * 9, z: R() }));

  // film grain: six fixed noise tiles, one per frame
  const GRR = rng(99), grain = $('#grain');
  for (let k = 0; k < 6; k++) {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d'), im = x.createImageData(256, 256);
    for (let i = 0; i < im.data.length; i += 4) { const v = GRR() * 255 | 0; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
    x.putImageData(im, 0, 0);
    const d = document.createElement('div');
    d.style.cssText = `position:absolute;inset:0;background:url(${c.toDataURL()});visibility:hidden`;
    grain.appendChild(d); GR.push(d);
  }

  tl = timeline({ C, H, ls0, ls9 });
  await Promise.all(STR.map(([, im]) => im.decode().catch(() => {})));
}

/* ---------- the master timeline ---------- */
function timeline({ C, H, ls0, ls9 }) {
  const tl = gsap.timeline({ paused: true, defaults: { ease: 'power3.out', duration: .8 } });
  const T = (tg, from, to, at) => tl.fromTo(tg, from, Object.assign({ immediateRender: false }, to), at);
  // first move of an element: also park it in its start state now
  const IN = (tg, from, to, at) => { gsap.set(tg, from); return T(tg, from, to, at); };
  const S = (tg, vars, at) => tl.set(tg, vars, at);
  const tagIn = (id, a, b) => { IN(id, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: .7, ease: 'expo.out' }, a); T(id, { opacity: 1 }, { opacity: 0, duration: .4, ease: 'power2.in' }, b); };
  const odo = (el, at, dur) => { const o = ODOS.find(x => x.el === el); o.at = at; o.dur = dur; };

  gsap.set('.ring0', { rotate: -90 });
  gsap.set('.s0-group', { transformOrigin: '960px 410px' });
  gsap.set(['#tag4', '#urlpill'], { x: 0, xPercent: -50 });

  /* S0 cold open: a spark, the logo, the line */
  T('#fade', { opacity: 1 }, { opacity: 0, duration: 1.1, ease: 'power1.inOut' }, .05);
  IN('.s0-glow', { opacity: 0 }, { opacity: 1, duration: 3, ease: 'sine.inOut' }, 1.0);
  IN('.spark', { opacity: 0, scale: .2 }, { opacity: 1, scale: 1.7, duration: .2, ease: 'power2.out' }, 1.0);
  T('.spark', { opacity: 1, scale: 1.7 }, { opacity: 0, scale: .5, duration: .55, ease: 'power2.in' }, 1.3);
  IN('.streak', { opacity: 0, scaleX: 0 }, { opacity: 1, scaleX: 1, duration: .4, ease: 'expo.out' }, 1.12);
  T('.streak', { opacity: 1 }, { opacity: 0, duration: .9, ease: 'power2.out' }, 1.5);
  IN('.logo0', { opacity: 0, scale: .6 }, { opacity: 1, scale: 1, duration: 1.1, ease: 'expo.out' }, 1.28);
  T('.ring0 circle:not(.base)', { strokeDashoffset: 578 }, { strokeDashoffset: 0, duration: 1.9, ease: 'power2.inOut' }, 1.3);
  IN('.flame0', { scale: 0, rotate: -14 }, { scale: 1, rotate: 0, duration: 1, ease: 'back.out(2.2)' }, 1.4);
  const W0 = $$('#line0 .wd'), WT = wordTimes('Every great journey begins with a single spark.', 2.2, 4.85);
  W0.forEach((w, i) => IN(w, { opacity: 0, y: 22, filter: 'blur(10px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: .55, ease: 'power3.out' }, WT[i][1] - .04));
  T('#line0', { opacity: 1, letterSpacing: '.32em' }, { opacity: 0, letterSpacing: '.44em', duration: .7, ease: 'power2.in' }, 5.35);
  IN(C.w0, { opacity: 0, yPercent: 70, rotateX: -80, transformPerspective: 700, transformOrigin: '50% 100%' },
    { opacity: 1, yPercent: 0, rotateX: 0, duration: 1.0, ease: 'expo.out', stagger: .045 }, 5.15);
  IN('#w0s', { opacity: 0, letterSpacing: `${ls0 + 14}px` }, { opacity: 1, letterSpacing: `${ls0}px`, duration: 1.6, ease: 'expo.out' }, 5.6);
  T('.s0-group', { scale: 1 }, { scale: 1.08, duration: 3.1, ease: 'sine.in' }, 5.6);
  T('.s0-group', { scale: 1.08 }, { scale: 1.7, duration: .86, ease: 'power3.in' }, 8.7);
  T('.s0-group', { opacity: 1 }, { opacity: 0, duration: .45, ease: 'power1.in' }, 9.08);
  // iris opens from the logo into the site
  T('#stage', { '--r': '0px' }, { '--r': '1220px', duration: .8, ease: 'power3.in' }, 8.75);
  IN('#iris', { opacity: 0 }, { opacity: 1, duration: .1, ease: 'none' }, 8.75);
  T('#flash', { opacity: 0 }, { opacity: .55, duration: .18, ease: 'power2.in' }, 8.56);
  T('#flash', { opacity: .55 }, { opacity: 0, duration: .5, ease: 'power2.out' }, 8.74);
  T('.flame0', { scale: 1 }, { scale: 1.5, duration: .3, ease: 'power2.in' }, 8.45);
  T('#iris', { opacity: 1 }, { opacity: 0, duration: .14, ease: 'none' }, 9.42);
  IN('#irisCore', { opacity: 0, scale: .3 }, { opacity: 1, scale: 1, duration: .2, ease: 'power2.out' }, 8.68);
  T('#irisCore', { opacity: 1, scale: 1 }, { opacity: 0, scale: 1.8, duration: .38, ease: 'power2.in' }, 8.92);

  /* S1 the site opens: browser settles, then fills the frame */
  IN('#b1', { rotateX: 18, rotateY: -10, y: 70, scale: .9 }, { rotateX: 7, rotateY: -5, y: 0, scale: .955, duration: 2.6, ease: 'power3.out' }, 8.7);
  T('#b1', { rotateX: 7, rotateY: -5, scale: .955 }, { rotateX: 3, rotateY: -2, scale: .975, duration: 3.8, ease: 'sine.inOut' }, 11.3);
  T('#b1', { rotateX: 3, rotateY: -2, scale: .975, y: 0, borderRadius: '18px' }, { rotateX: 0, rotateY: 0, scale: 4 / 3, y: -80 / 3, borderRadius: '0px', duration: 2.0, ease: 'power3.inOut' }, 15.1);
  IN('#badge', { opacity: 0, y: 40, scale: .92 }, { opacity: 1, y: 0, scale: 1, duration: 1, ease: 'expo.out' }, 10.45);
  T('#badge', { opacity: 1, y: 0 }, { opacity: 0, y: 24, duration: .5, ease: 'power2.in' }, 14.6);

  /* S2 Energy. Beyond limits. Type lands on the site's own headline */
  gsap.set('#burnFull', { scale: 1.12, filter: 'blur(14px)' });
  gsap.set('#shade2', { opacity: .55 });
  T('#flash', { opacity: .35 }, { opacity: 0, duration: .45, ease: 'power2.out' }, 17.2);
  T('#shade2', { opacity: .55 }, { opacity: 1, duration: .35, ease: 'power2.out' }, 17.2);
  T('#burnFull', { scale: 1.12 }, { scale: 1, duration: 3.35, ease: 'power2.inOut' }, 17.2);
  T('#burnFull', { filter: 'blur(14px)' }, { filter: 'blur(0px)', duration: .95, ease: 'power2.inOut' }, 19.6);
  S('#burnFull', { filter: 'none' }, 20.56);
  T('#burnFull', { scale: 1 }, { scale: 1.05, duration: 4.6, ease: 'sine.inOut' }, 20.6);
  T('#shade2', { opacity: 1 }, { opacity: 0, duration: .95, ease: 'power2.inOut' }, 19.6);
  IN(C.k2a, { opacity: 0, yPercent: 90, rotateX: -75, transformPerspective: 900, transformOrigin: '50% 100%' },
    { opacity: 1, yPercent: 0, rotateX: 0, duration: .8, ease: 'expo.out', stagger: .035 }, 17.42);
  IN(C.k2b, { opacity: 0, scale: 1.9, transformOrigin: '50% 60%' }, { opacity: 1, scale: 1, duration: .7, ease: 'expo.out', stagger: { each: .03, from: 'center' } }, 18.3);
  IN(C.k2c, { opacity: 0, yPercent: -90, rotateX: 75, transformPerspective: 900, transformOrigin: '50% 0%' },
    { opacity: 1, yPercent: 0, rotateX: 0, duration: .8, ease: 'expo.out', stagger: .035 }, 18.68);
  ['#k2a', '#k2b', '#k2c'].forEach((id, i) => T(id, { x: 0, y: 0, scale: 1 }, { x: H[i].x, y: H[i].y, scale: H[i].s, duration: 1.0, ease: 'expo.inOut' }, 19.5 + i * .05));
  T('#kin2', { opacity: 1 }, { opacity: 0, duration: .35, ease: 'power1.in' }, 20.42);
  tagIn('#tag2', 21.2, 24.4);

  /* S3 the numbers */
  IN('#b3', { x: 300, rotateY: -30, rotateX: 4 }, { x: 0, rotateY: -14, rotateX: 4, duration: 1.7, ease: 'expo.out' }, 24.9);
  T('#b3', { rotateY: -14 }, { rotateY: -7, duration: 5.6, ease: 'sine.inOut' }, 26.6);
  $$('.row').forEach((r, i) => {
    const at = [25.45, 27.03, 28.56][i];
    IN(r, { opacity: 0, x: -70 }, { opacity: 1, x: 0, duration: 1, ease: 'expo.out' }, at);
    odo(r.querySelector('[data-odo]'), at + .05, 1.4);
  });
  tagIn('#tag3', 29.6, 32.2);
  T('#s3', { scale: 1, opacity: 1, filter: 'blur(0px)' }, { scale: 1.2, opacity: 0, filter: 'blur(16px)', duration: .5, ease: 'power2.in' }, 32.82);

  /* S4 one promise: safety first, then the build */
  IN('#s4', { scale: .82, opacity: 0, filter: 'blur(16px)' }, { scale: 1, opacity: 1, filter: 'blur(0px)', duration: .75, ease: 'power3.out' }, 32.95);
  S('#s4', { filter: 'none' }, 33.72);
  tagIn('#tag4', 34.2, 35.55);
  T('#shade4', { opacity: 0 }, { opacity: 1, duration: .4, ease: 'power2.out' }, 35.82);
  IN('#kin4 svg', { opacity: 0, scale: .6 }, { opacity: 1, scale: 1, duration: .7, ease: 'back.out(2)' }, 35.88);
  T('#kin4 svg path', { strokeDashoffset: 100 }, { strokeDashoffset: 0, duration: .9, ease: 'power2.inOut', stagger: .25 }, 35.9);
  IN(C.k4a, { opacity: 0, yPercent: 100, rotateX: -70, transformPerspective: 900, transformOrigin: '50% 100%' },
    { opacity: 1, yPercent: 0, rotateX: 0, duration: .7, ease: 'expo.out', stagger: .035 }, 36.02);
  IN(C.k4b, { opacity: 0, scale: 2.2 }, { opacity: 1, scale: 1, duration: .6, ease: 'expo.out', stagger: .035 }, 36.36);
  T('#kin4', { scale: 1 }, { scale: 1.22, duration: 3.95, ease: 'power1.in' }, 37.0);
  T('#kin4', { opacity: 1 }, { opacity: 0, duration: .25, ease: 'power2.in' }, 40.95);
  T('#flash', { opacity: 0 }, { opacity: .9, duration: .25, ease: 'power3.in' }, 40.95);
  T('#flash', { opacity: 1 }, { opacity: 0, duration: .85, ease: 'power2.out' }, 41.2);

  /* S5 the drop: value chain */
  IN('#b5', { scale: 1.4 }, { scale: .94, duration: 1.0, ease: 'expo.out' }, 41.2);
  T('#b5', { x: 0, scale: .94, rotateY: 0 }, { x: -150, scale: .86, rotateY: 7, duration: 1.3, ease: 'power3.inOut' }, 45.1);
  IN('#p5', { x: 560, rotateY: -30, opacity: 0 }, { x: 0, rotateY: -10, opacity: 1, duration: 1.3, ease: 'expo.out' }, 45.25);
  IN('#k5', { opacity: 0, x: -30 }, { opacity: 1, x: 0, duration: .8, ease: 'expo.out' }, 42.0);
  IN('#tag5', { opacity: 0, y: -12 }, { opacity: 1, y: 0, duration: .7, ease: 'expo.out' }, 46.6);
  // whip pan
  T('#s5', { x: 0 }, { x: -1920, duration: .45, ease: 'expo.inOut' }, 49.0);
  IN('#s6', { x: 1920 }, { x: 0, duration: .45, ease: 'expo.inOut' }, 49.0);
  T('#cam', { filter: 'blur(0px)' }, { filter: 'blur(22px)', duration: .22, ease: 'power2.in' }, 49.0);
  T('#cam', { filter: 'blur(22px)' }, { filter: 'blur(0px)', duration: .25, ease: 'power2.out' }, 49.22);
  S('#cam', { filter: 'none' }, 49.48);

  /* S6 five regions, one standard; flagship projects */
  T('#globeZoom', { scale: 1.5 }, { scale: 1.72, duration: 8.4, ease: 'none' }, 49.0);
  IN('#k6a > span', { opacity: 0, yPercent: 100, rotateX: -60, transformPerspective: 900, transformOrigin: '50% 100%' },
    { opacity: 1, yPercent: 0, rotateX: 0, duration: .8, ease: 'expo.out', stagger: .12 }, 50.45);
  IN('#k6b > span', { opacity: 0, yPercent: 100, rotateX: -60, transformPerspective: 900, transformOrigin: '50% 100%' },
    { opacity: 1, yPercent: 0, rotateX: 0, duration: .8, ease: 'expo.out', stagger: .12 }, 52.38);
  tagIn('#tag6', 51.2, 52.9);
  T('#kin6', { opacity: 1, x: 0 }, { opacity: 0, x: -50, duration: .45, ease: 'power2.in' }, 53.0);
  T('#dim6', { opacity: 0 }, { opacity: 1, duration: .6, ease: 'power2.out' }, 53.1);
  IN('#b6', { opacity: 0, y: 800, rotateX: 35 }, { opacity: 1, y: 0, rotateX: 6, duration: 1.2, ease: 'expo.out' }, 53.15);
  T('#b6', { rotateX: 6, rotateY: 0 }, { rotateX: 2, rotateY: -4, duration: 3.8, ease: 'sine.inOut' }, 54.35);
  IN('#k6', { opacity: 0, x: -30 }, { opacity: 1, x: 0, duration: .8, ease: 'expo.out' }, 53.6);
  IN('#tag6b', { opacity: 0, y: -12 }, { opacity: 1, y: 0, duration: .7, ease: 'expo.out' }, 53.9);
  T('#s6', { scale: 1 }, { scale: .94, duration: .55, ease: 'power2.in' }, 57.0);

  /* S7 what comes next; net zero */
  T('#holoZoom', { scale: 1.3 }, { scale: 1.46, duration: 8.2, ease: 'none' }, 57.0);
  $$('.li').forEach((li, i) => {
    const at = [59.28, 60.66, 61.93][i];
    IN(li, { opacity: 0, x: -50 }, { opacity: 1, x: 0, duration: .7, ease: 'expo.out' }, at);
    IN(li.querySelector('i'), { scaleY: 0 }, { scaleY: 1, duration: .6, ease: 'expo.out' }, at - .05);
    IN(li.querySelector('.big'), { clipPath: 'inset(-20% 100% -20% -5%)' }, { clipPath: 'inset(-20% -10% -20% -5%)', duration: .75, ease: 'power3.out' }, at);
  });
  tagIn('#tag7', 58.2, 62.2);
  T('#shade7b', { opacity: 0 }, { opacity: 1, duration: .6, ease: 'power2.out' }, 63.45);
  IN(C.k7a, { opacity: 0, yPercent: 100, rotateX: -70, transformPerspective: 900, transformOrigin: '50% 100%' },
    { opacity: 1, yPercent: 0, rotateX: 0, duration: .7, ease: 'expo.out', stagger: .035 }, 63.9);
  IN(C.k7b, { opacity: 0, scale: 1.8 }, { opacity: 1, scale: 1, duration: .7, ease: 'expo.out', stagger: .04 }, 64.3);

  /* S8 finale: the devices, then the name */
  T('#flash', { opacity: .8 }, { opacity: 0, duration: .75, ease: 'power2.out' }, 65.2);
  IN('#cam8', { rotateY: -12, rotateX: 8 }, { rotateY: 10, rotateX: 3, duration: 8.1, ease: 'sine.inOut' }, 65.2);
  IN('#b8', { z: -1500, opacity: 0 }, { z: 0, opacity: 1, duration: 1.0, ease: 'expo.out' }, 65.2);
  IN('#p8a', { x: -500, z: -400, rotateY: 40, opacity: 0 }, { x: 0, z: 160, rotateY: 14, opacity: 1, duration: 1.1, ease: 'expo.out' }, 65.28);
  IN('#p8b', { x: 500, z: -400, rotateY: -40, opacity: 0 }, { x: 0, z: 160, rotateY: -14, opacity: 1, duration: 1.1, ease: 'expo.out' }, 65.36);
  T('#sweep8', { x: 0, opacity: 1 }, { x: 3000, opacity: 1, duration: .9, ease: 'power2.inOut' }, 65.3);
  T('#s8 .persp', { scale: 1, opacity: 1, filter: 'blur(0px)' }, { scale: .8, opacity: .3, filter: 'blur(5px)', duration: 1.2, ease: 'power3.inOut' }, 65.95);
  IN(C.wmBase, { opacity: 0, yPercent: 80, rotateX: -80, transformPerspective: 900, transformOrigin: '50% 100%' },
    { opacity: 1, yPercent: 0, rotateX: 0, duration: .75, ease: 'expo.out', stagger: .035 }, 66.0);
  T('#wmFill', { clipPath: 'inset(-10% 100% -10% 0%)' }, { clipPath: 'inset(-10% -4% -10% 0%)', duration: 1.1, ease: 'power2.inOut' }, 66.85);
  T('#sweepB', { x: 0, opacity: 1 }, { x: 3000, opacity: 1, duration: 1.0, ease: 'power2.inOut' }, 67.7);
  IN(C.tagl, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: .5, ease: 'power3.out', stagger: .04 }, 67.15);
  T('#s8', { scale: 1, opacity: 1, filter: 'blur(0px)' }, { scale: 1.12, opacity: 0, filter: 'blur(12px)', duration: .65, ease: 'power2.in' }, 72.62);

  /* S9 end card */
  IN('#s9', { opacity: 0, scale: 1.06 }, { opacity: 1, scale: 1, duration: 1.0, ease: 'power3.out' }, 72.95);
  T('#s9', { scale: 1 }, { scale: 1.035, duration: 13.6, ease: 'none' }, 74.0);
  IN('#lock9 svg', { opacity: 0, scale: 0, rotate: -20 }, { opacity: 1, scale: 1, rotate: 0, duration: 1.1, ease: 'back.out(1.8)' }, 73.25);
  IN(C.lock, { opacity: 0, yPercent: 90 }, { opacity: 1, yPercent: 0, duration: .8, ease: 'expo.out', stagger: .035 }, 73.4);
  IN('#oag', { opacity: 0, letterSpacing: `${ls9 + 12}px` }, { opacity: 1, letterSpacing: `${ls9}px`, duration: 1.4, ease: 'expo.out' }, 73.85);
  IN('#endtag .w', { opacity: 0, yPercent: 100, rotateX: -60, transformPerspective: 900, transformOrigin: '50% 100%' },
    { opacity: 1, yPercent: 0, rotateX: 0, duration: .9, ease: 'expo.out', stagger: .14 }, 74.35);
  T('#sweep9', { x: 0, opacity: 1 }, { x: 3000, opacity: 1, duration: 1.1, ease: 'power2.inOut' }, 75.0);
  IN('#urlpill', { opacity: 0, y: 30, scale: .9 }, { opacity: 1, y: 0, scale: 1, duration: .9, ease: 'expo.out' }, 75.6);
  IN('#credits', { opacity: 0 }, { opacity: 1, duration: 1.2, ease: 'power1.inOut' }, 78.8);
  T('#fade', { opacity: 0 }, { opacity: 1, duration: 2.0, ease: 'power1.in' }, 85.6);
  return tl;
}

/* ---------- procedural layers ---------- */
function drawEmbers(t) {
  const amt = K(t, [[0, 0], [1.1, 0], [1.6, .9], [5, .55], [8.7, .8], [9.6, .25], [17.1, .25], [17.3, .65], [20.5, .35], [25, .3],
    [33, .35], [37.2, .45], [41.15, 1.1], [41.3, 1.5], [43, .55], [49, .4], [57, .4], [63, .5], [65.2, 1.3], [67, .75], [73, .6], [85, .6], [87.6, 0]]);
  ectx.clearRect(0, 0, 1920, 1080);
  if (amt < .01) return;
  ectx.globalCompositeOperation = 'lighter';
  for (const p of P) {
    const yy = 1180 - ((p.y + p.v * t) % 1300);
    let xx = p.x + p.a * Math.sin(p.f * t + p.ph) + 14 * t * (p.z - .5);
    xx = ((xx % 2100) + 2100) % 2100 - 90;
    const life = clamp(yy / 1080 * 1.4), flick = .65 + .35 * Math.sin(p.fl * t + p.ph * 3);
    const a = amt * life * flick * (.3 + .7 * p.z);
    if (a < .01) continue;
    ectx.globalAlpha = Math.min(1, a);
    const d = p.s * 9 * (.6 + .7 * p.z);
    ectx.drawImage(spr, xx - d / 2, yy - d / 2, d, d);
  }
  ectx.globalAlpha = 1;
}

function procedural(t, pend) {
  // scenes on/off
  for (const [id, [a, b]] of Object.entries(SCENES)) {
    const on = t >= a && t < b, s = SC[id];
    if (s.vis !== on) { s.el.style.visibility = on ? 'visible' : 'hidden'; s.vis = on; }
  }
  // recordings
  for (const c of CL) {
    if (!SC[c.sc].vis) continue;
    const n = (window.__COUNTS || {})[c.clip] || 1, f = clamp(pwl(t, c.map), 0, n - 1);
    let i = Math.floor(f + 1e-3), fr = f - i;
    if (fr < .02) fr = 0; if (fr > .98) { i++; fr = 0; }
    i = Math.min(i, n - 1);
    load(c.a, src(c.clip, i), pend);
    if (fr > 0 && i + 1 < n) { load(c.b, src(c.clip, i + 1), pend); c.b.style.opacity = fr.toFixed(3); } else c.b.style.opacity = 0;
  }
  // odometers
  for (const o of ODOS) o.reels.forEach((r, i) => {
    const p = ez('expo.out')(clamp((t - o.at - i * .07) / o.dur));
    r.col.style.transform = `translateY(${(-p * r.n * 1.12).toFixed(4)}em)`;
  });
  // captions
  for (const c of CAPEL) {
    const a = clamp((t - (c.t0 - .12)) / .15) * clamp((c.t1 - t) / .25);
    c.el.style.opacity = a.toFixed(3);
    if (a <= 0) continue;
    c.el.style.transform = `translateX(-50%) translateY(${((1 - clamp((t - (c.t0 - .12)) / .3)) * 12).toFixed(2)}px)`;
    c.words.forEach(([s, at]) => { s.style.opacity = (.38 + .62 * clamp((t - at) / .12)).toFixed(3); });
  }
  // S0 -> S1 iris is in the timeline; S2 -> S3 skyline wipe
  const s3 = SC.s3.el, glow = $('#skyglow');
  const p3 = ez('power2.inOut')(clamp((t - 24.9) / .85));
  s3.style.clipPath = p3 >= 1 ? 'none' : skyClip(p3);
  glow.style.visibility = p3 > 0 && p3 < 1 ? 'visible' : 'hidden';
  if (p3 > 0 && p3 < 1) glow.style.clipPath = skyRim(p3, 6 + 16 * Math.sin(Math.PI * p3));
  // S3 floor drifts toward us
  $('.floor').style.backgroundPosition = `0 ${(t * 60).toFixed(1)}px`;
  // S4 orbit nav zoom (origin 0 0): keep the nav centre (960,75) of the recording at (960,380)
  const so = K(t, [[33.0, 1.8], [37.2, 2.0, 'sine.inOut'], [41.2, 2.5, 'power2.in']]);
  $('#orbitZoom').style.transform = `translate(${(960 - 960 * so).toFixed(2)}px, ${(380 - 75 * so).toFixed(2)}px) scale(${so.toFixed(4)})`;
  for (const [at, im] of STR) {
    const a = t >= at ? Math.max(0, 1 - (t - at) / .22) : 0;
    im.style.opacity = (.85 * a * a).toFixed(3);
    im.style.transform = `scale(${(1 + .08 * a).toFixed(4)})`;
  }
  // S6 -> S7 diagonal light wipe
  const X = K(t, [[57.0, -60], [57.55, 2480, 'power3.inOut']]), w7 = $('#wipe7');
  SC.s7.el.style.clipPath = t >= 57.55 ? 'none' : diag(X);
  w7.style.visibility = t >= 57.0 && t < 57.55 ? 'visible' : 'hidden';
  if (t >= 57.0 && t < 57.55) w7.style.clipPath = diagBand(X);
  // S7 skyline wipe into the net zero roadmap
  const p7 = ez('power2.inOut')(clamp((t - 62.6) / .85)), nzw = $('#nzWrap'), nzg = $('#nzGlow');
  nzw.style.clipPath = p7 >= 1 ? 'none' : skyClip(p7);
  nzg.style.visibility = p7 > 0 && p7 < 1 ? 'visible' : 'hidden';
  if (p7 > 0 && p7 < 1) nzg.style.clipPath = skyRim(p7, 6 + 16 * Math.sin(Math.PI * p7));
  // S9 address types itself in
  const nTxt = Math.round(clamp((t - 75.95) / 1.1) * urlTxt.length);
  urlEl.textContent = urlTxt.slice(0, nTxt) + (t > 75.8 && t < 77.6 && Math.floor(t * 3) % 2 === 0 ? '|' : '');
  // camera shake
  let dx = 0, dy = 0, rot = 0, A = 0;
  SHAKES.forEach(([t0, amp, k], j) => {
    if (t < t0 || t - t0 > 2.5) return;
    const a = amp * Math.exp(-(t - t0) * k); A += a;
    dx += a * nz(t * 31 + j * 13); dy += a * nz(t * 27 + j * 7 + 5); rot += a * .025 * nz(t * 19 + j);
  });
  $('#cam').style.transform = A > .05 ? `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) rotate(${rot.toFixed(3)}deg) scale(${(1 + 2.4 * A / 960).toFixed(4)})` : '';
  // light leaks drift and swell on the hits
  const leak = $('#leak');
  leak.style.opacity = K(t, [[0, 0], [6, 0], [8.5, .35], [9.6, .15], [17.0, .1], [17.2, .45], [18, .12], [24.9, .12], [25.3, .4], [26.2, .1],
    [37.2, .1], [41.0, .5], [41.2, .8], [42.5, .2], [49.0, .15], [49.2, .45], [49.8, .12], [57.0, .12], [57.3, .4], [58, .12],
    [62.6, .12], [63.0, .4], [64, .15], [65.2, .7], [66.5, .25], [73.2, .25], [75, .35], [85.6, .3], [87.6, 0]]).toFixed(3);
  const [l1, l2] = leak.children;
  l1.style.transform = `translate(${(Math.sin(t * .21) * 220).toFixed(1)}px, ${(Math.cos(t * .17) * 130).toFixed(1)}px)`;
  l2.style.transform = `translate(${(Math.cos(t * .19) * -240).toFixed(1)}px, ${(Math.sin(t * .23) * 120).toFixed(1)}px)`;
  // embers, grain
  drawEmbers(t);
  const fi = Math.round(t * FPS), gr = rng(fi * 7919 + 1);
  GR.forEach((d, k) => { d.style.visibility = k === fi % GR.length ? 'visible' : 'hidden'; });
  $('#grain').style.transform = `translate(${(gr() * 64 - 32).toFixed(0)}px, ${(gr() * 64 - 32).toFixed(0)}px)`;
}
const load = (img, s, pend) => { if (img.dataset.s !== s) { img.dataset.s = s; img.src = s; pend.push(img.decode().catch(() => {})); } };

window.__ready = build().then(() => true);
window.__render = async t => {
  tl.seek(t, true);
  const pend = [];
  procedural(t, pend);
  await Promise.all(pend);
  return true;
};
})();
