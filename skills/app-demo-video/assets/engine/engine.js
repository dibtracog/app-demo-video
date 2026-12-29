'use strict';
// Deterministic video stage: every pixel is a function of t. See references/engine.md for the API.
const $ = (h, p = document.body) => { const d = document.createElement('div'); d.innerHTML = h.trim(); const e = d.firstChild; p.append(e); return e; };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const E = { lin: x => x, out: x => 1 - (1 - x) ** 3, out5: x => 1 - (1 - x) ** 5, in: x => x ** 3, io: x => x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2,
  io5: x => x < .5 ? 16 * x ** 5 : 1 - (-2 * x + 2) ** 5 / 2, back: x => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2, spring: x => x >= 1 ? 1 : 1 - Math.exp(-6.2 * x) * Math.cos(8.2 * x) };
const P = (t, a, d, e = 'out') => E[e](clamp((t - a) / d));                                   // progress 0..1 from time a, over d seconds
const K = (t, v, ...ks) => { for (const [a, d, b, e] of ks) v = lerp(v, b, P(t, a, d, e ?? 'io')); return v; }; // keyframes: K(t, v0, [time, dur, v1, ease], ...)
const bump = (t, a, d = .45) => Math.sin(Math.PI * clamp((t - a) / d));                        // 0 -> 1 -> 0
const TF = (el, x, y, s = 1, r = 0, extra = '') => { el.style.transform = `translate(${x}px,${y}px) ${extra} rotate(${r}deg) scale(${s})`; };
const AT = (el, cx, cy, s = 1, r = 0, extra = '') => TF(el, cx - el.offsetWidth / 2, cy - el.offsetHeight / 2, s, r, extra); // place by CENTRE
const op = (el, o) => { el.style.opacity = o; el.style.visibility = o <= .001 ? 'hidden' : 'inherit'; };

/* ---------- app frames ---------- */
const [RA, RB] = (new URLSearchParams(location.search).get('r') ?? '0,999').split(',').map(Number); const inR = s => s.from <= RB && s.to > RA;
const STAGE = window.STAGE = { frames: {} }, FR = {}, groups = {}, SC = [], ACTS = [], CUES = window.CUES = []; let T = 0;
const cue = (t, k, x) => CUES.push([+t.toFixed(3), k, x ?? null]);
const at = (t, run) => { if (inR(SC.at(-1))) ACTS.push({ t, run }); };                          // run once when the clock reaches t (may be async)
// o: { url, phase, tweak, storage, now:'HH:MM', w, h, group, css }. Frames in one group share storage and update each other.
function frame(name, o, parent) {
  const sc = SC.at(-1), { url = '/', phase = 0, tweak, storage, now = '09:41', w = 412, h = 856, group, css } = o; if (FR[name]) throw new Error('duplicate frame name ' + name);
  const g = group ? (groups[group] ??= { mem: null, names: [], lag: {} }) : null;
  const mem = g?.mem ?? new Map(Object.entries(storage ?? SEED.storage(phase, tweak))); if (g) { g.mem = mem; g.names.push(name); if (o.lag) g.lag[name] = o.lag; }
  STAGE.frames[name] = { now: `${o.today ?? CFG.today}T${now}:00`, mem, css, space: group ?? name, onset: g ? (k, x) => g.names.forEach(n => n !== name && FR[n]?.on && FR[n].inbox.push({ k, x, at: T + (g.lag[n] ?? 0) })) : null };
  const f = document.createElement('iframe'); f.name = name; f.width = w; f.height = h; const on = inR(sc); if (on) f.src = url; parent.append(f);
  const fr = FR[name] = { on, url, name, f, w, h, from: sc.from - .5, to: sc.to, inbox: [], ready: o.ready, idb: o.idb ?? SEED.idb?.(phase), win: () => f.contentWindow, doc: () => f.contentDocument, q: s => f.contentDocument.querySelector(s), all: s => [...f.contentDocument.querySelectorAll(s)] };
  return fr;
}
const byText = (fr, sel, re) => fr.all(sel).find(e => re.test(e.textContent.trim()) || re.test(e.getAttribute('aria-label') ?? ''));
const rect = el => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, l: r.x, t: r.y, w: r.width, h: r.height }; };
// A real click on anything: HTML, or drawn SVG controls (which have no .click() and often listen for pointers)
const poke = (fr, el, type, x, y, o = {}) => { const W = fr.win(), C = type.startsWith('pointer') ? W.PointerEvent : W.MouseEvent; el.dispatchEvent(new C(type, { bubbles: true, cancelable: true, composed: true, view: W, clientX: x, clientY: y, button: type === 'pointermove' ? -1 : 0, buttons: /up|click/.test(type) ? 0 : 1, pointerId: 1, pointerType: 'mouse', isPrimary: true, ...o })); };
const hitIt = (fr, el) => { if (el.click) return el.click(); const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; for (const k of ['pointerdown', 'pointerup', 'click']) if (el.isConnected) poke(fr, el, k, x, y); };
const nap = ms => new Promise(r => setTimeout(r, ms));
const until = async (fn, ms = 8000, what = fn) => { const t0 = performance.now(); for (;;) { let v; try { v = fn(); } catch {} if (v) return v; if (performance.now() - t0 > ms) throw new Error(`t=${T.toFixed(2)} timeout waiting for: ${what}`); await nap(15); } };
const setT = (fr, y) => fr.win()?.scrollTo(0, y);
const setInput = (fr, el, v) => { const W = fr.win(), proto = el.tagName === 'TEXTAREA' ? W.HTMLTextAreaElement : W.HTMLInputElement; Object.getOwnPropertyDescriptor(proto.prototype, 'value').set.call(el, v); el.dispatchEvent(new W.Event('input', { bubbles: true })); };
const press = (fr, key, o = {}) => { const W = fr.win(); (W.document.activeElement ?? W.document.body).dispatchEvent(new W.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...o })); };

