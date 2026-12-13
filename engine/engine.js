// The engine of the scroll stories: a relief map, a ship (or a company on foot) moving along a road as the reader
// scrolls, and at each stop the story acted out by small painted pieces on the map; moving the mouse leans the camera.
//
// A story's page (argo/index.html, cortes/index.html) loads story.css, page.js (the frame round the map, up at once)
// and this module, and nothing else. Everything else comes from beside that page: web/map.json (the road, the stops and their text, the light), the pictures and
// heights the tools bake (web/lit.jpg, web/names.png, made by tools/build_scene.py -- <story> --bake and
// tools/build_web.py), the ship and the sculpted figures, and scenes.js, which acts each stop (see stagecraft.js).
// What is lit here, per frame, to match the baked light: the ship, the pieces of the story, the shadows they throw on
// the sheet, the water the ship moves, a land turned to gold if the story asks for it, the graticule, the larger names
// that take over in the wide views (web/names_far.png), and the lens blur.
//
// Open through a local server (browsers will not read the map files from a double-clicked page):
//     python3 -m http.server 8000      then  http://localhost:8000/
import * as THREE from 'three';
import * as K from './kit.js';


const FOV = 30;                       // vertical field of view of the camera, degrees
const MOVING_SCALE = 0.64;            // while the view moves, draw at this fraction of full size; draw sharp when it rests
const MOVING_PIXELS = 2.3e6;          // ...and never more than this many pixels, however large the window
const SETTLE_MS = 130;                // how long the view must rest before the sharp picture
const FOLLOW_S = 0.26;                // how softly the story follows the scroll bar (seconds to close most of the gap)
const LENS = { story: 0.4, explore: 0.25 };            // how strongly what lies before and behind the action is blurred (1 was the first, too strong; 0.5 still blurred ships the eye was on)
const ROAM = { near: 0.13, tiltNear: 48, tiltFar: 12, wheel: 0.0016, glide: 0.16 };   // "Explore the map": nearest distance, tilt close in and far out (degrees from straight down), wheel speed, how long a push carries on (s)
const GRID = { sea: 0.34, land: 0.06, km: 0.32 };       // the graticule: how much it darkens the sea and the land, and how wide a line is on the sheet (km; never under about a pixel)
const FAR_NAMES = { above: 1.0, below: 0.93, fade: 0.22, lift: 0.6 };   // the larger names of the wide views: the camera height (sheet units) above which they take over and below which they hand back, how long the change takes (s), and the part of the sun they keep in shade
const NAMES_GONE = 48;                                  // how many pieces of the map's lettering in the window can be out of the way at once (of the page's words, or turned over)
const DIM = 0.05;                                        // how much the rest of the picture dims round the place where a stop's story is acted out
const PATIENCE = 0.8;                                    // seconds the heading stays where it is while something covers it, before it moves (so it does not jump about as the view leans)
const NUDGE = { read: 1.2, word: 0.3, rest: 0.8 };      // the hint to scroll on comes once a stop's last line has been up long enough to read (seconds, and seconds a word) and the reader has not scrolled for `rest` seconds
const DRY = { until: 46, step: 0.5 };                    // the run through each scene when it first comes on stage: how many seconds of it, in what steps
// A walker's stride (Crowd.stride), in its own heights: a stride (two steps) is `walk` long and `grow` longer for each
// height a second it goes, and never taken more than `most` times a second (a runner lengthens his stride); its legs
// swing [a + b * pace, at most c] radians, from nothing when it barely moves (`from`), and close again when it is
// carried along faster than anyone runs (`carried`); `soft`: seconds over which its pace is felt.
const STRIDE = { walk: 0.8, grow: 0.3, most: 1.4, swing: [0.42, 0.12, 0.75], from: [0.04, 0.3], carried: [2.8, 4.2], soft: 0.12 };
const LEAN = { yaw: 0.085, pitch: 0.04, soft: 0.45 };   // how far the mouse leans the camera (radians), and how softly
const SCREENS_PER_LEG = 240;          // km of sailing per screen of scrolling, before the limits below
const STROKE_KM = 13;                 // the oars make one stroke every this many km of map
const TILT_MAX = 62;                  // the camera never looks flatter than this many degrees from straight down,
                                      // and never further out than the sheet reaches: its edge is never in the picture
const DRAFT = 0.010;                  // how deep the hull sits in the water, in ship lengths
const BOB = { pitch: 0.75, roll: 1.6, heave: 0.0030, every: 5.5 };   // at rest: degrees, degrees, ship lengths, seconds a swell
const GOLD_S = 3.4;                   // seconds for the gold to spread over the land the story turns to gold
// A story that draws a chart over its map (map.chart: web/chart.png, web/chart_at.png): its band comes up from a faint wash in
// the close views to full strength as the camera rises (camera heights, sheet units), its ink only from further off
const CHART = { band: [0.07, 0.42], bandNear: 0.30, ink: [0.20, 0.48], soft: [6, 6, 4] };
// A story with no ship (map.ship absent): a stand-in with nothing to draw, so the rest of the page need not ask
const NO_SHIP = { vertices: 3, triangles: 1, floats_per_vertex: 16, sweep: 0, lift: 0, hull: { x0: -0.4, x1: 0.4, beam: 0.1, power: 0.5, stem: 0.3 },
  rail: [[-0.5, 0.1], [0.5, 0.1]], sails: [{ top: 0.4, drop: 0.2, half: 0.1, x: 0, billow: 0 }], masts: [0], top: [0, 0.5], low: 0.1 };
const canvas = document.getElementById('c');
const msg = document.getElementById('msg');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
// Every colour in here is already a finished, display-ready colour. Nothing may convert it.
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setClearColor(0x141311, 0);  // alpha carries distance; 0 means "nothing there"
renderer.autoClear = false;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(FOV, 1, 0.02, 40);
camera.layers.enable(1);                // the pieces of the story are on layer 1
const controls = { target: new THREE.Vector3() };   // what the camera looks at

// ---------------------------------------------------------------- loading

// How much of the map has come. Each file counts by its size (taken from the server where it says, otherwise from what the
// story's map.json says it weighs, in bytes); the downloads fill the first nine tenths and setting the map up the rest.
const WEIGH = {};
const coming = { got: {}, setUp: 0, shown: 0, t0: performance.now(), pct: document.getElementById('pct'), bar: document.getElementById('bar') };
function progress(setUp) {
  if (setUp !== undefined) coming.setUp = setUp;
  let have = 0, all = 0;
  for (const k in WEIGH) { const g = coming.got[k]; all += WEIGH[k]; if (g) have += WEIGH[k] * Math.min(1, g.have / Math.max(g.all, g.have, 1)); }
  const p = Math.max(coming.shown, Math.min(100, Math.floor(have / all * 90 + coming.setUp * 10)));
  if (p === coming.shown || !coming.pct?.isConnected) return;
  coming.shown = p;
  coming.pct.textContent = p + '%';
  coming.bar.setAttribute('aria-valuenow', p);
  coming.bar.firstElementChild.style.transform = `scaleX(${p / 100})`;
}
const breathe = () => new Promise(r => setTimeout(r, 30));     // lets the page draw the new figure before the next heavy step
async function loadBytes(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' ' + r.status);
  const g = coming.got[url] = { have: 0, all: (!r.headers.get('content-encoding') && +r.headers.get('content-length')) || WEIGH[url] || 0 };
  if (!r.body) { const b = await r.arrayBuffer(); g.have = g.all = b.byteLength; progress(); return b; }
  const reader = r.body.getReader(), parts = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); g.have += value.length; progress();
  }
  g.all = g.have; progress();
  const out = new Uint8Array(g.have);
  let o = 0;
  for (const part of parts) { out.set(part, o); o += part.length; }
  return out.buffer;
}

async function loadImage(url) {       // fetched as bytes, so that its coming can be counted, then handed to the browser to read
  const src = URL.createObjectURL(new Blob([await loadBytes(url)], { type: url.endsWith('.png') ? 'image/png' : 'image/jpeg' })), img = new Image();
  try { await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error(url + ' could not be read')); img.src = src; }); }
  finally { URL.revokeObjectURL(src); }
  return img;
}

async function loadTexture(url, premultiplied) {
  let tex = new THREE.Texture(await loadImage(url));
  const max = renderer.capabilities.maxTextureSize;
  if (tex.image.width > max || tex.image.height > max) {       // older GPUs: shrink to what they can hold
    const k = max / Math.max(tex.image.width, tex.image.height);
    const cv = document.createElement('canvas');
    cv.width = Math.floor(tex.image.width * k); cv.height = Math.floor(tex.image.height * k);
    cv.getContext('2d').drawImage(tex.image, 0, 0, cv.width, cv.height);
    tex = new THREE.CanvasTexture(cv);
  }
  tex.colorSpace = THREE.NoColorSpace;
  tex.premultiplyAlpha = premultiplied;                         // so text edges filter cleanly, with no dark fringe
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  tex.needsUpdate = true;
  return tex;
}

