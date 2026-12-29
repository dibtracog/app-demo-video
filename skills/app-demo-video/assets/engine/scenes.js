'use strict';
// Starter film: replace all of it. Hook, one app moment, name and link. `node render.mjs sheet 0 16`
const { ink, paper, accent } = CFG.theme;
scene(0, 4, ink, {}, () => {
  const words = ['The', 'problem', 'in'].map(w => head([w], 'center', 440, 170, '#fff')), punch = head(['three words.'], 'center', 420, 200, accent);
  words.forEach((_, i) => cue(.1 + i * .5, 'note', i)); cue(1.6, 'chime');
  return t => { words.forEach((w, i) => showHead(w, t, .1 + i * .5, .1 + i * .5 + .33, .14)); showHead(punch, t, 1.6); };
});
scene(4, 12, paper, { wipe: { type: 'ring', x: 480, y: 540, color: accent } }, () => {
  const ph = phone('main', { now: '09:41' }), h = head(['One clear', 'promise.'], 130, 340, 128), p = sub('One line that adds a fact.', 134, h.below);
  // tap(ph, 7, '[aria-label="Add"]', { cue: 'pop' });      // find targets with: node render.mjs probe 6
  return t => { showHead(h, t, 4.4); showSub(p, t, 4.8); const e = P(t, 4.05, 1, 'out5');
    ph.at(1390, lerp(1600, 550, e) + 5 * Math.sin(t * .9), K(t, 1.05, [6, 1, 1.18, 'io5'], [9, .8, 1.05, 'io5']), lerp(8, 0, e)); };
});
scene(12, 16, accent, { wipe: { type: 'ring', color: ink } }, () => {
  const h = head([CFG.title.replace(/ /g, '_')], 'center', 360, 180, ink), u = pill(`Try it: <b>${CFG.urlLabel}</b>`); cue(12.5, 'chime'); cue(13.4, 'success');
  return t => { showHead(h, t, 12.5); const p = P(t, 13.4, .7, 'back'); op(u, P(t, 13.4, .2)); AT(u, 960, 720 + 40 * (1 - p)); };
});
