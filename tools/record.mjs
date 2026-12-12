#!/usr/bin/env node
// Records the short clip that stands for a story on the library page (index.html at the top of the folder):
// <story>/card.mp4, and <story>/card.jpg, a still from it shown until the clip plays. The clip is made of the shots in
// <story>/make/card.json. Each frame is drawn on a clock this tool moves on by one frame at a time, so the clip plays
// at its full rate however slowly the machine draws. Only the map is filmed: the words over it are left out.
//   node tools/record.mjs <story>
// Needs ffmpeg with libx264 (FFMPEG names it if it is not the one on the PATH).
//
// card.json: { "shots": [shot, ...], "poster": [which shot, how far through it, 0..1] }. A shot is one of
//   { "from": place, "to": place, "secs": s }       the scroll goes from one place to the other, easing at both ends;
//                                                   the scenes play as they would for a reader
//   { "at": place, "clock": [t0, t1], "secs": s }   the story stays at a place while its scene plays from t0 to t1
//                                                   seconds of its own clock
// A place is a stop's name, or a place on the scroll counted in keys: 0 the opening, 1 the first stop, 1.5 half way
// from it to the next. A shot that does not begin where the one before it ended starts with a cut.
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { open, root } from './chrome.mjs';

const FPS = 30, WINDOW = [1280, 720], WIDTH = 800, SETTLE = 3;   // frames a second; the window drawn; the clip's width; seconds the view gets to come to a cut's first place

// the page's clock, once the recorder takes it: time moves only when tick() moves it, and each tick is one frame
const CLOCK = `(() => {
  const realNow = performance.now.bind(performance), realFrame = requestAnimationFrame.bind(window);
  let now = null, due = null;
  performance.now = () => now ?? realNow();
  window.requestAnimationFrame = cb => due ? due.push(cb) : realFrame(cb);
  window.__clock = {
    async take() { due = []; for (let i = 0; i < 3; i++) await new Promise(r => realFrame(r)); now = realNow(); },   // (frames asked for before it was taken run first)
    tick(ms) { now += ms; const run = due; due = []; run.forEach(cb => cb(now)); },
  };
})();`;

const story = process.argv[2];
if (!story) throw new Error('which story? e.g. node tools/record.mjs cortes');
const card = JSON.parse(await readFile(path.join(root, story, 'make', 'card.json'), 'utf8'));
const frames = await mkdtemp(path.join(os.tmpdir(), 'card-'));
const name = (n) => path.join(frames, `${String(n).padStart(4, '0')}.jpg`);
const { evaluate, close } = await open(`${story}/`, { width: WINDOW[0], height: WINDOW[1], scale: 1, early: CLOCK });
let n = 0, poster = 0;
try {
  await evaluate('__clock.take()');
  const names = await evaluate('window.__map.keys.map(k => k.name ?? null)');
  const keyOf = (place) => {
    if (typeof place === 'number') return place;
    const k = names.indexOf(place);
    if (k < 0) throw new Error(`card.json: ${story} has no stop called ${place}`);
    return k;
  };
  let was = null;
  for (const [i, shot] of card.shots.entries()) {
    const a = keyOf(shot.from ?? shot.at), b = keyOf(shot.to ?? shot.at), count = Math.round(shot.secs * FPS), clock = shot.clock;
    if (a !== was) await evaluate(`(() => { const m = window.__map; m.hold(${clock ? clock[0] : null}); m.seek(${a});
      for (let f = 0; f < ${SETTLE * FPS}; f++) __clock.tick(${1000 / FPS}); })()`);
    for (let f = 0; f < count; f++) {
      const s = f / Math.max(1, count - 1), u = a + (b - a) * s * s * (3 - 2 * s);
      const jpg = await evaluate(`(() => { const m = window.__map; window.scrollTo(0, m.scrollOf(${u}) * m.scrollMax());
        m.hold(${clock ? clock[0] + (clock[1] - clock[0]) * s : null}); __clock.tick(${1000 / FPS}); m.draw(false);
        return m.renderer.domElement.toDataURL('image/jpeg', 0.95); })()`);
      await writeFile(name(n), Buffer.from(jpg.slice(jpg.indexOf(',') + 1), 'base64'));
      if (i === card.poster[0] && f === Math.round(card.poster[1] * (count - 1))) poster = n;
      n++;
    }
    was = b;
  }
} finally { close(); }

const ffmpeg = (...args) => {
  const r = spawnSync(process.env.FFMPEG || 'ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${r.error?.message ?? 'it ended with status ' + r.status}`);
};
const scale = `scale=${WIDTH}:-2:flags=lanczos`, clip = path.join(root, story, 'card.mp4'), still = path.join(root, story, 'card.jpg');
ffmpeg('-framerate', String(FPS), '-i', path.join(frames, '%04d.jpg'), '-vf', `${scale},format=yuv420p`, '-c:v', 'libx264', '-preset', 'veryslow', '-crf', '28',
  '-movflags', '+faststart', '-an', clip);
ffmpeg('-i', name(poster), '-vf', scale, '-q:v', '4', still);
await rm(frames, { recursive: true });
for (const f of [clip, still]) console.log(`${path.relative(root, f)}: ${((await stat(f)).size / 1024).toFixed(0)} KB`);
console.log(`${n} frames, ${(n / FPS).toFixed(1)} s`);