/** A height field as a mesh. heights[row * nx + col], row 0 on the north edge. x east, y up, z south. */
function gridGeometry(nx, ny, cell, heights, zScale, lift, W, H) {
  const pos = new Float32Array(nx * ny * 3);
  let p = 0;
  for (let j = 0; j < ny; j++) {
    const z = (j + 0.5) * cell - H / 2;
    for (let i = 0; i < nx; i++) {
      pos[p++] = (i + 0.5) * cell - W / 2;
      pos[p++] = heights[j * nx + i] * zScale + lift;
      pos[p++] = z;
    }
  }
  const idx = new Uint32Array((nx - 1) * (ny - 1) * 6);
  let q = 0;
  for (let j = 0; j < ny - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
      idx[q++] = a; idx[q++] = c; idx[q++] = b;
      idx[q++] = b; idx[q++] = c; idx[q++] = d;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

// ---------------------------------------------------------------- shaders: the sheet

// The shadows the ship and the pieces throw: looked up in a depth picture of them taken from the sun.
const SHADOW = /* glsl */`
  uniform highp sampler2DShadow uShadowMap;    // "is this point behind what the sun sees here": answered already smoothed between neighbours
  uniform sampler2D uShadowFar;                // the same picture as plain distances, to learn how far off the thing in the way stands
  uniform sampler2D uShadowNear;               // a small picture of it: the nearest thing to the sun anywhere round each place
  uniform mat4 uShadowMat;
  uniform float uShadowTexel, uShadowSoft, uShadowDepth;
  const vec2 SUN_TAPS[16] = vec2[16](vec2(0.1768, 0.0000), vec2(-0.2258, 0.2068), vec2(0.0346, -0.3938), vec2(0.2846, 0.3712), vec2(-0.5222, -0.0924), vec2(0.4947, -0.3147), vec2(-0.1655, 0.6155), vec2(-0.3156, -0.6076), vec2(0.6846, 0.2500), vec2(-0.7123, 0.2940), vec2(0.3434, -0.7337), vec2(0.2537, 0.8089), vec2(-0.7647, -0.4432), vec2(0.8971, -0.1972), vec2(-0.5475, 0.7788), vec2(-0.1265, -0.9761));
  // How much of the sun the ship or a piece keeps off this point (0..1). bias: metres of the model.
  // Sixteen looks in a fixed even disc, each one smooth in itself: no grain, so nothing crawls or flickers when the view moves.
  float shipShadow(vec3 world, float bias) {
    vec4 sc = uShadowMat * vec4(world, 1.0);
    if (sc.x <= 0.0 || sc.x >= 1.0 || sc.y <= 0.0 || sc.y >= 1.0 || sc.z >= 1.0) return 0.0;
    float z = sc.z - bias / uShadowDepth;
    // most of the sheet has nothing between it and the sun anywhere near: one look settles that, and the rest is skipped
    if (z <= textureLod(uShadowNear, sc.xy, 0.0).r - 0.001) return 0.0;
    // further from what casts it, softer: the distance is looked for at the point and at four places round it
    float gap = max(z - textureLod(uShadowFar, sc.xy, 0.0).r, 0.0);
    for (int i = 0; i < 4; i++) gap = max(gap, z - textureLod(uShadowFar, sc.xy + SUN_TAPS[3 + i * 4] * 4.5 * uShadowTexel, 0.0).r);
    float spread = 1.3 + min(gap * uShadowSoft, 7.0);
    float lit = 0.0;
    for (int i = 0; i < 16; i++) lit += textureLod(uShadowMap, vec3(sc.xy + SUN_TAPS[i] * spread * uShadowTexel, z), 0.0);
    return 1.0 - lit / 16.0;
  }`;
// A colour of the baked picture as it would have come out had its light been k times what it was: back through
// the bake's own tone curve, and forward again. A shadow drawn this way is as dark as the bake would have made it.
const RELIGHT = /* glsl */`
  uniform sampler2D uTone, uToneBack;
  uniform vec2 uToneStops;
  vec3 relit(vec3 c, vec3 k) {
    c = clamp(c, 0.0, 1.0) * (255.0 / 256.0) + 0.5 / 256.0;
    vec3 t = vec3(texture2D(uToneBack, vec2(c.r, 0.5)).r, texture2D(uToneBack, vec2(c.g, 0.5)).r, texture2D(uToneBack, vec2(c.b, 0.5)).r);
    t = clamp(t + log2(max(k, vec3(1e-3))) / (uToneStops.y - uToneStops.x), 0.0, 1.0) * (255.0 / 256.0) + 0.5 / 256.0;
    return vec3(texture2D(uTone, vec2(t.r, 0.5)).r, texture2D(uTone, vec2(t.g, 0.5)).r, texture2D(uTone, vec2(t.b, 0.5)).r);
  }`;
// The baked picture's own tone curve, so that whatever the page lights itself lands on the same tones.
// (uTone and uToneStops are declared by whoever uses it.)
const TONE = /* glsl */`
  vec3 tone(vec3 lin) {
    vec3 t = clamp((log2(max(lin, 1e-6) / 0.18) - uToneStops.x) / (uToneStops.y - uToneStops.x), 0.0, 1.0) * (255.0 / 256.0) + 0.5 / 256.0;
    return vec3(texture2D(uTone, vec2(t.r, 0.5)).r, texture2D(uTone, vec2(t.g, 0.5)).r, texture2D(uTone, vec2(t.b, 0.5)).r);
  }`;
const NOISE = /* glsl */`
  float sq(float x) { return x * x; }          // never sq(x): it has no answer for a negative x
  float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
  }`;
// Paint that works by multiplying what lies under it (foam lightens the paper, a pool darkens it), so it
// keeps the paper's grain and whatever shade falls there. The blend is  under * (rgb + a).
const FACTOR = /* glsl */`
  vec4 factorOut(vec3 f) { float a = min(min(f.r, min(f.g, f.b)), 1.0); return vec4(f - a, a); }`;
const FACTOR_BLEND = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
  blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

// The sheet is textured straight down, exactly as Blender projected it: u,v come from x,z.
const VERT = /* glsl */`
  uniform vec2 uSize;
  attribute float aSun;                        // the ground only: how squarely it faces the sun (0..1)
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vDist, vSun;
  void main() {
    vUv = vec2(position.x / uSize.x + 0.5, 0.5 - position.z / uSize.y);
    vWorld = position; vSun = aSun;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;
const GROUND_FRAG = /* glsl */`
  uniform sampler2D uMap, uShade, uGoldMap, uHide;
  uniform vec3 uTable, uSunE, uSky;
  uniform vec2 uSize, uGoldFrom;
  uniform vec4 uGrid, uGridInk;
  uniform mat4 uHideMat;
  uniform float uGold, uTime;
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vDist, vSun;
  ${SHADOW}
  ${RELIGHT}
  ${TONE}
  ${NOISE}
  #ifdef CHART
  uniform sampler2D uChart, uChartAt;
  uniform vec4 uChartK;                        // km told, the band's strength, the ink's, km for one step of uChartAt
  uniform vec3 uChartSoft;
  uniform float uChartAll;                     // how much of the rest of the chart, not yet come to, is shown (the opening view)
  #endif
  #ifdef SNOW
  uniform float uSnow;
  #endif
  void main() {
    vec2 e = max(-vUv, vUv - 1.0);
    float past = max(max(e.x, e.y), 0.0);     // how far beyond the sheet's edge, in sheet widths
    vec3 c = texture2D(uMap, clamp(vUv, 0.0, 1.0)).rgb;
    if (past > 0.0) c = mix(c, uTable * (1.0 - 0.6 * exp(-past / 0.004)), smoothstep(0.0, 0.0006, past));
    float land = smoothstep(0.0002, 0.0011, vWorld.y);
  #ifdef SNOW
    // snow: it lies first in patches, then nearly everywhere, lit as the ground under it is lit
    if (uSnow > 0.0) {
      float n = vnoise(vUv * vec2(260.0, 165.0)) * 0.55 + vnoise(vUv * vec2(1400.0, 890.0)) * 0.30 + vnoise(vUv * vec2(5200.0, 3300.0)) * 0.15;
      float t = 0.92 - uSnow * 0.95;
      float cover = land * smoothstep(t, t + 0.10, n) * (0.55 + 0.4 * uSnow);
      vec3 lightHere = uSunE * vSun * texture2D(uShade, vUv).r + uSky;
      c = mix(c, tone(vec3(0.74, 0.77, 0.83) * lightHere), cover);
    }
  #endif

    // The graticule is drawn here and not left to the baked picture, where a hairline is lost in a wide view
    // and goes soft in a close one. It is as wide as a printed line would be, but never under about a pixel,
    // and it is ink: it multiplies the paper, so it keeps the paper's grain and shade. Clear on the sea, a whisper on land.
    vec2 deg = vec2(uGrid.x + vWorld.x * uGrid.y, degrees(atan(sinh(uGrid.z - vWorld.z * uGrid.w)))) / uGridInk.x;   // in lines
    vec2 perPx = max(fwidth(deg), 1e-7);
    vec2 wide = clamp(uGridInk.w / perPx, 0.6, 1.4);                                        // half a line's width, in pixels
    vec2 off = abs(fract(deg + 0.5) - 0.5) / perPx;                                         // pixels to the nearest line each way
    vec2 on = 1.0 - smoothstep(wide - 0.5, wide + 0.5, off);
    c *= 1.0 - max(on.x, on.y) * mix(uGridInk.y, uGridInk.z, land) * step(past, 0.0);
  #ifdef CHART
    // Minard's chart: each piece drawn once the march has come as far as it (uChartAt, in steps of uChartK.w km). The band
    // going out is tan, keeping the relief's light and shade (fainter on snow); the band coming back is black ink, and
    // so is his lettering. Close to, the band coming back stays strong enough to read as the way the column walks.
    {
      vec3 cov = texture2D(uChart, vUv).rgb * max(clamp((uChartK.x - texture2D(uChartAt, vUv).rgb * 255.0 * uChartK.w) / uChartSoft, 0.0, 1.0), vec3(uChartAll));
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722)), tan = cov.r * uChartK.y * (1.0 - 0.6 * cov.g);
      #ifdef SNOW
        tan *= 1.0 - 0.5 * uSnow;
      #endif
      c = mix(c, vec3(0.86, 0.69, 0.50) * clamp(l / 0.46, 0.55, 1.25), tan);
      c *= 1.0 - cov.g * mix(0.55, 0.86, uChartK.y) * max(uChartK.y, 0.7);
      c *= 1.0 - cov.b * 0.85 * uChartK.z;
    }
  #endif

    // the land turns to gold (the Argo's Colchis): it spreads from the river mouth like leaf being laid, keeps the relief's own
    // light and shade, and glints as the eye moves over it.
    if (uGold > 0.0) {
      float m = texture2D(uGoldMap, vUv).r * land;
      if (m > 0.004) {
        vec2 d = (vUv - uGoldFrom) * vec2(uSize.x / uSize.y, 1.0);                    // in sheet heights
        float far = length(d) + (vnoise(vUv * vec2(520.0, 232.0)) - 0.5) * 0.034 + (vnoise(vUv * vec2(1900.0, 850.0)) - 0.5) * 0.012;
        float front = uGold * 0.275 - 0.02;
        float g = m * smoothstep(front, front - 0.016, far);
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        vec3 gold = mix(vec3(0.150, 0.075, 0.018), vec3(0.80, 0.555, 0.135), smoothstep(0.02, 0.40, l));
        gold = mix(gold, vec3(1.0, 0.87, 0.47), smoothstep(0.36, 0.84, l));
        float sweep = fract(uTime * 0.085) * 1.5 - 0.45;                                 // a slow sheen crossing the leaf
        gold *= 1.0 + 0.20 * exp(-sq((d.x * 0.8 + d.y * 0.6 - sweep) / 0.045));
        vec2 q = vWorld.xz / 0.0011, id = floor(q);                                       // glints: a grain here and there, each in its own place, on its own beat
        float r = hash21(id), seen = clamp(1.5 - fwidth(q.x) * 1.5, 0.0, 1.0);
        vec3 eye = normalize(cameraPosition - vWorld);
        float beat = sin(uTime * (0.9 + 2.2 * r) + r * 50.0 + dot(eye.xz, vec2(cos(r * 6.2832), sin(r * 6.2832))) * 26.0);
        vec2 e = fract(q) - (0.5 + 0.6 * (vec2(hash21(id + 3.1), hash21(id + 5.9)) - 0.5));
        e = mat2(cos(r * 3.1416), -sin(r * 3.1416), sin(r * 3.1416), cos(r * 3.1416)) * e;
        float spark = max(0.0, 1.0 - abs(e.x * e.y) * 420.0 - dot(e, e) * 9.0);              // a small four-pointed spark, not a disc
        float glint = smoothstep(0.93, 1.0, beat) * step(0.8, hash21(id + 7.7)) * spark * spark * seen;
        gold += glint * vec3(1.0, 0.94, 0.72) * 0.85;
        c = mix(c, gold, g * 0.95);
        c += m * exp(-abs(far - front) / 0.007) * step(uGold, 0.998) * vec3(1.0, 0.82, 0.42) * 0.55;   // the bright edge of the leaf as it is laid
      }
    }
    // What stands on the sheet takes light from it: the sun, where its shadow falls (s), and some of the sky
    // close round its foot (hide). Each takes away only what the bake put there: on a slope that faces the sun
    // a shadow is deep, on ground already in shade there is only the sky left to lose.
    float s = shipShadow(vWorld, 0.0005);
    vec4 hq = uHideMat * vec4(vWorld, 1.0);
    float hide = 0.0;
    if (hq.x > 0.0 && hq.x < 1.0 && hq.y > 0.0 && hq.y < 1.0) {
      vec4 hv = textureLod(uHide, hq.xy, 0.0);
      float foot = hv.g * 0.05 - 0.004;                                        // the level those things stand on
      // never all of the sky: light comes in under a bough or a belly from the sides, and off the ground round about
      hide = 0.6 * hv.r * (1.0 - smoothstep(0.0012, 0.0050, abs(vWorld.y - foot)));
    }
    if (s + hide > 0.0) {
      vec3 sun = uSunE * vSun * texture2D(uShade, vUv).r;                      // the sun this ground had in the bake
      float l = max(dot(c, vec3(0.2126, 0.7152, 0.0722)), 0.004);                 // by its brightness, so the colour keeps its hue (the gold stays gold)
      c = mix(c, c * relit(vec3(l), (sun * (1.0 - s) + uSky * (1.0 - hide)) / (sun + uSky)) / l, smoothstep(0.0, 0.03, s + hide));
    }
    gl_FragColor = vec4(c, vDist);            // alpha = distance from the lens
  }`;
const NAMES_FRAG = /* glsl */`
  uniform sampler2D uMap, uFar, uShade;
  uniform vec3 uSunE, uSky;
  uniform vec4 uGone[${NAMES_GONE}], uGoneTurn[${NAMES_GONE}];
  uniform int uGoneN;
  uniform float uSunUp, uFarMix, uFarLift, uChartFade;
  varying vec2 vUv;
  varying vec3 vWorld;
  ${SHADOW}
  ${RELIGHT}
  ${TONE}
  void main() {
    // Two sets of names. The one Cycles lit is sized for the close views; from far off it is too small to read,
    // so a larger set takes its place there: plain ink, given the light the sheet has at this spot.
    vec4 t = texture2D(uMap, vUv) * (1.0 - uFarMix) * (1.0 - uChartFade);   // (and where a chart's own lettering comes up, it gives way to that)
    vec4 f = texture2D(uFar, vUv) * uFarMix;
    if (t.a + f.a < 0.004) discard;
    // A name gives way, all of it, where the page's own words stand, so that no text lies on other text. uGone is
    // the room of each name that is out of the way just now (its centre on the sheet, half its length and height);
    // uGoneTurn the way it runs, how far gone it is, and which of the two sets it belongs to.
    vec2 gone = vec2(0.0);
    for (int i = 0; i < ${NAMES_GONE}; i++) {
      if (i >= uGoneN) break;
      vec4 turn = uGoneTurn[i];
      vec2 d = vWorld.xz - uGone[i].xy;
      vec2 q = abs(vec2(d.x * turn.x + d.y * turn.y, d.y * turn.x - d.x * turn.y)) - uGone[i].zw;
      if (max(q.x, q.y) < 0.0) gone = max(gone, turn.w < 0.5 ? vec2(turn.z, 0.0) : vec2(0.0, turn.z));
    }
    t *= 1.0 - gone.x; f *= 1.0 - gone.y;
    vec3 sun = uSunE * uSunUp * texture2D(uShade, vUv).r;                       // the sun this ground had in the bake
    // (in deep shade the larger names keep a part of the sun, as print has to stay readable there)
    if (f.a > 0.0) t = vec4(tone(pow(f.rgb / f.a, vec3(2.2)) * (max(sun, uSunE * uSunUp * uFarLift) + uSky)) * f.a, f.a) + t * (1.0 - f.a);
    if (t.a < 0.004) discard;
    float s = shipShadow(vWorld, 0.0005);       // a shadow that crosses a name darkens the name as well
    if (s > 0.0) { float l = max(dot(t.rgb, vec3(0.2126, 0.7152, 0.0722)) / t.a, 0.004); t.rgb *= relit(vec3(l), (sun * (1.0 - s) + uSky) / (sun + uSky)) / l; }
    gl_FragColor = t;
  }`;
// The road sailed so far, as red ink: it multiplies what is under it, so it takes the paper's grain and shade. It
// runs out behind her, and is not drawn under or close round any ship (uShips: x, z, how far round), where a dash
// of it would stick out from under her hull.
const ROAD_SHIPS = 16;
const ROAD_VERT = /* glsl */`
  attribute vec2 aAlong;                      // km sailed, and -1..1 across the line
  varying vec2 vAlong, vXZ;
  void main() { vAlong = aAlong; vXZ = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const ROAD_FRAG = /* glsl */`
  uniform float uSailed;
  uniform vec3 uInk;
  uniform vec3 uShips[${ROAD_SHIPS}];
  uniform int uShipsN;
  varying vec2 vAlong, vXZ;
  void main() {
    float w = fwidth(vAlong.x) * 1.2;
    float dash = abs(fract(vAlong.x / 15.0) - 0.5);                 // 9 km of ink, 6 km of paper
    float cover = (1.0 - smoothstep(0.30 - w / 15.0, 0.30 + w / 15.0, dash))
                * (1.0 - smoothstep(0.55, 1.0, abs(vAlong.y)))
                * (1.0 - smoothstep(uSailed - 14.0, uSailed, vAlong.x));
    for (int k = 0; k < ${ROAD_SHIPS}; k++) {
      if (k >= uShipsN) break;
      cover *= smoothstep(uShips[k].z * 0.75, uShips[k].z, distance(vXZ, uShips[k].xy));
    }
    gl_FragColor = vec4(mix(vec3(1.0), uInk, cover * 0.92), 1.0);
  }`;

// ---------------------------------------------------------------- shaders: the water she moves

// Her wake: a ribbon laid along the way she has come. Foam stays where it was churned and fades with
// age; each oar leaves a ring that widens behind her.
const WAKE_VERT = /* glsl */`
  attribute vec4 aWake;                       // km along the road where it was laid, -1..1 across, when, how hard she was going
  varying vec4 vWake;
  varying vec2 vKm;
  void main() { vWake = aWake; vKm = position.xz * 1000.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const WAKE_FRAG = /* glsl */`
  uniform float uTime, uKm, uHalf, uOars;
  varying vec4 vWake;
  varying vec2 vKm;
  ${NOISE}
  ${FACTOR}
  void main() {
    float age = max(uTime - vWake.z, 0.0), y = vWake.y * uHalf, astern = abs(uKm - vWake.x);
    float life = vWake.w * exp(-age / 2.6) * (1.0 - smoothstep(170.0, 330.0, astern));
    float n = vnoise(vKm * 0.5) * 0.6 + vnoise(vKm * 1.6 + 9.0) * 0.4;
    float band = 1.0 - smoothstep(2.6 + age * 0.7, 4.4 + age * 1.5, abs(y));                        // the churned water astern
    float foam = band * smoothstep(0.62 - 0.42 * life, 0.80 - 0.25 * life, n + 0.1);
    float edge = exp(-sq((abs(y) - 4.0 - age * 1.4) / (0.7 + age * 0.35))) * 0.55 * (1.0 - smoothstep(7.0, 11.0, 4.0 + age * 1.4));   // its two bright edges, drifting apart and gone before the ribbon's edge
    vec2 o = vec2((fract(vWake.x / 6.5) - 0.5) * 6.5, abs(y) - 8.6);                                // oar puddles, a pair every half stroke
    float ring = exp(-sq((length(o) - 0.7 - age * 1.0) / (0.32 + age * 0.14))) * exp(-age / 1.5);
    float white = clamp(life * (foam + edge * smoothstep(0.3, 0.6, n)) + vWake.w * ring * 0.8 * uOars, 0.0, 1.0);
    white *= 1.0 - smoothstep(0.55, 1.0, abs(vWake.y));
    gl_FragColor = factorOut(vec3(1.0 + 0.46 * white));
  }`;
// The water round the hull, drawn in the ship's own frame: rings lapping outwards while she lies still,
// a bow wave and foam along her sides when she moves.
const HULL_VERT = /* glsl */`
  varying vec2 vL, vKm;
  void main() {
    vL = position.xz;                          // ship lengths: x towards the bow, z to starboard
    vec4 w = modelMatrix * vec4(position, 1.0);
    vKm = w.xz * 1000.0;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const HULL_FRAG = /* glsl */`
  uniform float uTime, uGo, uFast, uDir, uOpen, uRough;
  uniform vec4 uHull;                          // her body (ship.json): stern and bow, half her breadth, how full she is
  uniform float uStem;                         // where her stem cuts the water
  varying vec2 vL, vKm;
  ${NOISE}
  ${FACTOR}
  float halfBeam(float x) { return uHull.z * pow(max(sin(3.14159 * clamp((x - uHull.x) / (uHull.y - uHull.x), 0.0, 1.0)), 0.0), uHull.w); }
  void main() {
    float cx = clamp(vL.x, uHull.x, uHull.y);
    float d = length(vec2(vL.x - cx, max(abs(vL.y) - halfBeam(cx), 0.0)));        // how far outside the hull
    float n = vnoise(vKm * 0.55) * 0.6 + vnoise(vKm * 1.8 + 7.0) * 0.4;
    float f = 1.0;
    // lying still: slow rings spreading from the hull as she rocks
    float calm = (1.0 - uGo) + uRough;
    // (faint and close together, broken up by the noise: a strong first ring read as a line drawn round her)
    float ring = sin(d * 110.0 - uTime * (1.25 + 2.0 * uRough) + n * 4.0);
    float lap = calm * exp(-d / (0.10 + 0.2 * uRough)) * smoothstep(0.0, 0.02, d) * smoothstep(0.25, 0.65, n);
    f += lap * (0.12 * pow(max(ring, 0.0), 1.7) - 0.05 * max(-ring, 0.0)) * (1.0 - 0.7 * uRough);
    // in a storm the sea round her is broken water, not rings
    f += uRough * exp(-d / 0.55) * smoothstep(0.0, 0.02, d) * (0.30 * smoothstep(0.52, 0.80, vnoise(vKm * 0.9 + vec2(uTime * 1.1, uTime * 0.6))) - 0.10 * smoothstep(0.55, 0.2, vnoise(vKm * 0.6 - uTime * 0.5)));
    // a line of foam along the hull, always
    f += (0.30 + 0.30 * uGo + 0.3 * uRough) * exp(-d / 0.011) * smoothstep(0.22, 0.7, n + 0.25);
    // under way: the bow wave, two arms opening from the stem, with a trough inside each
    float x = vL.x * uDir, ax = uStem - x;     // ax: how far abaft the stem
    float back = max(ax, 0.0), arm = 0.010 + back * 0.36, w = 0.011 + back * 0.045, side = abs(vL.y);
    float e = (side - arm) / w, fade = uGo * exp(-back / (0.5 + 1.0 * uFast)) * smoothstep(-0.04, 0.02, ax);
    f += fade * exp(-e * e) * (0.34 + 0.40 * smoothstep(0.3, 0.75, n));
    f -= fade * 0.15 * exp(-sq((side - arm + w * 1.9) / (w * 1.2)));
    float e2 = (side - arm * 0.55 - 0.03) / (w * 1.3);                             // a second, fainter crest inside the first
    f += fade * 0.7 * exp(-e2 * e2) * (0.14 + 0.2 * smoothstep(0.45, 0.8, n)) * smoothstep(0.25, 0.5, back);
    f += uGo * 0.42 * exp(-length(vec2(ax + 0.01, vL.y)) / 0.035) * smoothstep(0.2, 0.6, n + 0.2);   // the curl of foam at the stem itself
    float gone = 1.0 - smoothstep(1.2, 1.6, length(vL));
    gl_FragColor = factorOut(vec3(1.0 + (f - 1.0) * gone * uOpen));
  }`;
// Flat paint on the ground for the scenes: the glow of a fire, a pool of water, a ploughed furrow.
const DECAL_VERT = /* glsl */`
  varying vec2 vUv2;
  void main() { vUv2 = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const DECAL_FRAG = /* glsl */`
  uniform vec3 uColour;
  uniform float uPower, uInner, uRipple, uTime, uSquare;
  varying vec2 vUv2;
  ${FACTOR}
  void main() {
    vec2 q = (vUv2 - 0.5) * 2.0;
    float r = mix(length(q), max(abs(q.x), abs(q.y)), uSquare);
    float cover = 1.0 - smoothstep(uInner, 1.0, r);
    vec3 f = mix(vec3(1.0), uColour, cover * uPower);
    f *= 1.0 + uRipple * 0.22 * sin(r * 16.0 - uTime * 3.2) * cover * smoothstep(0.0, 0.2, r);
    gl_FragColor = factorOut(f);
  }`;
// A river laid on the sheet as a strip: uv is (km along it, -1..1 across), aFade thins it out at its two ends. Water to
// uWater of the half-width, deep in the middle and shallow to the banks, a dark wet line at its edge and a pale strand
// beyond; slow streaks drift downstream at uFlow km a second (signed: which way the strip runs). Frozen (uIce), it is
// still and pale, crossed by cracks; uFloes sets plates of ice drifting on open water.
const FLOW_VERT = /* glsl */`
  attribute float aFade;
  varying vec2 vRiver;
  varying float vFade;
  void main() { vRiver = uv; vFade = aFade; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FLOW_FRAG = /* glsl */`
  uniform vec3 uDeep, uShallow, uStrand;
  uniform float uWater, uFlow, uIce, uFloes, uTime;
  varying vec2 vRiver;
  varying float vFade;
  ${NOISE}
  ${FACTOR}
  void main() {
    float s = vRiver.x, a = abs(vRiver.y), go = s - uTime * uFlow;
    // the bank wanders a little, so that the water's edge is not ruled
    float bank = uWater * (1.0 + 0.16 * (vnoise(vec2(s * 0.9, vRiver.y > 0.0 ? 1.0 : 7.0)) - 0.5));
    float x = a / bank, wet = 1.0 - smoothstep(0.96, 1.02, x);
    vec3 water = mix(uShallow, uDeep, smoothstep(0.95, 0.15, x));
    // open water: streaks that drift with the current, and a few lighter glints carried along with them
    float streak = 0.6 * vnoise(vec2(go * 0.8, vRiver.y * 4.0)) + 0.4 * vnoise(vec2(go * 2.3, vRiver.y * 9.0 + 4.0));
    water = mix(water, uShallow * 1.1, 0.5 * smoothstep(0.52, 0.8, streak) * (1.0 - uIce));
    water *= 1.0 + 0.16 * smoothstep(0.78, 0.95, vnoise(vec2(go * 5.0, vRiver.y * 14.0 + 2.0))) * (1.0 - uIce);
    float floe = smoothstep(0.6, 0.66, vnoise(vec2(go * 1.4, vRiver.y * 2.6 + 9.0))) * uFloes * (1.0 - smoothstep(0.7, 0.95, x));
    water = mix(water, vec3(0.88, 0.92, 0.97), floe);
    // ice: still, with cracks across it
    float crack = max(1.0 - smoothstep(0.0, 0.03, abs(vnoise(vec2(s * 1.5, vRiver.y * 3.0)) - 0.5)),
                      1.0 - smoothstep(0.0, 0.025, abs(vnoise(vec2(s * 3.6 + 9.0, vRiver.y * 7.0)) - 0.5)));
    water *= 1.0 - 0.14 * crack * uIce;
    // the edge of the water darker, as wet ground is; the strand beyond it pale, and thinning out to the sheet
    water *= 1.0 - 0.18 * smoothstep(0.7, 0.98, x);
    float line = (1.0 - smoothstep(0.0, 0.06, abs(x - 1.0))) * (1.0 - 0.5 * uIce);
    vec3 strand = mix(vec3(1.0), uStrand, 1.0 - smoothstep(0.6, 1.0, a));
    vec3 f = mix(strand, water, wet) * (1.0 - 0.22 * line);
    gl_FragColor = factorOut(mix(vec3(1.0), f, vFade));
  }`;

// ---------------------------------------------------------------- shaders: the ship and the pieces

const SHIP_MOVES = /* glsl */`
  attribute vec4 aOar;                         // an oar's pivot and its side (w = 1 or -1); a sail's number (x) and w = 2; else 0
  attribute vec3 aSurface;                     // roughness, and how much sky the front and the back of the surface see
  uniform float uPhase, uSweep, uLift, uRest, uTime, uFill, uFurl;
  uniform vec4 uSails[4];                      // each sail that fills (ship.json): its yard's height, how far it hangs, half its breadth, where its mast stands
  uniform float uBillow[4];                    // and how far it fills out
  vec3 swing(vec3 q) {                         // the same stroke as pose() in tools/ship.py; at rest the blades are held level, clear of the water
    float yaw = -aOar.w * uSweep * cos(uPhase) * (1.0 - uRest);
    float roll = aOar.w * (uLift * max(0.0, -sin(uPhase)) * (1.0 - uRest) + uRest * (0.10 + 0.018 * sin(uTime * 0.9 + aOar.x * 21.0)));
    float cy = cos(yaw), sy = sin(yaw), cr = cos(roll), sr = sin(roll);
    q = vec3(q.x, q.y * cr - q.z * sr, q.z * cr + q.y * sr);
    return vec3(q.x * cy + q.z * sy, q.y, q.z * cy - q.x * sy);
  }
  vec3 shipPoint(vec3 p) {
    if (aOar.w > 1.5) {                        // a sail: it fills, slackens, shivers, and can be gathered up to the yard
      int k = int(aOar.x + 0.5);
      vec4 s = uSails[k];
      float v = clamp((s.x - p.y) / s.y, 0.0, 1.0), u = p.z / s.z, b = uBillow[k];
      p.x += (b * uFill * (1.0 - u * u) * sin(3.14159 * min(v * 1.05, 1.0)) + b * 0.13333 * (0.35 + abs(uFill)) * v * sin(uTime * 5.3 + u * 4.0 + v * 6.0)) * (1.0 - uFurl);
      p.y = s.x - (s.x - p.y) * (1.0 - 0.88 * uFurl);
      p.x = mix(p.x, s.w, uFurl * 0.9);
      return p;
    }
    if (aOar.w != 0.0) return aOar.xyz + swing(p - aOar.xyz);
    return p;
  }`;
const SHIP_VERT = /* glsl */`
  attribute vec3 aColour;
  varying vec3 vNormal, vColour, vSurface, vWorld;
  varying float vDist, vGlow;
  ${SHIP_MOVES}
  void main() {
    vec3 p = shipPoint(position), n = aOar.w != 0.0 && aOar.w < 1.5 ? swing(normal) : normal;
    vec4 w = modelMatrix * vec4(p, 1.0);
    vWorld = w.xyz;
    vNormal = mat3(modelMatrix) * n;
    vColour = aColour; vSurface = aSurface; vGlow = 0.0;
    vec4 mv = viewMatrix * w;
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;
// What the sun's camera writes: how far off each thing is. Each face is set back by its own slope to the sun, so a face
// lying nearly along the light (a deck, a rock's flat top, a shoulder) never shades itself in stripes.
const DEPTH_FRAG = 'void main() { gl_FragColor = vec4(gl_FragCoord.z); }';
const STAND_OFF = { polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 8 };
// The nearest thing to the sun in each block of 8 by 8 dots of that picture, and then in the blocks round it: where a
// point of the sheet is nearer the sun than that, nothing can shade it, and the shader need look no further.
const NEAR_FRAG = /* glsl */`
  uniform sampler2D tFar;
  void main() {
    ivec2 at = ivec2(gl_FragCoord.xy) * 8;
    float m = 1.0;
    for (int j = 0; j < 8; j++) for (int i = 0; i < 8; i++) m = min(m, texelFetch(tFar, at + ivec2(i, j), 0).r);
    gl_FragColor = vec4(m);
  }`;
const NEAR_SPREAD_FRAG = /* glsl */`
  uniform sampler2D tNear;
  uniform ivec2 uWay;
  void main() {
    ivec2 at = ivec2(gl_FragCoord.xy), top = textureSize(tNear, 0) - 1;
    float m = 1.0;
    for (int k = -2; k <= 2; k++) m = min(m, texelFetch(tNear, clamp(at + uWay * k, ivec2(0), top), 0).r);
    gl_FragColor = vec4(m);
  }`;
const SHIP_DEPTH_VERT = /* glsl */`
  ${SHIP_MOVES}
  void main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(shipPoint(position), 1.0); }`;
const SHIP_TOP_VERT = /* glsl */`
  varying vec2 vTop;
  ${SHIP_MOVES}
  void main() { vec4 w = modelMatrix * vec4(shipPoint(position), 1.0); vTop = vec2(w.y, 0.0); gl_Position = projectionMatrix * viewMatrix * w; }`;
// A piece of the story. Many copies of one piece are drawn at once, each with its own place and, where
// the piece allows it, its own colour; wings beat here.
const PROP_MOVES = /* glsl */`
  attribute vec3 aFx;                          // glow, tint, flap
  attribute vec3 aLimb;                        // the pivot (x, y) of the limb this vertex belongs to, and how fully it follows it
  attribute float aArm;                        // a figure's arms: how fully this vertex follows the right arm (+) or the left (-)
  attribute vec4 aSeed;                        // per copy. A bird: where in its beat a wing is, and how fast it beats.
                                               // A walker: where in its stride it is (radians), how far its limbs swing,
                                               // and how far its right and its left arm are raised from the way they were sculpted
  attribute float aDrape;                      // per copy: 1 if the piece is laid over the ground (a heap of earth), every point of it
                                               // as high over the ground beneath it as it was modelled over its base
  uniform highp usampler2D uGround;            // the sheet's heights (web/terrain.bin)
  uniform vec4 uGroundAt;                      // half the sheet's width and depth, the size of a cell, the height of one step
  uniform float uTime;
  /** The height of the ground at a point of the sheet, as groundY() reads it, and how it slopes there (to the east, to the south). */
  float groundAt(vec2 xz, out vec2 slope) {
    vec2 f = clamp((xz + uGroundAt.xy) / uGroundAt.z - 0.5, vec2(0.0), vec2(textureSize(uGround, 0)) - 1.001), t = fract(f);
    ivec2 i = ivec2(floor(f));
    float a = float(texelFetch(uGround, i, 0).r), b = float(texelFetch(uGround, i + ivec2(1, 0), 0).r);
    float c = float(texelFetch(uGround, i + ivec2(0, 1), 0).r), d = float(texelFetch(uGround, i + ivec2(1, 1), 0).r);
    slope = vec2(mix(b - a, d - c, t.y), mix(c - a, d - b, t.x)) * uGroundAt.w / uGroundAt.z;
    return mix(mix(a, b, t.x), mix(c, d, t.x), t.y) * uGroundAt.w;
  }
  vec2 swing(vec2 q) {
    float a = aLimb.z * aSeed.y * sin(aSeed.x) + abs(aArm) * (aArm > 0.0 ? aSeed.z : aSeed.w), c = cos(a), s = sin(a);
    return vec2(q.x * c - q.y * s, q.x * s + q.y * c);
  }
  vec3 propPoint(vec3 p) {
    float s = abs(aFx.z);
    if (s > 0.0) { float a = 0.80 * sin(uTime * 12.0 * aSeed.y + aSeed.x * 6.2832) - 0.12; p.y += s * sin(a); p.z -= sign(aFx.z) * s * (1.0 - cos(a)); }
    else if (aLimb.z != 0.0 || aArm != 0.0) p.xy = aLimb.xy + swing(p.xy - aLimb.xy);
    return p;
  }
  vec3 propNormal(vec3 n) { if ((aLimb.z != 0.0 || aArm != 0.0) && aFx.z == 0.0) n.xy = swing(n.xy); return n; }
  mat4 propMatrix() {
    #ifdef USE_INSTANCING
      return modelMatrix * instanceMatrix;
    #else
      return modelMatrix;
    #endif
  }
  /** Where a point of the piece is on the sheet. foot: the level it stands on; slope: of the ground under it, if it is laid over the ground. */
  vec4 propWorld(mat4 mm, vec3 p, out vec2 slope, out float foot) {
    vec4 w = mm * vec4(propPoint(p), 1.0);
    slope = vec2(0.0); foot = mm[3].y;
    if (aDrape > 0.5) { float g = groundAt(w.xz, slope); w.y += g; foot += g; }
    return w;
  }`;
const PROP_VERT = /* glsl */`
  attribute vec3 aColour, aSurface;
  varying vec3 vNormal, vColour, vSurface, vWorld;
  varying float vDist, vGlow, vThin;
  ${PROP_MOVES}
  void main() {
    #ifdef SOFT
      vThin = aSeed.x;                           // smoke: how far this puff has thinned out
    #else
      vThin = 0.0;
    #endif
    mat4 mm = propMatrix();
    vec2 slope; float foot;
    vec4 w = propWorld(mm, position, slope, foot);
    vWorld = w.xyz;
    mat3 turn = mat3(mm);                        // a copy may be made less tall than it is wide: its faces then lean, and their normals with them
    vNormal = turn * (propNormal(normal) / max(vec3(dot(turn[0], turn[0]), dot(turn[1], turn[1]), dot(turn[2], turn[2])), 1e-20));
    vNormal.xz -= vNormal.y * slope;             // laid over the ground, a face leans as the ground under it does
    vColour = aColour;
    #ifdef USE_INSTANCING_COLOR
      vColour *= mix(vec3(1.0), instanceColor, aFx.y);
    #endif
    vSurface = aSurface; vGlow = aFx.x;
    vec4 mv = viewMatrix * w;
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;
const PROP_DEPTH_VERT = /* glsl */`
  ${PROP_MOVES}
  void main() { vec2 slope; float foot; gl_Position = projectionMatrix * viewMatrix * propWorld(propMatrix(), position, slope, foot); }`;
// The same pieces seen from straight above: how high each point stands over its own foot, and the level of that foot.
const PROP_TOP_VERT = /* glsl */`
  varying vec2 vTop;
  ${PROP_MOVES}
  void main() { vec2 slope; float foot; vec4 w = propWorld(propMatrix(), position, slope, foot); vTop = vec2(w.y - foot, foot); gl_Position = projectionMatrix * viewMatrix * w; }`;
const TOP_FRAG = /* glsl */`
  varying vec2 vTop;
  void main() { gl_FragColor = vec4(clamp(vTop.x / 0.03, 0.0, 1.0), clamp((vTop.y + 0.004) / 0.05, 0.0, 1.0), 0.0, 1.0); }`;
// How much of the sky those pieces hide from the ground round them: from every point, eight ways out, the steepest
// sight line over anything that stands there. Red: the share of sky hidden; green: the level the things stand on.
const HIDE_FRAG = /* glsl */`
  uniform sampler2D tTop;
  uniform float uPerMetre, uReach;            // picture widths per metre of model; how far round a thing its shade is looked for
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    float turn = hash(gl_FragCoord.xy) * 0.7854, jit = hash(gl_FragCoord.yx + 7.3), occ = 0.0, foot = 0.0;
    for (int d = 0; d < 8; d++) {
      float a = turn + float(d) * 0.7854, best = 0.0, lvl = 0.0;
      vec2 dir = vec2(cos(a), sin(a));
      for (int k = 0; k < 4; k++) {
        float r = uReach * pow((float(k) + jit) / 4.0, 1.5) + 0.00012;
        vec4 t = texture2D(tTop, vUv + dir * r * uPerMetre);
        float h = t.r * 0.03, o = h * h / (h * h + r * r) * (1.0 - r * r / (uReach * uReach));
        if (o > best) { best = o; lvl = t.g; }
      }
      occ += best; foot += best * lvl;
    }
    gl_FragColor = vec4(occ / 8.0, occ > 0.0 ? foot / occ : 0.0, 0.0, 1.0);
  }`;
const HIDE_SOFT_FRAG = /* glsl */`
  uniform sampler2D tHide;
  uniform float uTexel;
  varying vec2 vUv;
  void main() {
    float occ = 0.0, foot = 0.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec4 t = texture2D(tHide, vUv + vec2(float(i), float(j)) * 1.5 * uTexel);
      occ += t.r; foot += t.r * t.g;
    }
    gl_FragColor = vec4(occ / 9.0, occ > 0.0 ? foot / occ : 0.0, 0.0, 1.0);
  }`;
// One light for the ship and the pieces: the bake's own sun, fill and tone curve, in whatever shade the
// sheet has where they stand.
const LIT_FRAG = /* glsl */`
  uniform vec3 uSun, uSunE, uSky, uPaper;
  uniform sampler2D uTone, uShade, uLit;
  uniform vec2 uToneStops, uSize;
  uniform float uNight, uClear;
  varying vec3 vNormal, vColour, vSurface, vWorld;
  varying float vDist, vGlow;
  #ifdef SOFT
    varying float vThin;
  #endif
  ${SHADOW}
  ${TONE}
  void main() {
    vec3 n = normalize(vNormal);
    #ifdef TWO_FACED
      n *= gl_FrontFacing ? 1.0 : -1.0;
      float seen = gl_FrontFacing ? vSurface.y : vSurface.z;
    #else
      float seen = vSurface.y;
    #endif
    // the sun here: what the shade card lets through, once this point stands clear of the relief's own shadow
    vec3 shade = texture2D(uShade, vec2(vWorld.x / uSize.x + 0.5, 0.5 - vWorld.z / uSize.y)).rgb;
    float vis = shade.b * smoothstep(-0.0018, -0.0004, vWorld.y - shade.g * uClear);
    float ndl = dot(n, uSun);
    float sun = vis * (1.0 - shipShadow(vWorld + n * 0.00012, 0.0004));
    vec3 albedo = pow(vColour, vec3(2.2));
    // the light thrown up from the ground has the ground's colour: green under a figure on grass, sand on the beach
    vec2 under = vec2(vWorld.x / uSize.x + 0.5, 0.5 - vWorld.z / uSize.y);
    vec3 earth = pow(texture2D(uLit, under).rgb, vec3(2.2));
    float lum = dot(earth, vec3(0.2126, 0.7152, 0.0722));
    vec3 bounce = mix(uPaper, earth / max(lum, 1e-3) * dot(uPaper, vec3(0.2126, 0.7152, 0.0722)), 0.65) * (uSunE * uSun.y * vis + uSky);
    #ifdef SOFT
      float facing = (ndl * 0.5 + 0.5) * (ndl * 0.5 + 0.5);                    // smoke has no hard side: the light goes round it
    #else
      float facing = max(ndl, 0.0);
    #endif
    // what the sculptor's pass found hidden from the sky (folds, armpits, between the legs) also loses some of the sun,
    // which the shadow picture is too coarse to take from it
    vec3 light = mix(bounce, uSky, n.y * 0.5 + 0.5) * (0.12 + 0.88 * seen * seen) + uSunE * facing * sun * (0.55 + 0.45 * smoothstep(0.15, 0.75, seen));
    #ifdef TWO_FACED
      if (vSurface.x > 0.9) light += uSunE * max(-ndl, 0.0) * sun * 0.30;      // linen lets some sun through
    #endif
    vec3 lin = albedo * light;
    vec3 v = normalize(cameraPosition - vWorld);
    float gloss = 1.0 - vSurface.x;
    lin += uSunE * sun * step(0.0, ndl) * 0.5 * gloss * pow(max(dot(n, normalize(uSun + v)), 0.0), mix(12.0, 90.0, gloss));
    vec3 c = tone(lin);
    c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 0.90);              // the tone curve also calms strong colours a little
    c = mix(c, vColour * (1.15 + 2.0 * uNight), vGlow);                         // what glows keeps its own light, and shows the more in the dark
    #ifdef SOFT
      // smoke, cloud, spray and flame have no hard edge: they thin out towards their outline. The lens keeps
      // the distance of what lies behind them
      gl_FragColor = vec4(c, pow(abs(dot(n, v)), mix(2.0, 1.5, vGlow)) * mix(0.72, 1.0, vGlow) * (1.0 - vThin));
    #else
      gl_FragColor = vec4(c, vDist);
    #endif
  }`;

// ---------------------------------------------------------------- lens (depth of field) and output

const FULL_VERT = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const LENS_COMMON = /* glsl */`
  uniform sampler2D tScene;
  uniform float uFocus, uAperture, uMaxCoc, uBand;
  varying vec2 vUv;
  float distOf(float a) { return a <= 0.0 ? 1000.0 : a; }
  // radius of the blur disc, in pixels, for something this far from the lens. A band either side of the
  // focus stays fully sharp, so the name printed just beyond the ship reads as clearly as she does.
  float cocOf(float d) { return min(uAperture * max(0.0, abs(1.0 / uFocus - 1.0 / d) - uBand), uMaxCoc); }
  vec3 toLin(vec3 c) { return pow(max(c, 0.0), vec3(2.2)); }
  vec3 toDisp(vec3 c) { return pow(max(c, 0.0), vec3(1.0 / 2.2)); }`;
// Gathers the blur on a half-size buffer: a golden-angle spiral outwards, taking each sample only if
// its own blur disc is wide enough to reach this pixel, so sharp things never smear onto soft ones.
const BLUR_FRAG = LENS_COMMON + /* glsl */`
  uniform vec2 uTexel;
  uniform float uStep;
  void main() {
    vec4 c0 = textureLod(tScene, vUv, 1.0);
    float d0 = distOf(c0.a), size0 = cocOf(d0);
    vec3 acc = toLin(c0.rgb);
    float tot = 1.0, radius = uStep, ang = 0.0;
    for (int i = 0; i < 220; i++) {
      if (radius >= uMaxCoc) break;
      vec4 s = textureLod(tScene, vUv + vec2(cos(ang), sin(ang)) * uTexel * radius, 1.6);
      float ds = distOf(s.a), sz = cocOf(ds);
      if (ds > d0) sz = min(sz, size0 * 2.0);
      acc += mix(acc / tot, toLin(s.rgb), smoothstep(radius - 0.5, radius + 0.5, sz));
      tot += 1.0; radius += uStep / radius; ang += 2.39996323;
    }
    gl_FragColor = vec4(toDisp(acc / tot), 1.0);
  }`;
const OUT_FRAG = LENS_COMMON + /* glsl */`
  uniform sampler2D tBlur;
  uniform vec2 uRes;
  uniform float uVignette, uNight;
  uniform vec4 uSpot;                          // where the story is being acted out: centre (0..1), radius (in window heights), how much the rest dims
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec4 s = textureLod(tScene, vUv, 0.0);
    float coc = cocOf(distOf(s.a));
    vec3 c = mix(s.rgb, texture2D(tBlur, vUv).rgb, smoothstep(0.8, 2.6, coc));
    c = mix(c, c * vec3(0.27, 0.35, 0.56), uNight);              // night: everything but what glows goes blue and dim
    vec2 q = (vUv - 0.5) * vec2(1.0, uRes.y / uRes.x) * 2.0;
    c *= 1.0 - uVignette * smoothstep(0.35, 1.25, length(q));
    c *= 1.0 - uSpot.w * smoothstep(uSpot.z, uSpot.z * 2.5, length((vUv - uSpot.xy) * vec2(uRes.x / uRes.y, 1.0)));
    c += (hash(gl_FragCoord.xy) - 0.5) / 255.0;                  // breaks up banding in the soft gradients
    gl_FragColor = vec4(c, 1.0);
  }`;

const lens = { focus: 1, amount: LENS.story, band: 0.22, inv: 1, fresh: true };
const fsGeo = new THREE.PlaneGeometry(2, 2);
const fsCam = new THREE.Camera();
let sharp = null, fast = null;        // two sets of buffers: full size, and the smaller one used while the view moves
const blurMat = new THREE.ShaderMaterial({ vertexShader: FULL_VERT, fragmentShader: BLUR_FRAG, depthTest: false, depthWrite: false,
  uniforms: { tScene: { value: null }, uFocus: { value: 1 }, uBand: { value: 0.22 }, uAperture: { value: 0 }, uMaxCoc: { value: 1 }, uTexel: { value: new THREE.Vector2() }, uStep: { value: 5 } } });
const outMat = new THREE.ShaderMaterial({ vertexShader: FULL_VERT, fragmentShader: OUT_FRAG, depthTest: false, depthWrite: false,
  uniforms: { tScene: { value: null }, tBlur: { value: null }, uFocus: { value: 1 }, uBand: { value: 0.22 }, uAperture: { value: 0 }, uMaxCoc: { value: 1 }, uRes: { value: new THREE.Vector2() },
              uVignette: { value: 0.09 }, uNight: { value: 0 }, uSpot: { value: new THREE.Vector4(0.5, 0.5, 0.45, 0) } } });
const fsQuad = new THREE.Mesh(fsGeo, blurMat);
fsQuad.frustumCulled = false;

let shadowPass = null;                // set once the ship is loaded: draws her and the pieces as the sun sees them

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  const pw = Math.max(2, Math.floor(w * renderer.getPixelRatio())), ph = Math.max(2, Math.floor(h * renderer.getPixelRatio()));
  for (const t of [sharp, fast]) { t?.scene.dispose(); t?.blur.dispose(); }
  sharp = targets(pw, ph);
  const k = Math.min(MOVING_SCALE, Math.sqrt(MOVING_PIXELS / (pw * ph)));
  fast = targets(Math.round(pw * k), Math.round(ph * k));
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  told.hint = told.home = null;
  changed = true;
}

function targets(pw, ph) {
  return {
    // Only this one target is multisampled; the passes after it are plain.
    scene: new THREE.WebGLRenderTarget(pw, ph, { type: THREE.HalfFloatType, samples: 4, depthBuffer: true,
      minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true }),
    blur: new THREE.WebGLRenderTarget(pw >> 1, ph >> 1, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }),
  };
}

const crowdsAll = [];          // every crowd of pieces, packed before each picture so that only the copies in sight are sent
function draw(moving) {
  const { scene: rtScene, blur: rtBlur } = moving ? fast : sharp;
  for (const c of crowdsAll) c.pack();
  const h = rtScene.height;
  const aperture = lens.amount * 0.02 * h, maxCoc = Math.max(1.0, 0.017 * h * Math.min(lens.amount, 1.5));
  shadowPass?.();
  renderer.setRenderTarget(rtScene);
  renderer.clear();
  renderer.render(scene, camera);
  for (const m of [blurMat, outMat]) {
    m.uniforms.tScene.value = rtScene.texture;
    m.uniforms.uFocus.value = lens.focus;
    m.uniforms.uBand.value = lens.band;
    m.uniforms.uAperture.value = aperture;
    m.uniforms.uMaxCoc.value = maxCoc;
  }
  blurMat.uniforms.uTexel.value.set(1 / rtScene.width, 1 / rtScene.height);
  blurMat.uniforms.uStep.value = Math.max(2.5, maxCoc * maxCoc / (moving ? 100 : 150));   // about 50 samples moving, 75 at rest
  fsQuad.material = blurMat;
  renderer.setRenderTarget(rtBlur);
  renderer.render(fsQuad, fsCam);
  outMat.uniforms.tBlur.value = rtBlur.texture;
  outMat.uniforms.uRes.value.set(rtScene.width, rtScene.height);
  fsQuad.material = outMat;
  renderer.setRenderTarget(null);
  renderer.render(fsQuad, fsCam);
}

// ---------------------------------------------------------------- the story

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = t => Math.min(1, Math.max(0, t));
const smooth = t => t * t * (3 - 2 * t);
const smoother = t => t * t * t * (t * (t * 6 - 15) + 10);       // rests at both ends: the ship lies still at a stop
const rad = THREE.MathUtils.degToRad;
const ease = (dt, s) => 1 - Math.exp(-dt / s);                    // how much of a gap to close this frame

let world = null;                     // everything start() builds: road, keys, ship, uniforms
let u = 0;                            // where the story is (0 = the opening view, 1 = the first stop, ...)
let time = 0, lastT = 0;              // seconds of animation so far (it stands still for people who ask for less motion)
let changed = true, lastMove = 0;     // whether the view itself moved this frame, and when it last did
let rested = 0;                       // seconds since the reader last scrolled the story on or back
let frameNo = 0, frameDt = 0;         // which frame this is, and the seconds of story since the last one (for the walkers' strides)
let drying = false;                   // while a scene is run through unseen (reachOf), its pieces are put where nobody sees them
const mouse = { x: 0, y: 0 }, lean = { x: 0, y: 0 };
let exploring = false, comeBack = null, held = null;
const fx = {};                        // what the scene on stage asks of the engine this frame: night, shake, furl, wind, rough, calm, out
const sail = { km: 0, v: 0, go: 0, fast: 0, rest: 1, dir: 1, yaw: 0, bank: 0, ph1: 0, ph2: 1.7, fill: -0.45, lastKm: -1e9, first: true };
const gold = { now: 0 };

/** A point on the road after `km`: position (x east, y up, z south). */
function onRoad(km, out) {
  const r = world.road, n = r.km.length;
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (r.km[mid] <= km) lo = mid; else hi = mid; }
  const t = clamp01((km - r.km[lo]) / (r.km[hi] - r.km[lo] || 1));
  out.set(lerp(r.x[lo], r.x[hi], t), lerp(r.z[lo], r.z[hi], t), -lerp(r.y[lo], r.y[hi], t));
  return out;
}