/* ---------- things on stage. All are placed by their centre with .at(cx, cy, scale, rotation, extra) ---------- */
const ICONS = `<span style="display:flex;gap:7px;align-items:center"><svg viewBox="0 0 18 14" fill="currentColor"><path d="M9 13.4.6 3.6C3 1.7 5.9.6 9 .6s6 1.100 8.400 3z"/></svg><svg viewBox="0 0 14 14" fill="currentColor"><path d="M13 .8V13.400H.6z"/></svg><svg viewBox="0 0 11 16" fill="currentColor" style="height:15px"><path d="M3.500 0h4v1.600H10a1 1 0 0 1 1 1V15a1 1 0 0 1-1 1H1a1 1 0 0 1-1-1V2.600a1 1 0 0 1 1-1h2.500z"/></svg></span>`;
const own = o => (SC.at(-1).items.push(o), o);
function phone(name, o = {}, parent = SC.at(-1).el) {                                          // 436 x 918
  const el = $(`<div class="phone"><div class="screen"><div class="status"><span>${o.now ?? '09:41'}</span>${ICONS}</div><div class="cam"></div><div class="nav"></div></div></div>`, parent), scr = el.firstChild;
  const p = own({ el, scr, fr: frame(name, o, scr), oy: 38 }); finger(p, scr); p.at = (...a) => AT(el, ...a); return p; }
// A single card lifted out of a tall app page. sel: css selector or fr => element. maxH crops it.
function clip(name, sel, o = {}, parent = SC.at(-1).el) {
  const el = $(`<div class="clip"><div class="in"></div></div>`, parent), fr = frame(name, { h: 2700, ...o }, el.firstChild), c = own({ el, fr, sel, oy: 0, w: 0, h: 0 }); finger(c, el);
  // scrollIntoView inside the app also scrolls our clipping boxes: always put them back
  c.fit = () => { for (const n of [el, el.firstChild]) n.scrollTop = n.scrollLeft = 0; const e = typeof sel === 'function' ? sel(fr) : fr.q(sel); if (!e) throw new Error(`t=${T.toFixed(2)} clip ${name}: nothing matches ${sel}`); const r = rect(e); c.w = r.w; c.h = Math.min(r.h, o.maxH ?? 1e9); c.l = r.l; c.t = r.t; el.style.width = c.w + 'px'; el.style.height = c.h + 'px'; fr.f.style.left = -r.l + 'px'; fr.f.style.top = -r.t + 'px'; const br = getComputedStyle(e).borderRadius; if (br !== '0px') el.style.borderRadius = br; };
  c.at = (cx, cy, s = 1, r = 0, x = '') => TF(el, cx - c.w / 2, cy - c.h / 2, s, r, x); return c; }
