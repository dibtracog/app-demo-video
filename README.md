# app-demo-video

Ask Claude for a demo video of your web app. Get a finished film back: 1080p, 60 fps, with music.

![Frames from three films made with it](docs/films.jpg)

Diet Tracker, Manager and Telemetry above were all made this way. Watch them with sound on [my portfolio](https://chetan-portfolio-gilt.vercel.app).

## Install

In Claude Code:

```
/plugin marketplace add dibtracog/app-demo-video
```

```
/plugin install app-demo-video@dibtracog
```

Then ask, in your own words:

```
Make a demo video for my app at http://localhost:3000
```

## How it works

There is no screen recording and no video editor.

1. Your real app opens inside a web page, next to headlines, devices and transitions.
2. That page has its own clock. Timers, animations and the app itself all follow it.
3. Claude writes each scene as code: what to tap, what to type, where the camera goes.
4. Every frame is drawn on its own at 4K and scaled down, so motion is smooth even on a slow laptop.
5. The music is written in code too, on the same beat as the cuts.
6. It checks itself for overlapping text, cut-off words, frozen frames and sound levels, then joins everything into one MP4.

Want one scene changed? Only that scene is rendered again (plus the next one, if they overlap).

## You need

- Claude Code
- Node 18 or newer
- Chrome or Edge
- Python 3 (for the music)

Claude installs two npm packages (`playwright-core`, `ffmpeg-static`) and two Python packages (`numpy`, `scipy`) in a work folder, not in your project.

## Good to know

- It works on apps that run in a browser: a live site, localhost, a PWA, a dashboard. Not native apps, and not footage you filmed.
- It films invented sample data, not yours.
- While filming, anything that would write to a remote server is blocked, so a filmed "Save" never reaches a real database.
- Claude cannot hear. It measures the music, so give it one listen before you post.
- Plan for a while: rendering alone takes about 4 to 8 minutes for a one-minute film on a laptop.
- I built and tested it on Windows. The code covers Mac and Linux too, but I have not tried it there. Open an issue if something breaks.

## License

MIT