/** At a stop where the crew go ashore she lies close in: over the last of the way she is eased off the drawn road to her berth. */
function toBerth(km, out) {
  for (const b of world.berths) {
    const w = 1 - THREE.MathUtils.smoothstep(Math.abs(km - b.km), 0, 60);
    if (w > 0) { out.x += b.x * w; out.z += b.z * w; }
  }
  return out;
}
/** How far to move her from the end of the road towards the landing a scene names (sc.berth = { to, gap, rock }, in km):
    until her side is `gap` off dry ground, or off the rock of radius `rock` that stands at `to`. */
function berthOf(sc) {
  const S = world.stage, len = world.len, b = sc.berth, key = world.keys[sc.key];
  const rest = onRoad(key.km, new THREE.Vector3()), fore = onRoad(key.km + 7, new THREE.Vector3()), aft = onRoad(Math.max(0, key.km - 7), new THREE.Vector3());
  const yaw = Math.atan2(-(fore.z - aft.z), fore.x - aft.x), c = Math.cos(yaw), sn = Math.sin(yaw), gap = (b.gap ?? 4) * 0.001, rock = (b.rock || 0) * 0.001;
  const hull = [[0.5 * len + gap, 0], [-0.5 * len - gap, 0]];          // her outline, pushed out by the gap
  for (let x = -0.5; x < 0.51; x += 0.1) for (const side of [1, -1]) hull.push([x * len, side * (S.beam(x) * len + gap)]);
  const dx = b.to.x - rest.x, dz = b.to.z - rest.z, far = Math.hypot(dx, dz) || 1;
  const touches = m => hull.some(([lx, lz]) => {
    const x = rest.x + dx / far * m + lx * c + lz * sn, z = rest.z + dz / far * m - lx * sn + lz * c;
    return S.groundY(x, z) >= 0.0008 || (rock && Math.hypot(x - b.to.x, z - b.to.z) < rock);
  });
  let m = 0;
  while (m < far && !touches(m)) m += 0.0004;
  return { km: key.km, x: dx / far * m, z: dz / far * m };
}

// ---- the camera never shows the edge of the sheet
const fp = { c: new THREE.Vector3(), f: new THREE.Vector3(), r: new THREE.Vector3(), up: new THREE.Vector3(), d: new THREE.Vector3(), box: [0, 0, 0, 0] };
function footprint(p) {               // the patch of sheet the picture covers: [west, east, north, south]
  const { c, f, r, up, d, box } = fp;
  c.setFromSphericalCoords(p.radius, p.phi, p.theta).add(p.target);
  f.copy(p.target).sub(c).normalize();
  r.set(0, 1, 0); r.crossVectors(f, r).normalize();
  up.crossVectors(r, f);
  const tv = Math.tan(rad(FOV / 2)), th = tv * camera.aspect;
  box[0] = box[2] = Infinity; box[1] = box[3] = -Infinity;
  for (let k = 0; k < 4; k++) {
    d.copy(f).addScaledVector(r, (k & 1 ? 1 : -1) * th).addScaledVector(up, (k & 2 ? 1 : -1) * tv);
    const t = c.y / Math.max(-d.y, 1e-4), x = c.x + d.x * t, z = c.z + d.z * t;
    box[0] = Math.min(box[0], x); box[1] = Math.max(box[1], x); box[2] = Math.min(box[2], z); box[3] = Math.max(box[3], z);
  }
  return box;
}
function confine(p) {                 // tilt, pull in and slide a view until all of it lies on the sheet
  const W = world.size.x * 0.994, H = world.size.y * 0.990;
  p.phi = Math.min(p.phi, rad(TILT_MAX));
  for (let pass = 0; pass < 4; pass++) {
    const b = footprint(p), k = Math.min(1, W / (b[1] - b[0]), H / (b[3] - b[2]));
    if (k > 0.9995) break;
    p.radius *= k;
  }
  const b = footprint(p);
  if (b[0] < -W / 2) p.target.x += -W / 2 - b[0]; else if (b[1] > W / 2) p.target.x -= b[1] - W / 2;
  if (b[2] < -H / 2) p.target.z += -H / 2 - b[2]; else if (b[3] > H / 2) p.target.z -= b[3] - H / 2;
  return p;
}

/** Where the camera stands for a key of the story, given where the ship is right now. */
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpC = new THREE.Vector3(), shipAt = new THREE.Vector3();
const goerAt = new THREE.Vector3();   // where the story is: the ship at sea, or the company on the road on foot
function keyPose(k, out) {
  if (k.wide) return Object.assign(out, widePose(k.wide));
  out.target = k.look ? tmpB.copy(k.look) : tmpB.copy(shipAt).setY(shipAt.y + 0.004);
  const tall = Math.max(1, 1.5 / camera.aspect);                // narrow windows stand further back, to keep the same breadth
  out.radius = k.cam[2] * tall; out.phi = rad(90 - k.cam[1]); out.theta = rad(-k.cam[0]);
  return out;
}

