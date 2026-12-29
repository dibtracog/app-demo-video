# Craft: what makes the video good

Contents: length and structure · the scene table · words · motion · look · sound · scene recipes · mistakes already made once

## Length and structure
- 45-70 s for a full app, 15-25 s for a teaser. 8-9 scenes of 5-8 s; the hero feature may take 12-14 s if something new happens every ~1.5 s.
- Order: **hook (≤4 s) → the everyday moment → the hero feature → 3-4 supporting features → the wide "look how much there is" shot → trust (offline, sync, privacy) → name and link (hold ≥3 s)**.
- Tell it as one day or one job, so features follow from each other instead of being a list. In Diet Tracker the phone clock runs 08:42 → 13:12 → 19:30 → 21:15 and the totals carry over between scenes.
- Cover every feature, but not equally. Hero: a full story. Supporting: one action each. The rest: one wide shot of many cards at once, which reads as depth and costs 2 s.
- Vary the framing every scene: phone right, phone left, three cards, laptop, wall of cards, phone + laptop. Two scenes in a row with the same layout feel like a slideshow.

## The scene table (write this before code)
| time | idea | headline | what happens in the app | sound |
|---|---|---|---|---|
| 4-12 | logging is instant | Breakfast? / One tap. | tap "Usual breakfast", +501 kcal flies to the ring, ring fills | tap 9.0, chime 9.5 |

If a scene has two ideas, split it. If you cannot say what changes on screen, cut it.

## Words
- Headline 2-5 words, 100-130 px, readable in under a second: a question and answer ("New dish? Snap it."), or a flat claim ("The trend, not the noise."). One optional sub line, ≤12 words, that adds a fact.
- Say what the person gets, in plain words. No "seamless", "powerful", "revolutionary", no exclamation marks.
- Text enters ~.35 s after the scene starts and is fully out *before* anything moves into its place.

## Motion
- Things arrive fast and settle: `out5` or `spring`, .8-1 s. Camera moves use `io5`, .7-1.1 s. Exits are quicker than entrances (.15-.3 s).
- Always one thing to look at. Zoom the phone (1.05 → 1.2) toward the control about to be tapped, then ease back to show the result.
- Show cause and effect across objects: a tap on the phone, then a chip flies to the big card and its number changes; water added on the phone, then the laptop follows .35 s later. These moments are what people remember.
- Nothing is ever perfectly still: `+ 5 * Math.sin(t)` drift on devices, slow rotation of background shapes.
- Tap at least .5 s after the target is visible, and leave ≥1 s to read the result.
- One transition family for the whole film, taken from the app's own shape (Diet Tracker's logo is a ring, so scenes open through a ring). Overlap scenes by .8 s; the engine does this.

## Look
- Take ink, accent and motif from the app's real icon and CSS. Put each scene on its own flat saturated or pale background (5-6 colours that all sit with the app's UI colour) so the film has chapters. Dark app → light stages, and the other way round, so the UI pops.
- One characterful headline face plus a quiet body face; change the pair per app. Tight tracking (-.035em) and line height 1 at these sizes.
- Tinted shadows, large radii, one faint oversized motif shape in the background. No gradient blobs, no glass, no stock icons, no emoji.
- Lift real cards out of the app at 1.5-2x (`clip`). Small UI text shown only inside a phone is unreadable once the video sits in a web page.
- Need a photo that does not exist? Render or draw a neutral one and say so. Never use the user's private photos.

## Sound
- `music.py` has moods `bright`, `warm`, `driven`, `calm`, `bold`; use `bpm` and `transpose` so two videos by the same user do not share a song. 120 BPM is the easy default; if you change it, put scene starts on `60/bpm` multiples.
- Drums enter with scene 2, one bar of air mid-film, the last chord lands on the logo.
- Give every visible action a small sound on the same frame: `tap`, `click`, `key`, `pop`, `drop`, `swish`, `shutter`, `ding`, `chime`, `success`, `note`. Scene wipes get `whoosh` automatically. They sit under the music.

## Scene recipes (engine API)
**Fly a value from phone to card**
```js
const chip = pill('+501 kcal'); tap(ph, 9, '[aria-label="Add breakfast"]'); cue(9.5, 'chime');   // group both frames; lag on the card = .5
// in draw: arc from (x0,y0) to (x1,y1)
const c = P(t, 9.02, .5, 'io'); op(chip, P(t, 9.02, .1) * (1 - P(t, 9.5, .12)));
AT(chip, lerp(1480, 470, c), lerp(560, 640, c) - 190 * Math.sin(Math.PI * c)); card.at(470, 690, 1.76 * (1 + .035 * bump(t, 9.5)));
```
**Three cards spring in**: `cards.forEach((c, i) => { const u = P(t, a + i * .15, .85, 'spring'); op(c.el, P(t, a + i * .15, .15)); c.at(xs[i], 640 + 120 * (1 - u), s, (1 - u) * (i - 1) * 6); })`

**Wall of cards with a camera**: append clips to one `.abs` div laid out in columns; keyframe focus x, y, scale with `K` through 2-3 cards at ~2x, then pull back to ~1.1x to reveal all of them. Fade cards that are out of focus. Bring the closing headline in only after the pull-back settles.

**Self-drawing chart line**: `const L = fr.q('svg path…'), n = L.getTotalLength(); L.style.strokeDasharray = `${n} ${n}`; L.style.strokeDashoffset = n * (1 - P(t, a, .9, 'io'))`

**A list that lights up**: one headline of three short lines, dim at first, each turning accent colour as the app proves it.

**Something the app hands to another product** (AI chat, email): draw a neutral, unbranded window; type the content in over 1.5 s; fly the result into the phone and paste it into the real app.

**Phone + laptop in sync**: same `group`, `lag: .35` on the laptop, a glowing dot travelling between them.

**Keyboard shortcuts**: `keycap('/')` pops in with a caption pill, dips when pressed (`press(fr, '/')`).

## Mistakes already made once
- One-word intro cards overlapped each other for a few frames: the exit must finish before the next word starts. `lint` catches it.
- A headline ran into cards while the camera was moving. Get text out before the move and in after it.
- A narrow laptop page wrapped "151 / 140g" onto two lines. Give desktop frames ≥1180 px and scale them down.
- Scrolling a phone to reveal a card left the sticky header half covering other content. Prefer scroll 0, or scroll until a card edge sits just under the header.
- Tap ripples lingered on the next screen. Pass `leaves: true` when a tap navigates.
- The last bass note stopped dead. Endings need decay (handled in `music.py`).
- A blank tab bar for the first seconds of every phone scene got through review because nobody compared the phone with the real app. Compare one still with the app itself.
