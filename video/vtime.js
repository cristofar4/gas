/* Virtual time for frame-exact capture. Injected before any page script runs:
   performance.now, Date.now, requestAnimationFrame, timers and CSS/WAAPI animations all follow a
   clock that only moves when the recorder calls __vt.advance(ms). */
(() => {
  const dateBase = Date.now();
  let now = 0, raf = new Map(), rafId = 0, tid = 0;
  const timers = new Map();
  performance.now = () => now;
  Date.now = () => dateBase + now;
  window.requestAnimationFrame = cb => { const id = ++rafId; raf.set(id, cb); return id; };
  window.cancelAnimationFrame = id => { raf.delete(id); };
  const mk = (cb, ms, args, rep) => { const id = ++tid; const d = Math.max(0, +ms || 0); timers.set(id, { at: now + d, cb, args, rep: rep ? Math.max(1, d) : 0 }); return id; };
  window.setTimeout = (cb, ms, ...args) => mk(cb, ms, args, false);
  window.setInterval = (cb, ms, ...args) => mk(cb, ms, args, true);
  window.clearTimeout = window.clearInterval = id => { timers.delete(id); };
  const run = upTo => {
    for (let guard = 0; guard < 5000; guard++) {
      let pick = null;
      for (const [id, t] of timers) if (t.at <= upTo && (!pick || t.at < pick[1].at)) pick = [id, t];
      if (!pick) return;
      const [id, t] = pick;
      now = Math.max(now, t.at);
      if (t.rep) t.at += t.rep; else timers.delete(id);
      try { typeof t.cb === 'function' ? t.cb(...t.args) : (0, eval)(t.cb); } catch (e) { console.error(e); }
    }
  };
  const starts = new WeakMap();
  window.__vt = {
    get now() { return now; },
    advance(ms) {
      const target = now + ms;
      run(target);
      now = target;
      for (const a of document.getAnimations()) {
        let s = starts.get(a);
        if (s === undefined) { s = now - (a.currentTime || 0); starts.set(a, s); }
        try { a.pause(); a.currentTime = now - s; } catch (e) { /* finished or idle */ }
      }
      const q = raf; raf = new Map();
      for (const cb of q.values()) { try { cb(now); } catch (e) { console.error(e); } }
    },
  };
})();