const wide = { for: 0 }, probe = new THREE.PerspectiveCamera(FOV, 1, 0.02, 40);
function widePose(side) {             // the whole road in one picture, and all of the land the story ends in
  if (wide.for !== camera.aspect) { wide.for = camera.aspect; wide[-1] = wide[1] = null; }
  if (wide[side]) return wide[side];
  const [x0, x1, z0, z1] = world.voyage, corners = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]];
  const p = { target: new THREE.Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2), radius: 1, phi: rad(90 - 78), theta: 0 };
  probe.aspect = camera.aspect; probe.updateProjectionMatrix();
  const fits = () => {
    probe.position.setFromSphericalCoords(p.radius, p.phi, p.theta).add(p.target); probe.lookAt(p.target); probe.updateMatrixWorld();
    return corners.every(([x, z]) => { tmpC.set(x, 0, z).project(probe); return tmpC.x > -0.95 && tmpC.x < 0.90 && Math.abs(tmpC.y) < 0.86; });      // (the rail of stops stands at the right edge)
  };
  let lo = 0.1, hi = 14;
  for (let i = 0; i < 30; i++) { p.radius = (lo + hi) / 2; if (fits()) hi = p.radius; else lo = p.radius; }
  p.radius = hi;
  confine(p);
  // a window too narrow for all of it keeps the end the story is at: where it sets out at the start, where it ends at the close
  const b = footprint(p), W = world.size.x * 0.994;
  if (b[1] - b[0] < x1 - x0) { p.target.x += side > 0 ? Math.min(W / 2, x1 + 0.02) - b[1] : Math.max(-W / 2, x0 - 0.02) - b[0]; confine(p); }
  return wide[side] = p;
}

/** The camera as it stands at key k once the story has come to rest there: no lean, nothing drawing it aside. */
const restCam = new THREE.PerspectiveCamera(), restPose = {};
function restView(k) {
  const p = confine(keyPose(k, restPose));
  restCam.copy(camera, false);
  restCam.position.setFromSphericalCoords(p.radius, p.phi, p.theta).add(p.target); restCam.lookAt(p.target); restCam.updateMatrixWorld();
  return restCam;
}

const poseA = {}, poseB = {}, poseNow = { target: new THREE.Vector3() };
/** How far along a leg (0..1) what goes along it has come at t (0..1 of the leg): still near each stop and quickest
    between them; a story that walks (St.pace.even) goes at one steady pace between its stops, easing into it and out
    of it over that share of the way at each end. */
function legGone(t, even) {
  const s = clamp01((t - 0.2) / 0.6);
  if (!even) return smoother(s);
  const top = 1 / (1 - even);
  return s < even ? top * s * s / (2 * even) : s > 1 - even ? 1 - top * (1 - s) * (1 - s) / (2 * even) : top * (s - even / 2);
}
/** The km of her road (or the company's) the story has come to at u, as told() has it, before any scene takes her on. */
function kmAtU(uNow) {
  const keys = world.keys, i = Math.min(keys.length - 2, Math.max(0, Math.floor(uNow))), t = clamp01(uNow - i);
  return lerp(keys[i].km, keys[i + 1].km, legGone(t, world.paced?.[i] && world.pace.even));
}
function tell(uNow, dt) {
  const keys = world.keys, last = keys.length - 1;
  const i = Math.min(last - 1, Math.max(0, Math.floor(uNow))), t = clamp01(uNow - i), a = keys[i], b = keys[i + 1];
  const { ship, shipU, len } = world;

  // ---- the ship: still at a stop, quickest between two
  const told = kmAtU(uNow);                                              // she sails in the middle of the way between two stops, and lies still near each
  const goes = Math.min(world.road.km.at(-1), told + (fx.out || 0));     // a scene may take her on along her road for a while, and bring her back
  const km = Math.min(goes, world.seaEnd);                               // where the road goes ashore she stays, and the story walks on
  world.told = goes;
  toBerth(km, onRoad(km, shipAt));
  if (goes > world.seaEnd) onRoad(goes, goerAt); else goerAt.copy(shipAt);
  // a story may leave its ship behind, and a scene may show her another way for a while (fx.gone: run aground)
  shipHere = uNow < world.shipGone - 0.5;
  showShip();
  onRoad(Math.max(0, km - 7), tmpA); onRoad(Math.min(world.road.km.at(-1), world.seaEnd, km + 7), tmpB);
  const yaw = Math.atan2(-(tmpB.z - tmpA.z), tmpB.x - tmpA.x);
  // how she is going: speed (km of map a second), whether ahead or astern, how hard she turns
  const vNow = sail.first || dt <= 0 ? 0 : THREE.MathUtils.clamp((km - sail.km) / dt, -700, 700);
  sail.v += (vNow - sail.v) * ease(dt, 0.09);
  const speed = Math.abs(sail.v), turn = sail.first || dt <= 0 ? 0 : Math.atan2(Math.sin(yaw - sail.yaw), Math.cos(yaw - sail.yaw)) / dt;
  if (speed > 4) sail.dir = Math.sign(sail.v);
  sail.go += (clamp01(speed / 50) - sail.go) * ease(dt, 0.22);
  sail.fast += (clamp01(speed / 280) - sail.fast) * ease(dt, 0.3);
  sail.rest += ((speed < 5 ? 1 : 0) - sail.rest) * ease(dt, 0.5);
  sail.bank += (THREE.MathUtils.clamp(-turn * 0.10, -0.10, 0.10) * sail.go - sail.bank) * ease(dt, 0.35);
  sail.km = km; sail.yaw = yaw; sail.first = false;
  // she rides the swell: slowly at rest, quicker and harder under way, wildly in a storm
  const rough = fx.rough || 0, calm = 1 - (fx.calm || 0), w = Math.PI * 2 / BOB.every;
  sail.ph1 += dt * w * (1 + 2.6 * sail.go + 1.6 * rough); sail.ph2 += dt * w * 0.73 * (1 + 2.2 * sail.go + 1.4 * rough);
  const pitch = rad(BOB.pitch * calm + 0.8 * sail.go + 4.5 * rough) * Math.sin(sail.ph1) + rad(1.0) * sail.fast * sail.dir;
  const roll = rad(BOB.roll * calm + 0.8 * sail.go + 8 * rough) * Math.sin(sail.ph2) * (0.75 + 0.25 * Math.sin(sail.ph1 * 0.37)) + sail.bank;
  const heave = len * (BOB.heave * calm + 0.003 * sail.go + 0.014 * rough) * Math.sin(sail.ph1 + 1.2);
  ship.position.set(shipAt.x, shipAt.y - len * DRAFT + heave, shipAt.z);
  ship.rotation.set(roll, yaw, pitch);
  ship.updateMatrixWorld();
  sail.fill += ((-0.45 + 1.4 * sail.go + (fx.wind || 0) + 0.12 * Math.sin(time * 0.7)) - sail.fill) * ease(dt, 0.6);
  shipU.uPhase.value = km / STROKE_KM * Math.PI * 2;
  shipU.uRest.value = sail.rest;
  shipU.uFill.value = sail.fill;
  shipU.uFurl.value = fx.furl || 0;
  world.roadU.uSailed.value = told - world.shipKm * 0.30;       // the ink stops under her stern, where the story has her
  world.water(km, yaw, dt);

  // ---- the camera: from one key's stand to the next, pulling back a little in the middle of a long leg
  const A = keyPose(a, poseA); A.target = tmpA.copy(A.target);
  const B = keyPose(b, poseB), e = smooth(t), leg = Math.abs(b.km - a.km), far = 1 + (world.pace?.rise ?? 0.26) * Math.sin(Math.PI * t) * THREE.MathUtils.clamp(leg / 320, leg > 30 ? 0.45 : 0, 1);
  const swing = Math.atan2(Math.sin(B.theta - A.theta), Math.cos(B.theta - A.theta));
  const p = poseNow;
  p.target.copy(tmpA).lerp(B.target, e); p.radius = A.radius * Math.pow(B.radius / A.radius, e) * far;
  p.phi = lerp(A.phi, B.phi, e) - 0.05 * (far - 1) / 0.26; p.theta = A.theta + swing * e;
  // under way the camera goes with her, and comes to each stop's own stand as she comes in
  if (leg > 30 && !a.wide && !b.wide) p.target.lerp(tmpC.copy(goerAt).setY(goerAt.y + 0.004), 0.8 * smooth(clamp01(Math.min(t, 1 - t) / 0.3)));
  if (comeBack) {                     // returning from a free look: ease from where the camera was left
    const c = smooth(clamp01((performance.now() - comeBack.t0) / 900)), f = comeBack.from;
    p.target.lerpVectors(f.target, p.target, c); p.radius = f.radius * Math.pow(p.radius / f.radius, c);
    p.phi = lerp(f.phi, p.phi, c); p.theta = f.theta + Math.atan2(Math.sin(p.theta - f.theta), Math.cos(p.theta - f.theta)) * c;
    if (c >= 1) comeBack = null;
  }
  // a scene may draw the camera towards where its action has moved to
  aim.k += ((fx.aim ? 1 : 0) - aim.k) * ease(dt, 0.8);
  if (fx.aim) { if (aim.k < 0.03) aim.at.copy(fx.aim); else aim.at.lerp(fx.aim, ease(dt, 0.9)); }
  aim.r += ((fx.near || 1) - aim.r) * ease(dt, 0.8);          // ...and to come closer to it
  if (aim.k > 0.002) p.target.lerp(aim.at, lerp(0.5, 1, clamp01((1 - aim.r) / 0.35)) * aim.k);
  p.radius *= aim.r;
  const close = clamp01(1.6 - p.radius);                         // the lean is for the close views; from far off it would swing the whole sheet
  p.theta += lean.x * LEAN.yaw * (0.35 + 0.65 * close);
  p.phi = THREE.MathUtils.clamp(p.phi + lean.y * LEAN.pitch * (0.35 + 0.65 * close), 0.02, 1.37);
  confine(p);
  controls.target.copy(p.target);
  camera.position.setFromSphericalCoords(p.radius, p.phi, p.theta).add(p.target);
  camera.lookAt(p.target);

  // ---- the rail
  const near = Math.round(uNow), on = Math.abs(uNow - near) < 0.30 ? near : -1;
  world.fill.style.transform = `scaleY(${world.scrollOf(uNow)})`;
  world.dots.forEach((d, k) => { d.classList.toggle('past', k < uNow - 0.02); d.classList.toggle('now', k === on); });
}

/** She is drawn unless the story has left her behind, or a scene shows her another way (fx.gone). */
let shipHere = true;
function showShip() { world.ship.visible = world.hullWater.visible = world.wake.visible = shipHere && !(fx.gone > 0); }
/** Play the scenes: each is on stage while the story is near its stop, and its clock runs from the moment its card shows. */
function play(dt) {
  for (const k of ['night', 'shake', 'furl', 'wind', 'rough', 'calm', 'gold', 'out', 'gone']) fx[k] = 0;
  fx.aim = null; fx.near = 0;
  let lead = null;
  for (const sc of world.scenes) {
    const local = u - sc.key, [lo, hi] = sc.span || [-0.56, 0.56];
    const p = smooth(clamp01(Math.min(local - lo, hi - local) / 0.14));
    sc.p = p;
    if (p <= 0) { if (sc.group.visible) { sc.group.visible = false; sc.t = 0; sc.live = false; sc.also?.forEach(m => { m.visible = false; }); sc.leave?.(); } continue; }
    if (!sc.live && Math.abs(local) < 0.34 && Math.abs(world.told - world.keys[Math.min(Math.max(sc.key, 0), world.keys.length - 1)].km) < 4) sc.live = true;   // its clock starts once she (or the company) has come in
    if (sc.live) sc.t += dt;
    if (!sc.group.visible) { sc.group.visible = true; sc.also?.forEach(m => { m.visible = true; }); }
    if (!sc.reach) reachOf(sc);
    sc.update({ t: held ?? (still ? sc.rest ?? 30 : sc.t), local, p, dt, fx, time });
    // the lead is the scene most on stage; of two equally on, the one nearer its own stop (a scene that runs over
    // several stops gives way to each stop's own), and of those the one added first
    if (!lead || p > lead.p || (p === lead.p && Math.abs(local) < lead.off)) lead = { p, sc, off: Math.abs(local) };
  }
  world.lead = lead ? lead.sc : null;
  world.frame(world.scenes.filter(sc => sc.p > 0 && sc.radius), dt);
}

// ---------------------------------------------------------------- the words, and where the eye is led

const headEl = document.getElementById('head'), capEl = document.getElementById('cap'), leadEl = document.getElementById('lead'), goEl = document.getElementById('go'), homeEl = document.querySelector('.home');
const SIDES = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0], ne: [1, -1], nw: [-1, -1], se: [1, 1], sw: [-1, 1] };
const ROUND = ['e', 'ne', 'n', 'nw', 'w', 'sw', 's', 'se'];
let farNames = null;                           // whether the larger names of the wide views are up (null until the first frame)
// what is on the page: the heading (which key, its size and place), the lines of the tale (of which scene, up to which line,
// and for how long that one has been the last), and the hint to scroll (whether it shows, and the room it takes)
const told = { key: -2, hw: 0, hh: 0, hx: 0, hy: 0, headFresh: true, headAt: -1, headBad: 0, headSet: false, set: -1, upTo: -1, since: 0, notes: [], hinted: null, hint: null, home: null, vw: 0, vh: 0 };
const NONE = [];
const spot = { x: 0.5, y: 0.5, r: 0.45, k: 0 }, aim = { at: new THREE.Vector3(), k: 0, r: 1 };
const scr = new THREE.Vector3(), pt = { x: 0, y: 0 };
const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const within = THREE.MathUtils.clamp;
function toScreen(p, out, eye = camera) {
  scr.copy(p).project(eye);
  out.x = (scr.x + 1) / 2 * window.innerWidth; out.y = (1 - scr.y) / 2 * window.innerHeight;
  return out;
}

/**
 * Where on the sheet a scene's figures stand and walk while it plays. The scene is run through once, unseen,
 * with the ship where she lies at that stop, and every place a figure touches is noted (feet and heads).
 * The words are then set only where none of that will come: they never cover the action, from its first moment.
 * The same run tells when the scene's acting is over (sc.ends, seconds on its clock), for the hint to scroll on.
 */
/** Whether any number of `now` differs from `was`, which then takes its values: has a crowd's copy moved, turned or changed size? */
function stirred(now, was) {
  let any = false;
  for (let i = 0; i < now.length; i++) { if (Math.abs(now[i] - was[i]) > 2e-5) any = true; was[i] = now[i]; }
  return any;
}
function reachOf(sc) {
  const cells = new Map(), note = (x, y, z, top) => {
    const k = Math.round(x / 0.003) + ',' + Math.round(z / 0.003), c = cells.get(k);
    if (c) { c[1] = Math.min(c[1], y); c[3] = Math.max(c[3], top); } else cells.set(k, [x, y, z, top]);
  };
  const S = world.stage, ship = world.ship, len = world.len, at = world.shipAt;
  const key = world.keys[Math.min(Math.max(sc.key, 0), world.keys.length - 1)], lies = Math.min(key.km, world.seaEnd);     // where the ship lies at this stop
  const rest = toBerth(lies, onRoad(lies, new THREE.Vector3())), fore = onRoad(Math.min(lies + 7, world.seaEnd), new THREE.Vector3()), aft = onRoad(Math.max(0, lies - 7), new THREE.Vector3());
  const yaw = Math.atan2(-(fore.z - aft.z), fore.x - aft.x), lie = new THREE.Vector3();
  /** The ship herself, lying at `km` of her road. */
  const hull = km => {
    toBerth(km, onRoad(km, lie)); onRoad(km + 7, fore); onRoad(Math.max(0, km - 7), aft);
    const far = Math.hypot(fore.x - aft.x, fore.z - aft.z) || 1, dx = (fore.x - aft.x) / far, dz = (fore.z - aft.z) / far;
    for (const f of [-0.52, -0.3, -0.1, 0.1, 0.3, 0.52]) note(lie.x + dx * len * f, 0, lie.z + dz * len * f, world.form.masts.some(m => Math.abs(f - m) < 0.12) ? len * world.form.top[1] : len * world.form.low);
  };
  const afloat = sc.key < world.shipGone - 0.5;
  if (afloat) hull(lies);
  if (sc.act) {
    const was = { p: ship.position.clone(), r: ship.rotation.clone(), at: at.clone(), say: sc.say, km: sail.km, rest: sail.rest, told: world.told };
    sail.km = lies; sail.rest = 1; world.told = key.km;
    ship.position.copy(rest); ship.rotation.set(0, yaw, 0); ship.updateMatrixWorld(); at.copy(rest);
    if (key.km > world.seaEnd) onRoad(key.km, goerAt); else goerAt.copy(rest);
    const crowds = [...(sc.group.userData.crowds || []), ...(sc.crowds || [])], last = crowds.map(c => new Float32Array(c.at.length));    // how each crowd's copies were put a step ago
    const dry = (t, time) => ({ t, local: 0, p: 1, dt: DRY.step, time, dry: true, fx: { night: 0, shake: 0, furl: 0, wind: 0, rough: 0, calm: 0, gold: 0, out: 0, gone: 0, aim: null } });
    let ends = 0;
    drying = true;
    for (let t = 0; t <= DRY.until; t += DRY.step) {
      // each moment twice. First with the page's own clock standing still, so that only what the scene's clock moves
      // is moving: the last moment a figure stirs is when its acting is over. Then as it will be seen, for its reach.
      sc.act.call(sc, dry(t, 0));
      crowds.forEach((c, k) => { if (stirred(c.at, last[k]) && c.solid) ends = t; });
      const seen = dry(t, t);
      sc.act.call(sc, seen);
      for (const c of crowds) c.reach(note, at, world.shipGone < 0 ? -1 : len * 0.6);      // (with no ship, every figure)
      if (seen.fx.out && afloat) hull(lies + seen.fx.out);   // and the water she crosses when the scene takes her out
    }
    drying = false;
    sc.ends = ends < DRY.until - DRY.step ? ends : 0;      // a scene that never comes to rest (a smith at his anvil) is over when its last line is told
    ship.position.copy(was.p); ship.rotation.copy(was.r); ship.updateMatrixWorld(); at.copy(was.at); sc.say = was.say; sail.km = was.km; sail.rest = was.rest; world.told = was.told;
  }
  // each place as a column of points from the feet to the top, none further apart than RUNG, so that words are kept
  // off a tall thing's middle (a ship's sails) as well as off its foot and its top
  const RUNG = 0.004, pts = [];
  for (const [x, y, z, top] of cells.values()) {
    const n = Math.max(1, Math.ceil((top - y) / RUNG));
    for (let i = 0; i <= n; i++) pts.push(x, y + (top - y) * i / n, z);
  }
  return sc.reach = new Float32Array(pts);
}
// the action as the window sees it (or as it would through `eye`): its points, and the box they fill
const act = { xy: new Float32Array(0), n: 0, x0: 0, y0: 0, x1: 0, y1: 0 };
function seeAction(sc, eye = camera) {
  const pts = sc && sc.reach, n = pts ? pts.length / 3 : 0, at = world.shipAt, len = world.len, vw = window.innerWidth, vh = window.innerHeight;
  const others = world.ship.parent.children.filter(v => v !== world.ship && v.visible), keep = sc?.keep || NONE;
  const most = n + 15 * (1 + others.length) + keep.length / 3;
  if (act.xy.length < most * 2) act.xy = new Float32Array(most * 2 + 64);
  act.n = 0; act.x0 = act.y0 = Infinity; act.x1 = act.y1 = -Infinity;
  const put = (x, y, z) => {
    scr.set(x, y, z).project(eye);
    if (scr.z > 1) return;
    const px = (scr.x + 1) / 2 * vw, py = (1 - scr.y) / 2 * vh;
    act.xy[act.n * 2] = px; act.xy[act.n * 2 + 1] = py; act.n++;
    act.x0 = Math.min(act.x0, px); act.x1 = Math.max(act.x1, px); act.y0 = Math.min(act.y0, py); act.y1 = Math.max(act.y1, py);
  };
  for (let k = 0; k < n; k++) put(pts[k * 3], pts[k * 3 + 1], pts[k * 3 + 2]);
  const c = Math.cos(sail.yaw || 0), s = -Math.sin(sail.yaw || 0), [top, high] = world.form.top;      // and the ship where she is now: her length, and her sails up to the masthead
  if (shipHere) for (const f of [-0.5, -0.25, 0, 0.25, 0.5]) for (const h of [0, 0.5, 1]) put(at.x + c * len * lerp(f, top, h), at.y + len * high * h * (1 - 0.5 * Math.abs(f - top)), at.z + s * len * lerp(f, top, h));
  // and every other ship on stage, as she is now; and what the scene asks words to keep off (sc.keep: x, y, z, ...)
  for (const v of others) {
    const L = v.scale.x, vc = Math.cos(v.rotation.y), vs = -Math.sin(v.rotation.y);
    for (const f of [-0.5, -0.25, 0, 0.25, 0.5]) for (const h of [0, 0.5, 1]) put(v.position.x + vc * L * lerp(f, top, h), v.position.y + L * high * h * (1 - 0.5 * Math.abs(f - top)), v.position.z + vs * L * lerp(f, top, h));
  }
  for (let k = 0; k < keep.length; k += 3) put(keep[k], keep[k + 1], keep[k + 2]);
}
/** How badly a box of words would sit at x, y: the action under it, and the other words under it (others: their boxes
    { x, y, w, h }, of which `skip` is its own). A line of the tale gives way to those told before it, never to those
    told after (they give way to it), so that a line once set is not pushed about by the next. */
function clash(x, y, w, h, others = NONE, skip = null, pad = 16) {
  let hits = 0;
  const x0 = x - pad, y0 = y - pad, x1 = x + w + pad, y1 = y + h + pad, xy = act.xy;
  for (let k = 0; k < act.n; k++) { const px = xy[k * 2], py = xy[k * 2 + 1]; if (px > x0 && px < x1 && py > y0 && py < y1) hits++; }
  for (const o of others) if (o !== skip && !(o.k > skip?.k)) hits += Math.max(0, Math.min(x1, o.x + o.w) - Math.max(x0, o.x)) * Math.max(0, Math.min(y1, o.y + o.h) - Math.max(y0, o.y)) / 40;
  return hits;
}
/** Whether the line from a to b passes through the box o ({ x, y, w, h }, a few pixels in from its edges). */
function crosses(ax, ay, bx, by, o, pad = 4) {
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dy = by - ay;
  for (const [p, q] of [[-dx, ax - (o.x + pad)], [dx, o.x + o.w - pad - ax], [-dy, ay - (o.y + pad)], [dy, o.y + o.h - pad - ay]]) {
    if (p === 0) { if (q < 0) return false; continue; }
    const r = q / p;
    if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r);
    if (t0 > t1) return false;
  }
  return true;
}
/** A line of the tale on the page: its number and its words, and the fine line that will lead to them from the piece they are about. */
function noteOf(text, k) {
  const el = document.createElement('li'), lead = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  el.innerHTML = `<b>${k + 1}</b>` + text.split(' ').map((w, i) => `<span style="--k:${i}">${esc(w)}</span>`).join(' ');
  lead.innerHTML = '<line class="under"/><line/>';
  capEl.append(el); leadEl.append(lead);
  return { k, el, lead, lines: lead.querySelectorAll('line'), w: el.offsetWidth, h: el.offsetHeight, x: 0, y: 0, sx: 0, sy: 0, at: -1, rest: null, place: new THREE.Vector3(), fresh: true, on: false, now: false };
}
/** Spot i of the places a line of the tale (n) may stand beside a piece seen at ax, ay (side: where the scene would have
    it; gap: how far off): the sides round it, from that one on, then the same further out. [x, y] where it stands
    inside the window, and [x, y] where it would without the window's edge. */
