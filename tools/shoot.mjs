#!/usr/bin/env node
// Opens a story in a headless Chrome at a MacBook's real size (1512 x 909 at 2x), saves a picture of every stop of
// it, and times how fast the page redraws while scrolling.
//   node tools/shoot.mjs <story> [out-folder]       default: renders/<story>
//   KEYS=0,3,9 node tools/shoot.mjs argo            only those stops
import path from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';
import { open, root } from './chrome.mjs';

const story = process.argv[2];
if (!story) throw new Error('which story? e.g. node tools/shoot.mjs argo');
const out = path.resolve(process.argv[3] || path.join(root, 'renders', story));
const { send, evaluate, close } = await open(`${story}/`);
try {
  await mkdir(out, { recursive: true });
  console.log('renderer:', await evaluate('(() => { const gl = document.getElementById("c").getContext("webgl2"); const e = gl.getExtension("WEBGL_debug_renderer_info"); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : "unknown"; })()'));
  // one picture per key of the story: the opening view, every stop, the afterword, the closing view
  const keys = await evaluate('window.__map.keys.map(k => k.title ? "start" : k.name)');
  const only = process.env.KEYS ? process.env.KEYS.split(',').map(Number) : keys.map((_, i) => i);
  for (const i of only) {
    await evaluate(`(async () => { window.__map.seek(${i}); await new Promise(r => setTimeout(r, 900)); })()`);
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    const file = path.join(out, `${String(i).padStart(2, '0')}-${keys[i].toLowerCase().normalize('NFD').replace(/[^a-z]+/g, '-')}.png`);
    await writeFile(file, Buffer.from(shot.result.data, 'base64'));
    console.log('saved', file);
  }
  // redraw speed: scroll steadily through three legs of the story, as a hand on a trackpad would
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
} finally { close(); }
