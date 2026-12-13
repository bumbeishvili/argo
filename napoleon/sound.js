// The sound of the march on Moscow: the guns and muskets when they fire, and the tramp of the army when it walks.
// Nothing else (no music, no wind): what is heard is what is seen. It is off until the reader turns it on with the
// button above "Explore the map" (a browser lets a page make sound only after a click).
//
// Every sound is made here, in the browser, from noise and a few tones, when the sound is first turned on:
//   a volley:   a battalion's muskets (1,000 men, one figure) going off over half a second, a ragged crackle, heard
//               from afar, with a low roll after it;
//   a cannon:   a sharp report, a deep boom and a long rumble;
//   a melee:    where the lines meet with the bayonet, a clatter of steel and wood and a roar of men shouting, as loud
//               as how many figures are fighting hand to hand in the picture;
//   the march:  thousands of feet out of step, a dull thudding on the summer road and a crunching on the snow, with
//               hooves where the horsemen walk. How loud is how many figures are striding in the picture, so the
//               tramp swells with the army and thins as it dies, and stops when it stands or is carried along by the
//               reader's scroll faster than men walk.
// Each shot is panned to where its smoke is on the screen. Shots are heard only as the scene's clock passes their
// moment at its own pace: never while the reader's scroll carries the clock on (the battle runs ahead as the reader
// leaves) or back, never in the page's dry runs of a scene, and never all at once on arriving at a stop already under way.