function spotOf(n, ax, ay, side, gap, i) {
  const vw = window.innerWidth, vh = window.innerHeight, { w, h } = n, first = Math.max(0, ROUND.indexOf(side));
  const ring = Math.floor(i / 8), turn = i % 8, [ox, oy] = SIDES[ROUND[(first + (turn % 2 ? (turn + 1) / 2 : -turn / 2) + 8) % 8]], off = gap + ring * 46;
  const x = ax + ox * off - (ox < 0 ? w : ox === 0 ? w / 2 : 0), y = ay + oy * off - (oy < 0 ? h : oy === 0 ? h / 2 : 0);
  return [within(x, 22, vw - w - 62), within(y, 18, vh - h - 22), x, y];
}
/**
 * Choose where a line of the tale stands beside the piece it is about, once, as the stop's own view (eye) sees the
 * scene, the action in `act` as that view has it: on the side the scene asks for if it is free, else on the nearest
 * side that is, further out if it must, and never over the action, the heading, the lines told before it (boxes), or
 * the window's edge. It keeps to that spot after, however the view leans or moves.
 */
function chooseNote(n, place, side, gap, boxes, eye) {
  const { x: ax, y: ay } = toScreen(place, pt, eye);
  let best = Infinity, clean = false;
  for (let i = 0; i < 88 && !(clean && i % 8 === 0); i++) {
    const [x, y, ux, uy] = spotOf(n, ax, ay, side, gap, i);
    // the fine line from the piece to the words must not run through other words either (the heading, a line told before)
    const lx = within(ax, x - 8, x + n.w + 8), ly = within(ay, y - 4, y + n.h + 4);
    let hits = clash(x, y, n.w, n.h, boxes, n);
    for (const o of boxes) if (o !== n && !(o.k > n.k) && crosses(ax, ay, lx, ly, o)) hits += 8;
    const c = hits + (Math.abs(x - ux) + Math.abs(y - uy)) / 30 + i * 0.02;
    if (c < best) { best = c; n.at = i; n.rest = { k: n.k, x, y, w: n.w, h: n.h }; }
    clean ||= hits < 1;
  }
}
/** Set a line of the tale at its spot beside the piece it is about, as the window sees it now. Where the window is
    narrow it goes to the foot of it, over the hint to scroll. */
const ptLive = { x: 0, y: 0 };
/** A line of the tale, set beside where its piece stood when it was told (place), and its fine line drawn to where the
    piece is now (live): the words keep their spot, and the line follows the piece. */
function setNote(n, place, live, side, gap, narrow, dtReal) {
  const vw = window.innerWidth, vh = window.innerHeight, { w, h } = n, { x: px, y: py } = toScreen(place, pt), at = spotOf(n, px, py, side, gap, n.at);
  n.x = narrow ? (vw - w) / 2 : at[0]; n.y = narrow ? Math.min(vh - h - 30, told.hint.y - h - 14) : at[1];
  const e = n.fresh ? 1 : ease(dtReal, 0.2);
  n.sx += (n.x - n.sx) * e; n.sy += (n.y - n.sy) * e; n.fresh = false;
  n.el.style.transform = `translate3d(${n.sx.toFixed(1)}px, ${n.sy.toFixed(1)}px, 0)`;
  // a fine line leads from the piece, where it is now, to its words; none while the piece is out of the window
  scr.copy(live).project(camera);
  const seen = Math.abs(scr.x) < 1 && Math.abs(scr.y) < 1 && scr.z < 1, { x: ax, y: ay } = toScreen(live, ptLive);
  const nx = within(ax, n.sx - 8, n.sx + w + 8), ny = within(ay, n.sy - 4, n.sy + h + 4), show = !narrow && seen && Math.hypot(nx - ax, ny - ay) > 22;
  n.lead.classList.toggle('on', show);
  if (show) for (const l of n.lines) { l.setAttribute('x1', ax.toFixed(1)); l.setAttribute('y1', ay.toFixed(1)); l.setAttribute('x2', nx.toFixed(1)); l.setAttribute('y2', ny.toFixed(1)); }
}

/** The heading over the place the story has reached, the lines of the tale the scene has told, each beside the piece it is about, and the hint to scroll on. */
function words(dtReal) {
  const keys = world.keys, vw = window.innerWidth, vh = window.innerHeight, narrow = vw < 640;
  camera.updateMatrixWorld();
  let on = -1;
  if (!exploring) for (const c of [Math.floor(u), Math.floor(u) + 1]) {
    const k = keys[c], [lo, hi] = k?.headSpan || [-0.30, 0.30];
    if (k && u - c > lo && u - c < hi) on = c;
  }
  if (on !== told.key) {
    told.key = on;
    headEl.classList.remove('on');
    if (on >= 0) {
      const k = keys[on];
      headEl.innerHTML = k.title ? `<h1>${esc(k.name)}</h1>`
        : `<h2>${esc(k.name)}</h2><hr><div class="today">${esc(k.today)}</div>`;
      told.hw = headEl.offsetWidth; told.hh = headEl.offsetHeight; told.headFresh = true; told.headAt = -1; told.headSet = false;
      const pad = getComputedStyle(headEl);
      told.hpad = ['Left', 'Top', 'Right', 'Bottom'].map(side => parseFloat(pad['padding' + side]));
      headEl.classList.add('on');
    }
    document.body.classList.toggle('whole', on === keys.length - 1);
  }
  // the scene whose tale is being told, and what its figures and the ship cover of the window
  let sc = exploring ? null : world.lead;
  if (sc && !(sc.group.visible && sc.p > 0.5)) sc = null;
  seeAction(sc);
  const acted = sc && act.n ? [act.x0, act.y0, act.x1, act.y1] : null;      // (the box of it, kept: placing a line of the tale sees it another way)
  const box = el => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
  if (homeEl) told.home ||= box(homeEl);
  // what the heading keeps clear of besides the action: the way back to all the stories, and the lines of the tale
  // already on the page (they chose their places clear of it; if it must move, it does not move onto them)
  const away = [...(told.home ? [told.home] : NONE), ...told.notes.filter(n => n.on && !n.fresh).map(n => ({ x: n.sx, y: n.sy, w: n.w, h: n.h }))];
  const head = on >= 0 ? { x: told.hx, y: told.hy, w: told.hw, h: told.hh } : null;
  if (on >= 0) {
    const k = keys[on], w = told.hw, h = told.hh, fit = (x, y) => [within(x, 12, vw - w - 58), within(y, 12, vh - h - 80)];
    // where it may stand, best first: where the scene asks, then over the action, beside it, under it
    const mid = act.n ? (act.x0 + act.x1) / 2 : vw / 2, spots = [];
    if (k.title || narrow || !act.n) spots.push(fit(vw / 2 - w / 2, Math.max(18, vh * (k.title ? 0.37 : 0.22) - h)));
    if (k.head && !narrow) { toScreen(k.head, pt); spots.push(fit(pt.x - w / 2, pt.y - h)); }
    if (act.n) spots.push(fit(mid - w / 2, act.y0 - h - 26), fit(act.x0 - w * 0.3, act.y0 - h - 26), fit(act.x1 - w * 0.7, act.y0 - h - 26), fit(act.x0 - w - 30, act.y0 - h * 0.2), fit(act.x1 + 30, act.y0 - h * 0.2),
      fit(vw / 2 - w / 2, 18), fit(24, 18), fit(vw - w - 70, 18), fit(mid - w / 2, act.y1 + 30));
    let pick = told.headAt;
    const kept = pick >= 0 && pick < spots.length;
    told.headBad = kept && clash(spots[pick][0], spots[pick][1], w, h, away, null, 6) > 0 ? told.headBad + dtReal : 0;
    // it chooses where to stand when it comes up, as the view then is (often still on its way to the stop), and once
    // more when the reader has come to the stop and the view is at rest, as that view sees the scene; then it keeps
    // to that place unless something comes to stand under it
    const settle = !told.headSet && Math.abs(u - on) < 0.01 && sail.rest > 0.9;
    if (!kept || settle || (told.headBad > 0 && (still || told.headBad > PATIENCE))) {
      let best = Infinity;
      spots.forEach(([x, y], i) => { const c = clash(x, y, w, h, away, null, 6) + i * 0.01; if (c < best) { best = c; pick = i; } });
      told.headAt = pick; told.headBad = 0; told.headSet ||= settle;
    }
    const e = told.headFresh ? 1 : ease(dtReal, 0.22);
    told.hx += (spots[pick][0] - told.hx) * e; told.hy += (spots[pick][1] - told.hy) * e; told.headFresh = false;
    head.x = told.hx; head.y = told.hy;
    headEl.style.transform = `translate3d(${told.hx.toFixed(1)}px, ${told.hy.toFixed(1)}px, 0)`;
  }

  // the tale: every line told so far stays beside the piece it is about, numbered in the order of the telling, and the
  // one being told is the brightest. People who ask for less motion get all of them at once; where the window is narrow
  // there is room for one, the line being told.
  if (sc && !sc.say) sc = null;
  const lines = sc && keys[sc.key].lines, upTo = !lines ? -1 : still ? lines.length - 1 : Math.min(sc.say.i, lines.length - 1);
  if (lines && told.set !== sc.key) {
    for (const n of told.notes) { n.el.remove(); n.lead.remove(); }
    told.set = sc.key; told.notes.length = 0; told.upTo = -1;
  }
  for (let k = told.notes.length; k <= upTo; k++) told.notes.push(noteOf(lines[k], k));
  told.since = upTo === told.upTo ? told.since + dtReal : 0;
  told.upTo = upTo;
  // the hint to scroll on stands under the title; at a stop it comes when the story there is over (the last line read, the
  // acting done) and the reader waits, and goes as soon as the story moves again
  const over = !!lines && upTo === lines.length - 1 && told.since >= NUDGE.read + NUDGE.word * lines[upTo].split(' ').length && (still || (held ?? sc.t) >= sc.ends);
  const hinted = on === 0 || (over && rested >= NUDGE.rest);
  if (hinted !== told.hinted) {
    told.hinted = hinted;
    if (hinted) { goEl.classList.toggle('first', on === 0); told.hint = null; }
    goEl.classList.toggle('on', hinted);
  }
  told.hint ||= box(goEl);
  // a window of another size has its lines set again
  if (vw !== told.vw || vh !== told.vh) { told.vw = vw; told.vh = vh; for (const n of told.notes) n.at = -1; }
  for (const n of told.notes) {
    const shown = n.k <= upTo && (!narrow || n.k === upTo), now = n.k === upTo;
    if (shown !== n.on) {
      n.on = shown; n.el.classList.toggle('on', shown); n.el.ariaHidden = String(!shown);
      if (shown) { n.fresh = true; n.at = -1; } else n.lead.classList.remove('on');
    }
    if (now !== n.now) { n.now = now; n.el.classList.toggle('now', now); n.lead.classList.toggle('now', now); }
  }
  // each line's spot is chosen as the stop's own view sees the scene, keeping clear of the heading, the hint's place, the
  // way back to all the stories, and the lines told before it; then it keeps that spot, and never jumps. It hangs on
  // the place the piece it is about stood when it was told, and stays there though the piece moves on (else it would
  // drift with it, onto the lines told after it); its fine line goes to where the piece is now
  const boxes = [head, told.hint, told.home].filter(Boolean);
  let eye = null;
  for (const n of told.notes) if (n.on) {
    const [, place, side = 'ne', gap = 40] = sc.say.beats[n.k];
    if (n.at < 0) {
      if (!eye) { eye = restView(keys[sc.key]); seeAction(sc, eye); }
      n.place.copy(place);
      chooseNote(n, n.place, side, gap, boxes, eye);
    }
    boxes.push(n.rest);
    setNote(n, n.place, place, side, gap, narrow, dtReal);
  }

  // the map's own names give way where these words stand
  const [padL, padT, padR, padB] = told.hpad || [0, 0, 0, 0], h = told.hint;
  giveWay([on >= 0 && [told.hx + padL, told.hy + padT, told.hx + told.hw - padR, told.hy + told.hh - padB],
           ...told.notes.filter(n => n.on).map(n => [n.sx, n.sy, n.sx + n.w, n.sy + n.h]),
           hinted && [h.x, h.y, h.x + h.w, h.y + h.h]].filter(Boolean), dtReal, acted);
}

/** How far before the eye the nearest of some places lies, along the way it looks (look). */
function nearest(pts) {
  let d = Infinity;
  for (const q of pts) d = Math.min(d, (q.x - camera.position.x) * look.x + (q.y - camera.position.y) * look.y + (q.z - camera.position.z) * look.z);
  return Math.max(d, 1e-4);
}

/** Whether a four-cornered shape on the screen (x, y four times) comes within m pixels of a rectangle [x0, y0, x1, y1]. */
function touches(quad, [x0, y0, x1, y1], m) {
  const box = [x0 - m, y0 - m, x1 + m, y0 - m, x1 + m, y1 + m, x0 - m, y1 + m];
  const span = (pts, ax, ay) => { let lo = Infinity, hi = -Infinity; for (let k = 0; k < 8; k += 2) { const v = pts[k] * ax + pts[k + 1] * ay; lo = Math.min(lo, v); hi = Math.max(hi, v); } return [lo, hi]; };
  const apart = (ax, ay) => { const [a0, a1] = span(quad, ax, ay), [b0, b1] = span(box, ax, ay); return a1 < b0 || b1 < a0; };
  if (apart(1, 0) || apart(0, 1)) return false;
  for (let k = 0; k < 8; k += 2) if (apart(quad[(k + 3) % 8] - quad[k + 1], quad[k] - quad[(k + 2) % 8])) return false;   // across each of its sides
  return true;
}

/**
 * The map's own names give way to the page's words (rects: where those stand, in window pixels): a name that would
 * lie under them fades out whole, with its dot and leader line, and comes back when they have gone. So does a name
 * the view turns over, its words running more than UPSET from left to right across the window (a view looking south
 * would have it read upside down). And while a scene is acted (acted: the box in the window its action fills), a name
 * gives way that is turned more than ASIDE, that lies over the action, or that lies before it, nearer the eye than
 * the lens keeps sharp: words read sideways are hard to read, over the action they hide it, and before it they are
 * large and soft and only crowd the picture (the heading names the place).
 */
const quad = new Float32Array(8), UPSET = Math.cos(THREE.MathUtils.degToRad(110)), ASIDE = Math.cos(THREE.MathUtils.degToRad(60)), look = new THREE.Vector3();
function giveWay(rects, dtReal, acted = null) {
  const N = world.namesU, far = N.uFarMix.value, e = still ? 1 : ease(dtReal, 0.18), view = [0, 0, window.innerWidth, window.innerHeight];
  if (acted) camera.getWorldDirection(look);
  let n = 0;
  for (const r of world.rooms) {
    const shown = r.far ? far > 0.02 : far < 0.98;
    let under = shown, front = true;
    if (under) {
      for (let k = 0; k < 4 && front; k++) { toScreen(r.corners[k], pt); quad[k * 2] = pt.x; quad[k * 2 + 1] = pt.y; front = scr.z < 1; }   // not behind the eye
      const dx = quad[0] - quad[2], dy = quad[1] - quad[3];       // the way its words run across the window, from their start to their end
      under = front && touches(quad, view, 0) && (dx < (acted ? ASIDE : UPSET) * Math.hypot(dx, dy) || rects.some(q => touches(quad, q, 8))     // (one out of the window is no matter)
        || !!acted && (touches(quad, acted, 12) || 1 / nearest(r.corners) > lens.inv + lens.band + 0.25));
    }
    r.gone = !shown || (!under && r.gone < 0.004) ? 0 : r.gone + ((under ? 1 : 0) - r.gone) * e;
    if (r.gone > 0) for (const b of r.boxes) if (n < NAMES_GONE) { N.uGone.value[n].set(b[0], b[1], b[2], b[3]); N.uGoneTurn.value[n++].set(b[4], b[5], r.gone, r.far ? 1 : 0); }
  }
  N.uGoneN.value = n;
}

/**
 * The lens. What the story is about just now is sharp, all of it: the ship from stem to stern (or, on a road on foot, the
 * place the company has come to) and every figure on stage,
 * from the nearest to the farthest. The focus sits between them and the sharp band is as deep as they need, so the eye
 * always finds the action in focus while the sheet before and behind it falls soft.
 */
const fwd = new THREE.Vector3(), lensPt = new THREE.Vector3();
function focusOn(dtReal) {
  camera.updateMatrixWorld();
  camera.getWorldDirection(fwd);
  const eye = camera.position, at = world.shipAt, len = world.len, c = Math.cos(sail.yaw || 0) * len * 0.5, s = -Math.sin(sail.yaw || 0) * len * 0.5;
  let near = Infinity, far = 0;
  const see = (x, y, z) => { const d = (x - eye.x) * fwd.x + (y - eye.y) * fwd.y + (z - eye.z) * fwd.z; if (d > 0.02) { near = Math.min(near, d); far = Math.max(far, d); } };
  see(controls.target.x, controls.target.y, controls.target.z);              // what the camera looks at is never soft
  if (world.told > world.seaEnd) see(goerAt.x, goerAt.y, goerAt.z);         // on the road on foot the story is where the company is
  else { see(at.x + c, at.y, at.z + s); see(at.x - c, at.y, at.z - s); see(at.x, at.y + len * 0.4, at.z); }
  const sc = world.lead;
  // (only those in the picture: a story's dead may lie all along its road behind, out of sight)
  const shown = (x, y, z) => { lensPt.set(x, y, z).project(camera); return Math.abs(lensPt.x) < 1.25 && Math.abs(lensPt.y) < 1.25 && lensPt.z < 1; };
  if (sc && sc.p > 0.5) for (const k of [...(sc.group.userData.crowds || []), ...(sc.crowds || [])]) k.reach((x, y, z, top) => { if (shown(x, y, z) || shown(x, top, z)) { see(x, y, z); see(x, top, z); } }, at, 0);
  if (!(far > 0)) return;
  const inv = (1 / near + 1 / far) / 2, band = Math.min(2.6, Math.max(0.2, (1 / near - 1 / far) / 2 + 0.07)), e = lens.fresh || still ? 1 : ease(dtReal, 0.3);
  lens.inv += (inv - lens.inv) * e; lens.band += (band - lens.band) * e; lens.fresh = false;
  lens.focus = 1 / lens.inv;
}

/** Where the story is being acted out the light holds, and the rest of the sheet dims a little; the place itself is marked by rings. */
function attend(dtReal) {
  const sc = exploring ? null : world.lead;
  if (sc) {
    const f = sc.focus || sc.centre, d = camera.position.distanceTo(f);
    toScreen(f, pt);
    const r = within(sc.radius * 1.2 / d / Math.tan(rad(FOV / 2)) * 0.5 + 0.11, 0.25, 0.5), e = spot.k < 0.02 ? 1 : ease(dtReal, 0.5);
    // (kept inside the window: a place of attention off its edge would dim nearly all of the picture)
    spot.x += (within(pt.x / window.innerWidth, 0.2, 0.8) - spot.x) * e; spot.y += (within(1 - pt.y / window.innerHeight, 0.2, 0.8) - spot.y) * e; spot.r += (r - spot.r) * e;
  }
  spot.k += ((sc ? sc.p * (sc.dim ?? DIM) : 0) - spot.k) * (still ? 1 : ease(dtReal, 0.5));
  outMat.uniforms.uSpot.value.set(spot.x, spot.y, spot.r, spot.k);
}

/**
 * "Explore the map". A drag moves the sheet with the cursor, the wheel or a pinch zooms on the spot under the cursor,
 * and that is all: north stays up. The view stands a little steeper over the sheet the further out it is, like the
 * story's own close and wide views. It keeps the story's rule that the sheet's edge is never seen.
 */
