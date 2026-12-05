/* Frame recorder: node rec.js <shot> [outRoot]. Shots are defined in shots.js. */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const SHOTS = require('./shots.js');
const URL_ = process.env.SITE || 'https://gas-seven-henna.vercel.app/';
const FPS = 30, DT = 1000 / FPS;
(async () => {
  const name = process.argv[2], root = process.argv[3] || path.join(process.env.WORK || path.join(__dirname, 'work'), 'frames');
  const shot = SHOTS[name];
  if (!shot) throw new Error('no shot ' + name);
  const dir = path.join(root, name);
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--disable-background-timer-throttling'] });
  const ctx = await b.newContext({ viewport: shot.vp, deviceScaleFactor: shot.dpr || 1, isMobile: !!shot.mobile, hasTouch: !!shot.mobile });
  await ctx.addInitScript({ path: path.join(__dirname, 'vtime.js') });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL_, { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready);
  const adv = (n = 1) => p.evaluate(([n, dt]) => { for (let i = 0; i < n; i++) __vt.advance(dt); }, [n, DT]);
  const api = {
    p, adv,
    scrollTo: y => p.evaluate(y => { window.scrollTo(0, y); window.dispatchEvent(new Event('scroll')); }, y),
    top: sel => p.evaluate(s => { const e = document.querySelector(s); return e.getBoundingClientRect().top + scrollY; }, sel),
    // eased scroll from a to b across frames [f0, f1)
    ease: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  };
  if (shot.setup) await shot.setup(api);
  const t0 = Date.now();
  for (let f = 0; f < shot.frames; f++) {
    if (shot.step) await shot.step(api, f);
    await adv(1);
    await p.screenshot({ path: path.join(dir, String(f).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 92 });
  }
  console.log(name, shot.frames, 'frames in', ((Date.now() - t0) / 1000).toFixed(1) + 's', errs.length ? errs : '');
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
