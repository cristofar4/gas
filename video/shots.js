/* Shot list for the promo. Each shot loads the live site fresh, gets into position during
   `setup` (not recorded), then records `frames` frames at 30 fps, running `step` before each one. */
const D = { width: 1920, height: 1080 };
const M = { width: 412, height: 892 };
const WARM = 210; // 7 s: loader, iris and hero intro

// eased scroll from y0 to y1 between frames f0 and f1
const glide = (a, f, f0, f1, y0, y1) => {
  if (f < f0 || f > f1) return null;
  const t = a.ease((f - f0) / Math.max(1, f1 - f0));
  return a.scrollTo(y0 + (y1 - y0) * t);
};
// eased mouse path through points [[f, x, y], ...]
const path = async (a, f, pts) => {
  for (let i = 0; i < pts.length - 1; i++) {
    const [fa, xa, ya] = pts[i], [fb, xb, yb] = pts[i + 1];
    if (f >= fa && f <= fb) {
      const t = a.ease((f - fa) / Math.max(1, fb - fa));
      return a.p.mouse.move(xa + (xb - xa) * t, ya + (yb - ya) * t);
    }
  }
};
const click = (a, sel) => a.p.evaluate(s => document.querySelector(s).click(), sel);

module.exports = {
  // loader -> iris -> hero title (desktop)
  intro: { vp: D, frames: 225, setup: async a => { await a.adv(12); },
    step: async (a, f) => { if (f > 120) await path(a, f, [[121, 1300, 700], [224, 1180, 620]]); } },

  // hero scenes burning into each other, slow parallax
  burn: { vp: D, frames: 165, setup: async a => { await a.adv(WARM); await a.p.mouse.move(900, 560); },
    step: async (a, f) => {
      await path(a, f, [[0, 900, 560], [164, 1250, 480]]);
      if (f === 6) await click(a, '.scene:nth-child(2)');
      if (f === 96) await click(a, '.scene:nth-child(3)');
    } },

  // orbit nav: the bubble rides the rim
  orbit: { vp: D, frames: 150, setup: async a => { await a.adv(WARM); await a.p.mouse.move(980, 400); await a.adv(10); },
    step: async (a, f) => path(a, f, [[0, 980, 400], [12, 600, 92], [40, 600, 92], [62, 760, 112], [84, 760, 112], [104, 1340, 108], [126, 1340, 108], [149, 1500, 96]]) },

  // stats capsule: second page of odometers
  stats: { vp: D, frames: 165, setup: async a => {
      await a.adv(WARM);
      const y = await a.top('.stats'); await a.scrollTo(y - 560); await a.adv(40);
    },
    step: async (a, f) => { if (f === 12) await click(a, '#statsNext'); if (f === 105) await click(a, '#statsPrev'); } },

  // about: skyline reveal, lit paragraph, odometer
  about: { vp: D, frames: 195, setup: async a => {
      await a.adv(WARM);
      a.y = await a.top('#about'); await a.scrollTo(a.y - 1000); await a.adv(10);
    },
    step: async (a, f) => glide(a, f, 0, 120, a.y - 1000, a.y - 60) },

  // services: cards deal in, then one tilts under the cursor
  services: { vp: D, frames: 165, setup: async a => {
      await a.adv(WARM);
      a.y = await a.top('#svcCards'); await a.scrollTo(a.y - 1100); await a.adv(10);
    },
    step: async (a, f) => {
      await glide(a, f, 0, 50, a.y - 1100, a.y - 330);
      if (f > 70) await path(a, f, [[71, 760, 560], [110, 640, 470], [164, 860, 640]]);
    } },

  // value chain: pinned horizontal travel
  chain: { vp: D, frames: 240, setup: async a => {
      await a.adv(WARM);
      const r = await a.p.evaluate(() => { const t = ScrollTrigger.getAll().find(s => s.pin && s.pin.closest('#chain')); return [t.start, t.end]; });
      a.r = r; await a.scrollTo(r[0] - 200); await a.adv(20);
    },
    step: async (a, f) => glide(a, f, 0, 239, a.r[0] - 200, a.r[1] - 40) },

  // projects deck
  projects: { vp: D, frames: 180, setup: async a => {
      await a.adv(WARM);
      const y = await a.top('#projects'); await a.scrollTo(y - 40); await a.adv(60);
    },
    step: async (a, f) => { if (f === 20 || f === 100) await click(a, '#pjNext'); } },

  // real Earth: turn to regions
  presence: { vp: D, frames: 225, setup: async a => {
      await a.adv(WARM);
      const y = await a.top('#presence'); await a.scrollTo(y - 900); await a.adv(30);
      await a.scrollTo(y - 30); await a.adv(90);
      await a.p.waitForTimeout(1500); await a.adv(30); // textures
    },
    step: async (a, f) => {
      if (f === 20) await click(a, '.region:nth-child(2)');
      if (f === 120) await click(a, '.region:nth-child(3)');
    } },

  // innovation: holo globe and tech switcher
  innovation: { vp: D, frames: 195, setup: async a => {
      await a.adv(WARM);
      const y = await a.top('#innovation'); await a.scrollTo(y - 900); await a.adv(30);
      await a.scrollTo(y - 30); await a.adv(90);
    },
    step: async (a, f) => {
      if (f === 25) await click(a, '.tech__b:nth-child(2)');
      if (f === 110) await click(a, '.tech__b:nth-child(3)');
    } },

  // roadmap: rings fill, timeline scrubs
  roadmap: { vp: D, frames: 210, setup: async a => {
      await a.adv(WARM);
      a.y = await a.top('#sustainability'); await a.scrollTo(a.y - 900); await a.adv(10);
    },
    step: async (a, f) => glide(a, f, 0, 209, a.y - 900, a.y + 620) },

  // footer: wordmark fills with flame
  footer: { vp: D, frames: 150, setup: async a => {
      await a.adv(WARM);
      a.h = await a.p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      await a.scrollTo(a.h - 1300); await a.adv(20);
    },
    step: async (a, f) => glide(a, f, 0, 130, a.h - 1300, a.h) },

  // phone: loader, capsule bar opens, hero
  m_intro: { vp: M, dpr: 2, mobile: true, frames: 195, setup: async a => { await a.adv(12); } },

  // phone: service cards stack
  m_cards: { vp: M, dpr: 2, mobile: true, frames: 270, setup: async a => {
      await a.adv(WARM);
      a.y = await a.top('#svcCards'); await a.scrollTo(a.y - 700); await a.adv(20);
    },
    step: async (a, f) => glide(a, f, 0, 269, a.y - 700, a.y + 1500) },

  // phone: menu opens from the burger
  m_menu: { vp: M, dpr: 2, mobile: true, frames: 105, setup: async a => {
      await a.adv(WARM);
      const y = await a.top('#about'); await a.scrollTo(y + 200); await a.adv(60);
    },
    step: async (a, f) => { if (f === 12) await click(a, '#burger'); } },
};