export function makeSound(S, scenes) {
  let ctx = null, on = false, out, wet, foot, crunch, hooves, hoofTone, volleys, cannons, clash, clashPan;
  const melee = { n: 0, x: 0 };                       // the figures fighting hand to hand this frame, and where on the screen
  const heard = new WeakMap(), voices = { small: [], big: [] }, seen = new S.THREE.Vector3();
  let lastFrame = 0;
  const stats = { small: 0, big: 0, feet: 0, horses: 0, building: 0 };             // (for the page's tests, with ?debug; and a log of each shot heard)
  if (new URLSearchParams(location.search).has('debug')) { window.__sound = stats; stats.log = []; }
  let probe = {};                                     // (what the last shot heard was, for the log)

  // ---- the button
  const style = document.createElement('style');
  style.textContent = `
#sound { all: unset; position: fixed; right: clamp(14px, 2.4vw, 30px); bottom: calc(clamp(18px, 4vh, 34px) + 41px); width: 31px; height: 31px;
         display: grid; place-items: center; border-radius: 999px; cursor: pointer; color: #cfcabe; background: rgba(20, 18, 16, .80);
         box-shadow: 0 0 0 1px rgba(255, 255, 255, .09); opacity: 0; transition: opacity .6s .3s, color .2s, background .2s; }
.ready #sound { opacity: 1; }
#sound:hover { color: #fff; background: rgba(40, 37, 33, .92); }
#sound:focus-visible { box-shadow: 0 0 0 2px var(--ink); }
#sound svg { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
#sound .waves { display: none; } #sound[aria-pressed="true"] .waves { display: inline; } #sound[aria-pressed="true"] .mute { display: none; }
@media (max-width: 640px) { #sound { top: 52px; bottom: auto; right: 12px; } }`;
  document.head.append(style);
  const button = document.createElement('button');
  button.id = 'sound'; button.type = 'button';
  button.setAttribute('aria-pressed', 'false'); button.setAttribute('aria-label', 'Sound of the guns and the march'); button.title = 'Sound: the guns and the march';
  button.innerHTML = `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 8v4h3l4 3.5v-11L6 8z" fill="currentColor" stroke-width="1.2"/>
    <path class="waves" d="M13 7.2a4 4 0 0 1 0 5.6M15.3 5a7 7 0 0 1 0 10"/><path class="mute" d="M13.5 7.5l5 5m0-5l-5 5"/></svg>`;
  document.body.append(button);
  button.addEventListener('click', () => {
    on = !on;
    button.setAttribute('aria-pressed', String(on));
    if (on && !ctx) build();
    if (!ctx) return;
    if (on) { ctx.resume(); out.gain.setTargetAtTime(0.9, ctx.currentTime, 0.08); }
    else out.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
  });
  document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : on && ctx.resume(); });

  // ---- making the sounds
  function build() {
    const t0 = performance.now();
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const sr = ctx.sampleRate;
    let seed = 12345;
    const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    const white = () => rand() * 2 - 1;
    const low = (x, hz, passes = 1) => { const a = 1 - Math.exp(-2 * Math.PI * hz / sr); for (let p = 0; p < passes; p++) { let y = 0; for (let i = 0; i < x.length; i++) x[i] = y += a * (x[i] - y); } return x; };
    const high = (x, hz) => { const lo = low(Float32Array.from(x), hz); for (let i = 0; i < x.length; i++) x[i] -= lo[i]; return x; };
    const peak = (x, to = 0.9) => { let m = 1e-9; for (const v of x) m = Math.max(m, Math.abs(v)); for (let i = 0; i < x.length; i++) x[i] *= to / m; return x; };
    const buffer = (chans) => { const b = ctx.createBuffer(chans.length, chans[0].length, sr); chans.forEach((c, k) => b.copyToChannel(c, k)); return b; };
    const noise = n => Float32Array.from({ length: n }, white);
    /** A burst of noise at t0 seconds into x, dying away over tau, `amp` loud (wrapped round the end, for loops). */
    const burst = (x, t0, tau, amp, wrap = false) => {
      const s0 = Math.floor(t0 * sr), n = Math.floor(tau * 7 * sr);
      for (let k = 0; k < n; k++) { let i = s0 + k; if (i >= x.length) { if (!wrap) break; i -= x.length; } x[i] += amp * white() * Math.exp(-k / (tau * sr)); }
    };

    // a volley: forty or so cracks, most in the first fifth of a second, the stragglers later; then a low roll
    volleys = [0, 1, 2, 3].map(() => {
      const n = Math.floor(1.9 * sr), crack = new Float32Array(n), roll = noise(n);
      for (let c = 0; c < 44; c++) burst(crack, 0.01 + 0.55 * Math.pow(rand(), 2.2), 0.003 + 0.009 * rand(), 0.3 + 0.7 * rand());
      high(low(crack, 2600, 2), 180);
      low(roll, 140, 3);
      for (let i = 0; i < n; i++) { const t = i / sr; roll[i] *= Math.min(1, t / 0.05) * Math.exp(-t / 0.45); }
      peak(roll, 0.5);
      return buffer([peak(crack.map((v, i) => v + roll[i]))]);
    });
    // a cannon: the report, the boom, the thump in the chest, and the rumble rolling away
    cannons = [0, 1, 2].map(() => {
      const n = Math.floor(4.2 * sr), x = new Float32Array(n), boom = noise(n), tail = noise(n);
      burst(x, 0, 0.012, 0.55); low(x, 2200, 2);
      low(boom, 170, 3); low(tail, 85, 3);
      const f0 = 52 + 10 * rand();
      let ph = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        ph += 2 * Math.PI * (f0 - 18 * Math.min(t, 0.6)) / sr;
        x[i] += 3.2 * boom[i] * (1 - Math.exp(-t / 0.004)) * Math.exp(-t / 0.5) + 0.8 * Math.sin(ph) * Math.exp(-t / 0.22)
              + 2.4 * tail[i] * Math.min(1, Math.max(0, t - 0.08) / 0.3) * Math.exp(-t / 1.3);
      }
      return buffer([peak(x)]);
    });
    // the march, eight seconds that go round: feet on the road, feet on the snow, hooves
    const L = 8, n = L * sr;
    const road = new Float32Array(n), snow = new Float32Array(n), hoof = new Float32Array(n);
    for (let k = 0; k < 34 * L; k++) burst(road, rand() * L, 0.018 + 0.025 * rand(), 0.4 + 0.6 * rand(), true);
    for (let k = 0; k < 5 * L; k++) burst(road, rand() * L, 0.002, 0.12 * rand(), true);            // the rattle of their kit
    low(road, 420, 2);
    for (let i = 0; i < n; i++) road[i] *= 1 + 0.22 * Math.sin(2 * Math.PI * 2 * i / sr);            // a cadence under it (two steps a second, which goes round the loop)
    for (let k = 0; k < 26 * L; k++) { const t = rand() * L; for (let g = 0; g < 5; g++) burst(snow, t + g * 0.012 * rand(), 0.006 + 0.01 * rand(), 0.2 + 0.5 * rand(), true); }
    high(low(snow, 3200, 1), 500);
    for (let k = 0; k < 14 * L; k++) {                                                              // a hoof: a knock with a little ring to it
      const t0 = rand() * L, f = 280 + 260 * rand(), amp = 0.3 + 0.7 * rand();
      for (let s = 0, s0 = Math.floor(t0 * sr); s < 0.06 * sr; s++) { const i = (s0 + s) % n; hoof[i] += amp * (0.6 * Math.sin(2 * Math.PI * f * s / sr) + 0.4 * white() * Math.exp(-s / (0.003 * sr))) * Math.exp(-s / (0.014 * sr)); }
    }
    // the melee, six seconds that go round: steel on steel, wood on wood, and the shouting
    const M6 = 6 * sr, steel = new Float32Array(M6), roar = noise(M6);
    for (let k = 0; k < 28 * 6; k++) {
      const s0 = Math.floor(rand() * M6), f = 1700 + 2800 * rand(), tau = (0.015 + 0.03 * rand()) * sr, amp = 0.2 + 0.8 * rand();
      for (let s = 0; s < tau * 5; s++) steel[(s0 + s) % M6] += amp * Math.sin(2 * Math.PI * f * s / sr) * Math.exp(-s / tau);
    }
    for (let k = 0; k < 12 * 6; k++) burst(steel, rand() * 6, 0.02 + 0.02 * rand(), 0.6 + 0.6 * rand(), true);
    high(low(roar, 900, 2), 260);
    const sway = [0, 1, 2].map(() => [0.3 + rand(), rand() * 6.3]);
    for (let i = 0; i < M6; i++) { const t = i / sr; roar[i] *= 0.55 + 0.45 * sway.reduce((m, [f, ph]) => m * (0.5 + 0.5 * Math.sin(2 * Math.PI * f * t + ph)), 1) * 2; }
    peak(steel, 0.9); peak(roar, 0.5);
    const loop = (x, to) => { const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = buffer([peak(x, to)]); src.loop = true; g.gain.value = 0; src.connect(g); src.start(0, rand() * L); return [src, g]; };

    // where it all goes: a little echo of open country, and everything a touch muffled by the distance
    out = ctx.createGain(); out.gain.value = 0;
    const press = ctx.createDynamicsCompressor(); press.threshold.value = -14; press.ratio.value = 4; press.attack.value = 0.004; press.release.value = 0.25;
    const far = ctx.createBiquadFilter(); far.type = 'lowpass'; far.frequency.value = 5200;
    far.connect(press); press.connect(out); out.connect(ctx.destination);
    const echo = ctx.createConvolver(), ir = [noise(Math.floor(2.4 * sr)), noise(Math.floor(2.4 * sr))];
    for (const c of ir) { for (let i = 0; i < c.length; i++) { const t = i / sr; c[i] *= t < 0.03 ? 0 : Math.exp(-(t - 0.03) / 0.55); } low(c, 2400, 1); }
    echo.buffer = buffer(ir);
    wet = ctx.createGain(); wet.gain.value = 0.32; wet.connect(echo); echo.connect(far);
    const dry = ctx.createGain(); dry.gain.value = 1; dry.connect(far);
    volleys.to = cannons.to = dry;

    const [a, ga] = loop(road, 0.9), [b, gb] = loop(snow, 0.9), [c, gc] = loop(hoof, 0.9);
    hoofTone = ctx.createBiquadFilter(); hoofTone.type = 'lowpass'; hoofTone.frequency.value = 2400;
    ga.connect(dry); gb.connect(dry); gc.connect(hoofTone); hoofTone.connect(dry);
    [ga, gb, gc].forEach(g => g.connect(wet));
    foot = ga; crunch = gb; hooves = gc;
    const [d, gd] = loop(steel.map((v, i) => v + roar[i % roar.length]), 0.9);
    clashPan = ctx.createStereoPanner(); gd.connect(clashPan); clashPan.connect(dry); clashPan.connect(wet);
    clash = gd;
    // a watch on the scenes: if the page stops drawing (a still picture), the march is not heard either
    setInterval(() => { if (ctx && performance.now() - lastFrame > 400) for (const g of [foot, crunch, hooves, clash]) g.gain.setTargetAtTime(0, ctx.currentTime, 0.2); }, 250);
    stats.building = Math.round(performance.now() - t0);
  }

  /** Where q is on the screen, -1 to 1 across, and whether it is in the picture at all. */
  const onScreen = q => {
    seen.set(q.x, q.y ?? S.groundY(q.x, q.z), q.z).project(S.camera);
    const x = Number.isFinite(seen.x) ? Math.max(-1, Math.min(1, seen.x)) : 0;
    return { x, inside: seen.z < 1 && Math.abs(seen.x) < 1.1 && Math.abs(seen.y) < 1.1 };
  };
  /** The sound is never let stop the story: whatever goes wrong in it, it falls silent and the page goes on. */
  const safe = f => (...a) => { try { return f(...a); } catch (e) { console.warn('sound off:', e); on = false; button.hidden = true; if (ctx) out.gain.value = 0; } };
  /** One shot, from the sounds in `list`. However many fire together each is heard, a little quieter the more there
      are still sounding (up to a limit, past which the din is no louder for one more). */
  function play(list, q, big) {
    const kind = big ? 'big' : 'small', now = performance.now(), ringing = voices[kind] = voices[kind].filter(end => end > now);
    if (ringing.length >= (big ? 14 : 24)) return;
    const s = onScreen(q), src = ctx.createBufferSource(), g = ctx.createGain(), pan = ctx.createStereoPanner();
    src.buffer = list[Math.floor(Math.random() * list.length)];
    src.playbackRate.value = (big ? 0.9 : 0.94) + Math.random() * 0.12;
    g.gain.value = (big ? 0.85 : 0.42) * (s.inside ? 1 : 0.35) * (0.8 + 0.2 * Math.random()) / Math.sqrt(1 + ringing.length / 4);
    pan.pan.value = s.x * 0.75;
    src.connect(g); g.connect(pan); pan.connect(list.to); pan.connect(wet);
    ringing.push(now + 1000 * src.buffer.duration / src.playbackRate.value); stats[kind]++;
    stats.log?.push({ at: Math.round(now), big, inside: s.inside, x: +s.x.toFixed(2), km: +S.told().toFixed(1), ...probe });
    src.start(ctx.currentTime + Math.random() * 0.03);
  }

  return {
    shot: safe(shot), fights: safe(fights), frame: safe(frame),
  };

  /** A gun or a musket fired at the moments `shots` (seconds of its scene's clock), its muzzle at q: heard as each
      moment is passed. c and first say which piece of the scene's smoke it is, to know it again next frame. */
  function shot(c, first, shots, t, q, big) {
    let last = -1e9;
    for (const w of shots) if (t >= w && w > last) last = w;
    let mine = heard.get(c);
    if (!mine) heard.set(c, mine = new Map());
    if (S.dry()) return;
    const was = mine.get(first), now = performance.now();
    mine.set(first, { last, t, at: now });
    if (!was || last === was.last || last < -1e8) return;             // the first sight of it (a scene come upon mid-battle), or nothing new
    if (!on || !ctx || t - last > 0.25) return;                         // turned off, or passed long ago (a jump of the clock)
    // the clock taken back, or run on faster than time by the reader's scroll (a battle left behind): seen, not heard
    if (t < was.t || t - was.t > 1.5 * (now - was.at) / 1000 + 0.02) {
      stats.log?.push({ refused: true, at: Math.round(now), big, t: +t.toFixed(3), wasT: +was.t.toFixed(3), real: +((now - was.at) / 1000).toFixed(3), km: +S.told().toFixed(2) });
      return;
    }
    if (stats.log) probe = { t: +t.toFixed(2), last: +last.toFixed(2), was: +was.last.toFixed(2), first };
    play(big ? cannons : volleys, q, big);
  }
  /** A figure at q fighting hand to hand this frame. */
  function fights(q) { if (S.dry()) return; melee.n++; melee.x += onScreen(q).x; }
  /** Every frame, after the scenes: the tramp of all who are striding in the scenes on the stage, and the melee. */
  function frame() {
    lastFrame = performance.now();
    const fighting = melee.n, mx = fighting ? melee.x / fighting : 0;
    melee.n = melee.x = 0;
    stats.fighting = fighting;
    if (!on || !ctx) return;
    const now = ctx.currentTime;
    clash.gain.setTargetAtTime(0.5 * Math.min(1, Math.sqrt(fighting / 12)), now, 0.3);
    clashPan.pan.setTargetAtTime(mx * 0.7, now, 0.3);
    const all = new Set();
    for (const sc of scenes) if (sc.group.visible) { for (const c of sc.group.userData.crowds || []) all.add(c); for (const c of sc.crowds || []) all.add(c); }
    let feet = 0, horses = 0;
    for (const c of all) {
      if (!c.walking) continue;
      const mounted = /horse|cuirassier$|lancer$|hussar$|cossack/.test(c.mesh.geometry.name);
      let k = 0;
      for (let i = 0; i < c.count; i++) if (c.shown[i] && c.seeds[i * 4 + 1] > 0.04) k++;
      if (mounted) horses += k; else feet += k;
    }
    stats.feet = feet; stats.horses = horses;
    const snow = S.snow(), march = Math.min(1, Math.sqrt(feet / 300));
    foot.gain.setTargetAtTime(0.42 * march * (1 - snow), now, 0.25);
    crunch.gain.setTargetAtTime(0.30 * march * snow, now, 0.25);
    hooves.gain.setTargetAtTime(0.30 * Math.min(1, Math.sqrt(horses / 60)), now, 0.25);
    hoofTone.frequency.setTargetAtTime(2400 - 1700 * snow, now, 0.5);
  }
}