function browser(name, o = {}, parent = SC.at(-1).el) {                                        // desktop window; o.w/o.h = page size
  const w = o.w ?? 1180, h = o.h ?? 760, el = $(`<div class="win" style="width:${w}px"><div class="bar"><i></i><i></i><i></i><b>${CFG.urlLabel}</b><i style="opacity:0"></i><i style="opacity:0"></i><i style="opacity:0"></i></div><div class="body" style="height:${h}px"></div></div>`, parent), b = el.lastChild;
  const c = own({ el, fr: frame(name, { ...o, w, h }, b), oy: 0, mouse: [], home: [w * .7, h * .75] }); c.rip = $(`<div class="rip"></div>`, b);
  c.cur = $(`<svg class="cur" viewBox="0 0 24 28"><path d="M3 2v20l5.200-4.700 3.400 7.700 3.700-1.600-3.400-7.500H19z" fill="#fff" stroke="#111" stroke-width="1.600" stroke-linejoin="round"/></svg>`, b); c.at = (...a) => AT(el, ...a); return c; }

// The page alone, no window or device around it: for apps with a plain background that can melt into the scene. dark: true = a white cursor
function bare(name, o = {}, parent = SC.at(-1).el) { const w = o.w ?? 1440, h = o.h ?? 810, el = $(`<div class="abs bare" style="width:${w}px;height:${h}px"></div>`, parent), c = own({ el, fr: frame(name, { ...o, w, h }, el), oy: 0, mouse: [], home: o.home ?? [w * .62, h * .92] }); c.rip = $(`<div class="rip"></div>`, el);
  c.cur = $(`<svg class="cur" viewBox="0 0 24 28" style="width:${o.cur ?? 34}px"><path d="M3 2v20l5.200-4.700 3.400 7.700 3.700-1.600-3.400-7.500H19z" fill="${o.dark ? '#fff' : '#111'}" stroke="${o.dark ? '#111' : '#fff'}" stroke-width="1.600" stroke-linejoin="round"/></svg>`, el); c.at = (...a) => AT(el, ...a); return c; }

/* ---------- pointers ---------- */
function finger(o, parent) { o.dot = $(`<div class="dot"></div>`, parent); o.rip = $(`<div class="rip"></div>`, parent); o.taps = []; }
const spot = (o, el) => { const r = rect(el); return { x: r.x - (o.l ?? 0), y: r.y - (o.t ?? 0) + (o.oy ?? 0) }; };
const reachable = (o, t, e) => { const r = rect(e), h = o.fr.doc().elementFromPoint(r.x, r.y); if (!h || !(e.contains(h) || h.contains(e))) console.error(`TAP t=${t} ${o.fr.name}: target is ${h ? 'covered by ' + h.tagName.toLowerCase() + ' ' + JSON.stringify(h.textContent.trim().slice(0, 24)) : 'off screen'}; scroll it into view first`); };
// Tap a real element at time t. opts: { after: async fr => {} , cue: 'tap', leaves: true when the tap changes screen (the mark clears fast), press: false = show only }
function tap(o, t, find, opts = {}) { const f = typeof find === 'string' ? fr => fr.q(find) : find, k = { t, p: null, leaves: opts.leaves }; o.taps.push(k); if (opts.cue !== null) cue(t, opts.cue ?? 'tap');
  at(t - .42, async () => { k.p = spot(o, await until(() => f(o.fr), 8000, o.fr.name + ': ' + find)); });
  at(t, async () => { const e = await until(() => f(o.fr), 8000, o.fr.name + ': ' + find); k.p = spot(o, e); reachable(o, t, e); if (opts.press !== false) hitIt(o.fr, e); await nap(30); await opts.after?.(o.fr); }); }
function click(o, t, find, opts = {}) { const f = typeof find === 'string' ? fr => fr.q(find) : find, k = { t, p: null }; o.mouse.push(k); if (opts.cue !== null) cue(t, opts.cue ?? 'click');
  at(t - .5, async () => { const r = rect(await until(() => f(o.fr), 8000, o.fr.name + ': ' + find)); k.p = { x: r.x, y: r.y }; }); at(t, async () => { const e = await until(() => f(o.fr), 8000, o.fr.name + ': ' + find); reachable(o, t, e); if (opts.press !== false) hitIt(o.fr, e); await nap(40); await opts.after?.(o.fr); }); }
