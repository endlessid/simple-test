#!/usr/bin/env node
// Open a page of this repo in headless Chrome, print what it logged, optionally run
// code in it and save screenshots. It serves the repo itself on a free port, so
// several runs can go at once without colliding.
//
//   node tools/shot.mjs <page[?query]> [steps...]
//
// Steps run in the order given:
//   --eval "<js>"     run code in the page (await allowed). One expression: its value is printed as JSON.
//                     Several statements: add `return` to print a value
//   --out <file.png>  save a screenshot
//   --wait <ms>       wait
//   --size <WxH>      viewport, default 1280x720 (put it before the page loads to take effect)
//
// Examples:
//   node tools/shot.mjs 03-traversal/index.html --wait 500 --out /tmp/03.png
//   node tools/shot.mjs "05-ab/index.html?test=scale&variant=B&auto=1" \
//        --eval "__flesh.step(2)" --out /tmp/b.png --eval "return __flesh.state()"
//
// Exit code: 0 clean, 1 if the page logged an error or a file was missing, 2 if it could not run.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
if (!argv.length || argv[0].startsWith('--')) { console.error('usage: node tools/shot.mjs <page[?query]> [--eval js] [--out file.png] [--wait ms] [--size WxH]'); process.exit(2); }
const page0 = argv.shift();
const steps = [];
let size = [1280, 720];
for (let i = 0; i < argv.length; i += 2) {
  const k = argv[i], v = argv[i + 1];
  if (v === undefined) { console.error(`missing value for ${k}`); process.exit(2); }
  if (k === '--size') size = v.split('x').map(Number); else steps.push([k.slice(2), v]);
}

function loadPlaywright() {
  const require = createRequire(import.meta.url);
  const tries = ['playwright', '/opt/npm-tools/node_modules/playwright'];
  try { tries.push(path.join(execSync('npm root -g', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(), 'playwright')); } catch {}
  for (const t of tries) { try { return require(t); } catch {} }
  console.error('playwright not found. Install it once: npm i -g playwright && npx playwright install chromium'); process.exit(2);
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.md': 'text/markdown' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(root, p);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;

const { chromium } = loadPlaywright();
const chrome = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(p => fs.existsSync(p));
// software GL, so it also works on machines without a GPU
const browser = await chromium.launch({ executablePath: chrome, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required',
  '--disable-background-networking', '--disable-component-update', '--disable-sync', '--no-first-run', '--disable-default-apps'] });
const page = await browser.newPage({ viewport: { width: size[0], height: size[1] } });
let bad = 0;
const noise = s => /favicon\.ico|GPU stall due to ReadPixels/.test(s);
page.on('console', m => { const t = m.text(), loc = m.location()?.url || '';
  if (noise(t) || noise(loc)) return;
  if (m.type() === 'error') { if (/Failed to load resource/.test(t)) return; bad++; console.log('[console.error]', t); } else if (m.type() === 'warning') console.log('[console.warn]', t); });
page.on('pageerror', e => { bad++; console.log('[page error]', e.message); });
page.on('requestfailed', r => { if (noise(r.url())) return; bad++; console.log('[request failed]', r.url()); });
page.on('response', r => { if (r.status() >= 400 && !noise(r.url())) { bad++; console.log(`[http ${r.status()}]`, r.url()); } });

try {
  await page.goto(base + page0.replace(/^\//, ''), { waitUntil: 'load' });
  await page.waitForTimeout(300);
  for (const [kind, v] of steps) {
    if (kind === 'wait') await page.waitForTimeout(+v);
    else if (kind === 'out') { fs.mkdirSync(path.dirname(path.resolve(v)), { recursive: true }); await page.screenshot({ path: v }); console.log('[saved]', v); }
    else if (kind === 'eval') {
      // one expression: its value comes back. Anything else runs as written (use `return` for a value).
      const out = await page.evaluate(async code => {
        const AsyncFunction = (async () => {}).constructor;
        let fn;
        try { fn = new AsyncFunction(`return (${code}\n)`); } catch { fn = new AsyncFunction(code); }
        return fn();
      }, v);
      if (out !== undefined && out !== null) console.log('[eval]', JSON.stringify(out));
    } else { console.error(`unknown step --${kind}`); bad++; }
  }
} catch (e) { bad++; console.log('[shot.mjs]', e.message); }
await browser.close(); server.close();
console.log(bad ? `[done] ${bad} problem(s)` : '[done] clean');
process.exit(bad ? 1 : 0);
