/* Render the composition to JPEG frames.
   node render.js --out DIR [--from 0 --to 2628 | --times 1.5,5,9.4] [--workers 3]
   Serves the scratchpad (recorded frames under /frames) and this repo under /gas, opens
   /gas/video/comp.html in headless Chromium, then calls __render(t) and screenshots each frame. */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const SCRATCH = path.resolve(process.env.WORK || path.join(__dirname, 'work'));
const REPO = path.resolve(__dirname, '..');
const OUT = path.resolve(arg('out', path.join(SCRATCH, 'out')));
const FPS = 30, DUR = 87.6, TOTAL = Math.round(DUR * FPS);
const WORKERS = +arg('workers', 3);
const PORT = 8790 + Math.floor(Math.random() * 100);

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = p.startsWith('/gas/') ? path.join(REPO, p.slice(5)) : path.join(SCRATCH, p);
  if (!file.startsWith(REPO) && !file.startsWith(SCRATCH)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'max-age=3600' });
    res.end(buf);
  });
});

const COUNTS = {};
for (const d of fs.readdirSync(path.join(SCRATCH, 'frames'))) {
  const dir = path.join(SCRATCH, 'frames', d);
  if (fs.statSync(dir).isDirectory()) COUNTS[d] = fs.readdirSync(dir).filter(f => /^\d{4}\.jpg$/.test(f)).length;
}

async function worker(browser, jobs, id) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.error(`[w${id}] pageerror`, e.message));
  page.on('console', m => { if (m.type() === 'error') console.error(`[w${id}]`, m.text()); });
  await page.addInitScript(c => { window.__COUNTS = c; }, COUNTS);
  await page.goto(`http://127.0.0.1:${PORT}/gas/video/comp.html`, { waitUntil: 'load' });
  await page.evaluate(() => window.__ready);
  const t0 = Date.now();
  for (const [i, t, name] of jobs) {
    await page.evaluate(tt => window.__render(tt), t);
    await page.screenshot({ path: path.join(OUT, name), type: 'jpeg', quality: 95 });
    if (i % 60 === 0) console.log(`[w${id}] frame ${i} t=${t.toFixed(2)} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  await page.close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  await new Promise(r => server.listen(PORT, '127.0.0.1', r));
  let jobs;
  if (arg('times')) jobs = arg('times').split(',').map(Number).sort((a, b) => a - b).map(t => [Math.round(t * FPS), t, `t${t.toFixed(2).padStart(6, '0')}.jpg`]);
  else {
    const a = +arg('from', 0), b = +arg('to', TOTAL);
    jobs = []; for (let i = a; i < b; i++) jobs.push([i, i / FPS, `${String(i).padStart(5, '0')}.jpg`]);
  }
  // contiguous ranges keep each worker seeking forward
  const per = Math.ceil(jobs.length / WORKERS), parts = [];
  for (let w = 0; w < WORKERS; w++) parts.push(jobs.slice(w * per, (w + 1) * per));
  const browser = await chromium.launch({ args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--font-render-hinting=none'] });
  const t0 = Date.now();
  await Promise.all(parts.filter(p => p.length).map((p, w) => worker(browser, p, w)));
  console.log(`done ${jobs.length} frames in ${((Date.now() - t0) / 1000).toFixed(0)}s -> ${OUT}`);
  await browser.close(); server.close();
})();