// Drag a real element from t to t + dur. path: (u, start) => [x, y] in page pixels, u = 0..1; start = { x, y } where it was picked up (opts.grab: fr => [x, y], else its centre).
function drag(o, t, dur, find, path, opts = {}) { const f = typeof find === 'string' ? fr => fr.q(find) : find, k = { t, t2: t + dur, p: null }; o.mouse.push(k); if (opts.cue !== null) cue(t, opts.cue ?? 'click'); let el, s; const n = Math.round(dur * 60), pos = u => path(E[opts.ease ?? 'io'](u), s);
  at(t - .5, async () => { const e = await until(() => f(o.fr), 8000, 'drag ' + find), g = opts.grab?.(o.fr), r = rect(e); k.p = g ? { x: g[0], y: g[1] } : { x: r.x, y: r.y }; });
  at(t, async () => { el = await until(() => f(o.fr), 8000, 'drag ' + find); const g = opts.grab?.(o.fr), r = rect(el); s = g ? { x: g[0], y: g[1] } : { x: r.x, y: r.y }; k.p = s; k.pos = v => pos(clamp((v - t) / dur)); poke(o.fr, el, 'pointerdown', s.x, s.y); });
  for (let i = 1; i <= n; i++) at(t + i / 60, () => { const [x, y] = pos(i / n); poke(o.fr, el, 'pointermove', x, y); });
  at(t + dur + .02, async () => { const [x, y] = pos(1); poke(o.fr, el, 'pointerup', x, y); await opts.after?.(o.fr); }); }
function type(o, t, find, text, cps = 26) { const f = typeof find === 'string' ? fr => fr.q(find) : find; for (let i = 1; i <= text.length; i++) { at(t + i / cps, async () => setInput(o.fr, await until(() => f(o.fr), 8000, o.fr.name + ': ' + find), text.slice(0, i))); if (i % 2) cue(t + i / cps, 'key'); } }
function drawTaps(o, t) { let v = 0, pr = 1, rr = 0, ro = 0, x = 0, y = 0;
  for (const k of o.taps) if (k.p && t > k.t - .42 && t < k.t + .5) { const a = P(t, k.t - .42, .34), z = k.leaves ? 1 - P(t, k.t + .02, .1) : 1 - P(t, k.t + .12, .2); if (a * z >= v) { v = a * z; x = k.p.x + 46 * (1 - a); y = k.p.y + 66 * (1 - a); } pr = 1 - .26 * P(t, k.t - .09, .09) + .26 * P(t, k.t + .02, .16); if (t >= k.t) { rr = P(t, k.t, .45); ro = 1 - P(t, k.t, k.leaves ? .14 : .45); o.rx = k.p.x; o.ry = k.p.y; } }
  op(o.dot, v); TF(o.dot, x, y, pr); op(o.rip, ro * .9); TF(o.rip, o.rx ?? 0, o.ry ?? 0, 1 + rr * 1.5); }
function drawMouse(o, t) { const ps = o.mouse.filter(p => p.p); if (!ps.length) { op(o.cur, 0); op(o.rip, 0); return; } let [x, y] = o.home; for (const p of ps) { const u = P(t, p.t - .5, .44, 'io'); x = lerp(x, p.p.x, u); y = lerp(y, p.p.y, u); if (p.pos && t >= p.t) [x, y] = p.pos(t); }
  op(o.cur, P(t, ps[0].t - .55, .2) * (1 - P(t, o.hide ?? 1e9, .25))); TF(o.cur, x - 3, y - 2, 1 - .14 * Math.max(0, ...ps.map(p => bump(t, p.t - .06, .18)))); const l = ps.filter(p => t >= p.t).pop(); if (l) { const r = P(t, l.t, .45); op(o.rip, (1 - r) * .8); TF(o.rip, l.p.x, l.p.y, .5 + r); } else op(o.rip, 0); }

