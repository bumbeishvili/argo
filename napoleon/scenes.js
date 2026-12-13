// The scenes of the march on Moscow: what is acted out on the map at each stop, and which line of the tale goes with it.
// What a scene is, and the shared ways of acting, are described in engine/stagecraft.js.
//
// Every figure is 1,000 men; Napoleon and Ney are themselves, drawn a little larger. The army is Minard's, figure for
// figure (S.chart: his count of the main army at every point of the road, and the ways and counts of the two corps that
// went north): 422 cross the Niemen, the 340 of the main army and the 60 and 22 of the second and third corps. Wherever
// his count falls by a thousand, a figure falls, and lies where he fell for the rest of the story.
//
// The main army marches as a body: the horsemen in front, Napoleon behind them, then the foot, and Ney behind the foot.
// Each man has his place by how long he will last, those who last longest in the middle and those who fall soonest at
// the edges, so that the body wears away from its sides as Minard's band narrows. The horses die faster than the men:
// a horseman whose horse dies gets down and walks on in his place, and the horse lies where it fell. Where the road
// goes over a river or through a town, the body closes up into lanes and goes through in turn, the rear waiting, and
// opens out again beyond (narrows), so that no one walks on water or through a house. The corps of the north follow the
// main army, turn away where Minard turns them and go his ways, and come back: the second at the Berezina, the third at
// Kovno; and 2,000 of the garrison of Vilna come out to meet the army at Smorgon, where his count rises.
//
// The Russians are drawn at the same scale where they fight. They are there before the French come, or come by a road,
// and go away by one; those who fall lie where they fell (graves), as the French do.
import { stagecraft } from '../engine/stagecraft.js';
import { makeSound } from './sound.js';

