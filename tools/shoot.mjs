#!/usr/bin/env node
// Opens index.html in a headless Chrome at a MacBook's real size (1512 x 909 at 2x), saves a picture of
// every stop of the story, and times how fast the page redraws while scrolling.
//   KEYS=0,3,9 node tools/shoot.mjs      only those stops
//
//   node tools/shoot.mjs [out-folder]          default: renders/live
//
// Needs Node 22+ and Google Chrome (set CHROME_PATH if it is somewhere unusual).
import { spawn } from 'node:child_process';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.resolve(process.argv[2] || path.join(root, 'renders', 'live'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.bin': 'application/octet-stream' };

const server = http.createServer(async (req, res) => {
  try {
    const file = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
    if (!file.startsWith(root)) throw new Error('outside root');
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(data);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;

const port = 9300 + Math.floor(Math.random() * 500);
const chrome = spawn(process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  '--headless=new', `--remote-debugging-port=${port}`, '--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []),
  `--user-data-dir=${path.join(os.tmpdir(), 'relief-map-chrome')}`, '--window-size=1512,909', 'about:blank'], { stdio: 'ignore' });

try {
  let targets;
  for (let i = 0; i < 60 && !targets; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch { await sleep(250); } }
  if (!targets) throw new Error('Chrome did not start');
  const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0; const pending = new Map();
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    else if (m.method === 'Runtime.exceptionThrown') console.error('page error:', m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) console.error('page:', m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 600));
  };
  const send = (method, params = {}) => new Promise((r) => { pending.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async (expression) => {
    const m = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (m.error || m.result.exceptionDetails) throw new Error(JSON.stringify(m.error || m.result.exceptionDetails).slice(0, 800));
    return m.result.result.value;
  };

  await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });
  await send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 909, deviceScaleFactor: 2, mobile: false });
  await send('Page.navigate', { url });
  for (let i = 0; ; i++) {
    if (await evaluate('document.body.classList.contains("ready")')) break;
    const note = await evaluate('document.getElementById("msg").textContent');
    if (!/Loading/.test(note)) throw new Error('page said: ' + note);
    if (i > 240) throw new Error('the page did not come up');
    await sleep(500);
  }
  await mkdir(out, { recursive: true });
  console.log('renderer:', await evaluate('(() => { const gl = document.getElementById("c").getContext("webgl2"); const e = gl.getExtension("WEBGL_debug_renderer_info"); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : "unknown"; })()'));
  // one picture per key of the story: the opening view, every stop, the afterword, the closing view
  const keys = await evaluate('window.__map.keys.map(k => k.title ? "start" : k.name)');
  const only = process.env.KEYS ? process.env.KEYS.split(',').map(Number) : keys.map((_, i) => i);
  for (const i of only) {
    await evaluate(`(async () => { window.__map.seek(${i}); await new Promise(r => setTimeout(r, 900)); })()`);
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    const file = path.join(out, `${String(i).padStart(2, '0')}-${keys[i].toLowerCase().replace(/[^a-z]+/g, '-')}.png`);
    await writeFile(file, Buffer.from(shot.result.data, 'base64'));
    console.log('saved', file);
  }
  // redraw speed: scroll steadily through three legs of the voyage, as a hand on a trackpad would
  const run = await evaluate(`new Promise(done => {
    const m = window.__map, y0 = m.scrollOf(1) * m.scrollMax(), y1 = m.scrollOf(4) * m.scrollMax(), t0 = performance.now(), ms = 6000;
    m.seek(1);
    let n = 0, worst = 0, last = t0;
    (function tick(now) {
      if (n) worst = Math.max(worst, now - last);
      last = now; n++;
      window.scrollTo(0, y0 + (y1 - y0) * Math.min(1, (now - t0) / ms));
      if (now - t0 < ms + 400) requestAnimationFrame(tick);
      else done({ fps: Math.round(n / ((now - t0) / 1000)), worstMs: Math.round(worst) });
    })(t0);
  })`);
  console.log(`scrolling through the story: ${run.fps} frames a second, slowest frame ${run.worstMs} ms`);
  ws.close();
} finally {
  chrome.kill();
  server.close();
}