const roam = { radius: 1, want: 1, phi: 0.5, theta: 0, pin: null, glide: new THREE.Vector3(), was: new THREE.Vector3(), touch: new Map(), pinch: null, moved: false };
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hit = new THREE.Vector3(), level = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function under(sx, sy, y, out) {      // the point of the level at height y that shows at this place of the window
  ndc.set(sx / window.innerWidth * 2 - 1, 1 - sy / window.innerHeight * 2);
  camera.updateMatrixWorld();
  ray.setFromCamera(ndc, camera);
  level.constant = -y;
  return ray.ray.intersectPlane(level, out);
}
function tiltOf(radius) {             // degrees from straight down, as radians
  const k = smooth(clamp01(Math.log(radius / 0.3) / Math.log(2.2 / 0.3)));
  return rad(lerp(ROAM.tiltNear, ROAM.tiltFar, k));
}
function roamFrom() {                 // take up the view as the story left it
  const s = new THREE.Spherical().setFromVector3(tmpC.copy(camera.position).sub(controls.target));
  Object.assign(roam, { radius: s.radius, want: Math.max(s.radius, ROAM.near), phi: s.phi, theta: s.theta, pin: null, pinch: null });
  roam.glide.set(0, 0, 0); roam.touch.clear();
}
function pinAt(sx, sy) {              // hold the spot of the sheet that is under this place of the window
  const p = under(sx, sy, 0, hit);
  if (!p) return null;
  const y = world.stage.groundY(p.x, p.z), q = under(sx, sy, y, new THREE.Vector3());
  return q && { at: q, sx, sy };
}
function explore(dt) {
  const t = controls.target, k = still ? 1 : ease(dt, 0.12), turn = still ? 1 : ease(dt, 0.3);
  roam.was.copy(t);
  roam.radius *= Math.pow(roam.want / roam.radius, k);
  if (Math.abs(roam.want / roam.radius - 1) < 1e-4) roam.radius = roam.want;
  roam.theta *= 1 - turn; if (Math.abs(roam.theta) < 1e-4) roam.theta = 0;
  roam.phi += (tiltOf(roam.radius) - roam.phi) * turn;
  const down = roam.touch.size > 0;
  if (!down && roam.glide.lengthSq() > 1e-12) { t.addScaledVector(roam.glide, dt); roam.glide.multiplyScalar(Math.exp(-dt / ROAM.glide)); }
  t.y = 0;
  const place = () => { camera.position.setFromSphericalCoords(roam.radius, roam.phi, roam.theta).add(t); camera.lookAt(t); };
  place();
  if (roam.pin) {                     // the held spot stays under the cursor whatever else the view does
    const now = under(roam.pin.sx, roam.pin.sy, roam.pin.at.y, hit);
    if (now) { t.x += roam.pin.at.x - now.x; t.z += roam.pin.at.z - now.z; }
    if (!down && roam.radius === roam.want) roam.pin = null;
  }
  // the same rule as the story's camera: never out past the sheet's edge
  const p = confine({ target: t, radius: roam.radius, phi: roam.phi, theta: roam.theta });
  if (p.radius < roam.radius) { roam.radius = p.radius; roam.want = Math.min(roam.want, p.radius); }
  roam.phi = p.phi;
  place();
  if (down && dt > 0) roam.glide.copy(t).sub(roam.was).divideScalar(dt).multiplyScalar(0.6).addScaledVector(roam.glide, 0.4);
  if (roam.was.distanceToSquared(t) > 1e-14 || roam.radius !== roam.want || roam.theta !== 0 || Math.abs(tiltOf(roam.radius) - roam.phi) > 1e-4) changed = true;
}
function zoomBy(f, sx, sy) {
  roam.want = THREE.MathUtils.clamp(roam.want * f, ROAM.near, 8);
  if (!roam.touch.size) { roam.pin = pinAt(sx, sy); roam.glide.set(0, 0, 0); }
  changed = true;
}
function roamInput() {
  const c = canvas, pts = roam.touch;
  const mid = () => { const [a, b] = [...pts.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 }; };
  const regrip = () => {              // whatever is under the finger, or between two fingers, is what is held from now on
    if (pts.size === 1) { const a = [...pts.values()][0]; roam.pin = pinAt(a.x, a.y); roam.pinch = null; }
    else if (pts.size >= 2) { const m = mid(); roam.pin = pinAt(m.x, m.y); roam.pinch = { d: m.d, radius: roam.want }; }
  };
  c.addEventListener('pointerdown', e => {
    if (!exploring || (e.pointerType === 'mouse' && e.button !== 0)) return;
    c.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    roam.glide.set(0, 0, 0);
    regrip();
    c.classList.add('held'); changed = true;
  });
  c.addEventListener('pointermove', e => {
    const a = pts.get(e.pointerId);
    if (!a) return;
    a.x = e.clientX; a.y = e.clientY;
    if (pts.size === 1 && roam.pin) { roam.pin.sx = a.x; roam.pin.sy = a.y; }
    else if (pts.size >= 2 && roam.pin && roam.pinch) {
      const m = mid();
      roam.pin.sx = m.x; roam.pin.sy = m.y;
      roam.want = roam.radius = THREE.MathUtils.clamp(roam.pinch.radius * roam.pinch.d / m.d, ROAM.near, 8);
    }
    changed = true;
  });
  const up = e => {
    if (!pts.delete(e.pointerId)) return;
    if (pts.size) regrip(); else { roam.pin = null; roam.pinch = null; c.classList.remove('held'); }
    changed = true;
  };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  c.addEventListener('wheel', e => {
    if (!exploring) return;
    e.preventDefault();
    const px = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1);
    zoomBy(Math.exp(THREE.MathUtils.clamp(px, -400, 400) * ROAM.wheel * (e.ctrlKey ? 6 : 1)), e.clientX, e.clientY);   // ctrl: a pinch on a trackpad
  }, { passive: false });
  c.addEventListener('dblclick', e => { if (exploring) zoomBy(0.5, e.clientX, e.clientY); });
  c.addEventListener('contextmenu', e => { if (exploring) e.preventDefault(); });
  window.addEventListener('keydown', e => {
    if (!exploring || e.metaKey || e.ctrlKey || e.altKey) return;
    const far = roam.radius * 1.5, go = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (go) { roam.pin = null; roam.glide.set(go[0] * far, 0, go[1] * far); changed = true; e.preventDefault(); }
    else if (e.key === '+' || e.key === '=') zoomBy(0.7, window.innerWidth / 2, window.innerHeight / 2);
    else if (e.key === '-' || e.key === '_') zoomBy(1 / 0.7, window.innerWidth / 2, window.innerHeight / 2);
  });
}

let slow = 0, sharpOk = true;         // a machine that cannot hold the full-size picture while things move on stage keeps to the lighter one
function step(now) {
  const dtReal = Math.min(0.1, (now - lastT) / 1000 || 0.016), dt = still ? 0 : dtReal;
  lastT = now;
  frameNo++; frameDt = dt;
  time += dt;
  lens.amount += ((exploring ? LENS.explore : LENS.story) - lens.amount) * (still ? 1 : ease(dtReal, 0.35));
  if (exploring) {
    explore(dtReal);
    lens.focus = camera.position.distanceTo(controls.target); lens.band = 0.3; lens.fresh = true;
    tellShipOnly(dt);
  } else {
    const want = world.uOf(window.scrollY);
    const uWas = u;
    u = still || Math.abs(want - u) < 2e-4 ? want : u + (want - u) * ease(dtReal, FOLLOW_S);
    // the view answers the cursor a little late: it follows a point that itself follows the cursor, so it sets off
    // softly and arrives softly
    const k = still ? 1 : ease(dtReal, LEAN.soft);
    lean.tx = (lean.tx ?? 0) + (mouse.x - (lean.tx ?? 0)) * k; lean.ty = (lean.ty ?? 0) + (mouse.y - (lean.ty ?? 0)) * k;
    const lx = lean.x + (lean.tx - lean.x) * k, ly = lean.y + (lean.ty - lean.y) * k;
    const leaned = Math.abs(lx - lean.x) + Math.abs(ly - lean.y) > 2e-4;
    if (leaned) { lean.x = lx; lean.y = ly; }
    if (u !== uWas || leaned || comeBack) changed = true;
    rested = u === uWas ? rested + dtReal : 0;
    tell(u, dt);
  }
  play(dt);
  showShip();                         // (as the scenes have just said: so that she and the one shown in her place never both go for a frame)
  if (!exploring) focusOn(dtReal);
  attend(dtReal); words(dtReal);
  // the land turns to gold when she reaches the stop it spreads from, and back if the story is scrolled away again
  const goldWant = u > world.goldKey - 0.16 ? 1 : 0;
  gold.now = THREE.MathUtils.clamp(gold.now + (goldWant ? dtReal / GOLD_S : -dtReal / 1.1), 0, 1);
  if (still) gold.now = goldWant;
  world.groundU.uGold.value = Math.max(smooth(gold.now), fx.gold || 0);
  if (world.chart) {                  // the chart: drawn as far as the march has come; seen more fully the higher the camera stands
    const y = camera.position.y, k = world.groundU.uChartK.value;
    // as far as the march has come, or a scene has taken it on (world.ahead); and all of it once the story is over
    k.x = Math.max(world.told, world.ahead || 0, u > world.keys.length - 2.6 ? world.road.km.at(-1) : 0); world.ahead = 0;
    // the opening view shows the whole chart; as the eye comes down to the first stop, what the march has not yet come to
    // fades away, to be drawn again as it comes
    world.groundU.uChartAll.value = 1 - smooth(clamp01((u - 0.1) / 0.75));
    k.y = lerp(CHART.bandNear, 1, smooth(clamp01((y - CHART.band[0]) / (CHART.band[1] - CHART.band[0])))); k.z = smooth(clamp01((y - CHART.ink[0]) / (CHART.ink[1] - CHART.ink[0])));
    world.namesU.uChartFade.value = Math.min(1, k.z * 1.6) * 0.92;     // (the map's names give way a little ahead of his)
  }
  if (world.snow) {                   // the snow comes on the way to the first stop it names, and is gone soon after the last
    const s = world.snow;
    world.groundU.uSnow.value = smooth(clamp01((u - s.from + 0.55) / 0.5)) * (1 - smooth(clamp01((u - s.to - 0.3) / 0.5)));
  }
  // which set of names is up: the larger one from far off. The two limits keep it from flickering where they meet
  const wasFar = farNames;
  farNames = camera.position.y > (farNames ? FAR_NAMES.below : FAR_NAMES.above);
  const mix = world.namesU.uFarMix, to = farNames ? 1 : 0;
  mix.value = still || wasFar === null || Math.abs(to - mix.value) < 0.004 ? to : mix.value + (to - mix.value) * ease(dtReal, FAR_NAMES.fade);
  world.shared.uTime.value = time;
  world.shared.uNight.value = outMat.uniforms.uNight.value = fx.night;
  if (fx.shake > 0) camera.position.addScaledVector(tmpC.set(Math.sin(time * 71), Math.sin(time * 83 + 1), Math.sin(time * 67 + 2)), fx.shake * 0.0011);

  if (changed) lastMove = now;
  const moving = now - lastMove < SETTLE_MS;
  if (!still || changed) {
    const full = !moving && sharpOk;
    draw(!full);
    if (full && !still) {             // judge the full-size picture by the pace it keeps
      slow = dtReal > 0.026 ? slow + 1 : Math.max(0, slow - 0.25);
      if (slow > 40) sharpOk = false;
    }
  } else if (still && !moving && world.coarse) draw(false);
  world.coarse = still && moving;
  changed = false;
  requestAnimationFrame(step);
}

/** While the map is being explored the ship stays where the story left her, still riding the swell. */
function tellShipOnly(dt) {
  const cam = { pos: camera.position.clone(), quat: camera.quaternion.clone(), target: controls.target.clone(), focus: lens.focus };
  tell(u, dt);
  camera.position.copy(cam.pos); camera.quaternion.copy(cam.quat); controls.target.copy(cam.target); lens.focus = cam.focus;
}

// ---------------------------------------------------------------- start