/* ---------- words ---------- */
// lines: array of lines; '_' joins words that should move together. x = 'center' centres the block.
function head(lines, x, y, size, color) { const el = $(`<div class="h" style="top:${y}px;font-size:${size}px;${color ? `color:${color}` : ''}">${lines.map(l => `<span class="ln">${l.split(' ').map(w => `<span class="w">${w.replace(/_/g, ' ')}</span>`).join('')}</span>`).join('')}</div>`, SC.at(-1).el); el.ws = [...el.querySelectorAll('.w')]; el.below = y + size * (lines.length + .34); el.mid = x === 'center'; if (!el.mid) el.style.left = x + 'px'; else el.style.textAlign = 'center'; el.size = size; return el; }
function showHead(el, t, a, b = 1e9, exit = .3) { if (el.mid) el.style.left = 960 - (el.offsetWidth - el.size * .16) / 2 + 'px'; op(el, t >= a && t < b + exit + el.ws.length * .02 ? 1 : 0); el.ws.forEach((w, i) => { const u = P(t, a + i * .055, .62, 'out5'), z = P(t, b + i * .02, exit, 'in'); w.style.transform = `translateY(${(1 - u) * 118 - z * 118}%) rotate(${(1 - u) * 5}deg)`; }); }
function sub(html, x, y, w = 700, color) { const mid = x === 'center'; return $(`<div class="sub" style="left:${mid ? 960 - w / 2 : x}px;top:${y}px;width:${w}px;${mid ? 'text-align:center;' : ''}${color ? `color:${color}` : ''}"><div>${html}</div></div>`, SC.at(-1).el); }
function showSub(el, t, a, b = 1e9) { const u = P(t, a, .6), z = P(t, b, .25, 'in'), c = el.firstChild; op(el, u * (1 - z) > .001 ? .78 : 0); c.style.opacity = u * (1 - z); el.style.transform = `translateY(${(1 - u) * 26 - z * 14}px)`; }
const keycap = k => $(`<div class="key">${k}</div>`, SC.at(-1).el), pill = (html, css = '') => $(`<div class="pill" style="${css}">${html}</div>`, SC.at(-1).el);

// Footage from a finished film: a folder of numbered jpgs (0001.jpg ...), drawn on a canvas. Set .n in draw(t) to choose the frame.
const REELS = []; function reel(dir, count, w, h, parent = SC.at(-1).el, css = '') { const el = $(`<canvas class="abs" width="${w}" height="${h}" style="width:${w}px;height:${h}px;transform-origin:50% 50%;${css}"></canvas>`, parent), sc = SC.at(-1), c = el.getContext('2d'); let shown = -1; const r = { el, n: 0, at: (...a) => AT(el, ...a),
  paint: async () => { const n = clamp(Math.floor(r.n), 0, count - 1); if (n === shown || el.style.visibility === 'hidden' || T < sc.from || T >= sc.to) return; const i = new Image(); i.src = `${dir}/${String(n + 1).padStart(4, '0')}.jpg`; await i.decode(); c.drawImage(i, 0, 0, w, h); shown = n; } }; REELS.push(r); return r; }

/* ---------- scenes ---------- */
// opts.wipe: { type: 'ring' | 'panel' | 'fade' | (sceneEl, u) => {}, x, y, color }. The outgoing scene lingers .8 s underneath.
const WD = .8, wipeEl = $(`<svg style="position:absolute;inset:0;width:1920px;height:1080px;z-index:99;overflow:visible"><circle fill="none"/><rect y="-20" width="0" height="1120"/></svg>`);
function scene(from, to, bg, opts, build) { const el = $(`<div class="scene" style="background:${bg};z-index:${SC.length}"></div>`), s = { from, to: to + .8, end: to, el, wipe: opts.wipe, items: [], draw: () => {} }; SC.push(s); if (opts.wipe) cue(from, 'whoosh'); s.draw = build(s) ?? s.draw; return s; }
function drawWipe(s, t) { const w = s.wipe; if (!w) return false; const u = E.io(clamp((t - s.from) / WD)), c = w.color ?? CFG.theme.ink, [ci, re] = wipeEl.children; ci.setAttribute('stroke-width', 0); re.setAttribute('width', 0);
  if (typeof w.type === 'function') { w.type(s.el, u); return u < 1; }
  if (w.type === 'fade') { s.el.style.opacity = u; return false; }
  if (w.type === 'panel') { s.el.style.clipPath = u < 1 ? `inset(0 0 0 ${(1 - u) * 100}%)` : 'none'; const b = 150 * Math.sin(Math.PI * u); re.setAttribute('x', (1 - u) * 1920 - b); re.setAttribute('width', b); re.setAttribute('fill', c); return u < 1; }
  const { x = 960, y = 540 } = w, R = Math.hypot(Math.max(x, 1920 - x), Math.max(y, 1080 - y)) + 40, r = lerp(0, R, u); s.el.style.clipPath = u < 1 ? `circle(${r}px at ${x}px ${y}px)` : 'none'; const b = 90 * Math.sin(Math.PI * u); for (const [k, v] of Object.entries({ cx: x, cy: y, r: r + b * .5, 'stroke-width': b, stroke: c })) ci.setAttribute(k, v); return u < 1; }

