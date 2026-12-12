// A page of this folder in a headless Google Chrome, served by a small local server, for the tools that take
// pictures of the stories (shoot.mjs, record.mjs). Needs Node 22+ and Google Chrome (set CHROME_PATH if it is
// somewhere unusual).
import { spawn } from 'node:child_process';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg',
  '.png': 'image/png', '.ttf': 'font/ttf', '.mp4': 'video/mp4', '.bin': 'application/octet-stream' };

/**
 * Opens `page`, a path in this folder such as `cortes/`, in a window `width` x `height` CSS pixels with `scale` device
 * pixels to each, and waits until `up` (an expression) is true in it: by default, until the story's map is up.
 * `early`: a script the page runs before its own. Returns { send, evaluate, close }: send a DevTools command, run an
 * expression in the page (its value comes back), and shut it all down.
 */
export async function open(page, { width = 1512, height = 909, scale = 2, early, up = 'document.body.classList.contains("ready")' } = {}) {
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
    `--user-data-dir=${path.join(os.tmpdir(), 'relief-map-chrome')}`, `--window-size=${width},${height}`, 'about:blank'], { stdio: 'ignore' });
  let ws;
  const close = () => { ws?.close(); chrome.kill(); server.close(); };
  try {
    let targets;
    for (let i = 0; i < 60 && !targets; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch { await sleep(250); } }
    if (!targets) throw new Error('Chrome did not start');
    ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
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
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false });
    if (early) await send('Page.addScriptToEvaluateOnNewDocument', { source: early });
    await send('Page.navigate', { url: url + page });
    for (let i = 0; ; i++) {
      if (await evaluate(up)) break;
      const note = await evaluate('document.getElementById("msg")?.textContent ?? "Loading"');   // (not built yet: the page is still coming)
      if (!/Loading/.test(note)) throw new Error('page said: ' + note);
      if (i > 240) throw new Error('the page did not come up');
      await sleep(500);
    }
    return { send, evaluate, close };
  } catch (e) { close(); throw e; }
}
