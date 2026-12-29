// node setup.mjs <work-folder>   Copies the video engine into a fresh work folder (never overwrites) and reports what is missing.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const src = path.join(path.dirname(fileURLToPath(import.meta.url)), '../assets/engine'), dst = path.resolve(process.argv[2] ?? 'promo'); fs.mkdirSync(dst, { recursive: true });
for (const f of fs.readdirSync(src)) { const to = path.join(dst, f); if (fs.existsSync(to)) console.log('kept existing', f); else fs.copyFileSync(path.join(src, f), to); }
console.log(`ready: ${dst}\nnext: cd there, npm i, node node_modules/ffmpeg-static/install.js, edit config.json, then: node render.mjs doctor`);
