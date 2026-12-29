# Engine reference

Contents: files · commands · config · scenes.js API · sample data · apps with a login or API · traps

## Files (in the work folder)
`config.json` settings and theme · `seed.js` sample data · `scenes.js` the film · `music.json` mood · `mocks.mjs` optional fake API answers. The rest (`server.mjs`, `inject.js`, `engine.js`, `stage.html`, `render.mjs`, `music.py`) is the engine; if you fix a bug there, tell the user so it can be reported.

Needs Chrome or Edge, Node, `playwright-core` + `ffmpeg-static` (`npm i` in the work folder, never in the user's app; or point `DEMO_DEPS` at a folder that already has them, to reuse one install across films), and Python 3 with numpy + scipy for the music. Set `CHROME` to the browser's path if `doctor` cannot find it.

## Commands
| | |
|---|---|
| `doctor` | tools found, app reachable |
| `probe 5.2` | per app frame at that moment: every button, input and card with labels, position and size |
| `stills 1,2.5 [zoom]` | full frames to `stills/` |
| `sheet from to [n]` | contact sheet of n frames as `sheet-from-to.jpg` |
| `lint [2,5]` | plays every scene (or only those) and lists collisions, truncation, off-screen cards, covered tap targets |
| `cues` | writes `cues.json` and `timeline.json` for the music without rendering |
| `all [jobs] [scenes]` | renders scenes to `parts/`; naming a scene also renders the next one, which overlaps it |
| `join`, `check` | final MP4, then measurements and `check-sheet.jpg` |

`PAGEERR`/`CON`/`TAP`/`BLOCKED WRITE` lines are real findings, read them.

## config.json
`app` live URL or `http://localhost:3000` · `today` the fictional date · `ready` selector that exists once a page has loaded, `loading` selector that must be gone · `blockPaths` e.g. the service worker · `allowWritesTo` normally empty · `raf: true` for apps that animate with `requestAnimationFrame` (springs, canvas): they then follow the video clock · `rewrite: [["/file\\.wasm$", "/file.wasm"]]` for assets the app asks for at the wrong path on deep pages · `drift` 0.012 = a slow push-in on every shot so holds are never frozen (0 = off) · `theme` colours and fonts as CSS variables; `appBg`/`statusInk` colour the phone frame, `winBg` the browser bar.

## scenes.js API
```js
scene(from, to, background, { wipe: { type: 'ring'|'panel'|'fade'|(el,u)=>{}, x, y, color } }, s => { build…; return t => { draw } });
const ph = phone(name, o), card = clip(name, selectorOrFn, o), w = browser(name, o);   // names unique across the film
const film = reel('dir', count, w, h);   // footage: numbered jpgs in dir/, set film.n = frame number in draw(t)
const page = bare(name, o);   // the page alone, 1440x810, no window. o.dark = white cursor, o.home = where the cursor waits, page.hide = t when it fades
// o: url, phase, tweak(data), storage, idb, now:'HH:MM', today:'YYYY-MM-DD' (this frame only, e.g. a second phone on Saturday), w, h, group, lag, css (injected into the app), ready, maxH (clip)
ph.at(cx, cy, scale, rotation, extraTransform)      // everything is placed by its CENTRE on 1920x1080
tap(ph|card, t, selector | fr => el, { after: async fr => {}, cue, leaves, press: false })     click(w, t, …)   type(o, t, find, text, cps)
at(t, async () => {})   cue(t, sound)   until(() => cond)   drag(w|page, t, dur, find, (u, start) => [x, y], { grab: fr => [x, y], ease, cue, after })   // page pixels; real pointer events, one per frame
setInput(fr, el, v)   press(fr, key)   setT(fr, scrollY)   byText(fr, sel, /re/)
const h = head(['Line one', 'line two'], x | 'center', y, size, color); showHead(h, t, in, out, exitDur);  p = sub(html, x, h.below, width); showSub(p, t, in, out)
P(t, start, dur, ease) → 0..1    K(t, v0, [start, dur, v1, ease], …) keyframes    bump(t, start, dur) 0→1→0    op(el, opacity)    AT(el, cx, cy, s, r)
```
Eases: `lin out out5 in io io5 back spring`. Sizes: phone 436x918; browser bar adds 44 px. In headlines `_` glues words together. `draw(t)` must depend only on `t`; anything that happens once goes in `at`/`tap`.

Frames in one `group` share storage and notify each other, so a tap on a phone updates a lifted card or a laptop. `lag` delays one of them for the sync effect.

## Sample data
- localStorage app: `storage(phase)` returns the keys the app reads. IndexedDB app: `idb(phase)` returns `{ db: { store: [rows] } }`. Every frame/group gets private storage, so scenes cannot leak into each other.
- `phase` = the point in the story, so scene 6 can open on a full day without replaying scenes 2-5.
- Copy the shape from the app's own types or a fresh export, then check a still: missing fields usually show as blank cards.

- **App that computes something from history** (predictions, streaks, scores): write a small generator that feeds invented records through the app's *own* code (imported read-only), and save the resulting database as `data.js`. The numbers on screen are then truly the app's. Check that the story you want actually comes out; change the invented records, never the results.

## Apps with a login or an API
Prefer, in order: a public demo mode; the app on localhost with its seed data; `mocks.mjs` with generated answers:
```js
export default [{ url: /supabase\.co\/rest\/v1\/tasks/, body: [{ id: 1, title: 'Sample' }] }, { url: /auth\/v1\/user/, body: { id: 'demo', email: 'demo@example.com' } }];
```
Do not sign in with the user's account or read their `.env`. The renderer refuses every non-GET request to a remote server, so a filmed "Save" can never reach a real database; a `BLOCKED WRITE` line means that action needs a mock.

## Traps (all handled by the engine; know them before changing it)
- **Loading many app copies at once times out.** Each worker loads only the scenes it needs. Keep ≤3 workers on a laptop with integrated graphics.
- **Fixed tab bars and sticky headers vanish** when a phone slides in from off screen: Chrome culls them and moving the parent does not wake them. `inject.js` touches their transparent outline every frame.
- **The app's menu can render before its database exists**, so seeding waits for the database to appear.
- **iframes share one origin**, hence one IndexedDB and BroadcastChannel; names are prefixed per group.
- **Tapping with `click()` works on hidden buttons**, so a tap can look like it hit nothing. Watch for `TAP` lines and scroll first.
- **Colour shifts** come from skipping bt709 tags; keep the encoder flags.
- **ffmpeg on Windows wants `0.7`, not `.7`** for times.
- **WebGL renders fail on the integrated GPU** (context lost). Make generated images on the CPU with numpy, at final size only once.
- **A background job's exit code can lie** when it ends in `grep` or `tail`. Check that the output file exists.
- **Heavy audio synthesis while rendering looks like a hang.** Do one, then the other.
- **`scrollIntoView` in the app also scrolls our clipping boxes**, which shifts a lifted card by a few pixels or blanks it. The boxes use `overflow:clip` and are reset every frame.
- **Google Fonts can arrive after the first scene draws**, giving an Arial opening. Boot waits for the stylesheet.
- **Several `sheet` runs at once are fine** (each has its own folder); up to 3 in parallel is the quickest way to review a film.

- **`bare` pages take `click()` and `drag()`, not `tap()`.** `click()` also works on drawn SVG controls, which have no `.click()` of their own.
- **An empty app may redirect before it is seeded.** The engine reloads the URL you asked for, not where the app ended up.
- **Check where a drag landed** (read `aria-valuenow` in `after` and `console.error` a mismatch): controls that grow while dragged do not move one to one with the pointer.
- **A deep link that fails in the film may fail for real visitors too.** Try it in a clean browser and tell the user.

- **Never do a very slow zoom in the browser:** Chrome snaps iframe content to whole pixels, so it twitches by a pixel every half second. Use `drift`, which moves the captured 4K frames.

## Recipes
- **A list that re-orders itself:** lift each card as a `clip`, run the real taps, then read the order back from the app's own DOM after each tap and animate the clips to those places. Never hard-code the order.
- **Recording a voice note:** replace `getUserMedia`, `AudioContext` and `MediaRecorder` in the frame with stand-ins that return a short generated WAV. The recorder UI stays real. Tell the user it was staged.
- **A small message that proves the headline** (a toast, a badge): run the same actions in a second copy, lift the element with `clip`, and grow it from its real position while hiding the original.
- **A menu that shows a scary or empty state** in a fresh browser (storage "not protected"): check what a normal user sees, and mock only the browser API behind it.
- **An app with a plain black or white background needs no window.** Use `bare`, give the scene the same colour and scale the page to 4/3: its screens become the film. Build the transition from a shape the app already draws, and use its own accent colours for title cards. Put captions *behind* the page (`insertBefore` its element, page background transparent) when things move across them.
