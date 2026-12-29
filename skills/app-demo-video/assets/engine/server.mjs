// Serves the stage and proxies the app through the same origin, so the stage can drive real app
// screens inside iframes. GET responses are cached on disk (.cache) so every render sees the same app.
// Only GET/HEAD are ever forwarded: a render must not be able to write to anyone's live backend.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url));
export const CFG = JSON.parse(fs.readFileSync(path.join(DIR, 'config.json'), 'utf8'));
const APP = CFG.app.replace(/\/$/, ''), CACHE = path.join(DIR, '.cache'); fs.mkdirSync(CACHE, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json', '.mp4': 'video/mp4' };
const PASS = ['rsc', 'next-router-state-tree', 'next-router-prefetch', 'next-router-segment-prefetch', 'next-url', 'accept'];
const KEEP = ['content-type', 'vary', 'x-nextjs-prerender', 'x-nextjs-stale-time', 'x-nextjs-postponed', 'x-matched-path'];
export function start(port = 4330) {
  const srv = http.createServer(async (req, res) => {
    try {
      const u = new URL(req.url, 'http://x');
      if (u.pathname === '/__stage/config.js') { res.writeHead(200, { 'content-type': 'text/javascript' }); return res.end('window.CFG=' + JSON.stringify(CFG)); }
      if (u.pathname.startsWith('/__stage/')) {
        const f = path.join(DIR, decodeURIComponent(u.pathname.slice(9)));
        if (!f.startsWith(DIR) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { 'content-type': MIME[path.extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
        return res.end(fs.readFileSync(f));
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') { console.log('BLOCKED WRITE', req.method, req.url); res.writeHead(405); return res.end(); }
      if (CFG.blockPaths?.includes(u.pathname)) { res.writeHead(404); return res.end(); }
      // config "rewrite": [["/file.wasm$", "/file.wasm"]] sends matching paths to one place (assets the app asks for relative to a deep page)
      for (const [re, to] of CFG.rewrite ?? []) if (new RegExp(re).test(u.pathname)) req.url = to;
      const h = {}; for (const k of PASS) if (req.headers[k]) h[k] = req.headers[k];
      const key = crypto.createHash('sha1').update(APP + req.url + JSON.stringify(h)).digest('hex');
      const meta = path.join(CACHE, key + '.json'), body = path.join(CACHE, key + '.bin');
      if (!fs.existsSync(meta)) {
        const r = await fetch(APP + req.url, { headers: h }); const buf = Buffer.from(await r.arrayBuffer());
        const keep = {}; for (const k of KEEP) if (r.headers.get(k)) keep[k] = r.headers.get(k);
        const rec = { url: req.url, status: r.status, headers: keep };
        if (r.status >= 500) { res.writeHead(r.status, keep); return res.end(buf); }
        // temp name then rename: parallel workers share this cache
        const tmp = body + '.' + process.pid + crypto.randomInt(1e6); fs.writeFileSync(tmp, buf); fs.renameSync(tmp, body); fs.writeFileSync(tmp, JSON.stringify(rec)); fs.renameSync(tmp, meta);
      }
      const m = JSON.parse(fs.readFileSync(meta)); let b = fs.readFileSync(body);
      if ((m.headers['content-type'] ?? '').includes('text/html')) b = Buffer.from(b.toString().replace(/<head([^>]*)>/i, '<head$1><script src="/__stage/inject.js"></script>'));
      res.writeHead(m.status, m.headers); res.end(b);
    } catch (e) { console.error('PROXY', req.url, e.message); res.writeHead(502); res.end(String(e)); }
  });
  return new Promise(r => srv.listen(port, '127.0.0.1', () => r(srv)));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { await start(); console.log('http://127.0.0.1:4330/__stage/stage.html'); }