export function makeScenes(S) {
  const { K, THREE, U, V, TAU, clamp01, lerp, seg, ss, bump, gy, P, near, facing, turnTo, rnd, scenes, crowd, add, along, walk, stand,
    beat, fight: hand, lyingAt, fallen, LAND, plume, fire, tell, above } = stagecraft(S);
  const F = 7.5 * U;                                  // houses, bridges and props, at the size of the other stories
  const MAN = 2.9 * U;                                // one figure, 1,000 men, on foot or on a horse, French or Russian
  const NAP = 4.5 * U, NEY = 3.8 * U;                 // Napoleon and Ney, who are themselves
  const keyOf = S.keyOf, last = S.stops.length, kmOf = name => S.stops[keyOf(name) - 1].km;
  const sound = makeSound(S, scenes);                 // the guns as they fire and the tramp of the march (sound.js)
  /** Copy i of c fighting hand to hand at w (stagecraft's fight), heard as it is seen. */
  const fight = (c, i, w, ...rest) => { sound.fights(w); return hand(c, i, w, ...rest); };
  const ROAD = S.road, END_ROAD = ROAD.km.at(-1);

  // cloth: the line's blue coats in thin washes (the allies of France wore white, green, light blue); the Russians' green
  const TINTS = [[1.0, 1.0, 1.0], [0.92, 0.96, 1.06], [1.06, 1.02, 0.96], [0.97, 0.97, 0.97], [1.08, 1.08, 1.06], [0.95, 1.0, 0.98]];
  const GREENS = [[1.0, 1.0, 1.0], [0.94, 0.98, 0.94], [1.04, 1.02, 0.98]];
  const CHAR = [[0.42, 0.38, 0.34]];                  // timber burnt black

  // ---- small helpers, as in the other stories
  /** n places in ranks about q, facing yaw: `deep` ranks, `apart` km across, `back` km between ranks, the front rank
      first along each file; every other file half a rank back. */
  function ranks(q, yaw, n, deep, apart, back) {
    const files = Math.ceil(n / deep), side = yaw + Math.PI / 2;
    return Array.from({ length: n }, (_, k) => {
      const f = Math.floor(k / deep), r = k % deep, across = (f - (files - 1) / 2) * apart, b = (r + (f & 1) * 0.5) * back;
      return near(q, Math.cos(side) * across - Math.cos(yaw) * b, -Math.sin(side) * across + Math.sin(yaw) * b);
    });
  }
  const step = (q, yaw, km) => near(q, Math.cos(yaw) * km, -Math.sin(yaw) * km);
  const roadAt = km => S.onRoad(Math.max(0, Math.min(END_ROAD, km)), new V());
  const kmNear = (q, from, to) => { let best = Infinity, km = from; for (let k = from; k <= to; k += 0.25) { const p = roadAt(k), d = Math.hypot(p.x - q.x, p.z - q.z); if (d < best) { best = d; km = k; } } return km; };
  /** What the eye sees at a stop (as in the Cortés story): on(r, f) is the place r km to the right of the middle of the
      picture and f km further off; RIGHT, LEFT, AWAY, TOWARD are the ways to face to look so. */
  function sight(name) {
    const st = S.stops[keyOf(name) - 1], h = st.cam[0] * Math.PI / 180;
    const mid = new V(st.look[0], 0, -st.look[1]), fx = Math.sin(h), fz = -Math.cos(h), rx = -fz, rz = fx;
    const on = (r, f) => { const x = mid.x + (rx * r + fx * f) * U, z = mid.z + (rz * r + fz * f) * U; return new V(x, gy(x, z), z); };
    const way = (x, z) => Math.atan2(-z, x);
    return { on, RIGHT: way(rx, rz), LEFT: way(-rx, -rz), AWAY: way(fx, fz), TOWARD: way(-fx, -fz) };
  }
  const NORTH = Math.PI / 2, SOUTH = -Math.PI / 2, EAST = 0, WEST = Math.PI;

  const TOWNS = [];                                   // every town's houses and gardens (see clearTheDead)
  /** A town, laid out once in blocks along its streets (as in the Cortés story): o.at its middle, o.r how far it reaches
      (km), o.pitch one block, o.yaw the way its streets run, o.kinds [[piece, size of a figure, how often]], o.clear
      [[place, km]] or [[place, km, to]]: where nothing may stand. Returns put(p). A house stands level, set into the
      ground a little more than halfway up; a lot too steep is a garden. */
  function town(g, o) {
    const { at, r, pitch, yaw = 0, kinds, clear = [], keep = () => true, trees = 0.15, seed = 1, tree = 'birch' } = o;
    const lots = kinds.map(() => []), gardens = [], c = Math.cos(yaw), sn = Math.sin(yaw), n = Math.ceil(r / pitch) + 1;
    const all = kinds.reduce((a, k) => a + k[2], 0);
    let k = 0;
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      k++;
      const e = (i + (rnd(k, seed) - 0.5) * 0.25) * pitch, so = (j + (rnd(k, seed + 7) - 0.5) * 0.25) * pitch, d = Math.hypot(e, so);
      if (d > r * (0.8 + 0.4 * rnd(k, seed + 3))) continue;
      const q = near(at, e * c + so * sn, -e * sn + so * c);
      if (cleared(q, clear) || !keep(q)) continue;
      let pick = 0, w = rnd(k, seed + 11) * all;
      while (w > kinds[pick][2]) w -= kinds[pick++][2];
      const size = kinds[pick][1] * F * (0.9 + 0.2 * rnd(k, seed + 19)), half = 0.55 * size;
      const hs = [[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 0]].map(([a, b]) => gy(q.x + a * half, q.z + b * half));
      const top = Math.max(...hs), low = Math.min(...hs);
      if (low < LAND) continue;
      const lot = { x: q.x, y: lerp(low, top, 0.55), z: q.z, yaw: yaw + Math.PI / 2 * Math.floor(rnd(k, seed + 5) * 4), size, k: lots[pick].length };
      if (top - low > 0.36 * size || rnd(k, seed + 17) < trees) gardens.push({ ...lot, y: hs[4], size: F * (0.6 + 0.25 * rnd(k, seed + 23)) });
      else lots[pick].push(lot);
    }
    const crowds = kinds.map(([name], m) => lots[m].length ? crowd(g, S.fig(name), lots[m].length, { scenery: true }) : null);
    const grove = gardens.length ? crowd(g, S.fig(tree), gardens.length, { scenery: true }) : null;
    const put = p => {
      lots.forEach((list, m) => list.forEach((h, i) => { if (h.gone) crowds[m].hide(i); else crowds[m].put(i, h.x, h.y, h.z, h.yaw, h.size * p); }));
      gardens.forEach((h, i) => { if (h.gone) grove.hide(i); else grove.put(i, h.x, h.y, h.z, h.yaw, h.size * p); });
    };
    put.lots = lots.flat();
    TOWNS.push([...put.lots, ...gardens]);
    return put;
  }
  /** Whether q lies in one of `clear` ([place, km] or [place, km, to]: within km of a place, or of the line to `to`). */
  function cleared(q, clear) {
    return clear.some(([p, far, to]) => {
      const dx = to ? to.x - p.x : 0, dz = to ? to.z - p.z : 0, f = to ? clamp01(((q.x - p.x) * dx + (q.z - p.z) * dz) / (dx * dx + dz * dz || 1e-12)) : 0;
      return Math.hypot(q.x - p.x - f * dx, q.z - p.z - f * dz) < far * U;
    });
  }
  /** For a town's o.clear: the road from km `from` to km `to`, `far` km either side of it. */
  const roadSide = (from, to, far) => { const out = []; for (let k = from; k < to; k += 1.5) out.push([roadAt(k), far, roadAt(Math.min(to, k + 1.5))]); return out; };

  // ---- the rivers the scenes show: Natural Earth's courses, west to east or downstream
  const NIEMEN = [[23.58, 55.02], [23.60, 54.968], [23.631, 54.944], [23.667, 54.938], [23.72, 54.937], [23.80, 54.918], [23.86, 54.902], [23.91, 54.893],
    [23.955, 54.884], [24.00, 54.879], [24.04, 54.885], [24.09, 54.902], [24.13, 54.877], [24.19, 54.846], [24.20, 54.815], [24.14, 54.80], [24.12, 54.75], [24.095, 54.723]];
  const DNIEPER = [[31.43, 54.69], [31.511, 54.670], [31.60, 54.715], [31.68, 54.749], [31.80, 54.762], [31.90, 54.772], [31.99, 54.780], [32.05, 54.789], [32.12, 54.782],
    [32.18, 54.770], [32.25, 54.745], [32.30, 54.725], [32.33, 54.70], [32.386, 54.688], [32.445, 54.674]];
  const BEREZINA = [[28.181, 54.730], [28.205, 54.684], [28.234, 54.648], [28.265, 54.625], [28.288, 54.603], [28.334, 54.584], [28.348, 54.566], [28.394, 54.550],
    [28.42, 54.535], [28.394, 54.486], [28.365, 54.449], [28.328, 54.419], [28.320, 54.389], [28.323, 54.369], [28.333, 54.349],
    [28.368, 54.320], [28.374, 54.298], [28.389, 54.283], [28.414, 54.271], [28.471, 54.261], [28.517, 54.228], [28.559, 54.206], [28.643, 54.158], [28.737, 54.110], [28.794, 54.083], [28.853, 54.045]];
  const DVINA = [[30.376, 55.342], [30.343, 55.322], [30.193, 55.254], [30.137, 55.254], [30.117, 55.242], [30.193, 55.198], [30.186, 55.181], [30.169, 55.173],
    [29.953, 55.168], [29.906, 55.175], [29.886, 55.184], [29.867, 55.217], [29.844, 55.214], [29.809, 55.195]];
  const MOSKVA = [[37.230, 55.759], [37.267, 55.766], [37.318, 55.800], [37.348, 55.817], [37.376, 55.828], [37.412, 55.824], [37.426, 55.806], [37.448, 55.787],
    [37.514, 55.763], [37.561, 55.732], [37.617, 55.725], [37.630, 55.712], [37.638, 55.699], [37.671, 55.683], [37.683, 55.662], [37.704, 55.656], [37.768, 55.652],
    [37.787, 55.642], [37.805, 55.630], [37.860, 55.614], [37.895, 55.583], [37.932, 55.567], [37.972, 55.560]];
  const LUZHA = [[36.572, 55.195], [36.571, 55.176], [36.541, 55.149], [36.535, 55.131], [36.539, 55.117], [36.562, 55.107], [36.577, 55.075], [36.594, 55.064],
    [36.614, 55.055], [36.646, 55.033], [36.676, 55.026], [36.695, 55.019], [36.712, 55.008], [36.741, 54.982], [36.768, 54.964]];
  const VYAZMA = [[34.211, 55.394], [34.235, 55.392], [34.255, 55.387], [34.265, 55.370], [34.275, 55.345], [34.309, 55.300], [34.311, 55.288], [34.303, 55.276],
    [34.295, 55.254], [34.291, 55.228], [34.292, 55.205], [34.285, 55.195], [34.257, 55.201], [34.217, 55.213], [34.179, 55.218]];
  const NERIS = [[24.104, 55.028], [24.093, 55.019], [24.077, 54.992], [24.068, 54.986], [24.005, 54.976], [23.979, 54.957], [23.967, 54.954], [23.941, 54.955],
    [23.928, 54.954], [23.920, 54.946], [23.909, 54.928], [23.879, 54.905], [23.837, 54.908]];
  const courseOf = way => way.map(([lo, la]) => P(lo, la));
  /** Where two lines cross: how far along p..p2 (0..1), or null. */
  function crossing(p, p2, q, q2) {
    const ax = p2.x - p.x, az = p2.z - p.z, bx = q2.x - q.x, bz = q2.z - q.z, den = ax * bz - az * bx;
    if (Math.abs(den) < 1e-15) return null;
    const ex = q.x - p.x, ez = q.z - p.z, t = (ex * bz - ez * bx) / den, u = (ex * az - ez * ax) / den;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
  }
  /** The km of the road where it crosses a river, the crossing nearest `around`. */
  function crossKm(river, around, span = 40) {
    const q = courseOf(river);
    let best = null, a = roadAt(around - span);
    for (let k = around - span; k < around + span; k += 0.5) {
      const b = roadAt(k + 0.5);
      for (let i = 0; i < q.length - 1; i++) {
        const t = crossing(a, b, q[i], q[i + 1]);
        if (t !== null && (best === null || Math.abs(k + 0.5 * t - around) < Math.abs(best - around))) best = k + 0.5 * t;
      }
      a = b;
    }
    return best ?? around;
  }
  /** For a town's o.clear: a river, `far` km either side of its course. */
  const riverSide = (river, far) => { const q = courseOf(river); return q.slice(0, -1).map((p, i) => [p, far, q[i + 1]]); };
  /** Which side of a river q is on (1 or -1, by its nearest reach). */
  const sideOf = (river, q) => {
    const c = courseOf(river);
    let best = Infinity, side = 1;
    for (let i = 0; i < c.length - 1; i++) {
      const a = c[i], b = c[i + 1], dx = b.x - a.x, dz = b.z - a.z, f = clamp01(((q.x - a.x) * dx + (q.z - a.z) * dz) / (dx * dx + dz * dz || 1));
      const d = Math.hypot(q.x - a.x - dx * f, q.z - a.z - dz * f);
      if (d < best) { best = d; side = dx * (q.z - a.z) - dz * (q.x - a.x) >= 0 ? 1 : -1; }
    }
    return side;
  };

  // which way each river runs along the course listed for it (1: first point to last), as the ground falls
  const FLOWS = new Map([[NIEMEN, -1], [DNIEPER, -1], [BEREZINA, 1], [DVINA, 1], [MOSKVA, 1], [LUZHA, 1], [VYAZMA, -1], [NERIS, 1]]);
  /** A river (lon, lat) drawn as water `half` km to either side of its course, and a strand beyond: deep in the middle,
      a dark wet edge, slow streaks going downstream; or, with o.ice, the ice on it. It multiplies the paper as ink does,
      follows the ground, and thins out at either end into the river the map draws. o.near = [place, km]: only the
      stretch of it within km of the place. */
  function ribbon(g, river, half, o = {}) {
    let pts = courseOf(river);
    for (let r = 0; r < 3; r++) pts = [pts[0], ...pts.slice(0, -1).flatMap((a, i) => [a.clone().lerp(pts[i + 1], 0.25), a.clone().lerp(pts[i + 1], 0.75)]), pts.at(-1)];   // (rounded: no corners in its banks)
    let fine = [];
    for (let i = 0; i < pts.length - 1; i++) for (let f = 0; f < 1; f += 0.5) fine.push(pts[i].clone().lerp(pts[i + 1], f));
    fine.push(pts.at(-1));
    if (o.near) {                                     // the longest stretch within reach of the place
      const [c, R] = o.near, inside = fine.map(q => Math.hypot(q.x - c.x, q.z - c.z) < R * U);
      let best = [0, 0], from = -1;
      inside.forEach((v, i) => { if (v && from < 0) from = i; if ((!v || i === inside.length - 1) && from >= 0) { const to = v ? i + 1 : i; if (to - from > best[1] - best[0]) best = [from, to]; from = -1; } });
      fine = fine.slice(best[0], best[1]);
    }
    const AC = 5, wide = half + Math.max(0.7, 0.22 * half), n = fine.length, END = 0.12;      // (five points across; the strand outside the water)
    const pos = new Float32Array(n * AC * 3), uv = new Float32Array(n * AC * 2), fade = new Float32Array(n * AC), idx = [];
    let km = 0;
    fine.forEach((q, i) => {
      if (i) km += Math.hypot(q.x - fine[i - 1].x, q.z - fine[i - 1].z) / U;
      const a = fine[Math.max(0, i - 1)], b = fine[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l;
      const e = i / (n - 1), f = Math.min(1, e / END, (1 - e) / END), taper = 0.25 + 0.75 * f * f * (3 - 2 * f);   // (narrowing at its ends into the line the map draws)
      for (let s = 0; s < AC; s++) {
        const c = 2 * s / (AC - 1) - 1, x = q.x + nx * c * wide * taper * U, z = q.z + nz * c * wide * taper * U;
        const d = 1.6 * U, y = Math.max(gy(x, z), gy(x + d, z), gy(x - d, z), gy(x, z + d), gy(x, z - d));
        pos.set([x, y + 0.0003, z], (i * AC + s) * 3);                // (over the highest ground near: in a narrow valley the sheet is drawn coarser than it is)
        uv.set([km, c], (i * AC + s) * 2);
        fade[i * AC + s] = Math.min(1, 2 * f);
      }
      if (i < n - 1) for (let s = 0; s < AC - 1; s++) { const p0 = i * AC + s; idx.push(p0, p0 + 1, p0 + AC, p0 + 1, p0 + AC + 1, p0 + AC); }   // (wound to face up)
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('aFade', new THREE.BufferAttribute(fade, 1));
    geo.setIndex(idx);
    const m = S.flow(geo, { ...o, water: half / wide, flow: (o.ice ? 0 : 0.5) * (FLOWS.get(river) ?? 1) });
    g.add(m);
    return m;
  }
  const ICE = { ice: true, deep: [0.62, 0.72, 0.86], shallow: [0.74, 0.82, 0.93], strand: [0.97, 0.98, 1.0] };   // (swept ice, greyer and bluer than the snow on the banks)
  const OPEN = { deep: [0.24, 0.34, 0.47], shallow: [0.40, 0.50, 0.62], strand: [0.93, 0.95, 0.98] };              // (open water, dark between banks of snow)

  /** Gun smoke (as in the Cortés story): a gun fired at the moments `when` from its muzzle at q, facing yaw. */
  function gunfire(c, first, n, q, yaw, t, when, size) {
    const last = when.reduce((m, w) => t >= w ? w : m, -1e9), f = (t - last) / 2.8;
    for (let k = 0; k < n; k++) {
      if (f < 0 || f >= 1) { c.hide(first + k); continue; }
      const out = size * (0.4 + 2.2 * Math.sqrt(f) * (0.6 + 0.4 * rnd(k, 5))), side = size * 0.6 * (rnd(k, 9) - 0.5) * f;
      c.put(first + k, q.x + Math.cos(yaw) * out + Math.sin(yaw) * side, q.y + size * (0.15 + 0.6 * f * rnd(k, 13)), q.z - Math.sin(yaw) * out + Math.cos(yaw) * side,
        k * 1.7, size * (0.35 + 0.9 * f) * Math.min(1, f * 12));
      c.thin(first + k, Math.pow(f, 1.3));
    }
  }
  const muzzleAt = new V();
  /** A gun (big) or a musket fired from where w stands, facing yaw, at the moments `shots`: seven puffs of `smoke` from first. */
  const shoot = (smokeC, first, w, yaw, shots, t, p, big) => {
    const q = above(muzzleAt, step(w, yaw, (big ? 0.75 * F : 0.62 * MAN) * p), (big ? 0.38 * F : 0.78 * MAN) * p);
    sound.shot(smokeC, first, shots, t, q, big);
    return gunfire(smokeC, first, 7, q, yaw, t, shots, (big ? 2.4 : 1.4) * U * p);
  };
  /** A musket brought up to fire: how far the arm that holds it at the shoulder is turned (the left: arms(i, 0, AIM * f)). */
  const AIM = 1.15;
  /** Snow, or dust, kicked up behind a horse at a gallop (w from along). */
  function dust(c, first, n, w, t, size) {
    for (let k = 0; k < n; k++) {
      const f = ((t * 1.6 + k / n) % 1), back = f * 2.2 * size, on = w.go && w.v > 3 * U ? 1 : 0;
      c.put(first + k, w.x - Math.cos(w.yaw) * back + size * 0.3 * (rnd(k, 3) - 0.5), gy(w.x, w.z) + size * 0.12 * (1 + f), w.z + Math.sin(w.yaw) * back + size * 0.3 * (rnd(k, 7) - 0.5),
        k * 2.1, size * (0.25 + 0.5 * f) * on * Math.min(1, f * 8));
      c.thin(first + k, 0.35 + 0.65 * f);
    }
  }
  /** One who falls: a man goes over backwards (fallen); a horse, ridden or not, goes down on its side. f 0..1. */
  function down(c, i, at, yaw, size, f, mounted) {
    if (!mounted) { fallen(c, i, at, yaw, size, f, { lie: lyingAt(at, yaw, size) }); return; }
    c.gait(i, 0, 0); c.arms(i, 0, 0);
    const e = f * f;
    c.put(i, at.x, gy(at.x, at.z) + 0.13 * size * e, at.z, yaw, size, 0, -1.45 * e);
  }
  /** A fire on the ground: logs and a flame. */
  function campfire(logsC, flames, i, q, size, time, on = 1) {
    logsC.put(i, q.x, q.y, q.z, i * 1.3, size * 0.5);
    if (on > 0) fire(flames, i, q.x, q.y, q.z, size * 0.55 * on, time); else flames.hide(i);
  }
  /** Houses set on fire one after another from `from`, every `every` seconds: flames and black smoke. */
  function burning(flames, burnC, lots, tt, from, every, time, o = {}) {
    lots.forEach((h, j) => {
      const on1 = ss(tt, from + every * j, from + every * j + 1.5) * (o.dying ? 1 - 0.6 * ss(tt, o.dying[0], o.dying[1]) : 1);
      if (on1 > 0) fire(flames, j, h.x, h.y + 0.2 * h.size, h.z, 0.9 * h.size * on1, time); else flames.hide(j);
      plume(burnC, 10 * j, 10, h.x, h.y + 0.5 * h.size, h.z, time, { on: on1, rise: (o.rise || 30) * U, size: 1.9 * U, seed: j * 0.37 });
    });
  }

  // ---- Minard's count of the main army along the road (S.chart.men, at each point of the road), and when a count falls
  const MEN = S.chart.men, RK = ROAD.km;
  /** The first x (of a rising list xs, the count ys) from `from` on where the count is below `n`: Infinity if never. */
  function firstBelow(xs, ys, n, from = -Infinity) {
    for (let i = 0; i < xs.length; i++) {
      if (xs[i] < from || ys[i] >= n) continue;
      if (i === 0 || xs[i - 1] < from || ys[i - 1] < n) return Math.max(from, xs[i]);
      return xs[i - 1] + (xs[i] - xs[i - 1]) * (ys[i - 1] - n) / (ys[i - 1] - ys[i]);
    }
    return Infinity;
  }

  // ---- the road's ways: a point `side` km to the right of the road at km (beyond its ends, straight on)
  const ra = new V(), rb = new V(), la = new V(), lb = new V();
  function roadPt(km, out) {
    if (km >= 0 && km <= END_ROAD) return S.onRoad(km, out);
    const e = km < 0 ? 0 : END_ROAD;
    S.onRoad(e, ra); S.onRoad(km < 0 ? 1.5 : END_ROAD - 1.5, rb);
    const l = Math.hypot(ra.x - rb.x, ra.z - rb.z) || 1, d = Math.abs(km - e) * U / l;
    out.x = ra.x + (ra.x - rb.x) * d; out.z = ra.z + (ra.z - rb.z) * d; out.y = gy(out.x, out.z);
    return out;
  }
  /** The place `side` km to the right of the road at km (seen going on along it), its heading in yaw, its km in d. */
  function lateral(km, side, out) {
    roadPt(km - 0.75, la); roadPt(km + 0.75, lb);
    const l = Math.hypot(lb.x - la.x, lb.z - la.z) || 1, nx = -(lb.z - la.z) / l, nz = (lb.x - la.x) / l;
    roadPt(km, la);
    out.x = la.x + nx * side * U; out.z = la.z + nz * side * U; out.yaw = facing(la, lb); out.d = km * U; out.y = undefined;
    return out;
  }
  /** A way of its own, through points {q, men, km} (km: where the main army's head is when it is there): at(s, side) the
      place s km along it, `side` km to the right; sAt(h) how far along it one has come when the head is at h (before its
      start, the km still to go, as negative). */
  function way(points) {
    const q = points.map(p => p.q), arc = [0], km = points.map(p => p.km), men = points.map(p => p.men);
    for (let i = 1; i < q.length; i++) arc.push(arc[i - 1] + Math.hypot(q[i].x - q[i - 1].x, q[i].z - q[i - 1].z) / U);
    const len = arc.at(-1);
    return { q, arc, km, men, len,
      at(s, side, out) {
        let i = 0;
        while (i < q.length - 2 && s > arc[i + 1]) i++;
        const a = q[i], b = q[i + 1], f = (s - arc[i]) / (arc[i + 1] - arc[i] || 1), dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
        out.x = a.x + dx * f - dz / l * side * U; out.z = a.z + dz * f + dx / l * side * U; out.yaw = Math.atan2(-dz, dx); out.y = undefined;
        return out;
      },
      sAt(h) {
        if (h <= km[0]) return h - km[0];
        for (let i = 0; i < km.length - 1; i++) if (h < km[i + 1]) return arc[i] + (arc[i + 1] - arc[i]) * (h - km[i]) / (km[i + 1] - km[i] || 1);
        return len;
      } };
  }

  // ---- the narrow places: where the road goes over a river (n.decks, laid by a scene's bridges) or through a town's
  // street, from km n.from to n.to: `lanes` across, `abreast` files to a lane, PIECE km apart
  const WATER = 4.0, BAY = 4.5, PIECE = 1.25, ROW_Q = 1.4;
  const NARROWS = [];
  /** A narrow place. o.last: who goes through it last; o.hold: those (o.last) do not go beyond this km of the road. */
  const narrows = o => { const n = { lanes: [-1.7, 1.7], abreast: 2, decks: [], ...o, q: new Map() }; NARROWS.push(n); return n; };
  const laneHalf = n => Math.max(...n.lanes.map(Math.abs)) + (n.abreast - 1) / 2 * PIECE + 0.8;
  /** The narrow place n reaches over the whole of a town r km about q (looking along the road from km lo to hi): the
      body goes through all of it in lanes, down a street kept clear of houses, and never through a house. */
  const overTown = (n, q, r, lo = 0, hi = END_ROAD) => {
    for (let k = Math.max(0, lo); k <= Math.min(END_ROAD, hi); k += 0.5) {
      const p = roadAt(k);
      if (Math.hypot(p.x - q.x, p.z - q.z) < (r + 5) * U) { n.from = Math.min(n.from ?? Infinity, k); n.to = Math.max(n.to ?? -Infinity, k); }
    }
    return n;
  };

  // ==================================================================== the army
  const ACROSS = 1.5, ROW = 1.5, ROWS = 16;           // the foot: km between files and between ranks; ranks deep
  const ACROSS_C = 1.95, ROW_C = 2.9, CROWS = 6;      // the horse
  const PACE = 9, EASE = 10;
  const fileX = f => f === 0 ? 0 : (f % 2 ? 1 : -1) * Math.ceil(f / 2);      // files from the middle out, right and left
  const stag = f => (Math.abs(fileX(f)) & 1) * 0.5;                          // every other file half a rank back
  // how many of the 84 horses are left (stop, km beyond it, horses): they die faster than the men
  const HORSES = [['The Niemen', 30, 84], ['The Niemen', 180, 60], ['Vitebsk', 0, 30], ['Smolensk', 0, 25], ['Borodino', -1, 22], ['Borodino', 3, 14],
    ['Moscow', 0, 12], ['Maloyaroslavets', 0, 11], ['Vyazma', -30, 9], ['Vyazma', 25, 4], ['The Berezina', -150, 1], ['The Berezina', 0, 0]];
  // when the corps of the north come back: the second while the army stands at the Berezina, the third at Kovno
  const BACK = { second: kmOf('The Berezina') + 8, third: kmOf('Kovno') + 8 };
  // the first snow comes on the way to Vyazma: those who fell before it, men, horses and the Russians of the battles,
  // lie under it while it lies, so that the winter's stops show the winter's dead; when it is gone (the afterword) they
  // are seen again, all along the road
  const SNOW_KM = lerp(kmOf('Maloyaroslavets'), kmOf('Vyazma'), 0.45), SUNK = new THREE.Matrix4();
  /** Copy i of crowd c, put this frame lying on the ground, let down into the snow as far as `cover` (0..1) has come. */
  function under(c, i, cover, size) {
    if (cover <= 0) return;
    if (cover >= 0.999) { c.hide(i); return; }
    c.matrixAt(i, SUNK); SUNK.elements[13] -= cover * 0.7 * size; c.setMatrix(i, SUNK);
  }

  const army = (() => {
    const g = S.group();
    g.userData.company = true;                        // (for the page's tests)
    // ---- who they are: the main army (Ney, the Guard, the line, and the horse), the corps of the north, the garrison
    // of Vilna, and Napoleon
    const members = [];
    const join = (name, group, n, o = {}) => { for (let j = 0; j < n; j++) members.push({ name, group, ...o }); };
    join('ney', 'main', 1, { ney: true });
    join('grenadier', 'main', 40, { guard: true });
    join('fusilier', 'main', 215);
    join('cuirassier', 'main', 30, { mounted: 'cuirassier_foot' });
    join('lancer', 'main', 24, { mounted: 'lancer_foot' });
    join('hussar', 'main', 30, { mounted: 'hussar_foot' });
    join('fusilier', 'second', 60);
    join('fusilier', 'third', 22);
    join('fusilier', 'garrison', 2);
    join('napoleon_horse', 'nap', 1, { nap: true });
    const count = {}, slotIn = name => { const i = count[name] || 0; count[name] = i + 1; return i; };
    members.forEach(m => { m.i = slotIn(m.name); if (m.mounted) { m.fi = slotIn(m.mounted); m.hi = slotIn('horse'); } });
    const crowds = {};
    for (const name in count) crowds[name] = crowd(g, S.fig(name), count[name], /^(fusilier|grenadier|.*_foot)$/.test(name) ? { tints: TINTS } : {});
    members.forEach(m => { m.c = crowds[m.name]; if (m.mounted) m.fc = crowds[m.mounted]; m.size = m.nap ? NAP : m.ney ? NEY : MAN; });
    const NAPK = members.findIndex(m => m.nap);

    // ---- how long each of the main army lasts: the Guard longest, the line and the horse after it (Minard's count)
    const main = members.filter(m => m.group === 'main');
    main.forEach((m, j) => { m.key = m.ney ? -1 : m.guard ? 0.5 * rnd(j, 41) : m.mounted ? 0.18 + 0.82 * rnd(j, 43) : 0.15 + 0.85 * rnd(j, 47); });
    [...main].sort((a, b) => a.key - b.key).forEach((m, r) => { m.rank = r; });
    main.forEach(m => { m.dies = m.ney ? Infinity : firstBelow(RK, MEN, (m.rank + 0.5) * 1000); });
    members[NAPK].dies = Infinity;
    for (const grp of ['second', 'third', 'garrison']) members.filter(m => m.group === grp).map((m, j) => [m, rnd(j, 50 + grp.length)]).sort((a, b) => a[1] - b[1]).forEach(([m], r) => { m.own = r; });

    // ---- their places in the body: the horse by how long they last, from the middle file out and from the front rank
    // back; the foot the same, behind; those who join later after those still standing then
    const byRank = (a, b) => a.rank - b.rank;
    const van = main.filter(m => m.mounted).sort(byRank), foot = main.filter(m => !m.mounted && !m.ney).sort(byRank);
    van.forEach((m, o) => { m.block = 'van'; m.order = o; });
    foot.forEach((m, o) => { m.block = 'foot'; m.order = o; });
    const inFoot = [...foot], inVan = [...van];
    const alive = (list, h) => { let n = 0; for (const m of list) if (m.dies > h && (m.joins === undefined || h >= m.joins)) n++; return n; };

    // ---- how deep the horse goes, where Napoleon rides, where the foot begins, how wide it is and where Ney walks, at
    // each km (eased over the 10 km behind, so that the body closes up as men fall, and does not jump)
    const T0 = -160, TN = Math.ceil(END_ROAD + 160 - T0);
    let napT, d0T, neyT, halfT;
    function tables() {
      const rows = new Float32Array(TN), centre = new Float32Array(TN), files = new Float32Array(TN);
      for (let j = 0; j < TN; j++) {
        const h = T0 + j, nf = alive(inFoot, h);
        rows[j] = Math.min(CROWS, alive(inVan, h)); centre[j] = Math.min(ROWS, nf); files[j] = Math.ceil(nf / ROWS);
      }
      const avg = a => a.map((_, j) => { let s = 0, n = 0; for (let d = 0; d <= 10; d++) if (j - d >= 0) { s += a[j - d]; n++; } return s / n; });
      const r = avg(rows), cn = avg(centre), fl = avg(files);
      napT = r.map(x => x * ROW_C + 2.5 * Math.min(1, x));
      d0T = napT.map(x => x + 4.5);
      neyT = d0T.map((x, j) => x + cn[j] * ROW + 1.5);
      halfT = fl.map(x => Math.max(1, x) * ACROSS / 2);
    }
    const look = (T, h) => { const x = Math.max(0, Math.min(TN - 1.001, h - T0)), j = Math.floor(x); return lerp(T[j], T[j + 1], x - j); };
    tables();

    // ---- the corps of the north: behind the main army on the road, the second in the middle and the third on its left,
    // till each comes to where Minard turns it away; then along its own way (S.chart.north) at the army's pace, and
    // waiting at the end of it; back along the way back, and into the body. They fall as his count of them falls.
    const corps = {};
    for (const n of S.chart.north || []) {
      const out = way(n.out.map(([lo, la_, men, km]) => ({ q: P(lo, la_), men, km })));
      const pts = n.back.map(([lo, la_, men, km]) => ({ q: P(lo, la_), men, km }));
      pts.at(-1).km = BACK[n.name];                    // (they come back while the scene there is played)
      if (n.name === 'third') pts.at(-1).q = lateral(BACK.third - 16, 7, new V());    // (in from the north, beside the road)
      const c = corps[n.name] = { name: n.name, split: n.split, out, back: way(pts), rows: n.name === 'second' ? 10 : 8 };
      c.files = Math.ceil(n.out[0][2] / 1000 / c.rows);
    }
    if (corps.third && corps.second) corps.third.side = -(corps.second.files / 2 * ACROSS + 3 + corps.third.files / 2 * ACROSS);
    for (const c of Object.values(corps)) {
      c.side ||= 0;
      c.lead = h => look(neyT, h) + 4;
      const at = c.split + c.lead(c.split);              // the head's km when they set out on their way
      c.xs = [0, ...c.out.arc.map(s => at + s), ...c.back.km];
      c.ys = [c.out.men[0], ...c.out.men, ...c.back.men];
      c.joins = c.back.km.at(-1);
    }
    // when each of them falls; who comes back into the body, and where he goes in it
    const BZ = kmOf('The Berezina');
    members.forEach(m => {
      if (!corps[m.group]) return;
      const c = corps[m.group], own = firstBelow(c.xs, c.ys, (m.own + 0.5) * 1000);
      if (own < Infinity) { m.dies = own; return; }
      m.joins = c.joins;
      // after the Berezina the main army and the second corps are one in Minard's count: those of the second who are
      // more than he counts there are left on the east bank (the scene there says when they die)
      if (m.group === 'second') { m.rank = 20 + m.own; m.left = m.rank >= 28; m.dies = m.left ? Infinity : firstBelow(RK, MEN, (m.rank + 0.5) * 1000, BZ + 60); }
      else { m.rank = 4 + m.own; m.dies = Infinity; }
    });
    // the garrison of Vilna: out of the town to meet the army a little beyond Smorgon, where Minard's count rises
    const JOIN_G = kmOf('Smorgon') + 6, VILNA = kmNear(P(25.28, 54.69), JOIN_G, JOIN_G + 160), START_G = JOIN_G - 2 * (VILNA - JOIN_G);
    members.filter(m => m.group === 'garrison').forEach(m => { m.rank = 12 + m.own; m.joins = JOIN_G; m.dies = firstBelow(RK, MEN, (m.rank + 0.5) * 1000, JOIN_G + 2); });
    for (const grp of ['second', 'third']) {
      const js = members.filter(m => m.group === grp && m.joins !== undefined).sort((a, b) => a.own - b.own);
      if (!js.length) continue;
      const n0 = alive(inFoot, js[0].joins);
      js.forEach((m, j) => { m.order = n0 + j; m.block = 'foot'; inFoot.push(m); });
    }
    { const js = members.filter(m => m.group === 'garrison'), n0 = alive(inVan, JOIN_G);    // (they come from ahead, and fall in at the front)
      js.forEach((m, j) => { m.order = n0 + j; m.block = 'van'; inVan.push(m); }); }
    members[NAPK].block = 'nap';
    // the horses: how many are left at each stop (HORSES); a horse dies with its rider if he falls first
    const HK = HORSES.map(([s, d]) => kmOf(s) + d), HV = HORSES.map(h => h[2]);
    members.filter(m => m.mounted).map((m, j) => [m, rnd(j, 61)]).sort((a, b) => a[1] - b[1]).forEach(([m], r) => { m.horseDies = Math.min(m.dies, firstBelow(HK, HV, r + 0.5)); });
    tables();

    /** Where member m's place in the body is when the head is at h: D km behind the head, `side` km to the right. */
    function blockAt(m, h, b) {
      if (m.block === 'van') { const f = Math.floor(m.order / CROWS), r = m.order % CROWS; b.D = (r + stag(f)) * ROW_C; b.side = fileX(f) * ACROSS_C; }
      else if (m.ney) { b.D = look(neyT, h); b.side = 0; }
      else if (m.nap) { b.D = look(napT, h); b.side = 0; }
      else { const f = Math.floor(m.order / ROWS), r = m.order % ROWS; b.D = look(d0T, h) + (r + stag(f)) * ROW; b.side = fileX(f) * ACROSS; }
      return b;
    }
    /** A corps man's place on the road behind the body, and how far along his own way he has come (a). */
    function corpsRoad(m, h, b) {
      const c = corps[m.group], f = Math.floor(m.own / c.rows), r = m.own % c.rows, D2 = (r + stag(f)) * ROW;
      b.D = c.lead(h) + D2; b.side = c.side + fileX(f) * ACROSS; b.file = fileX(f) * ACROSS;
      b.a = Math.min(h - c.lead(h) - c.split, c.out.len) - D2;
      return b;
    }
    // ---- through a narrow place: each who goes through has a place in its queue (n.q), lanes across and ROW_Q km
    // between ranks, which he takes as he comes up to it, eased over a stretch as long as he falls back by (so that he
    // walks on, only slower, while the rear waits); and leaves it again beyond
    function funnel(k, h, b) {
      b.lift = 0;
      for (const n of NARROWS) {
        const q = n.q.get(k);
        if (!q) continue;
        // going in, he falls back over a stretch 1.6 times as long as he falls back by (the rear waits); coming out,
        // he closes up again over one more than three times as long, so that he is never more than half as fast again
        // as the column, and does not race past it over the bridge or down the street
        const E = n.from - 3, X = n.to + 3, aq = h - q.D, dD = Math.abs(q.D - b.D), Lt = Math.max(18, 1.6 * dD), Lo = Math.max(24, 3.2 * dD);
        if (aq < E - Lt || aq > X + Lo) continue;
        const s = Math.min(ss(aq, E - Lt, E), 1 - ss(aq, X, X + Lo));
        b.D = lerp(b.D, q.D, s); b.side = lerp(b.side, q.side, s);
        const at = h - b.D;
        for (const d of n.decks) { const l = ss(d.half + 1.2 - Math.abs(at - d.km), 0, 1.5) * s; if (l > b.lift) { b.lift = l; b.deck = d.deck; } }
        return b;
      }
      return b;
    }
    const B = {}, tmp = {}, tmp2 = {};
    const blendTo = (out, q, f) => { out.x = lerp(out.x, q.x, f); out.z = lerp(out.z, q.z, f); out.yaw = turnTo(out.yaw, q.yaw, f); out.y = f > 0.5 ? q.y : out.y; return out; };
    const onRoad = (k, h, out) => {
      funnel(k, h, B);
      const m = members[k];
      if (m.holdAt !== undefined && h - B.D > m.holdAt) B.D = h - m.holdAt;
      lateral(h - B.D, B.side, out);
      out.y = B.lift > 0 ? lerp(gy(out.x, out.z), B.deck, B.lift) : undefined;
      return out;
    };
    /** Member k's place in the body at h, through any narrow place. */
    const inBody = (k, h, out) => { blockAt(members[k], h, B); return onRoad(k, h, out); };
    /** Where a corps man is at h: behind the main army, on his way, waiting at its end, or on the way back. */
    function corpsAt(m, k, h, out) {
      const c = corps[m.group];
      corpsRoad(m, h, B);
      if (h >= c.back.km[0]) { const b = c.back.sAt(h) - (B.D - c.lead(h)); return b >= 0 ? c.back.at(b, B.file, out) : c.out.at(c.out.len + b, B.file, out); }
      const a = B.a;
      if (a >= 25) return c.out.at(a, B.file, out);
      onRoad(k, h, out);
      if (a > 0) blendTo(out, c.out.at(a, B.file, tmp), ss(a, 0, 25));
      return out;
    }
    function garrisonAt(m, h, out) {
      const f = clamp01((h - START_G) / (JOIN_G - START_G));
      lateral(lerp(VILNA, JOIN_G, f) + m.own * ROW, -2, out); out.yaw += Math.PI;
      return out;
    }
    /** Where member k is when the head is at h (standing, or walking: not where he lies). */
    function placeOf(k, h, out) {
      const m = members[k];
      if (m.joins !== undefined && h < m.joins + 2) {
        const w = ss(h, m.joins - 16, m.joins + 2);
        if (m.group === 'garrison') garrisonAt(m, h, out); else corpsAt(m, k, h, out);
        if (w > 0) blendTo(out, inBody(k, h, tmp2), w);
        return out;
      }
      if (corps[m.group] && m.joins === undefined) return corpsAt(m, k, h, out);
      return inBody(k, h, out);
    }
    // where those who fall lie: where they were at that km, unless a scene has them fall elsewhere (fellAt); a little
    // before or after, aside, and turned every way, so that those who fell together do not lie in rows
    const fellAt = new Map(), lies = new Map(), horseLies = new Map();
    function lieOf(k, out) {
      let q = lies.get(k);
      if (!q) {
        const at = fellAt.get(k);
        if (at) q = { x: at.x, z: at.z, yaw: at.yaw };
        else {
          const m = members[k], p = placeOf(k, m.dies, {}), j = (rnd(k, 13) - 0.5) * 1.3 * U, s = (rnd(k, 23) - 0.5) * 1.1 * U;
          q = { x: p.x + Math.cos(p.yaw) * j + Math.sin(p.yaw) * s, z: p.z - Math.sin(p.yaw) * j + Math.cos(p.yaw) * s, yaw: p.yaw + (rnd(k, 17) - 0.5) * 2.6 };
        }
        lies.set(k, q);
      }
      out.x = q.x; out.z = q.z; out.yaw = q.yaw; out.y = undefined;
      return out;
    }
    function horseOf(k, out) {
      let q = horseLies.get(k);
      if (!q) {
        const m = members[k], at = fellAt.get(-1 - k), p = at || placeOf(k, m.horseDies, {});
        q = { x: p.x, z: p.z, yaw: p.yaw + (at ? 0 : (rnd(k, 19) - 0.5) * 1.2) };
        horseLies.set(k, q);
      }
      out.x = q.x; out.z = q.z; out.yaw = q.yaw;
      return out;
    }
    /** Where member k would stand in the body at h, before any narrow place: {D, side}, or null if he is not on the road. */
    function wouldStand(m, h) {
      if (m.group === 'main' || m.nap || (m.joins !== undefined && h >= m.joins - 20)) return blockAt(m, h, {});
      if (corps[m.group] && m.joins === undefined) { const b = corpsRoad(m, h, {}); return b.a < 0 ? b : null; }
      return null;
    }
    // ---- the queues of the narrow places, once every scene has laid its bridges and streets
    function queues() {
      for (const n of NARROWS) {
        const h = (n.from + n.to) / 2, list = [];
        n.q.clear();
        members.forEach((m, k) => {
          if (m.dies <= n.from - 20) return;
          const b = wouldStand(m, h);
          if (b) list.push([k, b.D, Math.abs(b.side), n.last?.(m) ? 1 : 0]);
        });
        list.sort((a, b) => a[3] - b[3] || a[1] - b[1] || a[2] - b[2]);
        const nl = n.lanes.length, ab = n.abreast, W = nl * ab, D0 = list.length ? list[0][1] : 0, firstLast = list.findIndex(e => e[3]);
        list.forEach(([k, , , l], qi) => {
          const row = Math.floor(qi / W), cc = qi % W, lane = cc % nl, a = Math.floor(cc / nl);
          n.q.set(k, { D: D0 + (row + (a & 1) * 0.5) * ROW_Q, side: n.lanes[lane] + (a - (ab - 1) / 2) * PIECE });
          if (l && n.hold !== undefined) members[k].holdAt = n.hold - (Math.floor((qi - firstLast) / W) + (a & 1) * 0.5) * ROW_Q;
        });
      }
    }

    // ---- the march
    const lent = new Array(members.length).fill(false), horseLent = new Array(members.length).fill(false), w = {}, there = {}, hq = {};
    const downT = new Float64Array(members.length).fill(NaN), horseT = new Float64Array(members.length).fill(NaN);
    const lastX = new Float64Array(members.length).fill(NaN), lastZ = new Float64Array(members.length).fill(NaN);
    let napGone = Infinity, pushed = -Infinity, was = null;
    const headNow = () => Math.max(S.told(), pushed);
    /** How a fall at km `at` is seen when the head is at h: as it happens, if the column has just come there at a walk;
        else as already done. */
    const fresh = (h, at, dt, v) => h - at < 4 && dt > 0 && v > 0.2 && v < 40;
    function march(t, dt, p, time) {
      const head = headNow(), moved = was === null ? 0 : Math.abs(head - was), v = dt > 0 ? moved / dt : 0, size = MAN * p, cover = S.snow?.() ?? 0;
      pushed = -Infinity;
      was = head;
      members.forEach((m, k) => {
        // a horse that has died lies where it fell, its rider walking on
        if (m.mounted) {
          if (horseLent[k]) horseLent[k] = false;
          else if (head >= m.horseDies && m.horseDies < m.dies) {
            if (isNaN(horseT[k])) horseT[k] = fresh(head, m.horseDies, dt, v) ? time : -1e9;
            const q = horseOf(k, hq);
            down(crowds.horse, m.hi, q, q.yaw, size, ss(time - horseT[k], 0, 0.9), true);
            if (m.horseDies < SNOW_KM) under(crowds.horse, m.hi, cover, size);
          } else { crowds.horse.hide(m.hi); horseT[k] = NaN; }
        }
        if (lent[k]) { lent[k] = false; return; }
        if (m.mounted) { m.c.hide(m.i); m.fc.hide(m.fi); }
        if (m.nap && head >= napGone) { m.c.hide(m.i); return; }
        if (m.group === 'garrison' && head < START_G) { m.c.hide(m.i); return; }
        if (head >= m.dies) {
          if (isNaN(downT[k])) downT[k] = fresh(head, m.dies, dt, v) ? time : -1e9;
          const f = ss(time - downT[k], 0, 0.9), q = lieOf(k, w);
          const both = m.mounted && m.horseDies >= m.dies, c = m.mounted && !both ? m.fc : m.c, i = m.mounted && !both ? m.fi : m.i;
          down(c, i, q, q.yaw, m.mounted ? size : m.size * p, f, both);         // (a horseman and his horse fall together)
          if (m.dies < SNOW_KM) under(c, i, cover, size);
          return;
        }
        downT[k] = NaN;
        placeOf(k, head, w);
        const d = Math.hypot(w.x - lastX[k], w.z - lastZ[k]) / U;
        lastX[k] = w.x; lastZ[k] = w.z;
        const sp = dt > 0 && d < 40 ? d / dt : 0;
        w.go = sp > 0.3; w.v = Math.min(sp, PACE) * U;
        if (m.mounted) { const rides = head < m.horseDies; walk(rides ? m.c : m.fc, rides ? m.i : m.fi, w, size, t + k * 0.37, { y: w.y }); }
        else walk(m.c, m.i, w, m.size * p, t + k * 0.37, { y: w.y });
      });
    }

    return { g, crowds, members, NAPK, corps, lateral, placeOf, lieOf, horseOf, fellAt, headNow, march, JOIN_G,
      /** A place among the horsemen at the head of the body, for words to hang on. */
      headAt: out => lateral(headNow() - 5, 0, out),
      /** Member k's place in the body before narrow places, {D, side}. */
      blockOf: (k, h) => blockAt(members[k], h, {}),
      /** Half the width of the foot at h. */
      halfAt: h => look(halfT, h),
      /** Member k is in the body (on the road with the main army) and standing when the head is at h. */
      inBody: (k, h) => { const m = members[k]; return !m.nap && m.dies > h && (m.group === 'main' || (m.joins !== undefined && h >= m.joins)); },
      /** Once all scenes are made: the depths and widths of the body at each km, and the queues of the narrow places. */
      ready() { tables(); queues(); },
      /** A scene takes the head of the column on to km (a river crossed, a city left): the column walks there, and stays
          till the story's own march passes it. Called every frame the scene wants it. */
      push(km) { pushed = Math.max(pushed, km); S.ahead(km); },
      /** Member k acts in a scene at km `at`: borrowed while the story is there, eased back into his place over EASE km
          as it goes on. False when the column has him. */
      eased(k, at, w) {
        const f = ss(Math.abs(S.told() - at), 0, EASE);
        if (f >= 1) return false;
        lent[k] = true;
        if (f > 0) {
          const h = headNow();
          if (h >= members[k].dies) lieOf(k, there); else placeOf(k, h, there);
          w.x = lerp(w.x, there.x, f); w.z = lerp(w.z, there.z, f); w.yaw = turnTo(w.yaw ?? there.yaw, there.yaw, f); w.go = true;
          if (f > 0.5) w.y = there.y;
        }
        return true;
      },
      lend(k) { lent[k] = true; return members[k]; },
      /** Member k's horse is drawn by a scene this frame (alive under him, or going down). */
      lendHorse(k) { horseLent[k] = true; },
      /** From km `km` on, Napoleon is no longer with the army (he left it at Smorgon). */
      napoleonLeaves(km) { napGone = km; },
      /** Draw member k where a scene has him: walking (w from along), or o.down 0..1 going down; mounted while his horse
          lives (o.rides to say otherwise), and the figure he is not hidden. */
      act(k, w, t, o = {}) {
        const m = members[k];
        let c = m.c, i = m.i, mounted = false;
        if (m.mounted) {
          const rides = o.rides ?? headNow() < m.horseDies;
          (rides ? m.fc : m.c).hide(rides ? m.fi : m.i);
          if (!rides) { c = m.fc; i = m.fi; } else mounted = true;
        }
        const size = o.size ?? m.size;           // (o.size: smaller as a scene leaves the stage with him)
        if (o.down !== undefined) down(c, i, w, w.yaw, size, o.down, mounted && !o.afoot);
        else if (o.fight) fight(c, i, w, w.yaw, size, o.fight[0], o.fight[1], 1, { thrust: true });
        else walk(c, i, w, size, t + k * 0.37, o);
      },
      /** Member k's horse, when a scene kills it: where it lies, and how far down it is (f 0..1). */
      horseDown(k, q, yaw, f) { const m = members[k]; fellAt.set(-1 - k, { x: q.x, z: q.z, yaw }); down(crowds.horse, m.hi, q, yaw, MAN, f, true); },
    };
  })();

  // ---- the Russians who fall: each scene draws its own while it is on stage; after it, they lie where they fell, drawn
  // with the army (so that the field of Borodino is still strewn when the army comes back by it)
  const graves = [];
  // (where and how the scene laid him down, to the metre: the grave takes him over from the scene without a stir)
  const grave = (sc, name, q, yaw, mounted = false) => { graves.push({ sc, name, q: near(q, 0, 0), yaw, mounted }); };
  /** Once everyone's fall is known: no house or tree stands where a man or a horse lies (the town gives up that lot).
      Those who fall in a town fall in its streets and yards. */
  function clearTheDead() {
    const lying = [];                                 // (where each falls, as lieOf and horseOf will have it, give or take a km)
    army.members.forEach((m, k) => {
      if (m.dies < END_ROAD + 1) lying.push(army.fellAt.get(k) || army.placeOf(k, m.dies, {}));
      if (m.mounted && m.horseDies < m.dies) lying.push(army.fellAt.get(-1 - k) || army.placeOf(k, m.horseDies, {}));
    });
    graves.forEach(d => lying.push(d.q));
    let gone = 0;
    for (const lots of TOWNS) for (const h of lots) {
      const r = 0.62 * h.size + 1.5 * U;
      if (lying.some(d => d && Math.abs(d.x - h.x) < r && Math.abs(d.z - h.z) < r && Math.hypot(d.x - h.x, d.z - h.z) < r)) { h.gone = true; gone++; }
    }
    clearTheDead.gone = gone;
    clearTheDead.of = TOWNS.reduce((a, l) => a + l.length, 0);
  }
  function buryReady() {
    const count = {};
    graves.forEach(d => { d.i = count[d.name] || 0; count[d.name] = d.i + 1; });
    const cs = {};
    for (const n in count) cs[n] = crowd(army.g, S.fig(n), count[n], n === 'russian' ? { tints: GREENS } : {});
    graves.forEach(d => { d.c = cs[d.name]; });
  }
  /** p: how far the army is on stage (it leaves before the closing view, and they with it). */
  function buryDraw(p = 1) {
    const told = S.told(), cover = S.snow?.() ?? 0;
    for (const d of graves) {
      if (d.sc.group.visible || told < d.sc.group.userData.km) { d.c.hide(d.i); continue; }
      down(d.c, d.i, d.q, d.yaw, MAN * p, 1, d.mounted);
      if (d.sc.group.userData.km < SNOW_KM) under(d.c, d.i, cover, MAN * p);
    }
  }

  /** A scene in which the army acts: its figures count as the scene's own where the page keeps words clear of the
      action, and when the page runs through the scene unseen, the column stands with it. */
  const withArmy = sc => {
    const act = sc.update;
    sc.crowds = Object.values(army.crowds);
    sc.update = function (a) { act.call(this, a); if (a.dry) army.march(0, 0, a.p, a.time); };
    return sc;
  };
  // a scene's clock runs on LEAVE s for each km the reader goes on beyond its stop (and back as the reader comes back):
  // what it was doing is done within a few km, and nothing moves that the scroll bar does not move
  const LEAVE = 2;
  /** A scene's clock, run on faster once the reader goes on from its stop, so that what it was doing is done. */
  const hurried = (t, at) => t + LEAVE * Math.max(0, S.told() - at);
  /** A scene's push of the column (army.push), `adv` km beyond the stop at km `at`: undone as the reader scrolls back
      before the stop, so that the column walks back to where the story is. */
  const pushFrom = (at, adv, local) => { if (adv > 0) army.push(lerp(S.told(), at + adv, clamp01(1 + local / 0.25))); };
  const M = army.members;
  /** Those in the body standing when the head is at `at`, who pass `keep`. */
  const standing = (at, keep = () => true) => M.map((m, k) => army.inBody(k, at) && keep(m, k) ? k : -1).filter(k => k >= 0);
  /** Those of the body who fall between km a and b (as Minard counts), the soonest to fall first. */
  const fallingIn = (a, b) => M.map((m, k) => k).filter(k => army.inBody(k, a) && M[k].dies < b).sort((x, y) => M[y].rank - M[x].rank);
  const isFoot = m => m.group === 'main' && !m.mounted && !m.ney && !m.nap;
  /** Member k of the army in a scene at km `at`: from his place in the body along `marks`, eased back after. */
  function acts(k, at, marks, t, w) {
    along([[0, army.placeOf(k, at, {})], ...marks], t, w);
    return army.eased(k, at, w);
  }
  /** For those who go away out of the picture (the Russians who march off, the Cossacks driven off, the sleigh): is
      the one numbered k, at w as along() put him, gone? His way ends with the stretch from [t0, a] to [t1, b]; past
      it he goes on the same way at the same pace (w is moved), so that nobody stops where his way ended. From the
      moment he sets out (`from`), once he is off the screen he is not drawn again until the scene's clock comes back
      to where he went, nor once he has gone twice that last stretch again. So no one who has gone is seen standing
      about when the eye comes on along the road after the body; and when the reader scrolls back, he comes in again
      from where he went out. */
  function goneAway() {
    const when = new Map(), v = new V();
    return (k, w, t, from, [t0, a], [t1, b]) => {
      if (t < from) { when.delete(k); return false; }
      if (t > t1) {
        const f = (t - t1) / Math.max(t1 - t0, 1e-6), far = Math.hypot(b.x - a.x, b.z - a.z);
        if (f > 2) return true;
        w.x = b.x + (b.x - a.x) * f; w.z = b.z + (b.z - a.z) * f; w.y = undefined; w.go = far > 0; w.yaw = facing(a, b); w.near = far; w.d = (w.d ?? 0) + f * far;
      }
      if (t >= (when.get(k) ?? Infinity)) return true;
      when.delete(k);
      if (S.dry()) return false;
      v.set(w.x, w.y ?? gy(w.x, w.z), w.z).project(S.camera);
      if (Math.abs(v.x) < 1.04 && Math.abs(v.y) < 1.04 && v.z < 1) return false;
      when.set(k, t);
      return true;
    };
  }
  /** One lent to a scene at `spot` walks back to his place in the body between t0 and t1. */
  function rejoin(k, spot, t0, t1, t, w) {
    const q = army.placeOf(k, army.headNow(), {}), f = ss(t, t0, t1);
    w.x = lerp(spot.x, q.x, f); w.z = lerp(spot.z, q.z, f); w.go = f > 0 && f < 1; w.v = 6 * U;
    w.yaw = w.go ? facing(spot, q) : f >= 1 ? q.yaw : w.yaw;
    w.y = f >= 1 ? q.y : undefined;
    return w;
  }
  /** Out of the body to the side (sign 1 right, -1 left of the road): the place beside member k's own, clear of the body. */
  const aside = (k, at, sign, more = 3) => { const q = army.placeOf(k, at, {}); return army.lateral(q.d / U, sign * (army.halfAt(at) + more), {}); };
  /** Spread `fallers` (members) evenly among the places of `all`: the place of each member of `all`. */
  function spread(all, fallers) {
    const n = all.length, f = fallers.length, at = fallers.map((k, i) => Math.round((i + 0.5) * n / Math.max(1, f) - 0.5));
    const taken = new Set(at), out = new Map(), others = all.filter(k => !fallers.includes(k));
    fallers.forEach((k, i) => out.set(k, at[i]));
    let j = 0;
    for (const k of others) { while (taken.has(j)) j++; out.set(k, j++); }
    return out;
  }
  /** Bridges over a river where narrows n crosses it at km: one to a lane, each n.abreast pieces wide, `bays` bays of
      `kind` (pontoon or trestle), level at the height of the higher bank. Returns put(p, o): o.burn 0..1 blackens them,
      o.sinkBy 0..1 lets them down into the river. put.bays lists them. */
  function bridges(g, n, km, kind, bays) {
    const half = bays * BAY / 2, size = BAY * U, sink = kind === 'trestle' ? 0.20 : 0.03, top = kind === 'trestle' ? 0.364 : 0.097;
    const offs = n.lanes.flatMap(l => Array.from({ length: n.abreast }, (_, a) => l + (a - (n.abreast - 1) / 2) * PIECE));
    const ends = offs.flatMap(l => [lateral(km - half, l, {}), lateral(km + half, l, {})]);
    const level = Math.max(...ends.map(q => gy(q.x, q.z))) + 0.25 * U;      // (a little over the water drawn on the sheet, so it never shows through the deck)
    n.decks.push({ km, half, deck: level + (top - sink) * size });
    n.from = Math.min(n.from ?? Infinity, km - half); n.to = Math.max(n.to ?? -Infinity, km + half);
    // (each straight from one end to the other, so that its bays join even where the road bends at the bank)
    const list = offs.flatMap((l, li) => { const a = ends[2 * li], b = ends[2 * li + 1], yaw = facing(a, b);
      return Array.from({ length: bays }, (_, j) => { const f = (j + 0.5) / bays; return { x: lerp(a.x, b.x, f), z: lerp(a.z, b.z, f), yaw, lane: li }; }); });
    const fit = list.map((q, i) => Math.hypot(ends[2 * q.lane + 1].x - ends[2 * q.lane].x, ends[2 * q.lane + 1].z - ends[2 * q.lane].z) / bays / size);
    const pieces = crowd(g, S.fig(kind), list.length);
    const put = (p, { burn = 0, sinkBy = 0 } = {}) => list.forEach((q, i) => {
      pieces.put(i, q.x, level - sink * size - sinkBy * 0.32 * size, q.z, q.yaw, size * p * Math.max(1, fit[i]), 0, 0.12 * sinkBy * (i % 2 ? 1 : -1));
      const k = 1 - 0.55 * burn; pieces.tint(i, k, k * 0.97, k * 0.94);
    });
    put.bays = list;
    return put;
  }
  /** For a town's o.clear: the street of narrows n, `more` km wider than its lanes. */
  const street = (n, more = 2.2) => roadSide(n.from - 6, n.to + 6, laneHalf(n) + more);
  /** For a town's o.clear: where the body passes at km from..to, `far` km either side of the road. */
  const bodyClear = (from, to, far) => roadSide(from, to, far);

  // ==================================================================== the scenes

  // ---- the opening view: the army gathered on the left bank of the Niemen; Minard's title over the map
  {
    const g = S.group(), at = new V();
    add(withArmy({ key: 0, centre: roadAt(0), radius: 0, group: g, focus: new V(), dim: 0.06, rest: 12,
      update({ t, local }) {
        above(at, roadAt(0), 14 * U);
        this.focus.copy(roadAt(0));
        tell(this, t, local, [[0, at, 'ne', 30], [5.0, at, 'ne', 30]]);
      } }));
  }

  // ---- I. The Niemen. The eye looks north-west over the river at Ponemon, above Kovno. Three bridges of boats lie across
  // it; the body comes up from the left, closes up into lanes, crosses, and opens out again on the far bank. The two
  // corps of the north follow it over.
  {
    const g = S.group(), AT = kmOf('The Niemen'), X = crossKm(NIEMEN, AT + 24);
    const T_CROSS = 1.0, PUSH = X + 40 - AT, PUSH_S = 24, T_ARMY = 5, T_NORTH = 11;
    const n = narrows({ lanes: [-6.5, 0, 6.5], abreast: 2 });      // (three bridges, with open water between them)
    ribbon(g, NIEMEN, WATER, { near: [roadAt(X), 90] });
    const lay = bridges(g, n, X, 'pontoon', 2);
    const bridgeAt = new V(), armyAt = new V(), northAt = new V();
    const GUARD = M.findIndex(m => m.guard), SECOND = M.findIndex(m => m.group === 'second' && m.own === 0);
    add(withArmy({ key: keyOf('The Niemen'), centre: roadAt(X), radius: 0.06, group: g, rest: 16, focus: new V(),
      update({ t, local, p }) {
        const tt = hurried(t, AT);
        pushFrom(AT, PUSH * ss(tt, T_CROSS, T_CROSS + PUSH_S), local);
        lay(p);
        above(bridgeAt, lateral(X, 0, {}), 1.6 * MAN);
        above(armyAt, army.placeOf(GUARD, army.headNow(), {}), 1.6 * MAN);
        above(northAt, army.placeOf(SECOND, army.headNow(), {}), 1.6 * MAN);
        this.focus.copy(bridgeAt);
        tell(this, t, local, [[0, bridgeAt, 'n'], [T_ARMY, armyAt, 'n'], [T_NORTH, northAt, 'n']]);
      } }));
  }

  // ---- II. Vitebsk. The eye looks north: the body comes in from the left along the road, strewn behind it with the
  // horses that have died, and halts before the town, which lies on the Dvina. At the front of the column four more
  // horses drop dead, and their riders get down and go on foot (they are the next four that Minard's count of the horses
  // loses). Beyond the town to the right, clear of it, the Russian camp: tents, fires, the army drawn up facing the
  // French. In the night the Russians turn and march away east, out of the picture, and their fires burn on.
  {
    const g = S.group(), AT = kmOf('Vitebsk'), TOWN = P(30.215, 55.19), CAMP = P(30.80, 55.17);
    const T_RUSS = 6, T_GO = 9, T_COUNT = 14, N = 80;
    const n = narrows({ from: AT + 5, to: kmNear(TOWN, AT, AT + 60) + 14 });
    ribbon(g, DVINA, WATER * 0.6, { near: [P(30.30, 55.22), 21] });         // (through the town, and away north-east: not under the column)
    const homes = town(g, { at: TOWN, r: 21, pitch: 2.9, yaw: 0.2, seed: 21, trees: 0.1,
      kinds: [['izba', 0.42, 5], ['town_house', 0.45, 3], ['church', 0.52, 0.8]], clear: [...street(n), ...riverSide(DVINA, WATER * 0.6 + 1.6)] });
    const tents = crowd(g, S.fig('tent'), 8), logsC = crowd(g, K.logs(), 6), flames = crowd(g, K.flame(), 6, { cast: false });
    const puffs = crowd(g, K.puff([0.56, 0.54, 0.52], 1), 60, { cast: false }), russians = crowd(g, S.fig('russian'), N, { tints: GREENS });
    const LINE = ranks(near(CAMP, -4, 0), WEST, N, 8, 1.6, 1.6), OFF = LINE.map((q, k) => near(q, 100 + 3 * (k % 8), -8));
    const TENTS = ranks(near(CAMP, 8, 0), WEST, 8, 2, 7, 6), FIRES = ranks(near(CAMP, 2, 0), WEST, 6, 1, 6, 0);
    const w = {}, horseAt = new V(), campAt = new V(), bodyAt = new V();
    // the four horses that drop here: the next to die after the stop, of riders who live on. They lead the column, a
    // little ahead of it on the road, and fall there; their riders walk back into it
    const DROP = M.map((m, k) => k).filter(k => M[k].mounted && M[k].horseDies > AT && M[k].horseDies < M[k].dies && M[k].horseDies < kmOf('Smolensk'))
      .sort((a, b) => M[a].horseDies - M[b].horseDies).slice(0, 4);
    const T_DROP = [1.0, 1.9, 2.6, 3.4], T_BACK = 6, hw = {};
    const LEAD = DROP.map((k, j) => { const q = lateral(AT + 3 + 1.6 * (j % 2), (j - 1.5) * 2.5, {}); return { x: q.x, z: q.z, y: q.y, yaw: q.yaw }; });
    DROP.forEach((k, j) => { M[k].horseDies = AT; army.fellAt.set(-1 - k, { x: LEAD[j].x, z: LEAD[j].z, yaw: LEAD[j].yaw + (rnd(k, 19) - 0.5) * 1.2 }); });
    const GUARD = M.findIndex(m => m.guard), gone = goneAway();
    add(withArmy({ key: keyOf('Vitebsk'), centre: TOWN, radius: 0.06, group: g, rest: 12, focus: new V(),
      update({ t, local, p, time }) {
        const s = MAN * p, tm = hurried(t, AT);
        homes(p);
        TENTS.forEach((q, k) => tents.put(k, q.x, q.y, q.z, WEST + 0.3 * k, 0.8 * F * p));
        FIRES.forEach((q, k) => { campfire(logsC, flames, k, q, 0.7 * F * p, time); plume(puffs, 10 * k, 10, q.x, q.y + 0.3 * s, q.z, time, { rise: 22 * U, size: 1.2 * U, seed: k * 0.3 }); });
        // the horses drop under their riders, who get down and stand by them; they walk on with the column on foot
        DROP.forEach((k, j) => {
          const q = army.horseOf(k, {}), th = T_DROP[j], m = M[k], lead = LEAD[j];
          if (j === 0) above(horseAt, q, 0.8 * MAN);
          if (S.told() < AT - EASE) return;                    // (till the story is near, the column has him)
          army.lendHorse(k);
          if (tm < th) {
            army.crowds.horse.hide(m.hi);
            hw.x = lead.x; hw.z = lead.z; hw.yaw = lead.yaw; hw.go = false; hw.y = undefined;
            if (army.eased(k, AT, hw)) army.act(k, hw, t, { rides: true });
            return;
          }
          army.horseDown(k, q, q.yaw, ss(tm, th, th + 0.9));
          const off = step(q, q.yaw - Math.PI / 2, 1.8);
          along([[th, lead], [th + 0.5, lead], [th + 1.4, off]], tm, hw);
          hw.yaw = hw.go ? facing(lead, off) : q.yaw;
          if (tm > T_BACK + 0.3 * j) rejoin(k, off, T_BACK + 0.3 * j, T_BACK + 2.5 + 0.3 * j, tm, hw);
          if (army.eased(k, AT, hw)) army.act(k, hw, t, { rides: false });
        });
        if (!DROP.length) above(horseAt, lateral(AT - 30, 0, {}), MAN);
        // the Russian line, facing the French; in the night it turns and marches away east
        LINE.forEach((q, k) => {
          const go = T_GO + 0.06 * k;
          along([[0, q], [go, q], [go + 16, OFF[k]]], tm, w);                // (a hundred km in sixteen seconds: a march, as the French walk)
          if (gone(k, w, tm, go, [go, q], [go + 16, OFF[k]])) { russians.hide(k); return; }
          walk(russians, k, w, s, t + k * 0.3, { yaw: w.go ? undefined : tm < T_GO ? WEST : EAST, turn: 1 });
        });
        above(campAt, LINE[36], 1.5 * MAN);
        above(bodyAt, army.placeOf(GUARD, army.headNow(), {}), 1.6 * MAN);
        this.focus.copy(TOWN);
        tell(this, t, local, [[0, horseAt, 's'], [T_RUSS, campAt, 'n'], [T_COUNT, bodyAt, 's']]);
      } }));
  }

  // ---- III. Smolensk. The eye looks north over the walled city, the Dnieper beyond it. The body comes up from the left
  // and halts on the road short of the city's west gate; the Russians hold the wall. Thirty of the French go out to the
  // right, up to the wall by the gate, and fire on it; ten of them fall, and ten of the Russians on the wall. The city
  // burns. The Russians come down off the wall and go along the lane inside it to the gate, then along the main street,
  // which runs on to the bridge, cross the river and march away east;
  // the French go back into the body, and it marches in at the gate and over the bridge.
  {
    const g = S.group(), AT = kmOf('Smolensk'), X = crossKm(DNIEPER, AT + 34), CITY = P(32.02, 54.695), R = 18, GATE = 0.2;
    const T_UP = 0.4, T_FIGHT = 7.5, T_BURN = 10.5, T_LEAVE = 14.5, T_IN = 21.5, NR = 30;
    ribbon(g, DNIEPER, WATER, { near: [P(32.22, 54.76), 21] });               // (past the city and away east: not beside the road the body comes by)
    const dz = DNIEPER.map(([lo, la_]) => P(lo, la_)), riverZ = x => { for (let i = 0; i < dz.length - 1; i++) if (x >= dz[i].x && x <= dz[i + 1].x) return lerp(dz[i].z, dz[i + 1].z, (x - dz[i].x) / (dz[i + 1].x - dz[i].x)); return dz[0].z; };
    const south = (q, more) => q.z > riverZ(q.x) + (WATER + more) * U;                   // (south of the river, by `more` km from the water)
    const ring = th => near(CITY, R * Math.cos(th), -R * Math.sin(th)), inner = th => near(CITY, (R - 1.8) * Math.cos(th), -(R - 1.8) * Math.sin(th));
    let gateKm = AT, gate = 0;
    for (let k = AT; k < X; k += 0.25) { const q = roadAt(k); if (Math.hypot(q.x - CITY.x, q.z - CITY.z) < R * U) { gateKm = k; gate = Math.atan2(-(q.z - CITY.z), q.x - CITY.x); break; } }
    const n = narrows({ from: gateKm });
    const lay = bridges(g, n, X, 'trestle', 3);
    // the wall: an arc about the city south of the river, with a gate where the road comes in
    const segs = [], SEG = 34;
    for (let j = 0; j < SEG; j++) {
      const a = gate + GATE + (TAU - 2 * GATE) * j / SEG, b = gate + GATE + (TAU - 2 * GATE) * (j + 1) / SEG;
      if (south(ring(a), 1.2) && south(ring(b), 1.2)) segs.push([a, b]);
    }
    // and along the river bank, between the ends of the arc, the north wall, with a gate where the road goes out to
    // the bridge: the walls are pieces from q0 to q1
    const pieces = segs.map(([a, b]) => [ring(a), ring(b)]), nArc = pieces.length;
    {
      const bank = x => riverZ(x) + (WATER + 1.8) * U, at = x => new V(x, gy(x, bank(x)), bank(x));
      const byRoad = q => { for (let k = gateKm - 4; k < X; k += 0.5) { const r = roadAt(k); if (Math.hypot(r.x - q.x, r.z - q.z) < 2.6 * U) return true; } return false; };
      let wx = CITY.x;
      for (let x = CITY.x - R * U; x < CITY.x; x += 0.2 * U) if (Math.hypot(x - CITY.x, bank(x) - CITY.z) <= R * U) { wx = x; break; }
      const E = ring(segs.at(-1)[1]), np = Math.max(1, Math.round((E.x - wx) / U / 2.8));
      for (let j = 0; j < np; j++) {
        const q0 = at(lerp(wx, E.x, j / np)), q1 = at(lerp(wx, E.x, (j + 1) / np));
        if (!byRoad(q0.clone().lerp(q1, 0.5))) pieces.push([q0, q1]);
      }
      const e = at(E.x);
      if (Math.hypot(e.x - E.x, e.z - E.z) > 0.6 * U) pieces.push([e, E]);
    }
    const MINSTER = near(CITY, 3, -1);
    const wallC = crowd(g, S.fig('kremlin_wall'), pieces.length), towers = crowd(g, S.fig('kremlin_tower'), pieces.length + 1), minster = crowd(g, S.fig('cathedral'));
    // the Russians on the wall on one side of the gate, where the wall stands; the first ten to fall spread along it.
    // Inside the wall runs a lane, kept clear of houses: when the city burns the rest go along it to the gate, and
    // down the street to the bridge, never through a house
    const POSTS = [];
    for (let j = 0; POSTS.length < NR && j < 200; j++) {
      const a = gate + GATE + 0.08 + 0.055 * j;
      if (segs.some(([s0, s1]) => { const x = ((a - s0) % TAU + TAU) % TAU; return x <= ((s1 - s0) % TAU + TAU) % TAU; })) POSTS.push(a);
    }
    const RFALL = new Set([0, 1, 2, 3, 5, 6, 7, 9, 10, 12].filter(j => j < POSTS.length));
    const LANE_R = R - 2.6, lane = th => near(CITY, LANE_R * Math.cos(th), -LANE_R * Math.sin(th));
    const homes = town(g, { at: CITY, r: R - 4, pitch: 2.4, yaw: 0.2, seed: 5, trees: 0.06,
      kinds: [['izba', 0.4, 5], ['town_house', 0.44, 3], ['church', 0.5, 0.7]], clear: [...street(n), [MINSTER, 4.2]],
      keep: q => Math.hypot(q.x - CITY.x, q.z - CITY.z) < (R - 6) * U && south(q, 3.4) });
    const russians = crowd(g, S.fig('russian'), NR, { tints: GREENS }), smokeC = crowd(g, K.puff([0.86, 0.85, 0.82], 2), 7 * 16, { cast: false });
    const flames = crowd(g, K.flame(), 12, { cast: false }), burnC = crowd(g, K.puff([0.40, 0.38, 0.36], 3), 120, { cast: false });
    const BURN = homes.lots.filter((h, k) => k % 5 === 2).slice(0, 12);
    const LANE = n.lanes[1], B0 = lateral(X - 8, LANE, {}), B1 = lateral(X + 8, LANE, {}), IN = lateral(gateKm + 3, LANE, {});
    // each one's way out: down off the wall to the lane, along it to the gate (those nearest it first), and out
    const AG = gate + GATE + 0.03;
    const WAY = POSTS.map((a, k) => {
      if (RFALL.has(k)) return null;
      const t0 = T_LEAVE + 0.12 * k, out = near(B1, 50 + 2 * (k % 6), -10 - 2.5 * Math.floor(k / 6)), steps = Math.max(1, Math.ceil((a - AG) / 0.1));
      const way = [[0, inner(a)], [t0, inner(a)]];
      let tk = t0 + 0.5;
      way.push([tk, lane(a)]);
      for (let j = 1; j <= steps; j++) { tk += (a - AG) / steps * LANE_R / 7; way.push([tk, lane(lerp(a, AG, j / steps))]); }     // (7 km a second: a brisk walk, as the army's)
      way.push([tk + 1.2, IN], [tk + 3.6, B0], [tk + 6, B1], [tk + 13, out]);
      return way;
    });
    // the French who go up to the wall: thirty from the front of the foot, on the right of the body (the city's side);
    // the ten who fall here are the first of them that Minard's count loses
    const cands = standing(AT, isFoot).filter(k => army.blockOf(k, AT).side > 0 && !M[k].guard);
    const FALL = [...cands].sort((a, b) => M[b].rank - M[a].rank).slice(0, 10);
    const FRONT = [...FALL, ...cands.filter(k => !FALL.includes(k)).sort((a, b) => army.blockOf(a, AT).D - army.blockOf(b, AT).D).slice(0, 20)];
    const toWall = gate + 0.45, SPOT0 = near(CITY, (R + 7) * Math.cos(toWall), -(R + 7) * Math.sin(toWall)), facingWall = facing(SPOT0, CITY);
    const SPOT = ranks(SPOT0, facingWall, FRONT.length, 3, 1.65, 1.65), place_ = spread(FRONT, FALL);
    const T_FALL = new Map(FALL.map((k, j) => [k, T_FIGHT + 0.8 + 0.55 * j]));
    FALL.forEach(k => { const q = SPOT[place_.get(k)]; army.fellAt.set(k, { x: q.x, z: q.z, yaw: facingWall + (rnd(k, 3) - 0.5) * 0.8 }); M[k].dies = AT + 0.5; });
    const w = {}, wallAt = new V(), fightAt = new V(), leaveAt = new V(), gone = goneAway();
    const sc = add(withArmy({ key: keyOf('Smolensk'), centre: CITY, radius: 0.06, group: g, rest: 12, focus: new V(),
      update({ t, local, p, time, fx }) {
        const s = MAN * p, tt = hurried(t, AT);
        pushFrom(AT, (X + 14 - AT) * ss(tt, T_IN, T_IN + 8), local);
        lay(p);
        homes(p);
        minster.put(0, MINSTER.x, MINSTER.y, MINSTER.z, WEST, 0.75 * F * p);
        pieces.forEach(([q0, q1], j) => { const mx = (q0.x + q1.x) / 2, mz = (q0.z + q1.z) / 2; wallC.put(j, mx, gy(mx, mz), mz, facing(q0, q1), Math.hypot(q1.x - q0.x, q1.z - q0.z) * p * 1.02); });
        pieces.forEach(([q0], j) => { if (j % 2 === 0) towers.put(j, q0.x, q0.y, q0.z, 0, 0.5 * F * p); else towers.hide(j); });
        { const q = pieces[nArc - 1]?.[1]; if (q) towers.put(pieces.length, q.x, q.y, q.z, 0, 0.5 * F * p); }
        above(wallAt, ring(gate - GATE - 0.4), 1.6 * MAN);
        // the Russians fire from the wall; ten fall; when the city burns the rest leave by the bridge and go east
        POSTS.forEach((a, k) => {
          const q = inner(a), yaw = facing(CITY, q);
          if (RFALL.has(k)) {
            const tf = T_FIGHT + 1.2 + 0.5 * k;
            if (tt > tf) { down(russians, k, q, yaw, MAN, ss(tt, tf, tf + 0.9), false); return; }
            walk(russians, k, { x: q.x, z: q.z, yaw, go: false }, s, t + k, { arms: [0, AIM * ss(tt, T_FIGHT - 1.5, T_FIGHT - 0.8)] });
            return;
          }
          along(WAY[k], tt, w);
          if (gone(k, w, tt, WAY[k][1][0], WAY[k].at(-2), WAY[k].at(-1))) { russians.hide(k); return; }
          const onDeck = Math.hypot(w.x - (B0.x + B1.x) / 2, w.z - (B0.z + B1.z) / 2) < 7.0 * U;
          const aim = !w.go && tt < T_LEAVE ? ss(tt, T_FIGHT - 1.5, T_FIGHT - 0.8) : 0;
          walk(russians, k, w, s, t + k, { yaw: w.go ? undefined : tt < T_LEAVE ? yaw : undefined, turn: 1, arms: [0, AIM * aim], y: onDeck ? n.decks[0].deck : undefined });
          if (k % 4 === 1 && !w.go && tt < T_LEAVE) shoot(smokeC, 7 * ((k - 1) / 4), w, yaw, [T_FIGHT + 0.3 * k / 4, T_FIGHT + 2.6 + 0.3 * k / 4], tt, p);
        });
        above(leaveAt, B0, 1.5 * MAN);
        // the French go out to the right of the body and up to the wall, and fire on it; ten fall; the rest go back
        FRONT.forEach((k, j) => {
          const spot = SPOT[place_.get(k)], from = army.placeOf(k, AT, {}), out = aside(k, AT, 1), tf = T_FALL.get(k);
          along([[0, from], [T_UP + 0.04 * j, from], [T_UP + 1.6 + 0.04 * j, out], [T_FIGHT - 0.5 + 0.04 * j, spot]], tt, w);
          if (!tf && tt > T_IN - 4) rejoin(k, spot, T_IN - 4 + 0.05 * j, T_IN + 0.5 + 0.05 * j, tt, w);
          if (!army.eased(k, AT, w)) return;
          if (tf && tt > tf) { const at = army.fellAt.get(k); army.act(k, { x: at.x, z: at.z, yaw: at.yaw }, t, { down: ss(tt, tf, tf + 0.9) }); return; }
          const aim = !w.go && tt < T_IN - 4 ? ss(tt, T_FIGHT + 0.2, T_FIGHT + 0.8) : 0;
          army.act(k, w, t, { yaw: w.go ? undefined : tt < T_IN - 4 ? facingWall : undefined, turn: 1, arms: [0, AIM * aim] });
          if (j % 4 === 0 && aim > 0.9) shoot(smokeC, 56 + 7 * (j / 4), w, facingWall, [T_FIGHT + 1 + 0.3 * j / 4, T_FIGHT + 3.6 + 0.3 * j / 4, T_FIGHT + 6 + 0.3 * j / 4], tt, p);
        });
        above(fightAt, SPOT[Math.floor(SPOT.length / 2)], 1.6 * MAN);
        burning(flames, burnC, BURN, tt, T_BURN, 0.6, time, { rise: 32 });
        this.focus.copy(CITY);
        tell(this, t, local, [[0, wallAt, 'n'], [T_FIGHT, fightAt, 'nw'], [T_LEAVE, leaveAt, 'ne']]);
      } }));
    POSTS.forEach((a, k) => { if (RFALL.has(k)) grave(sc, 'russian', inner(a), facing(CITY, inner(a))); });
  }

  // ---- IV. Borodino. The eye looks north over the field: the road runs across the picture, the French come in along it
  // from the left, the Russians wait on the right, at the great battery north of the road, the flèches south of it, and
  // in reserve behind. The French line goes out south of the road and fires on the flèches; north of it their horsemen
  // ride at the great battery and take it. The Guard stays in the body, unused, as Napoleon kept it. A hundred and
  // twenty Russians are on the field and forty-five of them fall; twenty-seven French. The Russians who are left march
  // away east, out of the picture; the French go on.
  {
    const g = S.group(), AT = kmOf('Borodino'), { on, RIGHT, LEFT } = sight('Borodino');
    const T_UP = 0.3, T_FIGHT = 6, T_CHARGE = 10.5, T_TAKEN = 14, T_GONE = 17, PUSH = 30;
    const BATTERY = on(26, 11), FLECHES = on(24, -14);
    const works = crowd(g, S.fig('redoubt'), 2), guns = crowd(g, S.fig('gun'), 7);
    const smokeC = crowd(g, K.puff([0.86, 0.85, 0.82], 2), 7 * 26, { cast: false }), dirt = crowd(g, K.puff([0.58, 0.54, 0.46], 2), 5 * 30, { cast: false });
    const GUNS = [...ranks(step(BATTERY, LEFT, 2.5), LEFT, 4, 1, 3.2, 0), ...ranks(step(FLECHES, LEFT, 2), LEFT, 3, 1, 3.4, 0)];
    // the Russians: forty at the battery, forty at the flèches, forty in reserve behind the road
    const NR = 120, RUSS = [...ranks(step(BATTERY, RIGHT, 4), LEFT, 40, 4, 1.6, 1.6), ...ranks(step(FLECHES, RIGHT, 4), LEFT, 40, 4, 1.6, 1.6), ...ranks(on(40, 0), LEFT, 40, 5, 1.6, 1.6)];
    const russians = crowd(g, S.fig('russian'), NR, { tints: GREENS });
    // forty-five fall: at the flèches under the line's fire, at the battery when the horse takes it, in the reserve
    // under the guns
    const RFALL = new Map();
    for (let j = 0; j < 18; j++) RFALL.set(40 + Math.round(j * 39 / 17), T_FIGHT + 1.2 + 0.4 * j);
    for (let j = 0; j < 20; j++) RFALL.set(Math.round(j * 39 / 19), T_TAKEN - 1.6 + 0.18 * j);
    for (let j = 0; j < 7; j++) RFALL.set(80 + Math.round(j * 39 / 6), T_FIGHT + 3 + 1.3 * j);
    // they march away east, out of the picture (and are not drawn once out of it), on a way that stops short of Moscow,
    // whose houses the next stop shows
    const MOSCOW = P(37.58, 55.745), OFF = RUSS.map((q, k) => {
      let d = 90 + 2 * (k % 5), o = step(q, RIGHT, d);
      while (d > 30 && Math.hypot(o.x - MOSCOW.x, o.z - MOSCOW.z) < 44 * U) o = step(q, RIGHT, d -= 2);
      return o;
    });
    // the French: the line goes out to a line south of the road; the horse rides at the battery; those who fall here are
    // among them
    const alive = standing(AT - 0.5), FALL = fallingIn(AT - 3, AT + 5);
    const lineAll = alive.filter(k => { const m = M[k]; return !m.guard && !m.ney && (!m.mounted || m.horseDies <= AT - 0.5); });
    const horse = alive.filter(k => M[k].mounted && M[k].horseDies > AT - 0.5);
    const LINE = ranks(on(2, -18), RIGHT, lineAll.length, 12, 1.6, 1.5), at = spread(lineAll, FALL.filter(k => lineAll.includes(k)));
    const T_FALL = new Map(), YAW = RIGHT;
    FALL.forEach((k, j) => {
      T_FALL.set(k, (horse.includes(k) ? T_TAKEN - 1.2 : T_FIGHT + 1.5) + 0.25 * j);
      if (lineAll.includes(k)) { const q = LINE[at.get(k)]; army.fellAt.set(k, { x: q.x, z: q.z, yaw: YAW + (rnd(k, 5) - 0.5) * 0.9 }); }
      M[k].dies = AT + 0.5;
    });
    // the horse: from its place at the front of the body, out to the north, and at the battery at a gallop; the horses
    // that die here fall in the charge (their riders walk back)
    const HFALL = horse.filter(k => M[k].horseDies < AT + 5);
    const RIDE = horse.map((k, j) => { const row = j % 3, col = Math.floor(j / 3); return [on(-8 + 2.8 * col, 22 + 4 * row), on(6 + 2.8 * col, 20 + 4 * row), step(BATTERY, LEFT, 3 + 4.2 * row - 1.5 * col)]; });
    HFALL.forEach(k => { M[k].horseDies = AT + 0.5; const r = RIDE[horse.indexOf(k)][2]; army.fellAt.set(-1 - k, { x: r.x, z: r.z, yaw: RIGHT }); });
    horse.filter(k => FALL.includes(k)).forEach(k => { const r = RIDE[horse.indexOf(k)][2]; army.fellAt.set(k, { x: r.x, z: r.z, yaw: RIGHT + 0.4 }); });
    const w = {}, gunsAt = new V(), chargeAt = new V(), endAt = new V(), gone = goneAway();
    const sc = add(withArmy({ key: keyOf('Borodino'), centre: on(4, 0), radius: 0.07, group: g, rest: 12, focus: new V(),
      update({ t, local, p, time, fx }) {
        const s = MAN * p, tt = hurried(t, AT);
        pushFrom(AT, PUSH * ss(tt, T_GONE + 4, T_GONE + 12), local);
        works.put(0, BATTERY.x, BATTERY.y, BATTERY.z, LEFT, 15 * U * p); works.put(1, FLECHES.x, FLECHES.y, FLECHES.z, LEFT, 13 * U * p);
        GUNS.forEach((q, k) => {
          const silent = k < 4 ? T_TAKEN - 0.5 : T_GONE;
          stand(guns, k, q, LEFT, 0.8 * F * p);
          shoot(smokeC, 7 * k, q, LEFT, [T_FIGHT - 1 + 0.6 * k, T_FIGHT + 2.2 + 0.6 * k, T_FIGHT + 5 + 0.6 * k, T_CHARGE + 0.5 + 0.4 * k].filter(x => x < silent), tt, p, true);
        });
        above(gunsAt, BATTERY, 1.6 * MAN);
        // the Russians: they stand and fire; those who fall, fall; the rest march away east
        RUSS.forEach((q, k) => {
          const tf = RFALL.get(k);
          if (tf !== undefined && tt > tf) { down(russians, k, q, LEFT, MAN, ss(tt, tf, tf + 0.9), false); return; }
          const go = T_GONE + 0.04 * k;
          along([[0, q], [go, q], [go + 12, OFF[k]]], tt, w);
          if (gone(k, w, tt, go, [go, q], [go + 12, OFF[k]])) { russians.hide(k); return; }
          const aim = !w.go && tt < T_GONE && k < 80 ? bump(tt, T_FIGHT - 0.5, T_GONE) : 0;
          walk(russians, k, w, s, t + k * 0.3, { yaw: w.go ? undefined : LEFT, turn: 1, arms: [0, AIM * Math.min(1, aim * 3)] });
          if (k % 10 === 3 && k < 80 && aim > 0.3) shoot(smokeC, 49 + 7 * Math.floor(k / 10), w, LEFT, [T_FIGHT + 1.4 + 0.1 * k, T_FIGHT + 4.2 + 0.1 * k], tt, p);
        });
        // the line goes out, fires, and those who fall here fall; it holds the field after, and goes back to the body
        lineAll.forEach((k, j) => {
          const spot = LINE[at.get(k)], tf = T_FALL.get(k);
          if (!acts(k, AT, [[T_UP + 0.01 * j, army.placeOf(k, AT, {})], [T_UP + 1.6 + 0.01 * j, aside(k, AT, 1)], [T_FIGHT - 0.2 + 0.01 * j, spot]], tt, w)) return;
          if (tf !== undefined && tt > tf) { army.act(k, { x: spot.x, z: spot.z, yaw: army.fellAt.get(k)?.yaw ?? YAW }, t, { down: ss(tt, tf, tf + 0.9) }); return; }
          if (tt > T_GONE + 1) rejoin(k, spot, T_GONE + 1 + 0.01 * j, T_GONE + 6 + 0.01 * j, tt, w);
          const aim = !w.go && tt > T_FIGHT && tt < T_GONE + 1 ? ss(tt, T_FIGHT + 0.2, T_FIGHT + 0.9) : 0;
          army.act(k, w, t, { yaw: w.go ? undefined : tt < T_GONE + 1 ? YAW : undefined, turn: 1, arms: [0, AIM * aim] });
          if (j % 12 === 0 && aim > 0.9) shoot(smokeC, 133 + 7 * Math.min(6, j / 12), w, YAW, [T_FIGHT + 1 + 0.03 * j, T_FIGHT + 3.4 + 0.03 * j, T_FIGHT + 6.2 + 0.03 * j], tt, p);
        });
        // the horse rides at the battery and takes it; some horses fall there, and some men with them
        horse.forEach((k, j) => {
          const r = RIDE[j], tf = T_FALL.get(k), hf = HFALL.includes(k), tDown = T_CHARGE + 3.2 + 0.1 * (j % 7);
          if (!acts(k, AT, [[T_UP + 0.5, army.placeOf(k, AT, {})], [T_CHARGE - 2, r[0]], [T_CHARGE + 0.1 * (j % 7), r[0]], [T_CHARGE + 1.6 + 0.1 * (j % 7), r[1]], [tDown, r[2]]], tt, w)) return;
          if (tf !== undefined && tt > tDown) { army.act(k, { x: r[2].x, z: r[2].z, yaw: RIGHT + 0.4 }, t, { down: ss(tt, tDown, tDown + 0.9), rides: true }); return; }
          if (hf && tt > tDown) {
            army.horseDown(k, r[2], RIGHT, ss(tt, tDown, tDown + 0.9));
            const foot = step(r[2], LEFT + Math.PI / 2, 1.4);           // (the rider, on his feet beside it, walks back after the battle)
            if (tt > T_GONE + 1) rejoin(k, foot, T_GONE + 1, T_GONE + 5, tt, w); else { w.x = foot.x; w.z = foot.z; w.go = false; w.yaw = LEFT; }
            army.act(k, w, t, { rides: false, turn: 1 });
            return;
          }
          if (tt > T_GONE + 1) rejoin(k, r[2], T_GONE + 1 + 0.05 * j, T_GONE + 6.5 + 0.05 * j, tt, w);
          army.act(k, w, t, { yaw: w.go ? undefined : RIGHT, turn: 1 });
          dust(dirt, 5 * j, 5, w, time, 1.8 * U * p);
          if (j === 1) above(chargeAt, w, 1.6 * MAN);
        });
        above(endAt, on(10, 6), 1.6 * MAN);
        this.focus.copy(on(10, 0));
        tell(this, t, local, [[0, gunsAt, 'n'], [T_CHARGE, chargeAt, 'n'], [T_GONE, endAt, 'n']]);
      } }));
    for (const [k] of RFALL) grave(sc, 'russian', RUSS[k], LEFT);
  }

  // ---- V. Moscow. The eye looks north over the city: houses on every side, the Moskva winding through it, the Kremlin
  // on its hill beyond the river. The body comes in from the left by the Smolensk road and halts in the west of the city;
  // there is no one in the streets. Napoleon rides on over the river to the Kremlin, and waits there. Fires break out
  // all over the city and it burns. Then he rides back, and the body turns and marches out south-west, the way it will go.
  {
    const g = S.group(), AT = kmOf('Moscow'), KREM = P(37.617, 55.752), CITYC = P(37.58, 55.745);
    const T_RIDE = 3, T_FIRE = 6, T_WAIT = 11, T_OUT = 17, PUSH = 40;
    ribbon(g, MOSKVA, WATER * 0.4, { near: [CITYC, 26] });
    // the Kremlin: three walls about its cathedrals, the base along the river, its gate at the west corner
    const KS = 6.5, TRI = [near(KREM, -KS / 2, 1.6), near(KREM, KS / 2, 1.6), near(KREM, 0, 1.6 - KS * 0.87)];
    const GATE = near(TRI[0], -2.2, 0.6);
    // the way Napoleon rides from the body to the Kremlin, and the bridge where it crosses the Moskva
    const TIP = roadAt(AT), river = courseOf(MOSKVA);
    let BR = null;
    for (let i = 0; i < river.length - 1; i++) { const f = crossing(TIP, GATE, river[i], river[i + 1]); if (f !== null) BR = TIP.clone().lerp(GATE, f); }
    BR ||= TIP.clone().lerp(GATE, 0.5);
    const byaw = facing(TIP, GATE), BR0 = step(BR, byaw, -4.5), BR1 = step(BR, byaw, 4.5);
    const deck = Math.max(gy(BR0.x, BR0.z), gy(BR1.x, BR1.z)) + (0.364 - 0.2) * BAY * U;
    const bridge = crowd(g, S.fig('trestle'), 2);
    const bodyHalf = army.halfAt(AT) + 2.5;
    // (Napoleon's way out of the body to the bridge: from his place, out by its side, to the front)
    const NAP0 = army.placeOf(army.NAPK, AT, {}), NAP1 = aside(army.NAPK, AT, -1, 4), NAP2 = near(TIP, 4, -1);
    const homes = town(g, { at: CITYC, r: 30, pitch: 3.7, yaw: 0.15, seed: 9, trees: 0.1,
      kinds: [['izba', 0.46, 4], ['town_house', 0.52, 2.6], ['church', 0.6, 0.8]],
      clear: [...bodyClear(AT - 80, AT + 1, bodyHalf), ...bodyClear(AT, AT + 60, bodyHalf), [TIP, bodyHalf + 2], ...riverSide(MOSKVA, WATER * 0.4 + 1.3),
        [KREM, KS * 0.75], [NAP0, 2.8, NAP1], [NAP1, 2.8, NAP2], [NAP2, 2.8, BR0], [TIP, 2.6, BR0], [BR1, 2.6, GATE]] });
    const wallC = crowd(g, S.fig('kremlin_wall'), 9), towers = crowd(g, S.fig('kremlin_tower'), 6), domes = crowd(g, S.fig('cathedral'), 3), bell = crowd(g, S.fig('bell_tower'));
    const sides = TRI.map((q, k) => [q, TRI[(k + 1) % 3]]);
    const flames = crowd(g, K.flame(), 20, { cast: false }), burnC = crowd(g, K.puff([0.38, 0.36, 0.34], 3), 200, { cast: false });
    const BURN = homes.lots.filter((h, k) => k % 9 === 3).slice(0, 20);
    const w = {}, inAt = new V(), fireAt = new V(), napAt = new V(), NK = army.NAPK;
    add(withArmy({ key: keyOf('Moscow'), centre: CITYC, radius: 0.07, group: g, rest: 11, focus: new V(),
      update({ t, local, p, time }) {
        const tt = hurried(t, AT);
        pushFrom(AT, PUSH * ss(tt, T_OUT + 3, T_OUT + 12), local);
        homes(p);
        [-0.25, 0.25].forEach((f, j) => { const q = step(BR, byaw, f * 2 * BAY); bridge.put(j, q.x, deck - (0.364 - 0.2) * BAY * U - 0.2 * BAY * U, q.z, byaw, BAY * U * p); });
        sides.forEach(([a, b], k) => {
          for (let j = 0; j < 3; j++) {
            const q0 = a.clone().lerp(b, j / 3), q1 = a.clone().lerp(b, (j + 1) / 3), m = q0.clone().lerp(q1, 0.5);
            wallC.put(3 * k + j, m.x, gy(m.x, m.z), m.z, facing(q0, q1), Math.hypot(q1.x - q0.x, q1.z - q0.z) * p);
          }
          towers.put(2 * k, a.x, a.y, a.z, 0, 1.0 * F * p);
          const mid = a.clone().lerp(b, 0.5);
          towers.put(2 * k + 1, mid.x, gy(mid.x, mid.z), mid.z, facing(a, b), 0.9 * F * p);
        });
        [near(KREM, -1.2, -0.2), near(KREM, 1.0, 0.3), near(KREM, 0, -1.4)].forEach((q, k) => domes.put(k, q.x, q.y, q.z, WEST, 0.9 * F * p));
        const bq = near(KREM, 1.6, -1.2); bell.put(0, bq.x, bq.y, bq.z, 0, 0.85 * F * p);
        above(inAt, army.headAt({}), 1.6 * MAN);
        burning(flames, burnC, BURN, tt, T_FIRE, 0.28, time, { dying: [T_OUT + 4, T_OUT + 12], rise: 36 });
        above(fireAt, BURN[3] || CITYC, 2.2 * F);
        // Napoleon rides from his place, out by the side of the body, over the bridge to the Kremlin's gate, and waits;
        // he rides back to his place when the body turns to go
        const home = army.placeOf(NK, AT, {}), side = aside(NK, AT, -1, 4), front = near(TIP, 4, -1);
        const ride = [[T_RIDE, home], [T_RIDE + 0.8, side], [T_RIDE + 2.8, front], [T_RIDE + 3.8, BR0], [T_RIDE + 5.0, BR1], [T_RIDE + 6.2, GATE]];
        const back = ride.slice(1, -1).reverse().map(([tm, q], j) => [T_OUT + 1.1 * (j + 1), q]);
        along([[0, home], ...ride, [T_OUT, GATE], ...back], tt, w);
        if (tt > back.at(-1)[0]) rejoin(NK, side, back.at(-1)[0], back.at(-1)[0] + 1.6, tt, w);
        if (army.eased(NK, AT, w)) {
          const onDeck = Math.hypot(w.x - BR.x, w.z - BR.z) < 4.6 * U;
          army.act(NK, w, t, { yaw: !w.go && tt > T_RIDE + 6.4 && tt < T_OUT ? SOUTH : undefined, turn: 1, y: onDeck ? deck : undefined });
          above(napAt, w, 1.5 * NAP);
        } else above(napAt, GATE, 1.5 * NAP);
        this.focus.copy(CITYC);
        tell(this, t, local, [[0, inAt, 'n'], [T_FIRE, fireAt, 'n'], [T_WAIT, napAt, 'ne']]);
      } }));
  }

  // ---- VI. Maloyaroslavets. The eye looks west over the little town at the bend of the road. The body comes down from
  // the right over the Luzha and halts at the town. Twenty-four Russians come up from the south, on the left; twenty-four
  // of the French go out of the body to meet them, and the two lines fight across the south of the town, forward and
  // back, and the town burns. Six of each fall. The Russians fall back south, out of the picture; the body turns and
  // marches back north, to the right.
  {
    const g = S.group(), AT = kmOf('Maloyaroslavets'), X = crossKm(LUZHA, AT - 10);
    let TIPKM = AT; { let best = -Infinity; for (let k = AT - 8; k < AT + 8; k += 0.25) { const q = roadAt(k); if (q.z > best) { best = q.z; TIPKM = k; } } }
    const TIP = roadAt(TIPKM), TOWN = near(TIP, 1, 23);
    const T_COME = 3, T_FIGHT = 7, T_BACK = 17, PUSH = 32, NR = 24;
    const n = narrows({ to: TIPKM + 34 });
    ribbon(g, LUZHA, WATER * 0.55, { near: [roadAt(X), 45] });
    const lay = bridges(g, n, X, 'trestle', 2);
    const LINE_AT = near(TIP, 0, 12);                  // where the two lines meet: between the head of the body and the town
    // the lines meet on the town's market square, open to the north (the road, and the body on it); houses stand round
    // it on the other three sides, and along the main street that leaves it to the south. The Russians come up that
    // street in a column three abreast, spread out over the square into their eight files, and go back down it the
    // same way. No house stands on the square or in the street
    const across = j => -9 + 2.6 * (j % 8), depth = j => Math.floor(j / 8) * 2.4;
    const HQ = near(LINE_AT, -1.5, 3), HEAD0 = near(LINE_AT, -2, 34), HEAD2 = near(LINE_AT, -2.5, 60);    // the column's head: on the square, at the town's edge, gone
    const inColumn = (j, head) => near(head, (j % 3 - 1) * 1.4, Math.floor(j / 3) * 2.2);              // (the street runs north and south)
    const open = q => { const a = (q.x - LINE_AT.x) / U, f = (q.z - LINE_AT.z) / U; return f < -2 || (Math.abs(a) < 12.5 && f < 17) || (a > -6.5 && a < 3.5); };
    const homes = town(g, { at: near(LINE_AT, 0, 14), r: 22, pitch: 3.1, yaw: 0.3, seed: 13, trees: 0.12, keep: q => !open(q),
      kinds: [['izba', 0.42, 6], ['town_house', 0.46, 1], ['church', 0.55, 0.7]], clear: [...street(n, 2.6), ...riverSide(LUZHA, WATER * 0.55 + 1.3)] });
    const russians = crowd(g, S.fig('russian'), NR, { tints: GREENS }), smokeC = crowd(g, K.puff([0.86, 0.85, 0.82], 2), 7 * 8, { cast: false });
    const flames = crowd(g, K.flame(), 6, { cast: false }), burnC = crowd(g, K.puff([0.40, 0.38, 0.36], 3), 60, { cast: false });
    const BURN = homes.lots.filter((h, k) => k % 3 === 1).slice(0, 6);
    // the front where they meet swings to and fro across the square: how far south of LINE_AT it is at each moment
    const SWAY = [[T_FIGHT, 0], [T_FIGHT + 2.2, 3], [T_FIGHT + 4.4, -2], [T_FIGHT + 6.6, 2.5], [T_FIGHT + 8.8, 0.5]];
    const frontAt = t => { let k = 0; while (k < SWAY.length - 2 && t >= SWAY[k + 1][0]) k++; const [t0, a] = SWAY[k], [t1, b] = SWAY[k + 1]; return lerp(a, b, ss(t, t0, t1)); };
    // the French who go out: the front of the foot, on the left of the body (the south side, where the town is); the
    // six who fall are the first of them that Minard's count loses
    const cands = standing(AT, isFoot).filter(k => !M[k].guard && army.blockOf(k, AT).side < 0);
    const FALL = [...cands].sort((a, b) => M[b].rank - M[a].rank).slice(0, 6);
    const FRONT = [...FALL, ...cands.filter(k => !FALL.includes(k)).sort((a, b) => army.blockOf(a, AT).D - army.blockOf(b, AT).D).slice(0, 18)];
    const order = spread(FRONT, FALL), T_DOWN = new Map(FALL.map((k, j) => [k, T_FIGHT + 2.5 + 1.1 * j]));
    FALL.forEach(k => { M[k].dies = AT + 0.5; });
    const RFALL = new Map([[2, 9.6], [5, 10.4], [9, 12.1], [13, 13.0], [17, 14.2], [21, 15.0]]);
    const french = (j, x) => near(LINE_AT, across(j), x - 0.4 - depth(j)), russian = (j, x) => near(LINE_AT, across(j), x + 3.4 + depth(j));
    FALL.forEach(k => { const j = order.get(k), q = french(j, frontAt(T_DOWN.get(k))); army.fellAt.set(k, { x: q.x, z: q.z, yaw: SOUTH + (rnd(k, 3) - 0.5) }); });
    const w = {}, townAt = new V(), fightAt = new V(), backAt = new V(), gone = goneAway();
    const sc = add(withArmy({ key: keyOf('Maloyaroslavets'), centre: TOWN, radius: 0.06, group: g, rest: 12, focus: new V(),
      update({ t, local, p, time, fx }) {
        const s = MAN * p, tt = hurried(t, AT), x = frontAt(tt), fighting = tt > T_FIGHT && tt < SWAY.at(-1)[0];
        pushFrom(AT, PUSH * ss(tt, T_BACK + 3, T_BACK + 12), local);
        lay(p);
        homes(p);
        above(townAt, TOWN, 1.6 * F);
        // the Russians march up from the south and fight across the square; six fall; the rest fall back south
        for (let j = 0; j < NR; j++) {
          const mine = russian(j, x), from = inColumn(j, HEAD0);
          const tf = RFALL.get(j);
          if (tf !== undefined && tt > tf) { down(russians, j, russian(j, frontAt(tf)), NORTH, MAN, ss(tt, tf, tf + 0.9), false); continue; }
          along([[0, from], [0.2, from], [4.2, inColumn(j, HQ)], [T_FIGHT, mine]], tt, w);
          if (tt >= T_FIGHT && tt < T_BACK) { w.x = mine.x; w.z = mine.z; w.go = fighting; w.yaw = NORTH; }
          if (tt >= T_BACK) along([[T_BACK, mine], [T_BACK + 2.6, inColumn(j, HQ)], [T_BACK + 6.6, from], [T_BACK + 10, inColumn(j, HEAD2)]], tt, w);
          if (gone(j, w, tt, T_BACK, [T_BACK + 6.6, from], [T_BACK + 10, inColumn(j, HEAD2)])) { russians.hide(j); continue; }
          if (fighting && depth(j) === 0) fight(russians, j, w, NORTH, s, beat(tt, 1.4, 0.3 * j + 0.5), beat(tt, 1.4, 0.3 * j), 1, { thrust: true });
          else walk(russians, j, w, s, t + j, { yaw: w.go ? undefined : NORTH, turn: 1, arms: [0, tt > SWAY.at(-1)[0] && tt < T_BACK ? AIM : 0] });
          if (j % 3 === 0 && tt > SWAY.at(-1)[0] && tt < T_BACK) shoot(smokeC, 7 * (j / 3), w, NORTH, [SWAY.at(-1)[0] + 1 + 0.1 * j, SWAY.at(-1)[0] + 3.5 + 0.1 * j], tt, p);
        }
        // the French go out of the body to the left, and into the square to meet them; and back into the body to turn
        FRONT.forEach((k, i) => {
          const j = order.get(k), mine = french(j, x), from = army.placeOf(k, AT, {}), tf = T_DOWN.get(k);
          along([[0, from], [T_FIGHT - 6.2 + 0.04 * i, from], [T_FIGHT - 4.6 + 0.04 * i, aside(k, AT, -1)], [T_FIGHT, mine]], tt, w);
          if (tt >= T_FIGHT && tt < T_BACK) { w.x = mine.x; w.z = mine.z; w.go = fighting; w.yaw = SOUTH; }
          if (tt >= T_BACK) rejoin(k, mine, T_BACK + 0.05 * i, T_BACK + 5.5 + 0.05 * i, tt, w);
          if (!army.eased(k, AT, w)) return;
          if (tf !== undefined && tt > tf) { const q = army.fellAt.get(k); army.act(k, { x: q.x, z: q.z, yaw: q.yaw }, t, { down: ss(tt, tf, tf + 0.9) }); return; }
          if (fighting && depth(j) === 0) army.act(k, { x: w.x, z: w.z, yaw: SOUTH }, t, { fight: [beat(tt, 1.4, 0.3 * j), beat(tt, 1.4, 0.3 * j + 0.5)] });
          else army.act(k, w, t, { yaw: w.go ? undefined : tt < T_BACK ? SOUTH : undefined, turn: 1, arms: [0, tt < T_BACK && tt > SWAY.at(-1)[0] ? AIM : 0] });
          if (j === 3) above(fightAt, mine, 1.6 * MAN);
        });
        burning(flames, burnC, BURN, tt, T_FIGHT + 2, 1.2, time, { rise: 28 });
        above(backAt, army.headAt({}), 1.6 * MAN);
        this.focus.copy(TOWN);
        tell(this, t, local, [[0, townAt, 'n'], [T_COME + 1, fightAt, 'n'], [T_BACK, backAt, 'n']]);
      } }));
    for (const [j, tf] of RFALL) grave(sc, 'russian', russian(j, frontAt(tf)), NORTH);
  }

  // ---- VII. Vyazma. The eye looks north; there is snow on the ground. The column comes from the right, over the bridge
  // and on to the left through the town. Cossacks ride in at its far side, twice, and are driven off by its fire; two
  // of them fall, and seven of the French. Horses die in the snow, and their riders walk on.
  {
    const g = S.group(), AT = kmOf('Vyazma'), X = (crossKm(VYAZMA, AT + 1.5, 3) + crossKm(VYAZMA, AT + 3.5, 1.5)) / 2, TOWN = P(34.28, 55.205);
    const T_RAID = [1.5, 6.5], T_SNOW = 9.5, T_ON = 11.5, T_COUNT = 15, PUSH = 18, NC = 15, RAIDKM = AT - 22;
    const n = narrows({ to: kmNear(TOWN, AT, AT + 40) + 12 });
    ribbon(g, VYAZMA, WATER * 0.55, { near: [TOWN, 45], ...OPEN });
    const lay = bridges(g, n, X, 'trestle', 2);
    overTown(n, TOWN, 13, AT - 60, AT + 60);
    const homes = town(g, { at: TOWN, r: 13, pitch: 3.1, yaw: 0.2, seed: 31, trees: 0.12,
      kinds: [['izba', 0.42, 5], ['town_house', 0.46, 1.5], ['church', 0.54, 0.9]], clear: [...street(n), ...riverSide(VYAZMA, WATER * 0.55 + 1.3)] });
    const cossacks = crowd(g, S.fig('cossack'), NC), dirt = crowd(g, K.puff([0.90, 0.90, 0.92], 2), 5 * NC, { cast: false }), smokeC = crowd(g, K.puff([0.86, 0.85, 0.82], 2), 7 * 6, { cast: false });
    // the seven who fall here, where they stand in the column; the six on its far side nearest the raids turn and fire
    const FALL = fallingIn(AT - 8, AT + 8).slice(0, 7);
    const T_FALL = new Map(FALL.map((k, j) => [k, T_RAID[j % 2] + 1.6 + 0.6 * j]));
    FALL.forEach(k => { M[k].dies = AT + 0.5; });
    const RAIDAT = lateral(RAIDKM, 0, {});
    let REAR = null;
    const prep = () => {                              // (where they stand is known once every scene is made: on the first frame)
      if (REAR) return;
      FALL.forEach(k => { const q = army.placeOf(k, AT, {}); army.fellAt.set(k, { x: q.x, z: q.z, yaw: q.yaw + (rnd(k, 7) - 0.5) * 2 }); });
      REAR = standing(AT).filter(k => !FALL.includes(k) && army.blockOf(k, AT).side > 0).map(k => [k, army.placeOf(k, AT, {})])
        .sort((a, b) => Math.hypot(a[1].x - RAIDAT.x, a[1].z - RAIDAT.z) - Math.hypot(b[1].x - RAIDAT.x, b[1].z - RAIDAT.z)).slice(0, 6).map(e => e[0]);
    };
    const far = army.halfAt(AT) + 4;
    const RAID = j => [lateral(RAIDKM - 6 + 1.6 * j, 42 + 2 * (j % 3), {}), lateral(RAIDKM - 6 + 1.6 * j, far + 1.2 * (j % 3), {}), lateral(RAIDKM + 40 + 1.6 * j, 60 + 2 * (j % 3), {})];   // (driven off, they ride away north-west, out at the side of the picture)
    const CFALL = new Map([[3, 1], [10, 0]]);
    const H = M.map((m, k) => k).filter(k => M[k].mounted && M[k].horseDies < M[k].dies && M[k].horseDies >= AT && M[k].horseDies < AT + PUSH)[0];
    const w = {}, raidAt = new V(), snowAt = new V(), headAt = new V(), toward = j => facing(RAID(j)[0], RAID(j)[1]), gone = goneAway();
    const sc = add(withArmy({ key: keyOf('Vyazma'), centre: TOWN, radius: 0.06, group: g, rest: 13, focus: new V(),
      update({ t, local, p, time, fx }) {
        const s = MAN * p, tt = hurried(t, AT);
        prep();
        pushFrom(AT, PUSH * ss(tt, T_ON, T_ON + 6), local);
        lay(p);
        homes(p);
        // the Cossacks ride in at the column, twice, and are driven off; two fall
        for (let j = 0; j < NC; j++) {
          const raid = T_RAID[j % 2], r = RAID(j), hit = raid + 1.8 + 0.1 * j, cf = CFALL.get(j);
          if (cf !== undefined && tt > hit) { down(cossacks, j, r[1], toward(j), MAN, ss(tt, hit, hit + 0.9), true); for (let d = 0; d < 5; d++) dirt.hide(5 * j + d); continue; }
          along([[0, r[0]], [raid - 0.6 + 0.1 * j, r[0]], [hit, r[1]], [hit + 0.8, r[1]], [raid + 9 + 0.1 * j, r[2]]], tt, w);     // (at a gallop, but no faster than a horse goes)
          if (gone(j, w, tt, hit + 0.8, [hit + 0.8, r[1]], [raid + 9 + 0.1 * j, r[2]])) { cossacks.hide(j); for (let d = 0; d < 5; d++) dirt.hide(5 * j + d); if (j === 0) above(raidAt, r[1], 1.6 * MAN); continue; }
          walk(cossacks, j, w, s, t + j, { yaw: w.go ? undefined : toward(j), turn: 1 });
          dust(dirt, 5 * j, 5, w, time, 1.8 * U * p);
          if (j === 0) above(raidAt, r[1], 1.6 * MAN);
        }
        // the men on that side turn and fire
        REAR.forEach((k, j) => {
          const home = army.placeOf(k, army.headNow(), {});
          if (!army.eased(k, AT, home)) return;
          const aim = Math.max(...T_RAID.map(r => bump(tt, r + 0.8, r + 3.6))), out = facing(home, RAIDAT) + Math.PI / 2;
          const yaw = turnTo(home.yaw, home.yaw - Math.PI / 2, Math.min(1, aim * 3));
          home.go = false;
          army.act(k, home, t, { yaw, arms: [0, AIM * Math.min(1, aim * 3)] });
          if (aim > 0.5) shoot(smokeC, 7 * j, home, home.yaw - Math.PI / 2, T_RAID.map(r => r + 1.6 + 0.3 * j), tt, p);
          void out;
        });
        FALL.forEach(k => {
          const q = army.fellAt.get(k), tf = T_FALL.get(k);
          if (!army.eased(k, AT, { x: q.x, z: q.z, yaw: q.yaw })) return;
          if (tt > tf) army.act(k, { x: q.x, z: q.z, yaw: q.yaw }, t, { down: ss(tt, tf, tf + 0.9) });
          else army.act(k, { x: q.x, z: q.z, yaw: army.placeOf(k, AT, {}).yaw, go: false }, t, {});
        });
        if (H !== undefined) above(snowAt, army.placeOf(H, Math.min(army.headNow(), M[H].horseDies), {}), 1.6 * MAN); else above(snowAt, lateral(AT - 10, 0, {}), 1.6 * MAN);
        above(headAt, army.headAt({}), 1.6 * MAN);
        this.focus.copy(TOWN);
        tell(this, t, local, [[0, raidAt, 'n'], [T_SNOW, snowAt, 'n'], [T_COUNT, headAt, 'n']]);
      } }));
    for (const [j] of CFALL) grave(sc, 'cossack', RAID(j)[1], toward(j), true);
  }

  // ---- VIII. The Berezina. The eye looks north over the river. The body comes in from the right and halts on the east
  // bank by the village of Studienka; the second corps comes in to it out of the north, and they become one. Two bridges
  // of trestles stand in the river, built in the night. Far downstream, near the eye on the right, the burnt bridge of
  // Borisov; on the far bank, near the eye on the left, a Russian army comes up from the south-west and fires on the
  // crossing with its guns. (Both stand farther off than they did, so that at this scale they are seen apart.) The body
  // crosses the bridges under fire, from right to left. Those still on the east bank when the bridges are set on fire
  // are left there, and die there.
  {
    const g = S.group(), AT = kmOf('The Berezina'), X = crossKm(BEREZINA, AT + 8), { RIGHT } = sight('The Berezina');
    const T_CROSS = 2.5, T_FIRE = 15, T_SINK = 19, PUSH = 54, NR = 24;
    const LEFTB = M.map((m, k) => k).filter(k => M[k].left);
    const n = narrows({ lanes: [-3.2, 3.2], abreast: 2, last: m => m.left });
    ribbon(g, BEREZINA, WATER, { near: [roadAt(X), 58], ...OPEN, floes: 0.6 });     // (the ice had broken up, and went down the river in plates)
    const lay = bridges(g, n, X, 'trestle', 3);
    n.hold = n.from - 3;
    LEFTB.forEach(k => { M[k].dies = AT + PUSH + 0.5; });
    const broken = crowd(g, S.fig('trestle'), 3, { tints: CHAR });
    const guns = crowd(g, S.fig('gun'), 3), russians = crowd(g, S.fig('russian'), NR, { tints: GREENS }), smokeC = crowd(g, K.puff([0.86, 0.85, 0.82], 2), 7 * 7, { cast: false });
    const flames = crowd(g, K.flame(), 6, { cast: false }), burnC = crowd(g, K.puff([0.38, 0.36, 0.34], 3), 60, { cast: false });
    const village = town(g, { at: P(28.405, 54.392), r: 6.5, pitch: 3.2, yaw: 0.4, seed: 41, trees: 0.25,
      kinds: [['izba', 0.42, 1]], clear: [...bodyClear(AT - 60, X + 30, laneHalf(n) + 6), ...riverSide(BEREZINA, WATER + 1.5)] });
    // Borisov's bridge, downstream: three bays, burnt, one fallen in
    const BRIDGE = P(28.69, 54.134), BY = facing(P(28.643, 54.158), P(28.737, 54.110)) + Math.PI / 2;
    const BAYS = [-1, 0, 1].map(j => step(BRIDGE, BY, j * BAY));
    // the Russians on the far bank, come up from the south-west, facing the crossing
    const RUSAT = P(27.97, 54.17), FACE = facing(RUSAT, roadAt(X + 6)), T_UPR = 3.2;
    const GUNS = ranks(step(RUSAT, FACE, 4), FACE, 3, 1, 4, 0), RUSS = ranks(RUSAT, FACE, NR, 3, 1.65, 1.65);
    const FROM = q => step(q, FACE + Math.PI, 14);
    const w = {}, riverAt = new V(), crossAt_ = new V(), fireAt = new V(), sinkAt = new V();
    add(withArmy({ key: keyOf('The Berezina'), centre: roadAt(X), radius: 0.06, group: g, rest: 15, focus: new V(),
      update({ t, local, p, time, fx }) {
        const s = MAN * p, tt = hurried(t, AT);
        pushFrom(AT, PUSH * ss(tt, T_CROSS, T_FIRE - 1), local);
        const burn = ss(tt, T_FIRE, T_FIRE + 2);
        lay(p, { burn, sinkBy: ss(tt, T_SINK, T_SINK + 3) });
        village(p);
        BAYS.forEach((q, j) => broken.put(j, q.x, gy(q.x, q.z) - (j === 1 ? 0.14 : 0.03) * BAY * U, q.z, BY, BAY * U * p, 0, j === 1 ? 0.3 : 0));
        above(riverAt, BAYS[1], 0.8 * F);
        // the Russian guns and men on the far bank fire on the crossing
        GUNS.forEach((q, k) => {
          along([[0, FROM(q)], [T_UPR, q]], tt, w);
          stand(guns, k, w, FACE, 0.8 * F * p);
          shoot(smokeC, 7 * k, q, FACE, [T_CROSS + 1.5 + 1.1 * k, T_CROSS + 4.5 + 1.1 * k, T_CROSS + 7.5 + k, T_FIRE + 1 + k], tt, p, true);
        });
        RUSS.forEach((q, k) => {
          const aim = ss(tt, T_UPR + 0.3, T_UPR + 1.2);
          along([[0, FROM(q)], [T_UPR, q]], tt, w);
          walk(russians, k, w, s, t + k, { yaw: w.go ? undefined : FACE, arms: [0, AIM * aim] });
          if (k % 6 === 0 && aim > 0.9) shoot(smokeC, 21 + 7 * (k / 6), q, FACE, [T_CROSS + 2.5 + 0.4 * k, T_CROSS + 6 + 0.4 * k, T_CROSS + 10 + 0.4 * k], tt, p);
        });
        // those left behind, held on the bank: when the bridges are down, they sink down there
        LEFTB.forEach((k, j) => {
          if (army.headNow() < AT - 0.5 || M[k].dies <= army.headNow() - 30) return;
          const f = ss(tt, T_SINK + 1 + 0.15 * j, T_SINK + 2 + 0.15 * j);
          if (f <= 0) return;
          army.lend(k);
          const q = army.placeOf(k, Math.min(army.headNow(), M[k].dies - 0.01), {}), yaw = q.yaw + (rnd(k, 9) - 0.5) * 2;
          army.fellAt.set(k, { x: q.x, z: q.z, yaw });
          army.act(k, { x: q.x, z: q.z, yaw }, t, { down: f });
          if (j === 0) above(sinkAt, q, 1.6 * MAN);
        });
        // the bridges burn
        lay.bays.forEach((b, j) => {
          if (j % 3 !== 1) return;
          const i = Math.floor(j / 3), on1 = burn * (1 - ss(tt, T_SINK + 2, T_SINK + 4));
          if (i >= 6) return;
          if (on1 > 0) fire(flames, i, b.x, n.decks[0].deck, b.z, 0.5 * F * on1 * p, time); else flames.hide(i);
          plume(burnC, 10 * i, 10, b.x, n.decks[0].deck + 0.2 * F, b.z, time, { on: on1, rise: 26 * U, size: 1.6 * U, seed: i * 0.37 });
        });
        above(crossAt_, lateral(X, 0, {}), 1.6 * MAN);
        above(fireAt, lateral(n.from - 8, 0, {}), 1.6 * MAN);
        this.focus.copy(roadAt(X));
        tell(this, t, local, [[0, riverAt, 'ne'], [T_CROSS, crossAt_, 'n'], [T_FIRE, fireAt, 'n']]);
        void RIGHT;
      } }));
  }

  // ---- IX. Smorgon. The eye looks north over the snow. The body is small now. A sleigh waits on the road beyond the
  // town; Napoleon rides out by the side of the body to it, gets down, goes in, and it drives away west, to the left, his
  // grey led after it. Two men of the garrison of Vilna come along the road to meet the body, and fall in. In the night
  // it halts by its fires, and three of its men freeze there.
  {
    const g = S.group(), AT = kmOf('Smorgon'), TOWN = P(26.397, 54.479), TK = kmNear(TOWN, AT - 10, AT + 20);
    const T_DOWN = 5, T_IN = 7.5, T_GO = 8.5, T_COLD = 10, T_NIGHT = 13, PUSH = 16;
    const n = overTown(narrows({ from: TK - 9, to: TK + 9, lanes: [-1.4, 1.4], abreast: 1 }), TOWN, 12, AT - 40, AT + 40);
    const homes = town(g, { at: TOWN, r: 12, pitch: 3.1, yaw: 0.1, seed: 51, trees: 0.15,
      kinds: [['izba', 0.42, 6], ['church', 0.54, 0.7]], clear: street(n) });
    const sleigh = crowd(g, S.fig('sleigh')), grey = crowd(g, S.fig('grey_horse')), nap = crowd(g, S.fig('napoleon'));
    const logsC = crowd(g, K.logs(), 3), flames = crowd(g, K.flame(), 3, { cast: false }), puffs = crowd(g, K.puff([0.56, 0.54, 0.52], 1), 30, { cast: false });
    const NK = army.NAPK;
    const SLEIGH = lateral(TK + 14, 0, {}), DISMOUNT = lateral(TK + 11, -3.0, {}), DOOR = lateral(TK + 13.4, -1.6, {}), SLEIGH_OFF = lateral(TK + 140, 0, {});
    army.napoleonLeaves(AT + 0.5);
    // the fires, beside the body; the three who freeze by them are the first that Minard's count loses after the stop
    const FALL = fallingIn(AT + 1, AT + 200).slice(0, 3);
    FALL.forEach(k => { M[k].dies = AT + 0.5; });
    let FIRES = null, home = null, side = null, front = null;
    const w = {}, napW = {}, napAt = new V(), coldAt = new V(), fireAt = new V(), gone = goneAway();
    add(withArmy({ key: keyOf('Smorgon'), centre: TOWN, radius: 0.06, group: g, rest: 14, focus: new V(),
      update({ t, local, p, time }) {
        const tt = hurried(t, AT);
        if (!FIRES) {                                 // (where the body stands is known once every scene is made: on the first frame)
          home = army.placeOf(NK, AT, {}); side = aside(NK, AT, -1, 3); front = lateral(AT + 2, -(army.halfAt(AT) + 3), {});
          FIRES = FALL.map((k, j) => aside(k, AT, j % 2 ? 1 : -1, 2.5));
          FALL.forEach((k, j) => { const q = near(FIRES[j], 1.4, 1.0); army.fellAt.set(k, { x: q.x, z: q.z, yaw: facing(q, FIRES[j]) + Math.PI }); });
        }
        pushFrom(AT, PUSH * ss(tt, T_NIGHT + 6, T_NIGHT + 12), local);
        homes(p);
        // the sleigh waits, and when he is in it drives away west along the road, the grey led after it
        along([[0, SLEIGH], [T_GO, SLEIGH], [T_GO + 9, SLEIGH_OFF]], tt, w);
        if (gone(0, w, tt, T_GO, [T_GO, SLEIGH], [T_GO + 9, SLEIGH_OFF])) sleigh.hide(0); else walk(sleigh, 0, w, NAP * p, t);     // (at his own size, as his grey is: not a house's)
        above(napAt, w, 1.2 * NAP);
        // Napoleon rides out by the side of the body to it, gets down from his grey, and goes in
        const lentNap = acts(NK, AT, [[1, home], [1.8, side], [3.6, front], [T_DOWN - 0.4, DISMOUNT], [T_DOWN, DISMOUNT]], tt, napW);
        if (tt < T_DOWN) { if (lentNap) army.act(NK, napW, t); grey.hide(0); nap.hide(0); above(napAt, lentNap ? napW : home, 1.6 * NAP); }
        else {
          if (lentNap) M[NK].c.hide(M[NK].i);
          along([[T_DOWN, DISMOUNT], [T_GO + 0.6, DISMOUNT], [T_GO + 1.2, lateral(TK + 15, 0, {})], [T_GO + 10, lateral(TK + 138, 0, {})]], tt, w);
          if (gone(1, w, tt, T_GO + 0.6, [T_GO + 1.2, lateral(TK + 15, 0, {})], [T_GO + 10, lateral(TK + 138, 0, {})])) grey.hide(0); else walk(grey, 0, w, NAP * p, t, { yaw: w.go ? undefined : napW.yaw ?? DISMOUNT.yaw });
          const foot = step(DISMOUNT, (napW.yaw ?? DISMOUNT.yaw) - Math.PI / 2, 1.6), off = ss(tt, T_DOWN, T_DOWN + 0.6);
          along([[T_DOWN, foot], [T_DOWN + 0.6, foot], [T_IN, DOOR]], tt, w);
          if (tt < T_IN) { walk(nap, 0, w, NAP * p, t, { lift: 0.42 * (1 - off) }); above(napAt, w, 1.4 * NAP); } else nap.hide(0);
        }
        // the fires of the night; three go out to them, and freeze there
        FIRES.forEach((q, k) => { const on1 = ss(tt, T_NIGHT - 1, T_NIGHT); campfire(logsC, flames, k, q, F * p, time, on1); plume(puffs, 10 * k, 10, q.x, q.y + 0.2 * F, q.z, time, { rise: 18 * U, size: 1.0 * U, seed: k * 0.3, on: on1 }); });
        FALL.forEach((k, j) => {
          const q = army.fellAt.get(k), tf = T_NIGHT + 2 + 1.1 * j, from = army.placeOf(k, AT, {});
          along([[0, from], [T_NIGHT - 1.5, from], [T_NIGHT, q]], tt, w);
          if (!army.eased(k, AT, w)) return;
          if (tt > tf) army.act(k, { x: q.x, z: q.z, yaw: q.yaw }, t, { down: ss(tt, tf, tf + 1.2) });
          else army.act(k, w, t, { yaw: w.go ? undefined : facing(q, FIRES[j]), turn: 1 });
        });
        above(coldAt, army.headAt({}), 1.6 * MAN);
        above(fireAt, FIRES[0], 1.2 * F);
        this.focus.copy(TOWN);
        tell(this, t, local, [[0, napAt, 'n'], [T_COLD, coldAt, 'n'], [T_NIGHT, fireAt, 'n']]);
      } }));
  }

  // ---- X. Kovno. The eye looks west over the frozen Niemen, the old town between it and the Neris. What is left of the
  // main army comes in from the right, and the third corps comes down to it out of the north and falls in; they go
  // through the town to the ice and cross it, Ney last; Cossacks come after them to the bank. On the far side Ney turns,
  // brings up his musket and fires, and they turn back, and stop a way off to watch. He stays there, at the end of the
  // road, while the chart is shown.
  {
    const g = S.group(), AT = kmOf('Kovno'), X = crossKm(NIEMEN, AT + 6, 12), TOWN = P(23.975, 54.905);
    const T_CROSS = 3.5, T_TURN = 12, T_FIRE = 14.5;
    let ADV = null;
    const n = overTown(narrows({ from: AT + 3, to: END_ROAD + 10, lanes: [-1.3, 1.3], abreast: 1 }), TOWN, 15, AT - 60, END_ROAD);
    ribbon(g, NIEMEN, WATER * 0.65, { near: [roadAt(X), 40], ...ICE });
    ribbon(g, NERIS, WATER * 0.35, { near: [TOWN, 26], ...ICE });
    // the old town is on the near bank, between the Niemen and the Neris; on the far bank, where the road ends and what
    // is left of the army stands, there are no houses
    const nearBank = sideOf(NIEMEN, roadAt(X - 8));
    // nor where the third corps comes in out of the north, waits, and comes down to the road to fall in
    const thirdWay = [];
    M.forEach((m, k) => { if (m.group === 'third' && m.joins !== undefined) for (let h = AT - 60; h <= m.joins + 2; h += 1) thirdWay.push([army.placeOf(k, h, {}), 1.7]); });
    const homes = town(g, { at: TOWN, r: 15, pitch: 2.7, yaw: 0.35, seed: 17, trees: 0.1, keep: q => sideOf(NIEMEN, q) === nearBank,
      kinds: [['izba', 0.42, 4], ['town_house', 0.46, 1.6], ['church', 0.55, 0.7]], clear: [...street(n), ...riverSide(NIEMEN, WATER * 0.65 + 1.2), ...riverSide(NERIS, WATER * 0.35 + 1), ...thirdWay] });
    const cossacks = crowd(g, S.fig('cossack'), 3), dirt = crowd(g, K.puff([0.90, 0.90, 0.92], 2), 15, { cast: false }), smokeC = crowd(g, K.puff([0.86, 0.85, 0.82], 2), 7, { cast: false });
    const BANK = lateral(X - 6, 0, {}), ney = M.findIndex(m => m.ney), THIRD = M.findIndex(m => m.group === 'third' && m.joins !== undefined);
    // (they ride back only some way, and stand: ridden on past the eye they would take the lens's focus with them)
    const CHASE = [-1, 0, 1].map(j => ({ from: lateral(AT - 70, 3.5 * j, {}), to: lateral(X - 7 - 1.2 * Math.abs(j), 3.8 * j, {}), back: lateral(X - 34 - 1.2 * Math.abs(j), 3.6 * j, {}) }));
    const END = lateral(END_ROAD, 0, {});
    const w = {}, iceAt = new V(), northAt = new V(), neyAt = new V();
    add(withArmy({ key: keyOf('Kovno'), centre: TOWN, radius: 0.06, group: g, rest: 15, focus: new V(), span: [-0.56, 1.56],
      update({ t, local, p, time, fx }) {
        ADV ??= X + 10 + (n.q.get(ney)?.D ?? 0) - AT;     // (on till Ney, the last in the lane, is over)
        const s = MAN * p, tt = hurried(t, AT), adv = ADV * ss(tt, T_CROSS, T_CROSS + 7.5);
        pushFrom(AT, adv, Math.min(0, local));
        homes(p);
        above(iceAt, lateral(X, 0, {}), 0.8 * MAN);
        if (THIRD >= 0) above(northAt, army.placeOf(THIRD, army.headNow(), {}), 1.6 * MAN); else above(northAt, TOWN, MAN);
        // the Cossacks ride up the road after them, to the bank, and turn back when Ney fires; a way off they stop, and
        // turn round to watch him
        CHASE.forEach((ch, k) => {
          const halt = T_FIRE + 4.4 + 0.3 * k;
          along([[0, ch.from], [T_CROSS + 1 + 0.3 * k, ch.from], [T_TURN + 1 + 0.3 * k, ch.to], [T_FIRE + 1.2 + 0.3 * k, ch.to], [halt, ch.back]], tt, w);
          const yaw = w.go ? undefined : tt < halt ? facing(ch.to, END) : turnTo(w.yaw, facing(ch.back, END), ss(tt, halt, halt + 0.8));
          walk(cossacks, k, w, s, t + k, { yaw, turn: 1 });
          dust(dirt, 5 * k, 5, w, time, 1.6 * U * p);
        });
        // Ney, the last of them: on the far side he turns, aims and fires
        if (tt > T_CROSS + 7.5) {
          const at = army.placeOf(ney, army.headNow(), {});
          if (army.eased(ney, AT, at)) {
            const back = facing(at, BANK), turn = ss(tt, T_TURN, T_TURN + 0.8), aim = ss(tt, T_TURN + 1, T_TURN + 1.9) * (1 - ss(tt, T_FIRE + 3.5, T_FIRE + 4.5));
            at.go = false;
            army.act(ney, at, t, { yaw: turnTo(at.yaw, back, turn), arms: [0, AIM * aim], size: NEY * p });
            shoot(smokeC, 0, at, back, [T_FIRE], tt, p);
          }
        }
        above(neyAt, army.placeOf(ney, army.headNow(), {}), 1.6 * NEY);
        this.focus.copy(TOWN);
        tell(this, t, local, [[0, iceAt, 'n'], [T_TURN, neyAt, 'n'], [T_FIRE + 3, neyAt, 'n']]);
        void northAt;
      } }));
  }

  // ---- the afterword, Minard's chart: the page's heading stands in the open ground south of the bands, east of the
  // Dnieper, and keeps off his title, which the chart writes above them (chart.py, TITLE_AT)
  {
    const keep = [], head = P(32.3, 54.0);
    for (let lo = 28.0; lo <= 32.8; lo += 0.4) for (let la_ = 55.95; la_ <= 56.66; la_ += 0.175) { const q = P(lo, la_); keep.push(q.x, gy(q.x, q.z), q.z); }
    add({ key: last + 1, centre: P(30.4, 56.3), radius: 0, group: S.group(), keep: new Float32Array(keep), head: new V(head.x, gy(head.x, head.z), head.z), update() {} });
  }

  // ---- the army on the road: added last, so that the scenes of the stops have borrowed whom they need before it walks the
  // rest; and the Russians who have fallen
  army.ready();
  buryReady();
  clearTheDead();
  add({ key: 0, centre: new V(), radius: 0.04, group: army.g, span: [-0.56, last + 1.56], dim: 0,
    update({ t, p, dt, time }) { army.march(t, dt, p, time); buryDraw(p); sound.frame(); } });
  if (new URLSearchParams(location.search).has('debug')) window.__army = { army, NARROWS, M, P, sight, cleared: [clearTheDead.gone, clearTheDead.of] };

  const lineup = new URLSearchParams(location.search).get('lineup');
  if (lineup !== null) {
    // the sculpted pieces, stood in a row at the first stop to judge their shapes: ?lineup all small, ?lineup=2 the third six large
    const names = ['fusilier', 'grenadier', 'ney', 'napoleon', 'russian', 'napoleon_horse', 'cuirassier', 'lancer', 'hussar', 'cuirassier_foot', 'lancer_foot', 'hussar_foot',
      'cossack', 'horse', 'grey_horse', 'gun', 'sleigh', 'izba', 'church', 'cathedral', 'bell_tower', 'kremlin_wall', 'kremlin_tower', 'town_house', 'redoubt',
      'pontoon', 'trestle', 'tent', 'fir', 'birch'];
    const page = lineup === '' ? null : +lineup, shown = page === null ? names : names.slice(page * 6, page * 6 + 6);
    const g = S.group(), { on, TOWARD } = sight('The Niemen'), size = (page === null ? 6 : 13) * U, gap = page === null ? 9 : 18, row = page === null ? 8 : 6;
    const crowds = shown.map(n => crowd(g, S.fig(n)));
    add({ key: 1, centre: on(0, 0), radius: 0.09, group: g, span: [-0.56, 0.56], update({ p }) {
      crowds.forEach((c2, i) => { const q = on(((i % row) - (row - 1) / 2) * gap, (1 - Math.floor(i / row)) * 14 * (page === null ? 1 : 0)); c2.put(0, q.x, q.y, q.z, TOWARD + 0.6, size * p); });
    } });
  }
  return scenes;
}
