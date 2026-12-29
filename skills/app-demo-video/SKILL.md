---
name: app-demo-video
description: Makes a polished, finished demo/promo video (MP4 with music and sound effects) of a web app, by driving the real app with sample data on an animated stage and rendering it frame by frame. Use this whenever the user wants a demo video, promo, launch or teaser video, product walkthrough, showreel, trailer, "a video for my portfolio/README/landing page", or wants an old screen recording replaced with something better, for any app that runs in a browser (live URL, localhost, PWA, dashboard, site), even if they only say "make a video for X". Also use it to change, re-time, re-score or fix a video made this way. Not for editing footage the user filmed, video calls, or slide decks.
---

# App demo video

Turns a web app into a finished, scored MP4. The standard to hit is a real product film, not a screen recording: `assets/example-sheet.jpg` shows 30 frames of a finished one. Look at it before you start, to calibrate quality. Do not copy its look: each app gets its own.

## Why it is built this way

The real app runs inside a web page (the "stage") next to headlines, devices and transitions. Everything, including the app's own clock, timers and CSS animations, is a function of video time `t`, and each frame is captured at 4K and scaled down. That gives perfectly smooth motion on a slow laptop, exact sync with the music, and lets you re-render one scene without touching the rest. Screen recording gives none of that. Faked UI looks fake and misrepresents the product, so drive the real thing wherever it exists.

## Steps

**1. Study (a few minutes, before any design).** Open the app. Read its README, routes, storage and seed code. Read the user's notes on tone and claims. List every feature, then rank: what is the one thing only this app does? Note what the *public* build cannot do. Ask the user something only if you truly cannot decide; otherwise choose and tell them at the end.

**2. Set up a work folder** in a temp or scratch directory, not in a repo (`<skill>` is the folder this file is in):
```
node <skill>/scripts/setup.mjs <work-folder>
cd <work-folder>
npm i
node node_modules/ffmpeg-static/install.js
```
The last line fetches ffmpeg; npm may skip that step during `npm i`. It does nothing if ffmpeg is already there.

The music needs Python 3 with numpy and scipy; make a small venv in the work folder if the machine lacks them (`python3 -m venv venv`, then its `pip install numpy scipy`, or `uv venv venv; uv pip install -p venv numpy scipy`). `npm i` and pip download packages: tell the user once before you do it.

Edit `config.json` (app URL, duration, `today`, theme), then `node render.mjs doctor`. Read `references/engine.md` now: it is the API, and the list of traps with their fixes.

**3. Write sample data** in `seed.js`. Realistic, specific, internally consistent (totals add up, streaks match history), deterministic, set on a fixed fictional "today". Never the user's real records. Rich enough that charts and lists look lived in: thin data is the main reason app demos look cheap.

**4. Plan on a beat grid.** Read `references/craft.md` and write the scene table first: time, one idea, headline, the action, the sound. At 120 BPM a bar is 2 s, so scene boundaries on even seconds land on the music for free.

**5. Build `scenes.js`** one scene at a time. Use `probe` to see what can be tapped or lifted out rather than guessing selectors (the live app is often newer than the source), and `sheet` to look at it. A sheet takes ~10 s, so look often.

**6. Review properly.** Run `lint` (finds text collisions, cut-off text, cards off screen, taps on hidden buttons) and then look at sheets of *every* scene, plus dense sheets around each transition (`sheet 11.5 13 9`). Zoom into full-size stills of the busiest frames. Ask of each: what is ugly, cramped, wrapped, clipped, or missing? Fix before the full render.

**7. Render, score, join, check.**
```
node render.mjs all 3        # ~3-4 min for 60 s; run in the background. `all 3 4,7` re-renders only those scenes
venv/bin/python music.py              # ~20 s; Windows: venv\Scripts\python.exe. Choose mood/bpm in music.json. Run it when no render is using the CPU
node render.mjs join
node render.mjs check
```
Read the numbers *and* open `check-sheet.jpg`. A good result: exact duration, about -14 LUFS, peak at or under -1 dBFS, no unexpected freeze, black or silence.

**8. Deliver one MP4** into the project's `promo/` folder and show it to the user, with the editable source (without `.cache`, `parts`, `stills`) in `promo/source/`. If the user has an old video in place, offer to swap it; do not overwrite it. After a swap into a site, open the page and check that a visitor can actually turn the sound on: players often start muted and hide the sound button behind a setting. Nothing is committed, pushed or published without a yes.

## Be straight with the user

Say what is real and what was staged: recreated screens (camera, another product's chat, OS notifications), generated images, features shown that the public build lacks. Say you cannot hear the music and only checked its levels, and ask them to listen once. Keep on-screen claims to things that are true of the app today.

## Timing

Rendering is the slow part: roughly 4-8 minutes for a 60-70 s film on a laptop. Start the draft render in the background as soon as stills look right, and write or tune music while it runs, but *measure* the music only after.