/* ---------- clock ---------- */
let order = [], ai = 0; const live = (f, t) => t >= f.from && t <= f.to;
function finishStage() { order = Object.values(FR).filter(f => f.on); ACTS.sort((a, b) => a.t - b.t); window.START = Math.min(CFG.duration, ...SC.filter(inR).map(s => s.from)); window.SCENES = SC.map(s => [s.from, s.end]); window.stageBuilt = true; }
window.ready = async () => {
  // The font stylesheet must be in before fonts.load, or it finds nothing and early scenes render in Arial.
  const fl = document.querySelector('link[href*="fonts.googleapis"]'); if (fl) await until(() => fl.sheet, 15000, 'the Google Fonts stylesheet');
  await document.fonts.ready; const th = CFG.theme; for (const f of [`${th.headWeight} 100px ${th.head}`, `500 20px ${th.body}`, `650 20px ${th.body}`, `500 20px ${th.mono}`]) await document.fonts.load(f).catch(() => {});
  await Promise.all([...document.images].map(i => i.complete || new Promise(r => { i.onload = i.onerror = r; })));
  const settle = f => until(() => f.doc().readyState === 'complete' && f.q(f.ready ?? CFG.ready) && !(CFG.loading && f.q(CFG.loading)), 40000).catch(e => { throw new Error(`frame "${f.name}" never became ready (${f.f.src}): ${e.message}`); });
  for (const f of order) { await settle(f); if (f.idb) { await fillIDB(f); f.win().__old = true; const go = new URL(f.url, location.origin).href; f.win().location.href === go ? f.win().location.reload() : f.win().location.replace(go); await until(() => !f.win().__old, 20000, f.name + ' to reload'); await settle(f); } await f.doc().fonts.ready; f.doc().getAnimations().forEach(a => { try { a.finish(); } catch {} }); } await nap(400); };
// Puts sample rows into the databases the app has just created: { dbName: { storeName: [rows], or [[key, row], ...] for stores without a keyPath } }
async function fillIDB(f) { const I = f.win().indexedDB; for (const [name, stores] of Object.entries(f.idb)) { for (let i = 0; !(await I.databases()).some(x => x.name === name); i++) { if (i > 300) throw new Error(`the app in frame "${f.name}" never created IndexedDB "${name}"`); await nap(25); }
  await new Promise((ok, no) => { const r = I.open(name); r.onerror = () => no(r.error); r.onsuccess = () => { const db = r.result, have = Object.keys(stores).filter(s => db.objectStoreNames.contains(s)), lost = Object.keys(stores).filter(s => !have.includes(s)); if (lost.length) { db.close(); return no(new Error(`IndexedDB ${name} has no store ${lost}; it has ${[...db.objectStoreNames]}`)); }
  const tx = db.transaction(have, 'readwrite'); for (const s of have) { const st = tx.objectStore(s); st.clear(); for (const row of stores[s]) Array.isArray(row) ? st.put(row[1], row[0]) : st.put(row); } tx.oncomplete = () => { db.close(); ok(); }; tx.onerror = () => { db.close(); no(tx.error); }; }; }); } }
const tick = t => { T = t; for (const f of order) { if (!live(f, t)) continue; const v = f.win().__v; if (!v) continue; for (let i = 0; i < f.inbox.length;) { const m = f.inbox[i]; if (m.at <= t) { f.inbox.splice(i, 1); f.win().dispatchEvent(new (f.win().StorageEvent)('storage', { key: m.k, newValue: m.x })); } else i++; } v.tick(t); } };
const step = async t => {
  while (ai < ACTS.length && ACTS[ai].t <= t + 1e-6) { const a = ACTS[ai++]; tick(a.t); await a.run(); }
  tick(t); if (!CFG.raf) return; for (let i = 0; i < 2; i++) await new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); }); };
window.renderFrame = async t => {
  // Springs need small steps even when a still jumps ahead
  if (CFG.raf) while (T + 1 / 30 < t && t - T < 900) await step(Math.max(T + 1 / 60, window.START ?? 0));
  await step(t); await 0; let on = false;
  for (const s of SC) { const vis = t >= s.from && t < s.to && inR(s); s.el.style.visibility = vis ? 'visible' : 'hidden'; if (!vis) continue;
    for (const f of s.items) f.fit?.(); s.draw(t); for (const f of s.items) { if (f.taps) drawTaps(f, t); if (f.mouse) drawMouse(f, t); } if (t < s.from + WD + .1) on = drawWipe(s, t) || on; }
  await Promise.all(REELS.map(r => r.paint())); wipeEl.style.visibility = on ? 'visible' : 'hidden'; for (const f of order) if (live(f, t)) f.win().__v?.sync();
};