async function start() {
  const map = await window.storyMap, St = map.story;                                   // asked for by page.js, as the page came up
  for (const [name, bytes] of Object.entries(map.files || {})) WEIGH['web/' + name] = bytes;
  const { makeScenes } = await import(new URL('scenes.js', document.baseURI).href);     // the story's own, beside its page
  const [W, H] = map.size;
  await Promise.all(['400 18px Franklin', '500 15px Franklin', '600 60px Franklin'].map(f => document.fonts.load(f))).catch(() => {});
  const [lit, names, namesFar, goldMap, ground, sheet, shipInfo, shipBytes, shadeImg, figInfo, figBytes, chartTex, chartAt] = await Promise.all([
    loadTexture('web/lit.jpg', false), loadTexture('web/names.png', true), loadTexture('web/names_far.png', true), St.gold ? loadTexture('web/' + St.gold.picture, false) : null,
    loadBytes('web/terrain.bin').then(b => new Uint16Array(b)), loadBytes('web/sheet.bin').then(b => new Uint16Array(b)),
    map.ship ? fetch('web/ship.json').then(r => r.json()) : NO_SHIP, map.ship ? loadBytes('web/ship.bin') : new ArrayBuffer(NO_SHIP.vertices * NO_SHIP.floats_per_vertex * 4 + 12),
    loadImage('web/shade.png'), fetch('web/figures.json').then(r => r.json()), loadBytes('web/figures.bin'),
    map.chart ? loadTexture('web/chart.png', false) : null, map.chart ? loadTexture('web/chart_at.png', false) : null,
  ]);
  progress(0.2); await breathe();
  const uSize = { value: new THREE.Vector2(W, H) };
  const shared = { uTime: { value: 0 }, uNight: { value: 0 } };
  const L = map.light, len = map.ship ? map.ship.length : 0.03;      // (with no ship, a length for the few sizes that go by hers)

  // ---- places: longitude and latitude to the sheet, and the height of the ground there
  const G = map.geo, { nx, ny, cell } = map.terrain;
  const xy = (lon, lat) => [((lon + 180) / 360 * G.n - G.ox - G.dw / 2) * G.upp,
                            (G.dh / 2 - ((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * G.n - G.oy)) * G.upp];   // x east, y north
  const heightOn = (heights, nx, ny, cell) => (x, z) => {     // a height field at a point, between the four cells round it
    const fx = THREE.MathUtils.clamp((x + W / 2) / cell - 0.5, 0, nx - 1.001), fz = THREE.MathUtils.clamp((z + H / 2) / cell - 0.5, 0, ny - 1.001);
    const i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j, at = (a, b) => heights[b * nx + a];
    return lerp(lerp(at(i, j), at(i + 1, j), tx), lerp(at(i, j + 1), at(i + 1, j + 1), tx), tz) * map.z_per_dm;
  };
  const groundY = heightOn(ground, nx, ny, cell);              // the sheet's height
  // the same heights for the pieces' shader, which lays a heap of earth over the ground (PROP_MOVES): the numbers as they came
  const groundTex = new THREE.DataTexture(ground, nx, ny, THREE.RedIntegerFormat, THREE.UnsignedShortType);
  groundTex.internalFormat = 'R16UI'; groundTex.minFilter = groundTex.magFilter = THREE.NearestFilter; groundTex.needsUpdate = true;
  const drapeU = { uGround: { value: groundTex }, uGroundAt: { value: new THREE.Vector4(W / 2, H / 2, cell, map.z_per_dm) } };
  // the room each of the map's names takes (see giveWay): boxes on the sheet as centre x, z, half length, half height
  // and the way they run; the first is the name itself, whose corners are kept to find it on the screen
  const sheetY = heightOn(sheet, map.sheet.nx, map.sheet.ny, map.sheet.cell);
  const roomsOf = (names, far) => names.map(boxes => {
    const made = boxes.map(([cx, cy, hw, hh, deg]) => [(cx - G.dw / 2) * G.upp, (cy - G.dh / 2) * G.upp, hw * G.upp, hh * G.upp, Math.cos(deg * Math.PI / 180), -Math.sin(deg * Math.PI / 180)]);
    const [x, z, hw, hh, tx, tz] = made[0], y = sheetY(x, z) + map.label_lift;
    return { far, boxes: made, gone: 0, corners: [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => new THREE.Vector3(x + i * hw * tx - j * hh * tz, y, z + i * hw * tz + j * hh * tx)) };
  });
  const rooms = [...roomsOf(map.names.near, false), ...roomsOf(map.names.far, true)];
  const ll = (lon, lat, out = new THREE.Vector3()) => { const [x, y] = xy(lon, lat); return out.set(x, groundY(x, -y), -y); };

  // ---- the sun, everywhere: a small picture the shaders read (how much reaches the ground, the height at which it
  // clears the relief, and how much the shade card lets through)
  const sc = document.createElement('canvas');
  sc.width = shadeImg.width; sc.height = shadeImg.height;
  sc.getContext('2d').drawImage(shadeImg, 0, 0);
  const shadeTex = new THREE.CanvasTexture(sc);
  shadeTex.colorSpace = THREE.NoColorSpace; shadeTex.flipY = true; shadeTex.minFilter = shadeTex.magFilter = THREE.LinearFilter; shadeTex.generateMipmaps = false;

  // ---- shadows: a depth picture of the ship and the pieces from the sun, shared by the ground and by themselves
  const SHADOW_PX = 2048;
  // What the sun sees, twice over: as a depth picture that answers "in shadow or not" smoothly between its dots, and
  // as plain distances, from which the softness of a shadow's edge is taken.
  const shadowRT = new THREE.WebGLRenderTarget(SHADOW_PX, SHADOW_PX, { format: THREE.RedFormat, type: THREE.HalfFloatType, depthBuffer: true,
    depthTexture: new THREE.DepthTexture(SHADOW_PX, SHADOW_PX) });
  shadowRT.texture.minFilter = shadowRT.texture.magFilter = THREE.NearestFilter;
  shadowRT.depthTexture.minFilter = shadowRT.depthTexture.magFilter = THREE.LinearFilter;
  shadowRT.depthTexture.compareFunction = THREE.LessEqualCompare;
  const sunCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.001, 1);
  const sunDir = new THREE.Vector3(L.sun[0], L.sun[2], -L.sun[1]);
  const nearRT = [0, 1, 2].map(() => { const t = new THREE.WebGLRenderTarget(SHADOW_PX / 8, SHADOW_PX / 8, { format: THREE.RedFormat, type: THREE.HalfFloatType, depthBuffer: false });
    t.texture.minFilter = t.texture.magFilter = THREE.NearestFilter; return t; });
  const nearMat = new THREE.ShaderMaterial({ vertexShader: FULL_VERT, fragmentShader: NEAR_FRAG, depthTest: false, depthWrite: false, uniforms: { tFar: { value: shadowRT.texture } } });
  const nearSpread = [[1, 0, 0], [0, 1, 1]].map(([x, y, from]) => new THREE.ShaderMaterial({ vertexShader: FULL_VERT, fragmentShader: NEAR_SPREAD_FRAG, depthTest: false, depthWrite: false,
    uniforms: { tNear: { value: nearRT[from].texture }, uWay: { value: new THREE.Vector2(x, y) } } }));
  const shadowU = { uShadowMap: { value: shadowRT.depthTexture }, uShadowFar: { value: shadowRT.texture }, uShadowNear: { value: nearRT[2].texture }, uShadowMat: { value: new THREE.Matrix4() },
    uShadowTexel: { value: 1 / SHADOW_PX }, uShadowSoft: { value: 1 }, uShadowDepth: { value: 1 } };
  const toUv = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  // ...and the sky: the same things seen from straight above (how high each stands), and from that, how much of the
  // sky they hide from the ground at their feet
  const TOP_PX = 1024, HIDE_PX = 512, HIDE_REACH = 0.008;
  const topRT = new THREE.WebGLRenderTarget(TOP_PX, TOP_PX, { depthBuffer: true, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const hideRT = [0, 1].map(() => new THREE.WebGLRenderTarget(HIDE_PX, HIDE_PX, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }));
  const topCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.001, 1);
  topCam.up.set(0, 0, -1);
  const hideU = { uHide: { value: hideRT[1].texture }, uHideMat: { value: new THREE.Matrix4() } };
  const hideMat = new THREE.ShaderMaterial({ vertexShader: FULL_VERT, fragmentShader: HIDE_FRAG, depthTest: false, depthWrite: false,
    uniforms: { tTop: { value: topRT.texture }, uPerMetre: { value: 1 }, uReach: { value: HIDE_REACH } } });
  const hideSoft = new THREE.ShaderMaterial({ vertexShader: FULL_VERT, fragmentShader: HIDE_SOFT_FRAG, depthTest: false, depthWrite: false,
    uniforms: { tHide: { value: hideRT[0].texture }, uTexel: { value: 1 / HIDE_PX } } });

  // ---- the bake's tone curve, forwards and backwards (light -> picture, picture -> light)
  const curve = a => {
    const t = new THREE.DataTexture(Uint16Array.from(a, v => THREE.DataUtils.toHalfFloat(v)), a.length, 1, THREE.RedFormat, THREE.HalfFloatType);
    t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    return t;
  };
  const toneBack = [];
  for (let j = 0, i = 0, T = L.tone; j < 256; j++) {
    const v = j / 255;
    while (i < T.length - 2 && T[i + 1] < v) i++;
    toneBack.push((i + (T[i + 1] > T[i] ? Math.min(Math.max((v - T[i]) / (T[i + 1] - T[i]), 0), 1) : 0)) / (T.length - 1));
  }
  const toneTex = curve(L.tone), toneU = { uTone: { value: toneTex }, uToneBack: { value: curve(toneBack) }, uToneStops: { value: new THREE.Vector2(...L.tone_stops) } };
  const sunE = new THREE.Vector3(...L.sun_e), skyE = new THREE.Vector3(...L.sky);

  // ---- the sheet
  // a story may turn a land to gold (St.gold: the picture of where it lies, and the stop it spreads from when the ship comes in)
  const goldFrom = St.gold ? xy(...St.stops.find(s => s.name === St.gold.stop).place) : [0, 0];
  const groundU = { uSize, uMap: { value: lit }, uShade: { value: shadeTex }, uSunE: { value: sunE }, uSky: { value: skyE },
    uTable: { value: new THREE.Vector3(0.105, 0.098, 0.09) }, uGoldMap: { value: goldMap || new THREE.DataTexture(new Uint8Array(4), 1, 1) }, uGold: { value: 0 }, uTime: shared.uTime,
    uGoldFrom: { value: new THREE.Vector2(goldFrom[0] / W + 0.5, goldFrom[1] / H + 0.5) },
    // longitude at x = 0 and degrees per unit of x; Mercator's northing at z = 0 and its change per unit of z
    uGrid: { value: new THREE.Vector4((G.ox + G.dw / 2) * 360 / G.n - 180, 360 / (G.n * G.upp), Math.PI * (1 - 2 * (G.oy + G.dh / 2) / G.n), 2 * Math.PI / (G.n * G.upp)) },
    // degrees between lines, the ink on sea and on land, and half a line's width in lines
    uGridInk: { value: new THREE.Vector4(G.grid, GRID.sea, GRID.land, GRID.km / 2000 * 360 / (G.n * G.upp) / G.grid) }, ...shadowU, ...hideU, ...toneU,
    uChart: { value: chartTex }, uChartAt: { value: chartAt }, uChartK: { value: new THREE.Vector4(0, 0, 0, map.chart?.step || 8) }, uChartSoft: { value: new THREE.Vector3(...CHART.soft) }, uChartAll: { value: 0 }, uSnow: { value: 0 } };
  const groundMat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: GROUND_FRAG, uniforms: groundU,
    defines: { ...(map.chart ? { CHART: 1 } : {}), ...(map.snow ? { SNOW: 1 } : {}) } });
  const terrain = new THREE.Mesh(gridGeometry(nx, ny, cell, ground, map.z_per_dm, 0, W, H), groundMat);
  {
    // how squarely each point of the ground faces the sun: a shadow that falls on it takes that much light away
    const facing = new Uint8Array(nx * ny), k = map.z_per_dm / (2 * cell);
    for (let j = 0, q = 0; j < ny; j++) {
      const up = Math.max(j - 1, 0) * nx, down = Math.min(j + 1, ny - 1) * nx;
      for (let i = 0; i < nx; i++, q++) {
        const hx = (ground[j * nx + Math.min(i + 1, nx - 1)] - ground[j * nx + Math.max(i - 1, 0)]) * k, hz = (ground[down + i] - ground[up + i]) * k;
        facing[q] = Math.round(255 * Math.min(Math.max((sunDir.y - hx * sunDir.x - hz * sunDir.z) / Math.sqrt(1 + hx * hx + hz * hz), 0), 1));
      }
    }
    terrain.geometry.setAttribute('aSun', new THREE.BufferAttribute(facing, 1, true));
  }
  terrain.frustumCulled = false;
  scene.add(terrain);
  const table = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2).translate(0, -0.0005, 0), groundMat);
  table.frustumCulled = false;
  scene.add(table);

  // Lettering: blended over the ground by its own coverage, but leaving the stored distance alone.
  const namesMat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: NAMES_FRAG,
    uniforms: { uSize, uMap: { value: names }, uFar: { value: namesFar }, uFarMix: { value: 0 }, uFarLift: { value: FAR_NAMES.lift }, uChartFade: { value: 0 },
      uGone: { value: Array.from({ length: NAMES_GONE }, () => new THREE.Vector4()) }, uGoneTurn: { value: Array.from({ length: NAMES_GONE }, () => new THREE.Vector4()) }, uGoneN: { value: 0 }, uShade: { value: shadeTex }, uSunE: { value: sunE }, uSky: { value: skyE }, uSunUp: { value: sunDir.y }, ...shadowU, ...toneU },
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const lettering = new THREE.Mesh(gridGeometry(map.sheet.nx, map.sheet.ny, map.sheet.cell, sheet, map.z_per_dm, map.label_lift, W, H), namesMat);
  lettering.frustumCulled = false;
  lettering.renderOrder = 3;
  scene.add(lettering);

  // ---- the road, as a ribbon lying on the sheet
  const road = map.route;
  const ashoreAt = road.land === undefined ? -1 : road.km.findIndex(k => k >= road.land);      // the first point of the road on foot
  const seaEnd = ashoreAt > 0 ? road.km[ashoreAt - 1] : ashoreAt === 0 ? 0 : Infinity;         // the last of it by sea: there the ship stays (0: on foot from the start)
  // on foot the ribbon lies over hills, so it is laid with a point every half kilometre or so, each on the ground
  const ink = { x: [], y: [], km: [] };
  for (let i = 0; i < road.km.length; i++) {
    const parts = ashoreAt >= 0 && i > ashoreAt ? 3 : 1;
    for (let k = parts - 1; k >= 0; k--) {
      const f = k / parts;
      ink.x.push(lerp(road.x[i], road.x[i - 1] ?? road.x[i], f)); ink.y.push(lerp(road.y[i], road.y[i - 1] ?? road.y[i], f)); ink.km.push(lerp(road.km[i], road.km[i - 1] ?? road.km[i], f));
    }
  }
  const n = ink.km.length;
  const groundAt = (x, y) => {                 // the sheet's height under a point of the road (the highest of the cells around it)
    const i = THREE.MathUtils.clamp(Math.floor((x + W / 2) / cell - 0.5), 0, nx - 2), j = THREE.MathUtils.clamp(Math.floor((H / 2 - y) / cell - 0.5), 0, ny - 2);
    return Math.max(ground[j * nx + i], ground[j * nx + i + 1], ground[(j + 1) * nx + i], ground[(j + 1) * nx + i + 1]) * map.z_per_dm;
  };
  const rp = new Float32Array(n * 6), ra = new Float32Array(n * 4), ri = new Uint32Array((n - 1) * 6), half = len * 0.032;
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
    let dx = ink.x[b] - ink.x[a], dy = ink.y[b] - ink.y[a];
    const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const h = groundAt(ink.x[i], ink.y[i]) + 0.0004;
    for (const s of [0, 1]) {
      const side = s ? 1 : -1;
      rp.set([ink.x[i] - dy * half * side, h, -(ink.y[i] + dx * half * side)], (i * 2 + s) * 3);
      ra.set([ink.km[i], side], (i * 2 + s) * 2);
    }
    if (i < n - 1) ri.set([i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2], i * 6);
  }
  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  roadGeo.setAttribute('aAlong', new THREE.BufferAttribute(ra, 2));
  roadGeo.setIndex(new THREE.BufferAttribute(ri, 1));
  const roadU = { uSailed: { value: 0 }, uInk: { value: new THREE.Vector3(0.60, 0.20, 0.15) }, uShips: { value: Array.from({ length: ROAD_SHIPS }, () => new THREE.Vector3()) }, uShipsN: { value: 0 } };
  const roadMat = new THREE.ShaderMaterial({ vertexShader: ROAD_VERT, fragmentShader: ROAD_FRAG, uniforms: roadU, side: THREE.DoubleSide,
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.frustumCulled = false;
  roadMesh.renderOrder = 1;
  roadMesh.visible = !map.chart;               // a story that draws a chart has its road in the chart's band
  scene.add(roadMesh);

  // ---- the ship
  const F = shipInfo.floats_per_vertex, vb = new Float32Array(shipBytes, 0, shipInfo.vertices * F);
  const inter = new THREE.InterleavedBuffer(vb, F), shipGeo = new THREE.BufferGeometry();
  shipGeo.setAttribute('position', new THREE.InterleavedBufferAttribute(inter, 3, 0));
  shipGeo.setAttribute('normal', new THREE.InterleavedBufferAttribute(inter, 3, 3));
  shipGeo.setAttribute('aColour', new THREE.InterleavedBufferAttribute(inter, 3, 6));
  shipGeo.setAttribute('aSurface', new THREE.InterleavedBufferAttribute(inter, 3, 9));
  shipGeo.setAttribute('aOar', new THREE.InterleavedBufferAttribute(inter, 4, 12));
  shipGeo.setIndex(new THREE.BufferAttribute(new Uint32Array(shipBytes, shipInfo.vertices * F * 4, shipInfo.triangles * 3), 1));
  const litU = { uSun: { value: sunDir }, uSunE: { value: sunE }, uSky: { value: skyE },
    uPaper: { value: new THREE.Vector3(...L.paper) }, uTone: { value: toneTex }, uToneStops: { value: new THREE.Vector2(...L.tone_stops) },
    uShade: { value: shadeTex }, uLit: { value: lit }, uClear: { value: L.clear }, uSize, uNight: shared.uNight, uTime: shared.uTime, ...shadowU, ...drapeU };
  const sails = [0, 1, 2, 3].map(k => shipInfo.sails[k] || shipInfo.sails[0]);       // the shader holds four; a ship with fewer repeats the first
  const shipU = { ...litU, uPhase: { value: 0 }, uSweep: { value: shipInfo.sweep }, uLift: { value: shipInfo.lift },
    uRest: { value: 1 }, uFill: { value: 0 }, uFurl: { value: 0 },
    uSails: { value: sails.map(c => new THREE.Vector4(c.top, c.drop, c.half, c.x)) }, uBillow: { value: sails.map(c => c.billow) } };
  const shipMat = new THREE.ShaderMaterial({ vertexShader: SHIP_VERT, fragmentShader: LIT_FRAG, uniforms: shipU, side: THREE.DoubleSide, defines: { TWO_FACED: 1 } });
  const shipDepth = new THREE.ShaderMaterial({ vertexShader: SHIP_DEPTH_VERT, fragmentShader: DEPTH_FRAG, uniforms: shipU, side: THREE.DoubleSide, ...STAND_OFF });
  const ship = new THREE.Mesh(shipGeo, shipMat);
  ship.scale.setScalar(len);
  ship.rotation.order = 'YZX';                // heading, then pitch, then roll
  ship.frustumCulled = false;
  const fleet = new THREE.Group();            // the ship, and any other a scene brings on
  fleet.add(ship);
  scene.add(fleet);

  // ---- the pieces of the story
  const propMat = new THREE.ShaderMaterial({ vertexShader: PROP_VERT, fragmentShader: LIT_FRAG, uniforms: litU, side: THREE.DoubleSide });
  const propSoft = new THREE.ShaderMaterial({ vertexShader: PROP_VERT, fragmentShader: LIT_FRAG, uniforms: litU, defines: { SOFT: 1 }, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const propDepth = new THREE.ShaderMaterial({ vertexShader: PROP_DEPTH_VERT, fragmentShader: DEPTH_FRAG, uniforms: { uTime: shared.uTime, ...drapeU }, side: THREE.DoubleSide, ...STAND_OFF });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YZX'), P = new THREE.Vector3(), S = new THREE.Vector3(), COL = new THREE.Color();
  /** Copies of one piece, each put where the scene wants it every frame.
      The scene speaks of copy i, but only the copies put are drawn: just before each picture they are packed to
      the front of what the card is sent (matrix, seed, tint), and it is told how many there are. A crowd sized for a
      whole army, most of it dead or not yet come, then costs only what stands. */
  class Crowd {
    constructor(piece, count, o = {}) {
      const geo = new THREE.BufferGeometry();   // the piece's own vertices, shared; what differs per copy is added here
      for (const k in piece.attributes) geo.setAttribute(k, piece.attributes[k]);
      geo.setIndex(piece.index);
      geo.name = piece.name;
      this.at = new Float32Array(count * 16);   // where each copy is put, by the scene's numbering
      this.seeds = new Float32Array(count * 4); // and its seed: the moment of its stride, its arms, how far it has thinned
      this.shown = new Uint8Array(count);
      this.seed = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('aSeed', this.seed);
      this.drape = !!o.drape;                   // laid over the ground: put() then takes y as its depth in the ground, not as a height on the sheet
      if (this.drape) geo.setAttribute('aDrape', new THREE.InstancedBufferAttribute(new Float32Array(count).fill(1), 1));
      const soft = piece.userData.soft;         // smoke and flame: drawn last, thinning at the edges, casting nothing
      this.mesh = new THREE.InstancedMesh(geo, soft ? propSoft : propMat, count);
      this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.mesh.frustumCulled = false;
      this.stale = true;
      crowdsAll.push(this);
      this.mesh.layers.set(1);                  // layer 1: what the eye sees of the pieces; layer 2: those that cast a shadow
      if (soft) this.mesh.renderOrder = 4; else if (o.cast !== false) this.mesh.layers.enable(2);
      this.solid = !soft && o.cast !== false && o.parent !== ship && !o.scenery;      // a figure on the sheet, which words must keep clear of
      this.casts = !soft && o.cast !== false && o.parent !== ship;      // anything that throws a shadow on the sheet: a figure, or scenery (a town's houses)
      this.mesh.userData.kind = soft ? 'soft' : o.scenery ? 'scenery' : o.parent === ship ? 'aboard' : 'figure';   // (for the page's tests)
      this.mesh.userData.crowd = this;          // (the tests read the copies by the scene's numbering: crowd.at, crowd.count)
      if (!piece.boundingBox) piece.computeBoundingBox();
      this.high = piece.boundingBox.max.y;
      this.wide = Math.max(-piece.boundingBox.min.x, piece.boundingBox.max.x, -piece.boundingBox.min.z, piece.boundingBox.max.z);
      this.count = count;
      if (o.tints) for (let i = 0; i < count; i++) this.tinted().set(o.tints[i % o.tints.length], i * 3);
      for (let i = 0; i < count; i++) this.hide(i);
      (o.parent || null)?.add(this.mesh);
    }
    /** Copy i: at x, y, z; facing `yaw`; `size` large; tipped forward by `pitch`, sideways by `roll`; `tall` times as tall. */
    put(i, x, y, z, yaw = 0, size = 1, pitch = 0, roll = 0, tall = 1) {
      this.setMatrix(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(roll, yaw, pitch)), S.set(size, size * tall, size)));
      if (this.walking && !drying) { const o = i * 4, w = this.walking; w.now[o] = x; w.now[o + 1] = z; w.now[o + 2] = size; w.now[o + 3] = frameNo; }
    }
    hide(i) { this.at.fill(0, i * 16, i * 16 + 16); this.at[i * 16 + 15] = 1; this.shown[i] = 0; this.stale = true; if (this.walking && !drying) this.walking.was[i * 4 + 3] = -1; }
    /** Copy i's whole placing, read or set as a matrix (a scene that sinks one into the snow). */
    matrixAt(i, m) { return m.fromArray(this.at, i * 16); }
    setMatrix(i, m) {
      m.toArray(this.at, i * 16);
      const e = m.elements;
      this.shown[i] = e[0] * e[0] + e[1] * e[1] + e[2] * e[2] + e[4] * e[4] + e[5] * e[5] + e[6] * e[6] > 1e-24 ? 1 : 0;
      this.stale = true;
    }
    tint(i, r, g, b) { const c = this.tinted(); c[i * 3] = r; c[i * 3 + 1] = g; c[i * 3 + 2] = b; this.stale = true; }
    tinted() {                                  // each copy's tint, by the scene's numbering (white until one is given)
      if (!this.tints) { this.tints = new Float32Array(this.count * 3).fill(1); this.mesh.setColorAt(0, COL.setRGB(1, 1, 1)); this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage); }
      return this.tints;
    }
    wing(i, moment, speed) { this.seeds[i * 4] = moment; this.seeds[i * 4 + 1] = speed; this.stale = true; }
    /** Copy i in mid-stride: `phase` in radians along its walk, its limbs swinging `swing` radians either way. */
    gait(i, phase, swing) { this.seeds[i * 4] = phase; this.seeds[i * 4 + 1] = swing; this.stale = true; if (this.walking) this.walking.on[i] = 0; }
    /** Copy i on its feet, its legs going (up to `most` of their full swing) in step with the ground it covers: the
        page itself measures how far the copy has been put from where it was the frame before. Standing still, its legs
        are together; moved faster than anyone runs, it is carried, and they are together too. */
    stride(i, most = 1) {
      const w = this.walking ||= { was: new Float32Array(this.count * 4).fill(-1), now: new Float32Array(this.count * 4).fill(-1), on: new Float32Array(this.count),
        phase: Float32Array.from({ length: this.count }, (_, k) => k * 1.3), pace: new Float32Array(this.count) };
      w.on[i] = most;
    }
    /** Copy i's arms: each turned at the shoulder by so many radians from the way it was sculpted (+ forwards and up). */
    /** Copy i of a puff of smoke: how far it has thinned out (0 whole, 1 gone). */
    thin(i, v) { this.seeds[i * 4] = v; this.stale = true; }
    arms(i, right = 0, left = right) { this.seeds[i * 4 + 2] = right; this.seeds[i * 4 + 3] = left; this.stale = true; }
    /** The copies put, to the front of what is drawn (before each picture, when anything has changed). */
    pack() {
      if (!this.stale) return;
      this.stale = false;
      const mat = this.mesh.instanceMatrix, m = mat.array, s = this.seed.array, at = this.at, seeds = this.seeds;
      const tints = this.tints, c = tints && this.mesh.instanceColor.array;
      let n = 0;
      for (let i = 0; i < this.count; i++) {
        if (!this.shown[i]) continue;
        m.set(at.subarray(i * 16, i * 16 + 16), n * 16);
        s.set(seeds.subarray(i * 4, i * 4 + 4), n * 4);
        if (c) c.set(tints.subarray(i * 3, i * 3 + 3), n * 3);
        n++;
      }
      this.mesh.count = n;
      mat.clearUpdateRanges(); mat.addUpdateRange(0, n * 16); mat.needsUpdate = true;
      this.seed.clearUpdateRanges(); this.seed.addUpdateRange(0, n * 4); this.seed.needsUpdate = true;
      if (c) { const ic = this.mesh.instanceColor; ic.clearUpdateRanges(); ic.addUpdateRange(0, n * 3); ic.needsUpdate = true; }
    }
    done() {
      this.stale = true;
      const w = this.walking;
      if (!w || drying) return;
      for (let i = 0, o = 0; i < this.count; i++, o += 4) {
        if (w.now[o + 3] !== frameNo) continue;                   // not put this frame
        const size = Math.max(w.now[o + 2], 1e-9), went = w.was[o + 3] >= 0 ? Math.hypot(w.now[o] - w.was[o], w.now[o + 1] - w.was[o + 1]) : 0;
        w.was.set(w.now.subarray(o, o + 4), o);
        if (!w.on[i]) continue;
        const v = frameDt > 0 ? went / size / frameDt : 0;          // body heights a second
        // its pace, smoothed: quick to rise (one swept along by the reader stops striding at once), slow to fall
        w.pace[i] += (Math.min(v, 8) - w.pace[i]) * (frameDt > 0 ? 1 - Math.exp(-frameDt / (v > w.pace[i] ? STRIDE.soft / 4 : STRIDE.soft)) : 1);
        w.phase[i] = (w.phase[i] + went / size / Math.max(STRIDE.walk + STRIDE.grow * v, v / STRIDE.most) * Math.PI * 2) % (Math.PI * 200);
        const pace = w.pace[i], swing = Math.min(STRIDE.swing[2], STRIDE.swing[0] + STRIDE.swing[1] * pace) * THREE.MathUtils.smoothstep(pace, ...STRIDE.from) * (1 - THREE.MathUtils.smoothstep(pace, ...STRIDE.carried));
        this.seeds[i * 4] = w.phase[i]; this.seeds[i * 4 + 1] = swing * w.on[i];
      }
    }
    /** Tell `note` where each copy now stands (x, foot, z, head, how far it reaches sideways), leaving out those within r of `near`.
        Scenery is left out too, unless `all` (for the shadows, which it throws like anything else). */
    reach(note, near, r, all = false) {
      if (!(all ? this.casts : this.solid)) return;
      const m = this.at;
      for (let i = 0, o = 0; i < this.count; i++, o += 16) {
        const tall = Math.hypot(m[o + 4], m[o + 5], m[o + 6]), foot = m[o + 13] + (this.drape ? groundY(m[o + 12], m[o + 14]) : 0);
        if (tall > 1e-7 && Math.hypot(m[o + 12] - near.x, m[o + 14] - near.z) > r) note(m[o + 12], foot, m[o + 14], foot + tall * this.high, Math.hypot(m[o], m[o + 1], m[o + 2]) * this.wide);
      }
    }
  }
  /** A sculpted figure from web/figures.bin (tools/build_figures.py), by name. */
  const figures = new Map();
  const fig = name => {
    if (figures.has(name)) return figures.get(name);
    const f = figInfo.figures[name];
    if (!f) throw new Error('no figure called ' + name);
    const n = f.v[1], N = figInfo.stride, d = new DataView(figBytes, f.v[0], n * N), g = new THREE.BufferGeometry();
    g.name = name;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), surf = new Float32Array(n * 3), fx = new Float32Array(n * 3), limb = new Float32Array(n * 3), arm = new Float32Array(n);
    for (let k = 0, o = 0; k < n; k++, o += N) {
      for (let c = 0; c < 3; c++) {
        pos[k * 3 + c] = f.lo[c] + d.getUint16(o + c * 2, true) / 65535 * (f.hi[c] - f.lo[c]);
        nor[k * 3 + c] = d.getInt8(o + 8 + c) / 127; col[k * 3 + c] = d.getUint8(o + 12 + c) / 255;
      }
      surf[k * 3] = d.getUint8(o + 15) / 255; surf[k * 3 + 1] = surf[k * 3 + 2] = d.getUint8(o + 16) / 255;
      fx[k * 3] = d.getUint8(o + 17) / 255; fx[k * 3 + 1] = d.getUint8(o + 18) / 255;
      const which = d.getUint8(o + 19);
      if (which) {                              // its limb: the pivot, how far it swings with the stride, and whether it is an arm the scene can raise
        const [px, py, kind, stride] = f.limbs[which - 1], w = d.getInt8(o + 11) / 127;
        limb[k * 3] = px; limb[k * 3 + 1] = py; limb[k * 3 + 2] = w * stride; arm[k] = kind === 1 ? w : kind === 2 ? -w : 0;
      }
    }
    for (const [key, arr] of [['position', pos], ['normal', nor], ['aColour', col], ['aSurface', surf], ['aFx', fx], ['aLimb', limb]]) g.setAttribute(key, new THREE.BufferAttribute(arr, 3));
    g.setAttribute('aArm', new THREE.BufferAttribute(arm, 1));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(figBytes, f.i[0], f.i[1]), 1));
    g.userData = { limbs: f.limbs, hands: f.hands, shape: f.shape };   // where its limbs turn and its hands are, for a scene that puts something into them; the numbers a piece is sized by
    figures.set(name, g);
    return g;
  };
  const decalGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const hullOf = shipInfo.hull;
  const stage = {
    THREE, K, W, H, len, km: 0.001, ll, xy, groundY, sun: sunDir, rivers: map.rivers, stops: map.story.stops, fov: FOV, chart: map.chart,
    // the ship's rail at a point along her (in ship lengths, as her ship.py shapes her): half her breadth there, and its height
    beam: x => hullOf.beam * Math.sin(Math.PI * THREE.MathUtils.clamp((x - hullOf.x0) / (hullOf.x1 - hullOf.x0), 0, 1)) ** hullOf.power,
    rail: x => { const r = shipInfo.rail, f = THREE.MathUtils.clamp((x - r[0][0]) / (r[1][0] - r[0][0]), 0, r.length - 1.001), i = Math.floor(f); return lerp(r[i][1], r[i + 1][1], f - i); },
    goer: goerAt, told: () => world.told, ashore: () => world.seaEnd, snow: () => world.groundU?.uSnow.value ?? 0,
    /** Whether the scene is being run through by the page to learn where it goes (nothing it does then is seen or heard). */
    dry: () => drying, camera,
    /** A scene that takes the march on past where the story has it (a column crossing a river) has the chart drawn that far too, this frame. */
    ahead: km => { world.ahead = Math.max(world.ahead || 0, km); },
    shipAt, ship, sail, road, fig, onRoad: (km, out) => onRoad(km, out), lies: (km, out) => toBerth(km, onRoad(km, out)), keyOf: name => 1 + map.story.stops.findIndex(s => s.name === name), end: map.story.stops.at(-1).km,
    group() { const g = new THREE.Group(); g.visible = false; scene.add(g); return g; },
    crowd(geo, count, o) { return new Crowd(geo, count, o); },
    /** Flat paint on the ground: colour is what it multiplies the sheet by at full strength (above 1 lightens). */
    decal(o = {}) {
      const mat = new THREE.ShaderMaterial({ vertexShader: DECAL_VERT, fragmentShader: DECAL_FRAG, ...FACTOR_BLEND, polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -1.5,
        uniforms: { uColour: { value: new THREE.Vector3(...(o.colour || [1.4, 1.2, 0.9])) }, uPower: { value: o.power ?? 1 }, uInner: { value: o.inner ?? 0 },
                    uRipple: { value: o.ripple ?? 0 }, uSquare: { value: o.square ? 1 : 0 }, uTime: shared.uTime } });
      // drape: [along, across] makes it of that many strips, and lay() then sets every corner on the ground under it,
      // so paint that runs over rough land follows the land and is never half buried in it
      const geo = o.drape ? new THREE.PlaneGeometry(1, 1, o.drape[0], o.drape[1]).rotateX(-Math.PI / 2) : decalGeo;
      const m = new THREE.Mesh(geo, mat);
      m.renderOrder = 1; m.frustumCulled = false;
      if (o.drape) m.lay = (lift = 0.0003) => {
        const at = geo.attributes.position, c = Math.cos(m.rotation.y), sn = Math.sin(m.rotation.y);
        for (let i = 0; i < at.count; i++) {
          const lx = at.getX(i) * m.scale.x, lz = at.getZ(i) * m.scale.z, x = m.position.x + lx * c + lz * sn, z = m.position.z - lx * sn + lz * c;
          at.setY(i, groundY(x, z) + lift - m.position.y);
        }
        at.needsUpdate = true;
      };
      return m;
    },
    /** A river drawn as water, on a strip whose geometry the scene gives it (uv: km along, -1..1 across; aFade): it
        multiplies the sheet as the decal does. o: deep and shallow (what the water multiplies the sheet by in the middle
        and at the banks: by default, what turns the summer paper to the slate blue of the map's own rivers), strand (the
        bank beyond it), water (how much of the strip's half-width is water), flow (km a second, signed), ice (frozen),
        floes (0..1: ice drifting on it). */
    flow(geo, o = {}) {
      const v3 = (c, d) => new THREE.Vector3(...(c || d));
      const mat = new THREE.ShaderMaterial({ vertexShader: FLOW_VERT, fragmentShader: FLOW_FRAG, ...FACTOR_BLEND, polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -1.5,
        uniforms: { uDeep: { value: v3(o.deep, [0.5, 0.7, 1.32]) }, uShallow: { value: v3(o.shallow, [0.76, 0.93, 1.45]) }, uStrand: { value: v3(o.strand, [1.16, 1.13, 1.2]) },
                    uWater: { value: o.water ?? 0.8 }, uFlow: { value: o.flow ?? 0.5 }, uIce: { value: o.ice ? 1 : 0 }, uFloes: { value: o.floes ?? 0 }, uTime: shared.uTime } });
      const m = new THREE.Mesh(geo, mat);
      m.renderOrder = 1; m.frustumCulled = false;
      return m;
    },
    /** A point of the ship (in ship lengths: x towards the bow, y up) as a place on the map. */
    aboard(x, y, z, out = new THREE.Vector3()) { return out.set(x, y, z).applyMatrix4(ship.matrixWorld); },
    /** Another ship of the same build, `size` times the first. */
    vessel(size = 0.5) { const s = new THREE.Mesh(shipGeo, shipMat); s.scale.setScalar(len * size); s.rotation.order = 'YZX'; s.frustumCulled = false; s.visible = false; fleet.add(s); return s; },
  };

  // ---- the water she moves: the wake laid behind her, and the rings and bow wave round her hull
  const WAKE_N = 320, WAKE_HALF = 13;           // points kept, and half the ribbon's width in km
  const wakeGeo = new THREE.BufferGeometry(), wp = new Float32Array(WAKE_N * 6), wa = new Float32Array(WAKE_N * 8), wi = new Uint16Array((WAKE_N - 1) * 6);
  wakeGeo.setAttribute('position', new THREE.BufferAttribute(wp, 3).setUsage(THREE.DynamicDrawUsage));
  wakeGeo.setAttribute('aWake', new THREE.BufferAttribute(wa, 4).setUsage(THREE.DynamicDrawUsage));
  wakeGeo.setIndex(new THREE.BufferAttribute(wi, 1).setUsage(THREE.DynamicDrawUsage));
  const wakeU = { uTime: shared.uTime, uKm: { value: 0 }, uHalf: { value: WAKE_HALF }, uOars: { value: shipInfo.sweep > 0 ? 1 : 0 } };
  const wake = new THREE.Mesh(wakeGeo, new THREE.ShaderMaterial({ vertexShader: WAKE_VERT, fragmentShader: WAKE_FRAG, uniforms: wakeU, side: THREE.DoubleSide, ...FACTOR_BLEND,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  wake.frustumCulled = false; wake.renderOrder = 2;
  scene.add(wake);
  const hullU = { uTime: shared.uTime, uGo: { value: 0 }, uFast: { value: 0 }, uDir: { value: 1 }, uOpen: { value: 1 }, uRough: { value: 0 },
    uHull: { value: new THREE.Vector4(hullOf.x0, hullOf.x1, hullOf.beam, hullOf.power) }, uStem: { value: hullOf.stem } };
  const hullWater = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ vertexShader: HULL_VERT, fragmentShader: HULL_FRAG,
    uniforms: hullU, ...FACTOR_BLEND, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  hullWater.scale.setScalar(len); hullWater.frustumCulled = false; hullWater.renderOrder = 2;
  scene.add(hullWater);
  const laid = [];                             // the wake's points, oldest first: where, which way she headed, when, how hard
  const water = (km, yaw, dt) => {
    const open = 1 - 0.7 * THREE.MathUtils.smoothstep(shipAt.y, 0.0003, 0.0018);   // where she is carried over a strait's shores there is little water to move
    if (Math.abs(km - sail.lastKm) > 1.3) {
      const jump = Math.abs(km - sail.lastKm) > 40;
      laid.push({ x: shipAt.x, y: shipAt.y, z: shipAt.z, nx: Math.sin(yaw), nz: Math.cos(yaw), km, t: time, go: jump ? 0 : Math.min(1, 0.25 + sail.go) * open, cut: jump });
      sail.lastKm = km;
      if (laid.length > WAKE_N) laid.shift();
    }
    while (laid.length && time - laid[0].t > 14) laid.shift();
    let q = 0;
    for (let i = 0; i < laid.length; i++) {
      const s = laid[i], h = WAKE_HALF * 0.001;
      for (const side of [-1, 1]) {
        const o = (i * 2 + (side > 0 ? 1 : 0));
        wp[o * 3] = s.x + s.nx * h * side; wp[o * 3 + 1] = s.y + 0.00022; wp[o * 3 + 2] = s.z + s.nz * h * side;
        wa[o * 4] = s.km; wa[o * 4 + 1] = side; wa[o * 4 + 2] = s.t; wa[o * 4 + 3] = s.go;
      }
      if (i && !s.cut) { const a = (i - 1) * 2; wi[q++] = a; wi[q++] = a + 1; wi[q++] = a + 2; wi[q++] = a + 1; wi[q++] = a + 3; wi[q++] = a + 2; }
    }
    wakeGeo.attributes.position.needsUpdate = wakeGeo.attributes.aWake.needsUpdate = wakeGeo.index.needsUpdate = true;
    wakeGeo.setDrawRange(0, q);
    wakeU.uKm.value = km;
    hullWater.position.set(shipAt.x, shipAt.y + 0.00026, shipAt.z);
    hullWater.rotation.y = yaw;
    hullU.uGo.value = sail.go; hullU.uFast.value = sail.fast; hullU.uDir.value = sail.dir; hullU.uOpen.value = open; hullU.uRough.value = fx.rough || 0;
  };

  // ---- where the sun's camera stands: it takes in the ship and every piece of the scene on stage, however far
  // apart they are, so that nothing on the sheet is without its shadow. The camera that looks straight down, for
  // the sky each thing hides from the ground at its foot, takes in the same things.
  const sunX = new THREE.Vector3(0, 1, 0).cross(sunDir).normalize(), sunY = new THREE.Vector3().copy(sunDir).cross(sunX).normalize();
  sunCam.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(sunX, sunY, sunDir));
  const sunFrame = { a: 0, b: 0, r: 0, near: 0, far: 0, x: 0, z: 0, top: 0, R: 0, T: 0 }, box = new Float64Array(10);
  // Both pictures keep to a grid: their size changes only in steps and their place only by whole dots, so a shadow's
  // edge lies on the same dots of the picture from one frame to the next and does not shimmer while the figures walk.
  const stepUp = v => Math.pow(1.12, Math.ceil(Math.log(v) / Math.log(1.12)));
  const inSteps = (was, v) => (v > was || v < was / 1.3 ? stepUp(v) : was);
  const take = (x, y, z, r) => {
    const a = x * sunX.x + y * sunX.y + z * sunX.z, b = x * sunY.x + y * sunY.y + z * sunY.z, d = x * sunDir.x + y * sunDir.y + z * sunDir.z;
    box[0] = Math.min(box[0], a - r); box[1] = Math.max(box[1], a + r); box[2] = Math.min(box[2], b - r); box[3] = Math.max(box[3], b + r);
    box[4] = Math.min(box[4], d - r); box[5] = Math.max(box[5], d + r);
    box[6] = Math.min(box[6], x - r); box[7] = Math.max(box[7], x + r); box[8] = Math.min(box[8], z - r); box[9] = Math.max(box[9], z + r);
  };
  // Only what is in the picture, or near enough to its edge to throw a shadow into it: ships run aground far behind the
  // company, or the tail of a long column, would stretch both pictures and leave each figure a few coarse dots of them,
  // whose edges crawl as it walks.
  const seenAt = new THREE.Vector3(), VIEW = 1.5;
  const inView = (x, y, z) => { seenAt.set(x, y, z).project(camera); return seenAt.z < 1 && Math.abs(seenAt.x) < VIEW && Math.abs(seenAt.y) < VIEW; };
  const noteCopy = (x, y, z, top, wide) => { if (inView(x, y, z)) { take(x, y, z, wide); take(x, top, z, wide); } };
  const frame = (on, dt) => {                   // on: the scenes on stage
    box.set([Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity]);
    camera.updateMatrixWorld();
    let inked = 0;
    for (const s of fleet.children) {
      if (!s.visible) continue;
      // the ink is kept from under her: as far round as her half length and a little
      if (inked < ROAD_SHIPS) roadU.uShips.value[inked++].set(s.position.x, s.position.z, s.scale.x * 0.62);
      if (inView(s.position.x, s.position.y, s.position.z)) { take(s.position.x, s.position.y, s.position.z, len * 0.6); take(s.position.x, s.position.y + len * shipInfo.top[1], s.position.z, len * 0.3); }
    }
    roadU.uShipsN.value = inked;
    for (const one of on) for (const k of [...(one.group.userData.crowds || []), ...(one.crowds || [])]) k.reach(noteCopy, shipAt, -1, true);
    if (!(box[1] > box[0])) take(controls.target.x, controls.target.y, controls.target.z, len);      // nothing in sight: a small picture where the eye is
    const k = sunFrame.r ? ease(dt || 1, 0.3) : 1, to = (key, v) => { sunFrame[key] += (v - sunFrame[key]) * k; };
    to('a', (box[0] + box[1]) / 2); to('b', (box[2] + box[3]) / 2); to('r', Math.max(box[1] - box[0], box[3] - box[2]) * 0.52 + len * 0.05);
    to('near', box[5]); to('far', box[4]);
    to('x', (box[6] + box[7]) / 2); to('z', (box[8] + box[9]) / 2); to('top', Math.max(box[7] - box[6], box[9] - box[8]) * 0.5 + HIDE_REACH * 1.1);
    const R = sunFrame.R = inSteps(sunFrame.R, sunFrame.r), dot = 2 * R / SHADOW_PX;
    const depth = sunFrame.near - sunFrame.far + 0.17;                           // far enough behind the last piece for the longest shadow to land
    sunCam.left = -R; sunCam.right = R; sunCam.top = R; sunCam.bottom = -R; sunCam.near = 0.001; sunCam.far = depth + 0.021;
    sunCam.updateProjectionMatrix();
    sunCam.position.set(0, 0, 0).addScaledVector(sunX, Math.round(sunFrame.a / dot) * dot).addScaledVector(sunY, Math.round(sunFrame.b / dot) * dot).addScaledVector(sunDir, sunFrame.near + 0.02);
    sunCam.updateMatrixWorld();
    shadowU.uShadowMat.value.multiplyMatrices(toUv, sunCam.projectionMatrix).multiply(sunCam.matrixWorldInverse);
    shadowU.uShadowDepth.value = sunCam.far - sunCam.near;
    shadowU.uShadowSoft.value = (sunCam.far - sunCam.near) * 0.028 / (2 * R / SHADOW_PX);
    const T = sunFrame.T = inSteps(sunFrame.T, sunFrame.top), cell = 2 * T / HIDE_PX, tx = Math.round(sunFrame.x / cell) * cell, tz = Math.round(sunFrame.z / cell) * cell;
    topCam.left = -T; topCam.right = T; topCam.top = T; topCam.bottom = -T; topCam.near = 0.001; topCam.far = 0.2;
    topCam.updateProjectionMatrix();
    topCam.position.set(tx, 0.1, tz);
    topCam.lookAt(tx, 0, tz);
    topCam.updateMatrixWorld();
    hideU.uHideMat.value.multiplyMatrices(toUv, topCam.projectionMatrix).multiply(topCam.matrixWorldInverse);
    hideMat.uniforms.uPerMetre.value = 1 / (2 * T);
  };
  const shipTop = new THREE.ShaderMaterial({ vertexShader: SHIP_TOP_VERT, fragmentShader: TOP_FRAG, uniforms: shipU, side: THREE.DoubleSide });
  const propTop = new THREE.ShaderMaterial({ vertexShader: PROP_TOP_VERT, fragmentShader: TOP_FRAG, uniforms: { uTime: shared.uTime, ...drapeU }, side: THREE.DoubleSide });
  const pieces = (cam, shipWith, propWith) => {
    cam.layers.set(0);
    for (const s of fleet.children) s.material = shipWith;
    renderer.render(fleet, cam);
    for (const s of fleet.children) s.material = shipMat;
    cam.layers.set(2);                        // the pieces
    scene.overrideMaterial = propWith;
    renderer.render(scene, cam);
    scene.overrideMaterial = null;
  };
  shadowPass = () => {
    renderer.setClearColor(0xffffff, 1);          // nothing there: as far off as can be
    renderer.setRenderTarget(shadowRT);
    renderer.clear();
    pieces(sunCam, shipDepth, propDepth);
    fsQuad.material = nearMat; renderer.setRenderTarget(nearRT[0]); renderer.render(fsQuad, fsCam);
    fsQuad.material = nearSpread[0]; renderer.setRenderTarget(nearRT[1]); renderer.render(fsQuad, fsCam);
    fsQuad.material = nearSpread[1]; renderer.setRenderTarget(nearRT[2]); renderer.render(fsQuad, fsCam);
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(topRT);
    renderer.clear();
    pieces(topCam, shipTop, propTop);
    renderer.setClearColor(0x141311, 0);
    fsQuad.material = hideMat;
    renderer.setRenderTarget(hideRT[0]);
    renderer.render(fsQuad, fsCam);
    fsQuad.material = hideSoft;
    renderer.setRenderTarget(hideRT[1]);
    renderer.render(fsQuad, fsCam);
  };

  // ---- the story: keys (opening view, each stop, the afterword, the closing view) and how much scrolling lies between them
  const at = v => new THREE.Vector3(v[0], v[2], -v[1]);
  const end = St.stops.at(-1).km, ashore = map.route.land ?? end;          // where the road by sea gives way to the road on foot
  const fifty = km => Math.round(km / 50) * 50, closing = s => s.replace('{km}', fifty(end)).replace('{sea}', fifty(ashore)).replace('{land}', fifty(end - ashore));
  const place = v => { const [x, y] = xy(v[0], v[1]); return new THREE.Vector3(x, groundY(x, -y) + 0.0005, -y); };
  const keys = [{ wide: -1, km: 0, title: true, name: St.title, lines: St.intro, place: place(St.stops[0].place) },
    ...St.stops.map(s => ({ km: s.km, cam: s.cam, look: s.look && at(s.look), name: s.name, today: 'today ' + s.today, lines: s.lines, place: place(s.place) })),
    { km: end, cam: St.outro.cam, look: at(St.outro.look), name: St.outro.name, today: St.outro.today, lines: St.outro.lines, after: true },
    { wide: 1, km: end, head: place(St.close.head), name: St.close.name, today: closing(St.close.today) }];
  // what the widest view must hold: the whole road and the land the story ends in (west, east, north, south on the sheet)
  const gSW = xy(St.home[0], St.home[1]), gNE = xy(St.home[2], St.home[3]);
  const voyage = [Math.min(...road.x) - len * 0.7, gNE[0] + 0.014, -Math.max(gNE[1], ...road.y) - 0.014, -Math.min(gSW[1], ...road.y) + len * 0.7];
  // A story may ask for an even pace between its stops (St.pace: km a screen, and the least and most screens a leg
  // takes), so that what walks the road covers much the same ground for each screen scrolled; the way down from the
  // opening view, and out to the afterword and the closing view, keep the usual screen or so. Of a paced leg, the first
  // and last fifth of the story's way (where it lies still at a stop, and the scenes come and go) take St.pace.rest
  // screens each, and the march between them all the rest: so the scroll bar moves the march, at the same pace all
  // the way, and nothing else.
  const pace = St.pace, between = i => !!pace && i > 0 && i < St.stops.length;
  const legs = keys.slice(1).map((k, i) => between(i) ? THREE.MathUtils.clamp(Math.abs(k.km - keys[i].km) / pace.km, ...pace.legs)
    : THREE.MathUtils.clamp(Math.abs(k.km - keys[i].km) / SCREENS_PER_LEG, 1.0, 1.9));
  const rests = legs.map((l, i) => between(i) && pace.rest ? Math.min(pace.rest, 0.2 * l) : 0.2 * l);
  const marks = [0]; legs.forEach(l => marks.push(marks.at(-1) + l));
  const total = marks.at(-1);
  // within leg i: screens from its start (0..legs[i]) to the story's place in it (0..1), and back
  const toT = (i, f) => { const L = legs[i], R = rests[i]; return f < R ? 0.2 * f / R : f > L - R ? 1 - 0.2 * (L - f) / R : 0.2 + 0.6 * (f - R) / (L - 2 * R); };
  const toF = (i, t) => { const L = legs[i], R = rests[i]; return t < 0.2 ? R * t / 0.2 : t > 0.8 ? L - R * (1 - t) / 0.2 : R + (t - 0.2) / 0.6 * (L - 2 * R); };
  const scrollOf = v => { const i = Math.min(legs.length - 1, Math.max(0, Math.floor(v))); return (marks[i] + toF(i, clamp01(v - i))) / total; };
  const scrollMax = () => document.documentElement.scrollHeight - window.innerHeight;
  const uOf = y => {
    const f = clamp01(y / Math.max(1, scrollMax())) * total;
    let i = 0; while (i < legs.length - 1 && f > marks[i + 1]) i++;
    return i + clamp01(toT(i, Math.min(legs[i], Math.max(0, f - marks[i]))));
  };
  document.getElementById('scroll').style.height = `${(total + 1) * 100}vh`;

  // ---- the rail
  const rail = document.getElementById('rail');
  const dots = keys.map((k, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.style.top = `${scrollOf(i) * 100}%`;
    b.innerHTML = `<span>${esc(k.title ? 'The start' : k.name)}</span>`;
    b.setAttribute('aria-label', k.title ? 'The start' : k.name);
    b.addEventListener('click', () => window.scrollTo({ top: scrollOf(i) * scrollMax(), behavior: still ? 'auto' : 'smooth' }));
    rail.appendChild(b);
    return b;
  });

  world = { size: new THREE.Vector2(W, H), stage, shipAt, road, keys, ship, shipU, roadU, groundU, namesU: namesMat.uniforms, rooms, shared, len, shipKm: len * 1e6 / 1000, water, frame, scenes: [], berths: [], lead: null, voyage,
            pace: St.pace, paced: legs.map((_, i) => between(i)), goldKey: St.gold ? 1 + St.stops.findIndex(s => s.name === St.gold.stop) : Infinity, dots, form: shipInfo, told: 0, seaEnd,
            shipGone: !map.ship ? -1 : St.ship_gone ? 1 + St.stops.findIndex(s => s.name === St.ship_gone) : Infinity, fill: rail.querySelector('.fill'), uOf, scrollOf, coarse: false,
            chart: !!map.chart, snow: map.snow && { from: 1 + St.stops.findIndex(s => s.name === map.snow.start), to: 1 + St.stops.findIndex(s => s.name === map.snow.end) } };
  world.hullWater = hullWater; world.wake = wake;
  world.scenes = makeScenes(stage);
  world.berths = world.scenes.filter(sc => sc.berth).map(berthOf);
  for (const s of world.scenes) { s.t = 0; s.live = false; s.p = 0; const k = keys[s.key]; if (k && s.head) k.head ||= s.head; if (k && s.headSpan) k.headSpan = s.headSpan; }
  for (const s of world.scenes) reachOf(s);       // where each scene's figures will go, so that its words can be set clear of them

  // ---- a free look round: the same map, moved and zoomed by hand
  const mode = document.getElementById('mode');
  mode.addEventListener('click', () => {
    exploring = !exploring;
    document.body.classList.toggle('explore', exploring);
    document.documentElement.style.overflow = exploring ? 'hidden' : '';
    mode.textContent = exploring ? 'Back to the story' : 'Explore the map';
    canvas.classList.remove('held');
    if (exploring) roamFrom();
    else {
      const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
      comeBack = { t0: performance.now(), from: { target: controls.target.clone(), radius: s.radius, phi: s.phi, theta: s.theta } };
    }
    changed = true;
  });
  roamInput();
  window.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1; mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { mouse.x = 0; mouse.y = 0; });
  window.addEventListener('resize', resize);

  resize();
  u = uOf(window.scrollY);
  tell(u, 0);
  frame([], 0);
  const show = on => { for (const s of world.scenes) { s.group.visible = on; s.also?.forEach(m => { m.visible = on; }); } };
  progress(0.6); await breathe();
  show(true);                                                  // so every shader is ready before the first scene comes on
  renderer.compile(scene, camera);
  show(false);
  progress(1);
  document.body.classList.add('ready');
  window.__map = { world, stage, camera, controls, roam, lens, renderer, draw, keys, scrollOf, scrollMax, sail, fx, gold,
    seek: v => { window.scrollTo(0, scrollOf(v) * scrollMax()); u = v; changed = true; sail.first = true; },
    hold: t => { held = t; },                                    // freeze the scenes' clocks at t seconds (null lets them run)
    clock: () => time, now: () => u,
    /** Which longitude and latitude a point of the window shows (on the sea's level). */
    pick: (px, py) => {
      const d = new THREE.Vector3(px / window.innerWidth * 2 - 1, 1 - py / window.innerHeight * 2, 0.5).unproject(camera).sub(camera.position), t = -camera.position.y / d.y;
      const x = camera.position.x + d.x * t, z = camera.position.z + d.z * t, my = G.dh / 2 - (-z) / G.upp + G.oy;
      return [+(((x / G.upp + G.dw / 2 + G.ox) / G.n) * 360 - 180).toFixed(3), +(Math.atan(Math.sinh(Math.PI * (1 - 2 * my / G.n))) * 180 / Math.PI).toFixed(3)];
    } };
  requestAnimationFrame(step);
}

start().catch(err => {
  console.error(err);
  msg.innerHTML = location.protocol === 'file:'
    ? 'This page needs a local server to read the map.<br>In the folder above it run <code>python3 -m http.server 8000</code><br>then open <code>http://localhost:8000/</code>'
    : 'The map could not be loaded.<br><code>' + String(err.message || err).replace(/</g, '&lt;') + '</code>';
});
