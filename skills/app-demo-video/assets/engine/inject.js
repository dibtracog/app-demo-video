// Runs first inside every app iframe: own clock, own timers, own storage. App code itself is untouched.
(() => {
  const cfg = parent.STAGE && parent.STAGE.frames[window.name]; if (!cfg) return;
  const RealDate = Date, base = new RealDate(cfg.now).getTime();
  const v = window.__v = { t: 0, timers: new Map(), id: 1e6, raf: new Map(), base };
  const now = () => base + v.t * 1000;
  class VDate extends RealDate { constructor(...a) { a.length ? super(...a) : super(now()); } static now() { return now(); } }
  window.Date = VDate;
  // Short timers stay real so the app can settle inside one frame; longer ones follow the video clock.
  const st = window.setTimeout.bind(window), ct = window.clearTimeout.bind(window), si = window.setInterval.bind(window), ci = window.clearInterval.bind(window);
  window.setTimeout = (fn, ms = 0, ...a) => { if (!(ms > 60) || typeof fn !== 'function') return st(fn, ms, ...a); const id = v.id++; v.timers.set(id, { at: v.t + ms / 1000, fn: () => fn(...a) }); return id; };
  window.clearTimeout = id => { if (!v.timers.delete(id)) ct(id); };
  window.setInterval = (fn, ms = 0, ...a) => { if (!(ms > 60) || typeof fn !== 'function') return si(fn, ms, ...a); const id = v.id++; v.timers.set(id, { at: v.t + ms / 1000, every: ms / 1000, fn: () => fn(...a) }); return id; };
  window.clearInterval = id => { if (!v.timers.delete(id)) ci(id); };
  // Apps that animate with requestAnimationFrame (springs, canvas) follow the video clock too when config.json has "raf": true.
  if (parent.CFG?.raf) { window.requestAnimationFrame = fn => { const id = v.id++; v.raf.set(id, fn); return id; }; window.cancelAnimationFrame = id => { v.raf.delete(id); }; }
  // Pointers we dispatch ourselves cannot be captured; the browser throws, and the app's drag would stop there.
  for (const k of ['setPointerCapture', 'releasePointerCapture']) { const real = Element.prototype[k]; Element.prototype[k] = function (id) { try { real.call(this, id); } catch {} }; }
  let last = -1;
  v.tick = t => { v.t = t; if (v.raf.size && t > last + 1e-6) { last = t; const run = [...v.raf.values()]; v.raf.clear(); for (const fn of run) fn(t * 1000); } for (const [id, x] of [...v.timers]) if (x.at <= t) { if (x.every) x.at = t + x.every; else v.timers.delete(id); x.fn(); } };
  const mem = cfg.mem ??= new Map(Object.entries(cfg.storage ?? {}));
  const ls = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, x) => { mem.set(k, String(x)); cfg.onset?.(k, String(x)); }, removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }, clear: () => mem.clear() };
  Object.defineProperty(window, 'localStorage', { value: ls });
  // All frames share one origin, so give each frame (or group) its own IndexedDB databases.
  const pre = `${cfg.space}::`, IP = IDBFactory.prototype, io = IP.open, id = IP.deleteDatabase; IP.open = function (n, ...a) { return io.call(this, n.startsWith(pre) ? n : pre + n, ...a); }; IP.deleteDatabase = function (n) { return id.call(this, n.startsWith(pre) ? n : pre + n); };
  if (IP.databases) { const dbs = IP.databases; IP.databases = async function () { return (await dbs.call(this)).filter(x => x.name.startsWith(pre)).map(x => ({ ...x, name: x.name.slice(pre.length) })); }; }
  const BC = window.BroadcastChannel; if (BC) window.BroadcastChannel = class extends BC { constructor(n) { super(pre + n); } };
  const set = (o, k, value) => { try { Object.defineProperty(o, k, { value, configurable: true }); } catch {} };
  set(navigator, 'clipboard', { readText: async () => cfg.clip ?? '', writeText: async x => { cfg.clip = x; } }); set(navigator, 'vibrate', () => true); set(navigator, 'canShare', undefined);
  try { delete Navigator.prototype.serviceWorker; } catch {}
  // Every CSS transition / animation follows the video clock.
  const seen = new WeakMap();
  // Chrome culls position:fixed/sticky bars that were off screen when last painted, and a moving parent does not wake them:
  // a phone that slides in would have no tab bar until the first tap. Touching their (transparent) outline each frame redraws them.
  let bars = [], scan = -1, odd = 0;
  const wake = () => { if (Math.abs(v.t - scan) > .25) { scan = v.t; bars = [...document.querySelectorAll('body *')].filter(e => /fixed|sticky/.test(getComputedStyle(e).position)); } odd ^= 1; for (const e of bars) e.style.outline = `${odd}px solid transparent`; };
  v.sync = () => { wake(); for (const a of document.getAnimations()) {
    if (!seen.has(a)) { seen.set(a, v.t); a.pause(); }
    const el = (v.t - seen.get(a)) * 1000, end = a.effect.getComputedTiming().endTime;
    if (el >= end) { try { a.finish(); } catch {} } else a.currentTime = el;
  } };
  const css = document.createElement('style'); css.textContent = '::-webkit-scrollbar{display:none}html{scrollbar-width:none;scroll-behavior:auto!important}*{caret-color:transparent}:focus-visible{outline:none!important}' + (cfg.css ?? '');
  (document.head || document.documentElement).appendChild(css);
})();