// What can be tapped, typed into or lifted out right now, per frame (render.mjs probe).
window.probe = () => order.filter(f => live(f, T)).map(f => { const W = f.win(), vis = e => { const r = e.getBoundingClientRect(), c = W.getComputedStyle(e); return r.width > 4 && r.height > 4 && r.bottom > 0 && c.visibility !== 'hidden' && +c.opacity > .05; }, line = e => { const r = e.getBoundingClientRect(), t = e.textContent.trim().replace(/\s+/g, ' ').slice(0, 46), a = ['aria-label', 'placeholder', 'data-testid', 'id', 'type'].map(k => e.getAttribute(k) ? `[${k}="${e.getAttribute(k).slice(0, 60)}"]` : '').join(''); return `${e.tagName.toLowerCase()}${a} ${t ? JSON.stringify(t) : ''} @${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)}`; };
  return { frame: f.name, url: W.location.pathname, controls: f.all('button,a[href],input,textarea,select,[role=button],[contenteditable=true]').filter(vis).slice(0, 60).map(line), blocks: f.all('section,article,[aria-label]:not(button):not(a):not(input):not(svg),[class*=card]').filter(vis).filter(e => e.getBoundingClientRect().width > 180).slice(0, 25).map(line) }; });

/* ---------- lint: finds the mistakes that are easy to miss in stills ---------- */
window.lint = t => { const out = [], box = e => e.getBoundingClientRect(), hit = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)), seen = e => { let o = 1; for (let n = e; n && n !== document.body; n = n.parentElement) { const c = getComputedStyle(n); if (c.visibility === 'hidden') return 0; o *= +c.opacity; } return o; };
  const cur = SC.filter(s => t >= s.from + WD * .7 && t < s.end && inR(s)).pop(); if (!cur) return out;
  const words = []; for (const h of cur.el.querySelectorAll('.h')) { if (h.dataset.lint === 'off' || seen(h) < .25) continue; for (const w of h.querySelectorAll('.w')) { const m = box(w.parentElement), r = box(w), c = { left: Math.max(r.left, m.left), right: Math.min(r.right, m.right), top: Math.max(r.top, m.top), bottom: Math.min(r.bottom, m.bottom) }; if (c.bottom - c.top > r.height * .22) words.push({ h, c, s: w.textContent }); } }
  for (const d of cur.el.querySelectorAll('.sub')) if (seen(d.firstChild) > .25) { const g = document.createRange(); g.selectNodeContents(d); words.push({ h: d, c: g.getBoundingClientRect(), s: d.textContent.slice(0, 24) }); }
  const solids = [...cur.el.querySelectorAll('.phone,.clip,.win,.bare,[data-solid]')].filter(e => !e.dataset.over && seen(e) > .2 && !(e.matches('.bare') && box(e).width > 1500));
  words.forEach((a, i) => { const area = (a.c.right - a.c.left) * (a.c.bottom - a.c.top); if (a.c.left < 0 || a.c.right > 1920 || a.c.top < 0 || a.c.bottom > 1080) out.push(`text off screen: "${a.s}"`); for (const s of solids) if (hit(a.c, box(s)) > area * .12) out.push(`text "${a.s}" collides with ${s.className} ${s.querySelector('iframe')?.name ?? ''}`); for (const b of words.slice(i + 1)) if (b.h !== a.h && hit(a.c, b.c) > area * .12) out.push(`text "${a.s}" overlaps "${b.s}"`); });
  for (const f of cur.items) if (f.fit && seen(f.el) > .5) { const r = box(f.el); if (r.left < -4 || r.right > 1924) out.push(`card ${f.fr.name} runs off the side`); const root = typeof f.sel === 'function' ? f.sel(f.fr) : f.fr.q(f.sel); for (const e of root.querySelectorAll('*')) if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth && getComputedStyle(e).textOverflow === 'ellipsis') out.push(`truncated text in ${f.fr.name}: "${e.textContent.slice(0, 40)}"`); }
  return [...new Set(out)]; };
