// The scenes of the march on Moscow: what is acted out on the map at each stop, and which line of the tale goes with it.
// What a scene is, and the shared ways of acting, are described in engine/stagecraft.js.
//
// The army is a column of figures, one for every 10,000 men of the main army as Minard counts them (the page has his
// numbers for every point of the road, S.chart.men): 34 at the Niemen. It walks in the band of his chart, as wide as
// the band lets it. Whenever his number falls below what a figure stands for, the last of them falls where he is and
// lies there; the men who last longest walk at the front: Ney, then the Guard, the line, and last the cavalry, whose
// horses died first. Three more, behind the column, are the corps that turned north; they come back at the Berezina.
// Where the road crosses a river that a scene shows, the files close up into lanes, one to a bridge, and cross them.
import { stagecraft } from '../engine/stagecraft.js';

export function makeScenes(S) {
  const { K, THREE, C, U, V, TAU, clamp01, lerp, sm, seg, ss, bump, gy, P, near, facing, turnTo, rnd, scenes, crowd, add, along, place, walk, stand, handOf,
    HAIL, LOW, wave, beat, fight, lyingAt, fallen, LAND, smoke, plume, fire, tell, above } = stagecraft(S);
  const F = 7.5 * U;                                  // how tall a figure stands on this map, as in the other stories
  const keyOf = S.keyOf, last = S.stops.length, kmOf = name => S.stops[keyOf(name) - 1].km;
  const ROAD = S.road, END_ROAD = ROAD.km.at(-1);
  const NONE = [];

  // cloth: the line's blue coats in thin washes (the allies of France wore white, green, light blue); the Russians' green
  const TINTS = [[1.0, 1.0, 1.0], [0.92, 0.96, 1.06], [1.06, 1.02, 0.96], [0.97, 0.97, 0.97], [1.08, 1.08, 1.06], [0.95, 1.0, 0.98]];
  const GREENS = [[1.0, 1.0, 1.0], [0.94, 0.98, 0.94], [1.04, 1.02, 0.98]];
  const CHAR = [[0.42, 0.38, 0.34]];                  // timber burnt black

  // ---- small helpers, as in the other stories
  const rank = (q, yaw, n, apart, stagger = 0) => Array.from({ length: n }, (_, k) => {
    const across = (k - (n - 1) / 2) * apart, back = (k % 2) * stagger, side = yaw + Math.PI / 2;
    return near(q, Math.cos(side) * across - Math.cos(yaw) * back, -Math.sin(side) * across + Math.sin(yaw) * back);
  });
  const step = (q, yaw, km) => near(q, Math.cos(yaw) * km, -Math.sin(yaw) * km);
  const roadAt = km => S.onRoad(Math.max(0, Math.min(END_ROAD, km)), new V());
  /** What the eye sees at a stop (as in the Cortés story): on(r, f) is the place r km to the right of the middle of the
      picture and f km further off; RIGHT, LEFT, AWAY, TOWARD are the ways to face to look so. */
  function sight(name) {
    const st = S.stops[keyOf(name) - 1], h = st.cam[0] * Math.PI / 180;
    const mid = new V(st.look[0], 0, -st.look[1]), fx = Math.sin(h), fz = -Math.cos(h), rx = -fz, rz = fx;
    const on = (r, f) => { const x = mid.x + (rx * r + fx * f) * U, z = mid.z + (rz * r + fz * f) * U; return new V(x, gy(x, z), z); };
    /** Where a place is in the picture: [r, f]. */
    const rf = q => { const dx = (q.x - mid.x) / U, dz = (q.z - mid.z) / U; return [dx * rx + dz * rz, dx * fx + dz * fz]; };
    const way = (x, z) => Math.atan2(-z, x);
    return { on, rf, RIGHT: way(rx, rz), LEFT: way(-rx, -rz), AWAY: way(fx, fz), TOWARD: way(-fx, -fz) };
  }

  /** A town, laid out once in blocks along its streets (as in the Cortés story): o.at its middle, o.r how far it reaches
      (km), o.pitch one block, o.yaw the way its streets run, o.kinds [[piece, size of a figure, how often]], o.clear
      [[place, km]] or [[place, km, to]]: where nothing may stand. Returns put(p). A house stands level, set into the
      ground a little more than halfway up; a lot too steep is a garden. */
  function town(g, o) {
    const { at, r, pitch, yaw = 0, square = 0, kinds, clear = [], keep = () => true, trees = 0.15, seed = 1, tree = 'birch' } = o;
    const lots = kinds.map(() => []), gardens = [], c = Math.cos(yaw), sn = Math.sin(yaw), n = Math.ceil(r / pitch) + 1;
    const all = kinds.reduce((a, k) => a + k[2], 0);
    let k = 0;
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      k++;
      const e = (i + (rnd(k, seed) - 0.5) * 0.25) * pitch, so = (j + (rnd(k, seed + 7) - 0.5) * 0.25) * pitch, d = Math.hypot(e, so);
      if (d > r * (0.8 + 0.4 * rnd(k, seed + 3)) || d < square / 2) continue;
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
      lots.forEach((list, m) => list.forEach((h, i) => crowds[m].put(i, h.x, h.y, h.z, h.yaw, h.size * p)));
      gardens.forEach((h, i) => grove.put(i, h.x, h.y, h.z, h.yaw, h.size * p));
    };
    put.lots = lots.flat();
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
  /** A wood: n trees of `kind` scattered over a disc of radius r (km) about q, clear of `clear` (as for a town). */
  function wood(g, q, r, n, o = {}) {
    const pts = [], { clear = [], seed = 3, kind = 'fir', size = 0.9 } = o;
    for (let k = 0; pts.length < n && k < n * 6; k++) {
      const a = rnd(k, seed) * TAU, d = r * Math.sqrt(rnd(k, seed + 1)), p = near(q, Math.cos(a) * d, Math.sin(a) * d);
      if (gy(p.x, p.z) < LAND || cleared(p, clear)) continue;
      pts.push({ x: p.x, y: p.y, z: p.z, yaw: rnd(k, seed + 2) * TAU, s: F * size * (0.8 + 0.4 * rnd(k, seed + 4)) });
    }
    const c = crowd(g, S.fig(kind), Math.max(1, pts.length), { scenery: true });
    return p => pts.forEach((t, i) => c.put(i, t.x, t.y, t.z, t.yaw, t.s * p));
  }

  /** Water laid on the sheet along a way (lon, lat), `half` km to either side: a river, or the ice on it. It multiplies
      the paper as ink does (the decal of the other stories, drawn as one ribbon), follows the ground, and thins out at
      either end into the river the map draws. */
  function ribbon(g, way, half, o = {}) {
    const pts = way.map(([lo, la]) => P(lo, la));
    const fine = [];
    for (let i = 0; i < pts.length - 1; i++) for (let f = 0; f < 1; f += 0.125) fine.push(pts[i].clone().lerp(pts[i + 1], f));
    fine.push(pts.at(-1));
    const n = fine.length, pos = new Float32Array(n * 3 * 3), uv = new Float32Array(n * 3 * 2), idx = [], END = 0.18;
    fine.forEach((q, i) => {
      const a = fine[Math.max(0, i - 1)], b = fine[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l;
      const e = i / (n - 1), u = e < 0.5 ? 0.5 * Math.min(1, e / END) : 1 - 0.5 * Math.min(1, (1 - e) / END);
      for (let s = 0; s < 3; s++) {
        const across = (s - 1) * half * U, x = q.x + nx * across, z = q.z + nz * across;
        pos.set([x, gy(x, z) + 0.00025, z], (i * 3 + s) * 3);
        uv.set([u, s / 2], (i * 3 + s) * 2);
      }
      if (i < n - 1) for (let s = 0; s < 2; s++) { const p0 = i * 3 + s; idx.push(p0, p0 + 1, p0 + 3, p0 + 1, p0 + 4, p0 + 3); }   // (wound to face up)
    });
    const m = S.decal({ colour: o.colour || [0.58, 0.70, 0.80], power: o.power ?? 0.95, inner: o.inner ?? 0.55, ripple: o.ripple ?? 0.25 });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    m.geometry = geo;
    g.add(m);
    return m;
  }
  // the courses of the rivers the scenes show (Natural Earth's, the bends eased), upstream to down or west to east
  const NIEMEN = [[23.58, 55.02], [23.60, 54.968], [23.631, 54.944], [23.667, 54.938], [23.72, 54.937], [23.80, 54.918], [23.86, 54.902], [23.91, 54.893],
    [23.955, 54.884], [24.00, 54.879], [24.04, 54.885], [24.09, 54.902], [24.13, 54.877], [24.19, 54.846], [24.20, 54.815], [24.14, 54.80], [24.12, 54.75], [24.095, 54.723]];
  const DNIEPER = [[31.43, 54.69], [31.511, 54.670], [31.60, 54.715], [31.68, 54.749], [31.80, 54.762], [31.90, 54.772], [31.99, 54.780], [32.05, 54.789], [32.12, 54.782],
    [32.18, 54.770], [32.25, 54.745], [32.30, 54.725], [32.33, 54.70], [32.386, 54.688], [32.445, 54.674]];
  const BEREZINA = [[28.181, 54.730], [28.205, 54.684], [28.234, 54.648], [28.265, 54.625], [28.288, 54.603], [28.334, 54.584], [28.348, 54.566], [28.394, 54.550],
    [28.42, 54.535], [28.394, 54.486], [28.365, 54.449], [28.328, 54.419], [28.320, 54.389], [28.323, 54.369], [28.333, 54.349],
    [28.368, 54.320], [28.374, 54.298], [28.389, 54.283], [28.414, 54.271], [28.471, 54.261], [28.517, 54.228], [28.559, 54.206], [28.643, 54.158], [28.737, 54.110], [28.794, 54.083], [28.853, 54.045]];

  /** Gun smoke (as in the Cortés story): a gun fired at the moments `when` from its muzzle at q, facing yaw. Returns how
      bright the flash is now. */
  function gunfire(c, first, n, q, yaw, t, when, size) {
    const last = when.reduce((m, w) => t >= w ? w : m, -1e9), f = (t - last) / 2.8;
    for (let k = 0; k < n; k++) {
      if (f < 0 || f >= 1) { c.hide(first + k); continue; }
      const out = size * (0.4 + 2.2 * Math.sqrt(f) * (0.6 + 0.4 * rnd(k, 5))), side = size * 0.6 * (rnd(k, 9) - 0.5) * f;
      c.put(first + k, q.x + Math.cos(yaw) * out + Math.sin(yaw) * side, q.y + size * (0.15 + 0.6 * f * rnd(k, 13)), q.z - Math.sin(yaw) * out + Math.cos(yaw) * side,
        k * 1.7, size * (0.35 + 0.9 * f) * Math.min(1, f * 12));
      c.thin(first + k, Math.pow(f, 1.3));
    }
    return last > -1e9 ? 1 - seg(t, last, last + 0.2) : 0;
  }
  const muzzleAt = new V();
  /** A gun (big) or a musket fired from where w stands, facing yaw, at the moments `shots`: seven puffs of `smoke` from first. */
  const shoot = (smokeC, first, w, yaw, shots, t, p, big) => gunfire(smokeC, first, 7, above(muzzleAt, step(w, yaw, (big ? 0.75 : 0.62) * F * p), (big ? 0.38 : 0.78) * F * p),
    yaw, t, shots, (big ? 2.4 : 1.6) * U * p);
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
  /** A fire on the ground: logs and a flame, and its smoke (o.smoke: a crowd of puffs, o.first, o.n). */
  function campfire(logsC, flames, i, q, size, time, on = 1) {
    logsC.put(i, q.x, q.y, q.z, i * 1.3, size * 0.5);
    if (on > 0) fire(flames, i, q.x, q.y, q.z, size * 0.55 * on, time); else flames.hide(i);
  }

  // ---- the men of the main army along the road, as Minard counts them (S.chart.men, at each point of the road)
  const MEN = S.chart.men, RK = ROAD.km;
  const menAt = km => {
    let lo = 0, hi = RK.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (RK[mid] <= km) lo = mid; else hi = mid; }
    return lerp(MEN[lo], MEN[hi], clamp01((km - RK[lo]) / (RK[hi] - RK[lo] || 1)));
  };
  /** Half the width of Minard's band at km (km of map): 0.16 km for every thousand men. */
  const bandHalf = km => menAt(km) / 1000 * 0.16 / 2;
  /** The first km of the road, from `from` on, where his number falls below `men`. */
  const fallsBelow = (men, from = 0) => { for (let i = 0; i < RK.length; i++) if (RK[i] >= from && MEN[i] < men) return RK[i]; return Infinity; };

  // ---- the rivers the column crosses at the figures' scale: a river WATER km either side of its course, a bridge BAY km
  // to a bay. Within CLOSE km of where the road crosses one, the files close up into lanes LANE km apart (one to a
  // bridge), each behind the one before it in its lane, and open out again on the far side.
  const WATER = 3.0, BAY = 4.5, LANE = 3.2, STAGGER = 1.7, CLOSE = [4, 34];
  const crossAt = (lon, lat, around) => {
    const q = P(lon, lat);
    let best = Infinity, km = around;
    for (let k = Math.max(0, around - 60); k <= Math.min(END_ROAD, around + 60); k += 0.25) { const p = roadAt(k), d = Math.hypot(p.x - q.x, p.z - q.z); if (d < best) { best = d; km = k; } }
    return km;
  };
  const CROSS = {
    niemen: { km: crossAt(23.955, 54.884, kmOf('The Niemen')), lanes: [-LANE, 0, LANE] },
    dnieper: { km: crossAt(32.05, 54.789, kmOf('Smolensk') + 15), lanes: [-LANE, 0, LANE], close: [4, 50] },    // (through the city)
    berezina: { km: crossAt(28.352, 54.334, kmOf('The Berezina')), lanes: [-LANE, LANE] },
    kovno: { km: crossAt(23.905, 54.894, kmOf('Kovno') + 4), lanes: [0] },
  };
  const CROSSINGS = Object.values(CROSS);
  const crossingNear = km => CROSSINGS.find(c => Math.abs(km - c.km) < (c.close || CLOSE)[1]);
  /** Which lane of n a file takes (col -3..3; Napoleon, riding beside the column, is -9), and how many are before it there. */
  const laneOf = (col, n) => {
    if (col < -5) return [0, n === 3 ? 0.8 : 1];
    if (n === 1) return [0, col === 0 ? 0 : 2 * Math.abs(col) - (col < 0 ? 1 : 0)];
    if (n === 2) return col < 0 ? [0, -col - 1] : [1, col];
    return col < -1 ? [0, -col - 2] : col > 1 ? [2, col - 2] : [1, col === 0 ? 0 : col < 0 ? 1 : 2];
  };

  // ---- the army on the road
  const army = (() => {
    const g = S.group();
    g.userData.company = true;                        // (for the page's tests)
    // who walks, in the order they last: the first is the last man of all
    const ROLES = [['ney', 1], ['grenadier', 5, TINTS], ['fusilier', 18, TINTS], ['cuirassier', 6], ['lancer', 4]];
    const crowds = {}, members = [];
    for (const [name, n, tints] of ROLES) {
      crowds[name] = crowd(g, S.fig(name), n, tints ? { tints } : {});
      for (let i = 0; i < n; i++) members.push({ c: crowds[name], i, name, mounted: name === 'cuirassier' || name === 'lancer' });
    }
    const MAIN = members.length;
    // the corps that went north: three more, who walk behind the column from the Niemen, turn away north soon after
    // it (SPLIT), and come back to it at the Berezina (JOIN), out of the north-east
    crowds.north = crowd(g, S.fig('fusilier'), 3, { tints: TINTS.slice(2) });
    for (let i = 0; i < 3; i++) members.push({ c: crowds.north, i, name: 'fusilier', north: true });
    crowds.napoleon = crowd(g, S.fig('napoleon_horse'), 1);
    const JOIN = kmOf('The Berezina'), SPLIT = CROSS.niemen.km + 7, AWAY = 1.6, BACK = 120;
    // when each falls: a man of the main army when Minard's number drops below what he stands for (10,000 each);
    // after the Berezina the main army and the corps of the north count as one. Ney never falls.
    const dies = members.map((m, k) => k === 0 ? Infinity : m.north ? Infinity : fallsBelow((k + 0.5) * 10000));
    const after = members.map((m, k) => k).filter(k => members[k].north || (k < MAIN && dies[k] > JOIN));
    after.forEach((k, r) => { if (k !== 0 && members[k].north) dies[k] = fallsBelow((r + 0.5) * 10000, CROSS.berezina.km + 6); });
    const ROW = 5.2, COLS = [3, 2, 4, 1, 5, 0, 6];
    /** Where member k walks in the column when the head is at `head`: its row, and its file across the band. The corps
        of the north walk as a sixth row till the Berezina, and among the rest after it. */
    const fileOf = (k, head) => {
      const m = members[k];
      if (m.north && head < JOIN) return { row: 5, col: [0, -1, 1][m.i] };
      const f = m.north ? after.indexOf(k) : k;
      return { row: Math.floor(f / 7), col: COLS[f % 7] - 3 };
    };
    const apartAt = km => Math.max(2.4, Math.min(8, bandHalf(km) * 0.8 / 3));
    const a = new V(), b = new V();
    /** The place `side` km to the left of the road at km (its heading in yaw, and how far along in d). */
    function lateral(km, side, out) {
      km = Math.max(0, Math.min(END_ROAD, km));
      S.onRoad(Math.max(0, km - 0.75), a); S.onRoad(Math.min(END_ROAD, km + 0.75), b);
      const l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l;
      S.onRoad(km, a);
      out.x = a.x + nx * side * U; out.z = a.z + nz * side * U; out.yaw = facing(a, b); out.d = km * U;
      return out;
    }
    /** Where one of the column stands whose own place is km `km` of the road, in file `col` (`side` km off the road):
        every other file half a row back, so that seen from the side the files do not hide one another; in its lane, and
        on the bridge's deck (out.y) while it crosses one (CROSS). */
    function placeAt(km, col, side, out) {
      const c = crossingNear(km), half = col > -5 && col & 1 ? ROW / 2 : 0;
      let along = km - half, lift = 0;
      if (c) {
        const [c0, c1] = c.close || CLOSE, s = 1 - ss(Math.abs(km - c.km), c0, c1), [lane, idx] = laneOf(col, c.lanes.length);
        side = lerp(side, c.lanes[lane], s); along = km - half * (1 - s) - idx * STAGGER * s;
        if (c.deck !== undefined) lift = ss(c.half + 1.2 - Math.abs(along - c.km), 0, 1.5);
      }
      lateral(along, side, out);
      out.y = lift > 0 ? lerp(gy(out.x, out.z), c.deck, lift) : undefined;
      return out;
    }
    function slot(k, head, out) {
      const { row, col } = fileOf(k, head), km = Math.max(0, head - row * ROW);
      return placeAt(km, col, col * apartAt(km), out);
    }
    const napSlot = (head, out) => { const km = Math.max(0, head - 0.4 * ROW); return placeAt(km, -9, -(3.6 * apartAt(km) + 1.5), out); };
    // the corps of the north on its own way: from where it leaves the road, away north-east; and back to the column
    // out of the north-east before the Berezina
    const offN = members.map(() => null), offB = members.map(() => null);
    function northAway(k, head, out) {
      const own = head - 5 * ROW;
      if (own < SPLIT) return slot(k, head, out);
      const from = offN[k] ||= slot(k, SPLIT + 5 * ROW, {}), d = (own - SPLIT) * AWAY, dir = -1.1;   // (north, a little east of it)
      out.x = from.x + Math.cos(dir) * d * U; out.z = from.z - Math.sin(dir) * d * U; out.yaw = dir; out.y = undefined; out.far = d;
      return out;
    }
    function northBack(k, head, out) {
      const there = slot(k, head, out), f = ss(head, JOIN - BACK, JOIN);
      const from = offB[k] ||= (() => { const q = slot(k, JOIN, {}); return { x: q.x + 70 * U, z: q.z - 95 * U }; })();
      out.yaw = f < 1 ? facing(from, there) : there.yaw;
      out.x = lerp(from.x, there.x, f); out.z = lerp(from.z, there.z, f);
      return out;
    }
    // where those who fall lie: where they were in the column at that km, unless a scene has them fall elsewhere (fellAt)
    const fellAt = new Map(), downAt = members.map(() => ({ t: null }));
    const lieOf = (k, out) => {
      const at = fellAt.get(k);
      if (at) { out.x = at.x; out.z = at.z; out.yaw = at.yaw; out.y = undefined; return out; }
      // (a little before or after, and turned every way, so that those who fell at one place do not lie side by side)
      const { row } = fileOf(k, dies[k]);
      slot(k, dies[k] + row * ROW + (rnd(k, 13) - 0.5) * 9, out);
      out.yaw += (rnd(k, 17) - 0.5) * 2.6;
      return out;
    };
    const lent = new Array(members.length).fill(false), w = {}, there = {};
    let napLent = false, napGone = Infinity, pushed = -Infinity;
    const PACE = 9, EASE = 10;
    let was = null, walked = 0;
    const headNow = () => Math.max(S.told(), pushed);
    return { g, crowds, members, MAIN, JOIN, ROW, dies, slot, napSlot, lateral, lent, lieOf, fellAt, fileOf, headNow,
      /** A scene takes the head of the column on to km (a river crossed, a city left): the column walks there, and stays
          till the story's own march passes it. Called every frame the scene wants it. */
      push(km) { pushed = Math.max(pushed, km); S.ahead(km); },
      /** member k acts in a scene at km `at` (as company.eased in the Cortés story): borrowed while the story is there,
          eased back into the column over EASE km as it goes on. False when the column has it. */
      eased(k, at, w) {
        const f = ss(Math.abs(S.told() - at), 0, EASE);
        if (f >= 1) return false;
        lent[k] = true;
        if (f > 0) {
          const head = headNow();
          if (head - fileOf(k, head).row * ROW >= dies[k]) lieOf(k, there); else slot(k, head, there);
          w.d = (w.d || 0) + f * Math.hypot(there.x - w.x, there.z - w.z);
          w.x = lerp(w.x, there.x, f); w.z = lerp(w.z, there.z, f); w.yaw = turnTo(w.yaw ?? there.yaw, there.yaw, f); w.go = true;
        }
        return true;
      },
      lend(k) { lent[k] = true; return members[k]; },
      lendNapoleon() { napLent = true; },
      /** From km `km` on Napoleon is no longer with the army (he left it at Smorgon). */
      napoleonLeaves(km) { napGone = km; },
      /** Is member k still standing when the head is at km `head`? */
      standing: (k, head) => head - fileOf(k, head).row * ROW < dies[k] && (!members[k].north || head >= JOIN),
      march(t, dt, p, time) {
        const head = headNow(), moved = was === null ? 0 : Math.abs(head - was), v = dt > 0 ? moved / dt : 0, size = F * p;
        pushed = -Infinity;
        was = head;
        walked += Math.min(moved, PACE * Math.max(dt, 0));
        members.forEach((m, k) => {
          if (lent[k]) { lent[k] = false; return; }
          if (m.north && head < JOIN) {
            // (away in the north between: the band shows them)
            if (head - 5 * ROW < SPLIT + 90 / AWAY) northAway(k, head, w);
            else if (head > JOIN - BACK) northBack(k, head, w);
            else { m.c.hide(m.i); return; }
            if (w.far > 90) { m.c.hide(m.i); return; }
            w.go = v > 0.5; w.v = Math.min(v * (w.far !== undefined ? AWAY : 1), PACE) * U; w.d = walked * U; w.far = undefined;
            walk(m.c, m.i, w, size, t + k * 0.37, { y: w.y });
            return;
          }
          const { row } = fileOf(k, head), own = head - row * ROW;
          if (own >= dies[k]) {
            // fallen: it goes down where it was as the column passes, and lies there after
            const d = downAt[k];
            if (d.t === null) d.t = own - dies[k] > 4 || !(dt > 0) ? -1e9 : time;
            lieOf(k, w);
            down(m.c, m.i, w, w.yaw, size, ss(time - d.t, 0, 0.9), m.mounted);
            return;
          }
          downAt[k].t = null;
          slot(k, head, w);
          w.go = v > 0.5; w.v = Math.min(v, PACE) * U; w.near = F; w.d = walked * U;
          walk(m.c, m.i, w, size, t + k * 0.37, { y: w.y });
        });
        const n = crowds.napoleon;
        if (napLent) napLent = false;
        else if (head >= napGone) n.hide(0);
        else { napSlot(head, w); w.go = v > 0.5; w.v = Math.min(v, PACE) * U; w.d = walked * U; walk(n, 0, w, size, t, { y: w.y }); }
      } };
  })();
  /** A scene in which the army acts: its figures count as the scene's own where the page keeps words clear of the
      action, and when the page runs through the scene unseen, the column stands with it. */
  const withArmy = sc => {
    const act = sc.update;
    sc.crowds = Object.values(army.crowds);
    sc.update = function (a) { act.call(this, a); if (a.dry) army.march(0, 0, a.p, a.time); };
    return sc;
  };
  const LEAVE = 3;
  /** A scene's clock, run on faster once the reader goes on from its stop, so that what it was doing is done. */
  const hurried = (t, at) => t + LEAVE * Math.max(0, S.told() - at);
  /** A scene's push of the column (army.push), `adv` km beyond the stop at km `at`: undone as the reader scrolls back
      before the stop, so that the column walks back to where the story is (and is not held at the stop till the scene
      leaves, then thrown back). */
  const pushFrom = (at, adv, local) => { if (adv > 0) army.push(lerp(S.told(), at + adv, clamp01(1 + local / 0.25))); };
  /** Member k of the army in a stop's scene at km `at`: from its place in the column along `marks`, then eased back. */
  function acts(k, at, marks, t, w) {
    along([[0, army.slot(k, at, {})], ...marks], t, w);
    return army.eased(k, at, w);
  }
  const homeOf = (k, at, out = {}) => army.slot(k, at, out);
  /** Those of the army still standing when the head is at `at`, of the kinds named (all, without names). */
  const standing = (at, ...names) => army.members.map((m, k) => (!names.length || names.includes(m.name)) && army.standing(k, at) ? k : -1).filter(k => k >= 0);
  /** Napoleon in a scene at km `at`: along marks from his place beside the column, eased back to it as the story goes on.
      Returns where he is (w), or null when the column has him. */
  function napoleonAt(at, marks, t, w) {
    along([[0, army.napSlot(at, {})], ...marks], t, w);
    const f = ss(Math.abs(S.told() - at), 0, 10);
    if (f >= 1) return null;
    army.lendNapoleon();
    if (f > 0) { const q = army.napSlot(army.headNow(), {}); w.x = lerp(w.x, q.x, f); w.z = lerp(w.z, q.z, f); w.yaw = turnTo(w.yaw, q.yaw, f); w.go = true; }
    return w;
  }
  /** One lent to a scene at `spot` walks back into the column between t0 and t1, to where its place there is then. */
  function rejoin(k, spot, t0, t1, t, w) {
    const q = army.slot(k, army.headNow(), {}), f = ss(t, t0, t1);
    w.x = lerp(spot.x, q.x, f); w.z = lerp(spot.z, q.z, f); w.go = f > 0 && f < 1; w.v = 6 * U;
    w.yaw = w.go ? facing(spot, q) : f >= 1 ? q.yaw : w.yaw;
    return w;
  }
  /** The bridges of a crossing (c from CROSS), one to a lane: `bays` bays of `kind` (pontoon or trestle) across the
      river, level at the height of the higher bank. Sets c.deck and c.half: the height of the decks, and how far either
      side of the crossing they reach along the road (km). Returns put(p, built, o): built 0..1 lays them bay by bay,
      rising from the water; o.burn 0..1 blackens them, o.sink 0..1 lets them down into the river. put.bays lists them. */
  function bridges(g, c, kind, o = {}) {
    const n = o.bays ?? 2, half = n * BAY / 2, size = BAY * U, sink = kind === 'trestle' ? 0.20 : 0.03, top = kind === 'trestle' ? 0.364 : 0.097;
    const ends = c.lanes.flatMap(l => [army.lateral(c.km - half, l, {}), army.lateral(c.km + half, l, {})]);
    const level = Math.max(...ends.map(q => gy(q.x, q.z)));
    c.half = half; c.deck = level + (top - sink) * size;
    const bays = c.lanes.flatMap((l, li) => Array.from({ length: n }, (_, j) => { const q = army.lateral(c.km - half + (j + 0.5) * BAY, l, {}); return { x: q.x, z: q.z, yaw: q.yaw, lane: li }; }));
    const pieces = crowd(g, S.fig(kind), bays.length);
    const put = (p, built = 1, { burn = 0, sinkBy = 0 } = {}) => bays.forEach((q, i) => {
      const rise = clamp01(built * bays.length - i);
      if (rise <= 0) { pieces.hide(i); return; }
      pieces.put(i, q.x, level - sink * size - (1 - sm(rise)) * 0.5 * size - sinkBy * 0.32 * size, q.z, q.yaw, size * p, 0, 0.12 * sinkBy * (i % 2 ? 1 : -1));
      const k = 1 - 0.55 * burn; pieces.tint(i, k, k * 0.97, k * 0.94);
    });
    put.bays = bays;
    put.size = size;
    return put;
  }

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

  // ---- I. The Niemen. The eye looks west over the river at Ponemon, above Kovno, the army on the left bank to the
  // left. Three bridges of boats lie across the river (it runs up the picture), and the column crosses them, from left
  // to right, closing up into three lanes; on the far bank it opens out again and goes on, to the right and towards the
  // eye. The three at the back are the corps of the north: over the river they turn away to the right. Cossacks on the
  // far bank watch, and ride off east.
  {
    const g = S.group(), AT = kmOf('The Niemen'), c = CROSS.niemen, { on, rf, RIGHT } = sight('The Niemen');
    const T_CROSS = 1.2, T_NORTH = 11, T_RUSS = 16, PUSH = 42, PUSH_S = 16;
    ribbon(g, NIEMEN, WATER);
    const lay = bridges(g, c, 'pontoon');
    const cossacks = crowd(g, S.fig('cossack'), 3), dirt = crowd(g, K.puff([0.62, 0.56, 0.46], 2), 15, { cast: false });
    const COSS = [on(38, -4), on(42, 1), on(40, 6)], OFF = [on(80, -40), on(84, -34), on(82, -28)];
    const w = {}, bridgeAt = new V(), northAt = new V(), cossAt = new V();
    add(withArmy({ key: keyOf('The Niemen'), centre: on(0, 0), radius: 0.06, group: g, rest: 12, focus: new V(),
      update({ t, local, p, time }) {
        const tt = hurried(t, AT), adv = PUSH * ss(tt, T_CROSS, T_CROSS + PUSH_S);
        pushFrom(AT, adv, local);
        lay(p);
        above(bridgeAt, army.lateral(c.km, 0, {}), 1.3 * F);
        // (the corps of the north, where they are: for the line about them)
        const nq = army.slot(army.members.length - 2, army.headNow(), {});
        above(northAt, army.headNow() - 5 * army.ROW > c.km + 7 ? { x: nq.x, z: nq.z } : on(30, 30), 1.3 * F);
        // the Cossacks watch from the far bank, and ride off east
        COSS.forEach((q, k) => {
          along([[0, q], [T_RUSS + 0.8 + 0.4 * k, q], [T_RUSS + 6 + 0.4 * k, OFF[k]]], tt, w);
          if (!w.go && tt < T_RUSS) w.yaw = facing(q, bridgeAt);
          walk(cossacks, k, w, F * p, t + k, { turn: 1 });
          dust(dirt, 5 * k, 5, w, time, 1.8 * U * p);
        });
        above(cossAt, COSS[1], 1.3 * F);
        this.focus.copy(bridgeAt);
        tell(this, t, local, [[0, bridgeAt, 'n'], [T_NORTH, northAt, 'ne'], [T_RUSS, cossAt, 'n']]);
      } }));
  }

  // ---- II. Vitebsk. The eye looks north: the column comes in from the left, along the road it has strewn with its dead
  // horses, and halts before the town. Across the valley, on the right, the Russian camp: tents, fires, the army drawn
  // up facing the French. Then the Russians turn and march away east, out of the picture, and their fires burn on.
  {
    const g = S.group(), AT = kmOf('Vitebsk'), { on, RIGHT, LEFT } = sight('Vitebsk');
    const T_GO = 6, T_HERE = 13;
    const tents = crowd(g, S.fig('tent'), 5), logsC = crowd(g, K.logs(), 3), flames = crowd(g, K.flame(), 3, { cast: false });
    const puffs = crowd(g, K.puff([0.56, 0.54, 0.52], 1), 30, { cast: false }), horses = crowd(g, S.fig('horse'), 4);
    const russians = crowd(g, S.fig('russian'), 6, { tints: GREENS });
    const TENTS = [on(20, 24), on(27, 27), on(34, 23), on(24, 31), on(31, 33)], FIRES = [on(22, 18), on(30, 19), on(37, 28)];
    const LINE = rank(on(28, 12), LEFT, 6, 3.4), OFF = LINE.map((q, k) => on(90 + 3 * k, 6 + 2 * k));
    const DEAD = [[AT - 26, 9, 0.4], [AT - 33, -11, 2.2], [AT - 44, 12, 1.1], [AT - 52, -9, 2.9]].map(([km, side, yaw]) => { const q = army.lateral(km, side, {}); return { x: q.x, z: q.z, yaw: q.yaw + yaw }; });
    const w = {}, deadAt = new V(), campAt = new V(), headAt = new V();
    add(withArmy({ key: keyOf('Vitebsk'), centre: on(0, 4), radius: 0.06, group: g, rest: 9, focus: new V(),
      update({ t, local, p, time }) {
        const s = F * p;
        TENTS.forEach((q, k) => tents.put(k, q.x, q.y, q.z, LEFT + 0.3 * k, 0.9 * s));
        FIRES.forEach((q, k) => { campfire(logsC, flames, k, q, s, time); plume(puffs, 10 * k, 10, q.x, q.y + 0.3 * s, q.z, time, { rise: 22 * U, size: 1.2 * U, seed: k * 0.3 }); });
        DEAD.forEach((q, k) => horses.put(k, q.x, gy(q.x, q.z) + 0.13 * s, q.z, q.yaw, s, 0, -1.45));
        above(deadAt, DEAD[0], 0.6 * F);
        // the Russian line, facing the French; in the night it turns and marches away east
        const tm = hurried(t, AT);
        LINE.forEach((q, k) => {
          along([[0, q], [T_GO + 0.5 + 0.3 * k, q], [T_GO + 7.5 + 0.3 * k, OFF[k]]], tm, w);
          walk(russians, k, w, s, t + k, { yaw: w.go ? undefined : tm < T_GO ? LEFT : RIGHT, turn: 1 });
        });
        above(campAt, LINE[2], 1.3 * F);
        above(headAt, army.slot(0, AT, {}), 1.3 * F);
        this.focus.copy(on(10, 8));
        tell(this, t, local, [[0, deadAt, 'n'], [T_GO, campAt, 'n'], [T_HERE, headAt, 'n']]);
      } }));
  }

  // ---- III. Smolensk. The eye looks north over the city, the Dnieper beyond it. The column comes up the left bank
  // from the left and halts before the city's west gate; the Russians hold the wall. The French attack across the
  // picture, left to right, and fire on the wall; the city burns. The Russians leave it along its main street, which
  // runs on to the bridges, cross the river and march away east; the French march in at the gate. The wall goes round
  // the city from the west by the south, and the city lies open to the river, its houses back from the bank, so that
  // the eye sees the bridges over them.
  {
    const g = S.group(), AT = kmOf('Smolensk'), c = CROSS.dnieper, { on, rf, RIGHT, LEFT } = sight('Smolensk');
    const minster = crowd(g, S.fig('cathedral'));
    const T_FIGHT = 5.5, T_BURN = 8, T_LEAVE = 12.5, T_IN = 19, R = 15, GATE = 0.35, STREET = 7.5;
    ribbon(g, DNIEPER, WATER);
    const lay = bridges(g, c, 'pontoon');
    // the city: south of the river, the road through its north part; the wall, an arc about it from the north-west round
    // by the south to the north-east, with a gate where the road comes in
    const [xr, xf] = rf(army.lateral(c.km, 0, {})), CITY = on(xr - 6, xf - 19), [cr, cf] = rf(CITY);
    let gate = 0, gateKm = AT;
    for (let k = AT; k < c.km; k += 0.25) { const q = roadAt(k); if (Math.hypot(q.x - CITY.x, q.z - CITY.z) < R * U) { const [r, f] = rf(q); gate = Math.atan2(f - cf, r - cr); gateKm = k; break; } }
    const gN = gate < 0 ? gate + TAU : gate, arcs = [[Math.PI * 0.75, gN - GATE], [gN + GATE, Math.PI * 2.25]].filter(([a, b]) => b - a > 0.2);
    const segs = [];
    for (const [a, b] of arcs) {
      const n = Math.max(1, Math.round(R * (b - a) / 6.5));
      for (let j = 0; j < n; j++) segs.push([a + (b - a) * j / n, a + (b - a) * (j + 1) / n]);
    }
    const ring = th => on(cr + R * Math.cos(th), cf + R * Math.sin(th));
    const MINSTER = on(cr + 4, cf - 5.5);
    const wallC = crowd(g, S.fig('kremlin_wall'), segs.length), towers = crowd(g, S.fig('kremlin_tower'), segs.length + arcs.length);
    // the houses: inside a street that runs round within the wall, back from the main street, and clear of the bank
    const homes = town(g, { at: CITY, r: (R - 3) / 1.2, pitch: 2.8, yaw: 0.2, seed: 5, trees: 0.1,
      kinds: [['izba', 0.41, 5], ['town_house', 0.43, 1.5], ['church', 0.5, 0.6]], clear: [...roadSide(gateKm - 6, c.km, STREET), [MINSTER, 4.2]],
      keep: q => Math.hypot(q.x - CITY.x, q.z - CITY.z) < (R - 3) * U && rf(q)[1] < xf - 6 });
    // the Russians on the wall about the gate, and their way out: round the street inside the wall to the gate, along
    // the main street to the middle bridge, over it, and east
    const inner = th => on(cr + (R - 1.6) * Math.cos(th), cf + (R - 1.6) * Math.sin(th));
    const POSTS = [-0.5, 0.5, 0.72, 0.94, 1.16, 1.38].map(d => gN + d);
    const B0 = army.lateral(c.km - c.half - 1.2, 0, {}), B1 = army.lateral(c.km + c.half + 1.2, 0, {});
    const IN = army.lateral(gateKm + 4, 0, {}), MID = army.lateral(c.km - c.half - 9, 0, {});
    const russians = crowd(g, S.fig('russian'), 6, { tints: GREENS }), smokeC = crowd(g, K.puff([0.86, 0.85, 0.82], 2), 49 + 42, { cast: false });
    const flames = crowd(g, K.flame(), 6, { cast: false }), burnC = crowd(g, K.puff([0.40, 0.38, 0.36], 3), 60, { cast: false });
    const BURN = homes.lots.filter((h, k) => k % 5 === 2).slice(0, 6);
    // the French: the front of the column, drawn up before the wall, facing it
    const FRONT = [0, 1, 2, 3, 4, 5, 6], SPOT = rank(step(ring(gate), facing(ring(gate), CITY) + Math.PI, 7), facing(ring(gate), CITY), 7, 3.2);
    const w = {}, wallAt = new V(), fightAt = new V(), leaveAt = new V();
    add(withArmy({ key: keyOf('Smolensk'), centre: on(0, -4), radius: 0.06, group: g, rest: 11, focus: new V(),
      update({ t, local, p, time, fx }) {
        const s = F * p, tt = hurried(t, AT);
        pushFrom(AT, (gateKm + 3 - AT) * ss(tt, T_IN, T_IN + 4), local);
        lay(p);
        homes(p);
        minster.put(0, MINSTER.x, MINSTER.y, MINSTER.z, LEFT, 0.9 * s);
        segs.forEach(([a, b], j) => { const q0 = ring(a), q1 = ring(b), m = ring((a + b) / 2); wallC.put(j, m.x, m.y, m.z, facing(q0, q1), Math.hypot(q1.x - q0.x, q1.z - q0.z) * p * 1.02); });
        [...segs.map(sg => sg[0]), ...arcs.map(a => a[1])].forEach((a, j) => { const q = ring(a); towers.put(j, q.x, q.y, q.z, a, 0.62 * s); });
        above(wallAt, ring(gate + GATE + 0.3), 1.4 * F);
        // the Russians fire from the wall, and when the city burns they leave it by the bridge and go east
        let flash = 0;
        POSTS.forEach((a, k) => {
          const q = inner(a), out = on(60 + 3 * k, 14 + 2.5 * k), t0 = T_LEAVE + 0.4 * k, round = [];
          // (round the inside of the wall to the gate, a step at a time)
          const n = Math.ceil(Math.abs(a - gN) / 0.3);
          for (let j = 1; j <= n; j++) round.push([t0 + 1.6 * j / n, inner(a + (gN - a) * j / n)]);
          along([[0, q], [t0, q], ...round, [t0 + 2.6, IN], [t0 + 4.4, MID], [t0 + 5.2, B0], [t0 + 6.6, B1], [t0 + 10.5, out]], tt, w);
          const onDeck = Math.hypot(w.x - (B0.x + B1.x) / 2, w.z - (B0.z + B1.z) / 2) < (c.half + 0.6) * U;
          const aim = !w.go && tt < T_LEAVE ? ss(tt, T_FIGHT - 1.5 + 0.2 * k, T_FIGHT - 0.8 + 0.2 * k) : 0;
          walk(russians, k, w, s, t + k, { yaw: w.go ? undefined : tt < T_LEAVE ? facing(CITY, q) : undefined, turn: 1, arms: [0, AIM * aim], y: onDeck ? c.deck : undefined });
          if (k % 2 === 0 && !w.go && tt < T_LEAVE) flash = Math.max(flash, shoot(smokeC, 7 * (k / 2), w, facing(CITY, q), [T_FIGHT + 0.3 * k, T_FIGHT + 2.6 + 0.3 * k], tt, p));
        });
        above(leaveAt, B0, 1.3 * F);
        // the front of the column comes up to the wall and fires on it, then goes back into the column, which marches in
        const facingWall = facing(ring(gate), CITY);
        FRONT.forEach((k, j) => {
          const m = army.members[k], from = homeOf(k, AT);
          along([[0, from], [T_FIGHT - 3 + 0.15 * j, from], [T_FIGHT + 0.15 * j, SPOT[j]]], tt, w);
          if (tt > T_IN - 2) rejoin(k, SPOT[j], T_IN - 2 + 0.1 * j, T_IN + 1 + 0.1 * j, tt, w);
          if (!army.eased(k, AT, w)) return;
          const aim = !w.go && tt < T_IN - 2 ? ss(tt, T_FIGHT + 0.2, T_FIGHT + 0.8) : 0;
          walk(m.c, m.i, w, F, t + k * 0.37, { yaw: w.go ? undefined : tt < T_IN - 2 ? facingWall : undefined, turn: 1, arms: [0, AIM * aim] });
          if (j % 2 === 1 && aim > 0.9) flash = Math.max(flash, shoot(smokeC, 21 + 7 * ((j - 1) / 2), w, facingWall, [T_FIGHT + 1 + 0.3 * j, T_FIGHT + 3.6 + 0.3 * j, T_FIGHT + 6 + 0.3 * j], tt, p));
        });
        fx.flash = Math.max(fx.flash, 0.1 * flash);
        above(fightAt, SPOT[3], 1.3 * F);
        // the city burns
        BURN.forEach((h, j) => {
          const on1 = ss(tt, T_BURN + 0.7 * j, T_BURN + 2 + 0.7 * j);
          if (on1 > 0) fire(flames, j, h.x, h.y + 0.2 * h.size, h.z, 0.9 * h.size * on1, time); else flames.hide(j);
          plume(burnC, 10 * j, 10, h.x, h.y + 0.5 * h.size, h.z, time, { on: on1, rise: 30 * U, size: 1.8 * U, seed: j * 0.37 });
        });
        this.focus.copy(CITY);
        tell(this, t, local, [[0, wallAt, 'n'], [T_FIGHT, fightAt, 'nw'], [T_LEAVE, leaveAt, 'ne']]);
      } }));
  }

  // ---- IV. Borodino. The eye looks north over the field: the road runs across the picture, the French come in along
  // it from the left, the Russians wait on the right behind their earthworks, the great battery on a rise north of the
  // road and the flèches south of it. The French go forward and fire, and three of them fall; their cuirassiers ride in
  // from the left and take the great battery; the Russians who are left march away east, out of the picture.
  {
    const g = S.group(), AT = kmOf('Borodino'), { on, RIGHT, LEFT } = sight('Borodino');
    const T_FIGHT = 3.2, T_CHARGE = 8.5, T_TAKEN = 12.5, T_GONE = 15.5;
    const BATTERY = on(19, 10), FLECHES = on(17, -11);
    const works = crowd(g, S.fig('redoubt'), 2), guns = crowd(g, S.fig('gun'), 3), russians = crowd(g, S.fig('russian'), 8, { tints: GREENS });
    const riders = crowd(g, S.fig('cuirassier'), 4), smokeC = crowd(g, K.puff([0.86, 0.85, 0.82], 2), 7 * 9, { cast: false }), dirt = crowd(g, K.puff([0.58, 0.54, 0.46], 2), 20, { cast: false });
    const GUNS = [step(BATTERY, LEFT, -0.5), step(step(BATTERY, LEFT, -0.5), RIGHT - Math.PI / 2, 4), FLECHES];
    const RUSS = [...rank(step(BATTERY, RIGHT, 3), LEFT, 4, 3.4), ...rank(step(FLECHES, RIGHT, 3.5), LEFT, 4, 3.4)];
    const FALLS = new Set([0, 1]);                                       // (those at the battery who fall to the cuirassiers)
    const OFF = RUSS.map((q, k) => on(85 + 3 * k, -4 + 2 * k));
    // the French: the column's two front rows go forward to a line across the field, facing the Russians
    const alive = standing(AT - 0.5), ALONG = rank(on(5, 0), RIGHT, alive.length, 2.9);
    // (those who fall here, the column's next to go by Minard's count, stand apart in the line, and each falls his own way)
    const FALL_T = { 10: T_FIGHT + 2.8, 11: T_FIGHT + 4.0, 12: T_FIGHT + 5.4 }, FALL_YAW = { 10: 0.5, 11: -0.6, 12: 0.25 };
    const fallers = alive.filter(k => FALL_T[k]), others = alive.filter(k => !FALL_T[k]), at = fallers.map((k, i) => Math.round((i + 1) * alive.length / (fallers.length + 1)) - 1);
    const LINE = alive.map((k, j) => { const i = fallers.indexOf(k); if (i >= 0) return ALONG[at[i]]; let n = others.indexOf(k); for (const a of [...at].sort((x, y) => x - y)) if (n >= a) n++; return ALONG[n]; });
    alive.forEach((k, j) => { if (FALL_T[k]) army.fellAt.set(k, { x: LINE[j].x, z: LINE[j].z, yaw: RIGHT + FALL_YAW[k] }); });
    const RIDE = j => [on(-80, 15 + 3 * j), on(-30, 13 + 3 * j), on(6, 11 + 2.5 * j), step(BATTERY, LEFT, 2 + 3 * j)];
    const w = {}, gunsAt = new V(), chargeAt = new V(), endAt = new V();
    add(withArmy({ key: keyOf('Borodino'), centre: on(4, 0), radius: 0.06, group: g, rest: 11, focus: new V(),
      update({ t, local, p, time, fx }) {
        const s = F * p, tt = hurried(t, AT);
        works.put(0, BATTERY.x, BATTERY.y, BATTERY.z, LEFT, 13 * U * p); works.put(1, FLECHES.x, FLECHES.y, FLECHES.z, LEFT, 11 * U * p);
        let flash = 0;
        GUNS.forEach((q, k) => {
          const silent = k < 2 ? T_TAKEN - 0.5 : T_GONE;
          stand(guns, k, q, LEFT, 0.8 * s);
          flash = Math.max(flash, shoot(smokeC, 7 * k, q, LEFT, [T_FIGHT - 1 + 0.8 * k, T_FIGHT + 2.2 + 0.8 * k, T_FIGHT + 5 + 0.8 * k, T_CHARGE + 1 + k].filter(x => x < silent), tt, p, true));
        });
        above(gunsAt, BATTERY, 1.2 * F);
        // the Russians: stand by their guns; two at the battery fall to the cuirassiers; the rest march away east
        RUSS.forEach((q, k) => {
          if (FALLS.has(k) && tt > T_TAKEN - 0.8) { fallen(russians, k, q, LEFT, s, ss(tt, T_TAKEN - 0.8 + 0.4 * k, T_TAKEN + 0.1 + 0.4 * k), { lie: lyingAt(q, LEFT, s) }); return; }
          along([[0, q], [T_GONE + 0.3 * k, q], [T_GONE + 7 + 0.3 * k, OFF[k]]], tt, w);
          const aim = !w.go && tt < T_GONE ? bump(tt, T_FIGHT - 0.5, T_TAKEN + 1) : 0;
          walk(russians, k, w, s, t + k, { yaw: w.go ? undefined : LEFT, turn: 1, arms: [0, AIM * Math.min(1, aim * 3)] });
          if (k === 3 || k === 6) flash = Math.max(flash, aim > 0.3 ? shoot(smokeC, 21 + 7 * (k === 3 ? 0 : 1), w, LEFT, [T_FIGHT + 1.4 + 0.3 * k, T_FIGHT + 4.2 + 0.3 * k], tt, p) : 0);
        });
        // the French line goes forward, fires, and three fall; it holds the field after
        alive.forEach((k, j) => {
          const m = army.members[k], fell = FALL_T[k];
          if (!acts(k, AT, [[T_FIGHT - 2.4 + 0.1 * j, army.slot(k, AT, {})], [T_FIGHT + 0.4 + 0.1 * j, LINE[j]]], tt, w)) return;
          if (fell && tt > fell) { down(m.c, m.i, LINE[j], RIGHT + FALL_YAW[k], F, ss(tt, fell, fell + 0.9), m.mounted); return; }
          const aim = !w.go && tt > T_FIGHT ? ss(tt, T_FIGHT + 0.2, T_FIGHT + 0.9) * (1 - ss(tt, T_GONE + 2, T_GONE + 3)) : 0;
          walk(m.c, m.i, w, F, t + k * 0.37, { yaw: w.go ? undefined : RIGHT, turn: 1, arms: [0, AIM * aim] });
          if (j % 3 === 0 && aim > 0.9) flash = Math.max(flash, shoot(smokeC, 35 + 7 * (j / 3), w, RIGHT, [T_FIGHT + 1 + 0.2 * j, T_FIGHT + 3.4 + 0.2 * j, T_FIGHT + 6.2 + 0.2 * j], tt, p));
        });
        // the cuirassiers ride in from the left and take the great battery
        for (let j = 0; j < 4; j++) {
          const r = RIDE(j);
          along([[0, r[0]], [T_CHARGE + 0.25 * j, r[0]], [T_CHARGE + 1.6 + 0.25 * j, r[1]], [T_CHARGE + 3.0 + 0.25 * j, r[2]], [T_CHARGE + 4.2 + 0.25 * j, r[3]]], tt, w);
          walk(riders, j, w, s, t + j, { yaw: w.go ? undefined : RIGHT, turn: 1 });
          dust(dirt, 5 * j, 5, w, time, 1.8 * U * p);
          if (j === 1) above(chargeAt, w, 1.3 * F);
        }
        fx.flash = Math.max(fx.flash, 0.12 * flash);
        above(endAt, on(4, 6), 1.3 * F);
        this.focus.copy(on(10, 0));
        tell(this, t, local, [[0, gunsAt, 'n'], [T_CHARGE, chargeAt, 'n'], [T_GONE, endAt, 'n']]);
      } }));
  }

  // ---- V. Moscow. The eye looks north over the city: houses on every side, the Kremlin on its hill beyond the square
  // where the road ends. The column marches in from the left and halts in the square; there is no one in the streets.
  // Fires break out all over the city and it burns. Napoleon rides up to the Kremlin and waits; then the column turns
  // and marches out the way it came, south-west, to the left and towards the eye.
  {
    const g = S.group(), AT = kmOf('Moscow'), { on, rf, RIGHT, LEFT, TOWARD } = sight('Moscow');
    const T_FIRE = 5, T_WAIT = 11, T_OUT = 16, PUSH = 34;
    const KREM = on(-1, 18), TRI = [on(-11, 11), on(9, 10), on(-1, 26)];       // the Kremlin's three walls, its gate in the south wall
    const homes = town(g, { at: on(0, 6), r: 34, pitch: 4.6, yaw: 0.15, seed: 9, trees: 0.12,
      kinds: [['izba', 0.5, 4], ['town_house', 0.55, 2.4], ['church', 0.62, 0.7]],
      clear: [...roadSide(AT - 70, AT, 12), ...roadSide(AT, AT + 70, 12), [KREM, 14], [on(-2, 2), 11]] });
    const wallC = crowd(g, S.fig('kremlin_wall'), 9), towers = crowd(g, S.fig('kremlin_tower'), 6), domes = crowd(g, S.fig('cathedral'), 2), bell = crowd(g, S.fig('bell_tower'));
    const sides = TRI.map((q, k) => [q, TRI[(k + 1) % 3]]);
    const flames = crowd(g, K.flame(), 10, { cast: false }), burnC = crowd(g, K.puff([0.38, 0.36, 0.34], 3), 100, { cast: false });
    const BURN = homes.lots.filter((h, k) => k % 7 === 3).slice(0, 10);
    const GATE = step(step(TRI[0], facing(TRI[0], TRI[1]), Math.hypot(TRI[1].x - TRI[0].x, TRI[1].z - TRI[0].z) / U / 2), TOWARD, 2.5);
    const w = {}, napW = {}, inAt = new V(), fireAt = new V(), napAt = new V();
    add(withArmy({ key: keyOf('Moscow'), centre: on(0, 6), radius: 0.07, group: g, rest: 10, focus: new V(),
      update({ t, local, p, time }) {
        const s = F * p, tt = hurried(t, AT);
        pushFrom(AT, PUSH * ss(tt, T_OUT, T_OUT + 9), local);
        homes(p);
        sides.forEach(([a, b], k) => {
          for (let j = 0; j < 3; j++) {
            const f0 = j / 3, f1 = (j + 1) / 3, q0 = a.clone().lerp(b, f0), q1 = a.clone().lerp(b, f1), m = q0.clone().lerp(q1, 0.5);
            if (k === 0 && j === 1) { wallC.hide(3 * k + j); continue; }           // (the gate)
            wallC.put(3 * k + j, m.x, gy(m.x, m.z), m.z, facing(q0, q1), Math.hypot(q1.x - q0.x, q1.z - q0.z) * p);
          }
          towers.put(2 * k, a.x, a.y, a.z, 0, 1.0 * s);
          const mid = a.clone().lerp(b, k === 0 ? 0.36 : 0.5);
          towers.put(2 * k + 1, mid.x, gy(mid.x, mid.z), mid.z, facing(a, b), 0.85 * s);
        });
        [on(-4, 16), on(2, 18)].forEach((q, k) => domes.put(k, q.x, q.y, q.z, LEFT, 0.95 * s));
        const bq = on(-1, 21.5); bell.put(0, bq.x, bq.y, bq.z, 0, 0.8 * s);
        above(inAt, army.slot(0, AT, {}), 1.3 * F);
        // fires break out all over the city
        BURN.forEach((h, j) => {
          const on1 = ss(tt, T_FIRE + 0.5 * j, T_FIRE + 1.6 + 0.5 * j) * (1 - 0.5 * ss(tt, T_OUT + 4, T_OUT + 12));
          if (on1 > 0) fire(flames, j, h.x, h.y + 0.2 * h.size, h.z, 0.9 * h.size * on1, time); else flames.hide(j);
          plume(burnC, 10 * j, 10, h.x, h.y + 0.5 * h.size, h.z, time, { on: on1, rise: 34 * U, size: 2.0 * U, seed: j * 0.37 });
        });
        above(fireAt, BURN[1] || on(10, 10), 2 * F);
        // Napoleon rides up to the Kremlin's gate and waits there; he goes with the column when it leaves
        const nw = napoleonAt(AT, [[T_WAIT, army.napSlot(AT, {})], [T_WAIT + 3, GATE], [T_OUT + 2, GATE]], tt, napW);
        if (nw) {
          if (tt > T_OUT + 2) { const q = army.napSlot(army.headNow(), {}), f = ss(tt, T_OUT + 2, T_OUT + 6); nw.x = lerp(GATE.x, q.x, f); nw.z = lerp(GATE.z, q.z, f); nw.go = f > 0 && f < 1; nw.yaw = nw.go ? facing(GATE, q) : q.yaw; }
          walk(army.crowds.napoleon, 0, nw, F, t, { yaw: !nw.go && tt > T_WAIT + 3 && tt < T_OUT + 2 ? TOWARD : undefined, turn: 1 });
          above(napAt, nw, 1.4 * F);
        } else above(napAt, GATE, 1.4 * F);
        this.focus.copy(on(0, 6));
        tell(this, t, local, [[0, inAt, 'n'], [T_FIRE, fireAt, 'n'], [T_WAIT, napAt, 'ne']]);
      } }));
  }

  // ---- VI. Maloyaroslavets. The eye looks west over the little town on its hill. The column comes in from the right
  // and towards the eye, and halts in the town. The Russians come in from the left; the two lines fight in the
  // streets, forward and back, and the town burns. Then the column turns about and marches back the way it came, to
  // the right, north.
  {
    const g = S.group(), AT = kmOf('Maloyaroslavets'), { on, RIGHT, LEFT } = sight('Maloyaroslavets');
    const T_COME = 4, T_FIGHT = 7, T_BACK = 16, PUSH = 26;
    const homes = town(g, { at: on(-9, 16), r: 9, pitch: 3.6, yaw: 0.3, seed: 13, trees: 0.2,
      kinds: [['izba', 0.48, 6], ['church', 0.6, 0.7]], clear: [...roadSide(AT - 30, AT + 30, 9.5)] });
    const russians = crowd(g, S.fig('russian'), 7, { tints: GREENS }), smokeC = crowd(g, K.puff([0.86, 0.85, 0.82], 2), 28, { cast: false });
    const flames = crowd(g, K.flame(), 5, { cast: false }), burnC = crowd(g, K.puff([0.40, 0.38, 0.36], 3), 50, { cast: false });
    const BURN = homes.lots.filter((h, k) => k % 3 === 1).slice(0, 5);
    // the front where they meet swings to and fro across the town: x of it (r km), at each moment of the fight
    const SWAY = [[T_FIGHT, -6], [T_FIGHT + 2.2, -14], [T_FIGHT + 4.4, -2], [T_FIGHT + 6.6, -12], [T_FIGHT + 8.8, -5]];
    const frontAt = t => { let k = 0; while (k < SWAY.length - 2 && t >= SWAY[k + 1][0]) k++; const [t0, a] = SWAY[k], [t1, b] = SWAY[k + 1]; return lerp(a, b, ss(t, t0, t1)); };
    const ROWS = [-14, -11, -8, -5, -2, 1, 4];
    const FRONT = standing(AT - 0.5).slice(0, 7);
    const w = {}, townAt = new V(), fightAt = new V(), backAt = new V();
    add(withArmy({ key: keyOf('Maloyaroslavets'), centre: on(-4, 0), radius: 0.06, group: g, rest: 11, focus: new V(),
      update({ t, local, p, time, fx }) {
        const s = F * p, tt = hurried(t, AT), x = frontAt(tt);
        pushFrom(AT, PUSH * ss(tt, T_BACK + 1, T_BACK + 9), local);
        homes(p);
        above(townAt, on(-9, 14), 1.5 * F);
        let flash = 0;
        // the Russians march in from the left and fight across the town
        ROWS.forEach((f, k) => {
          if (k >= 7) return;
          const mine = on(x - 4.2, f), wait = on(-24, f * 1.1);
          along([[0, on(-80, f * 1.4)], [T_COME + 0.2 * k, on(-80, f * 1.4)], [T_FIGHT - 0.4, wait], [T_FIGHT, mine]], tt, w);
          if (tt >= T_FIGHT) { w.x = mine.x; w.z = mine.z; w.go = tt < SWAY.at(-1)[0]; w.yaw = RIGHT; }
          if (tt > T_BACK) { along([[T_BACK, mine], [T_BACK + 3, on(-22, f * 1.2)]], tt, w); }
          const clash = tt > T_FIGHT && tt < T_BACK ? 1 : 0;
          if (clash && !(tt > SWAY.at(-1)[0])) fight(russians, k, w, RIGHT, s, beat(tt, 1.4, 0.3 * k + 0.5), beat(tt, 1.4, 0.3 * k), 1, { thrust: true });
          else walk(russians, k, w, s, t + k, { yaw: w.go ? undefined : RIGHT, turn: 1, arms: [0, tt > T_BACK + 3 ? 0 : AIM * ss(tt, SWAY.at(-1)[0], SWAY.at(-1)[0] + 0.6)] });
          if (k % 3 === 0 && tt > SWAY.at(-1)[0] && tt < T_BACK) flash = Math.max(flash, shoot(smokeC, 7 * (k / 3), w, RIGHT, [SWAY.at(-1)[0] + 1 + 0.3 * k, SWAY.at(-1)[0] + 3.5 + 0.3 * k], tt, p));
        });
        // the front of the column goes into the town to meet them, and comes back to the column to turn about
        FRONT.forEach((k, j) => {
          const m = army.members[k], f = ROWS[j], mine = on(x + 0.2, f), from = homeOf(k, AT);
          along([[0, from], [T_FIGHT - 2.5 + 0.12 * j, from], [T_FIGHT, mine]], tt, w);
          if (tt >= T_FIGHT && tt < T_BACK) { w.x = mine.x; w.z = mine.z; w.go = tt < SWAY.at(-1)[0]; w.yaw = LEFT; }
          if (tt >= T_BACK) rejoin(k, mine, T_BACK + 0.1 * j, T_BACK + 3.5 + 0.1 * j, tt, w);
          if (!army.eased(k, AT, w)) return;
          if (tt > T_FIGHT && tt < SWAY.at(-1)[0]) fight(m.c, m.i, w, LEFT, F, beat(tt, 1.4, 0.3 * j), beat(tt, 1.4, 0.3 * j + 0.5), 1, { thrust: true });
          else walk(m.c, m.i, w, F, t + k * 0.37, { yaw: w.go ? undefined : tt < T_BACK ? LEFT : undefined, turn: 1, arms: [0, tt < T_BACK ? AIM * ss(tt, SWAY.at(-1)[0], SWAY.at(-1)[0] + 0.6) : 0] });
          if (j === 3) above(fightAt, mine, 1.3 * F);
        });
        fx.flash = Math.max(fx.flash, 0.1 * flash);
        // the town burns
        BURN.forEach((h, j) => {
          const on1 = ss(tt, T_FIGHT + 2 + 1.2 * j, T_FIGHT + 3.5 + 1.2 * j);
          if (on1 > 0) fire(flames, j, h.x, h.y + 0.2 * h.size, h.z, 0.9 * h.size * on1, time); else flames.hide(j);
          plume(burnC, 10 * j, 10, h.x, h.y + 0.5 * h.size, h.z, time, { on: on1, rise: 28 * U, size: 1.8 * U, seed: j * 0.37 });
        });
        above(backAt, army.slot(0, army.headNow(), {}), 1.3 * F);
        this.focus.copy(on(-4, 0));
        tell(this, t, local, [[0, townAt, 'n'], [T_COME + 1, fightAt, 'n'], [T_BACK, backAt, 'n']]);
      } }));
  }

  // ---- VII. Vyazma. The eye looks north; there is snow on the ground. The column comes from the right and goes on to
  // the left and towards the eye, a gun and a wagon of the train behind it. Cossacks ride in from the right at its
  // rear, and are driven off by its fire, twice. The horses of the gun and the wagon fall, and the column goes on and
  // leaves them on the road.
  {
    const g = S.group(), AT = kmOf('Vyazma'), { on, RIGHT, LEFT } = sight('Vyazma');
    const T_RAID = [1.5, 6.5], T_SNOW = 9.5, T_ON = 11.5, T_COUNT = 15, PUSH = 16;
    const gunC = crowd(g, S.fig('gun')), wagonC = crowd(g, S.fig('wagon')), teams = crowd(g, S.fig('horse'), 2);
    const cossacks = crowd(g, S.fig('cossack'), 4), dirt = crowd(g, K.puff([0.90, 0.90, 0.92], 2), 20, { cast: false }), smokeC = crowd(g, K.puff([0.86, 0.85, 0.82], 2), 21, { cast: false });
    const GUN = army.lateral(AT - 9, 0, {}), WAGON = army.lateral(AT - 15, 1.5, {}), HORSE = [army.lateral(AT - 6.2, 0, {}), army.lateral(AT - 12.0, 1.5, {})];
    const REAR = standing(AT + PUSH + 1).slice(-3);
    const RAID = j => [on(80, 8 + 5 * j), on(30, 6 + 4 * j), on(80, 10 + 5 * j)];
    const w = {}, raidAt = new V(), gunAt = new V(), headAt = new V();
    add(withArmy({ key: keyOf('Vyazma'), centre: on(4, 2), radius: 0.06, group: g, rest: 13, focus: new V(),
      update({ t, local, p, time, fx }) {
        const s = F * p, tt = hurried(t, AT);
        pushFrom(AT, PUSH * ss(tt, T_ON, T_ON + 5), local);
        // the gun and the wagon, and their horses, who fall in the snow
        stand(gunC, 0, GUN, GUN.yaw, 0.8 * s); stand(wagonC, 0, WAGON, WAGON.yaw, 0.8 * s);
        HORSE.forEach((q, k) => { const f = ss(tt, T_SNOW + 0.6 + 0.8 * k, T_SNOW + 1.5 + 0.8 * k); if (f > 0) down(teams, k, q, q.yaw, 0.95 * s, f, true); else stand(teams, k, q, q.yaw, 0.95 * s); });
        above(gunAt, GUN, 1.0 * F);
        // the Cossacks ride in at the rear of the column, twice, and are driven off
        let flash = 0;
        for (let j = 0; j < 4; j++) {
          const raid = T_RAID[j % 2], r = RAID(j);
          along([[0, r[0]], [raid + 0.2 * j, r[0]], [raid + 1.8 + 0.2 * j, r[1]], [raid + 2.6 + 0.2 * j, r[1]], [raid + 4.2 + 0.2 * j, r[2]]], tt, w);
          walk(cossacks, j, w, F * p, t + j, { yaw: w.go ? undefined : LEFT, turn: 1 });
          dust(dirt, 5 * j, 5, w, time, 1.8 * U * p);
          if (j === 0) above(raidAt, on(26, 8), 1.4 * F);
        }
        REAR.forEach((k, j) => {
          const m = army.members[k], home = homeOf(k, AT);
          if (!acts(k, AT, [[0.01, home]], tt, w)) return;
          if (tt > T_ON) { army.slot(k, army.headNow(), w); w.go = tt < T_ON + 5; w.v = PUSH / 5 * U; }
          const aim = Math.max(...T_RAID.map(r => bump(tt, r + 0.8, r + 3.6)));
          walk(m.c, m.i, w, F, t + k * 0.37, { yaw: aim > 0 ? turnTo(w.yaw, RIGHT, Math.min(1, aim * 3)) : undefined, arms: [0, AIM * Math.min(1, aim * 3)] });
          if (aim > 0.5) flash = Math.max(flash, shoot(smokeC, 7 * j, w, RIGHT, T_RAID.map(r => r + 1.6 + 0.3 * j), tt, p));
        });
        fx.flash = Math.max(fx.flash, 0.08 * flash);
        above(headAt, army.slot(0, army.headNow(), {}), 1.3 * F);
        this.focus.copy(on(6, 2));
        tell(this, t, local, [[0, raidAt, 'n'], [T_SNOW, gunAt, 'n'], [T_COUNT, headAt, 'n']]);
      } }));
  }

  // ---- VIII. The Berezina. The eye looks north over the river, which runs down the picture from the far left. The
  // column comes in from the right and halts on the east bank; the corps of the north have come in to it. Downstream,
  // near the eye, the burnt bridge of Borisov; Russian guns on the far bank to the left. Engineers wade into the river
  // and build two bridges of trestles, standing in the water; the column crosses them under fire, from right to left.
  // Two are still on the east bank when the bridges are set on fire, and they are left there.
  {
    const g = S.group(), AT = kmOf('The Berezina'), c = CROSS.berezina, { on, RIGHT, LEFT, TOWARD } = sight('The Berezina');
    const T_WADE = 3, T_BUILT = 9.5, T_CROSS = 10, T_FIRE = 16, T_SINK = 21, PUSH = 26;
    ribbon(g, BEREZINA, WATER, { colour: [0.40, 0.50, 0.60], power: 1, inner: 0.5, ripple: 0.12 });     // (open water, dark between banks of snow)
    const lay = bridges(g, c, 'trestle', { bays: 3 });
    const broken = crowd(g, S.fig('trestle'), 3, { tints: CHAR }), engineers = crowd(g, S.fig('pontonnier'), 6, { tints: TINTS });
    const guns = crowd(g, S.fig('gun'), 2), russians = crowd(g, S.fig('russian'), 4, { tints: GREENS }), smokeC = crowd(g, K.puff([0.86, 0.85, 0.82], 2), 14, { cast: false });
    const flames = crowd(g, K.flame(), 4, { cast: false }), burnC = crowd(g, K.puff([0.38, 0.36, 0.34], 3), 40, { cast: false });
    // Borisov's bridge, downstream, nearer the eye: three bays, burnt, one fallen in
    const BRIDGE = P(28.45, 54.265), BY = facing(P(28.414, 54.271), P(28.471, 54.261)) + Math.PI / 2;
    const BAYS = [-1, 0, 1].map(j => step(BRIDGE, BY, j * BAY));
    // the engineers: from the east bank into the river, each under a bay
    const BANK = army.lateral(c.km - c.half - 2.2, 0, {}), SPOTS = lay.bays.map(b => b), WAIT = rank(step(BANK, RIGHT, 2), TOWARD, 6, 2.4);
    const GUNS = [on(-42, 18), on(-46, 10)], RUSS = [on(-38, 22), on(-41, 14), on(-44, 6), on(-48, 2)];
    // the two left behind: of the corps of the north, at the back of the column, who never reach the bridges
    const LEFTB = army.members.map((m, k) => k).filter(k => army.members[k].north).slice(1);
    const STAY = LEFTB.map(k => homeOf(k, AT));
    LEFTB.forEach((k, j) => { army.dies[k] = c.km - 0.5; army.fellAt.set(k, { x: STAY[j].x, z: STAY[j].z, yaw: STAY[j].yaw + Math.PI }); });
    const w = {}, riverAt = new V(), workAt = new V(), fireAt = new V();
    add(withArmy({ key: keyOf('The Berezina'), centre: on(0, 0), radius: 0.06, group: g, rest: 14, focus: new V(),
      update({ t, local, p, time, fx }) {
        const s = F * p, tt = hurried(t, AT);
        pushFrom(AT, PUSH * ss(tt, T_CROSS, T_CROSS + 8), local);
        const burn = ss(tt, T_FIRE, T_FIRE + 2);
        lay(p, ss(tt, T_WADE + 2, T_BUILT), { burn, sinkBy: ss(tt, T_SINK, T_SINK + 3) });
        BAYS.forEach((q, j) => broken.put(j, q.x, gy(q.x, q.z) - (j === 1 ? 0.14 : 0.03) * BAY * U, q.z, BY + Math.PI / 2, BAY * U * p, 0, j === 1 ? 0.3 : 0));
        above(riverAt, BAYS[0], 0.8 * F);
        // the engineers wade in and stand in the water under the bays, chest deep
        SPOTS.forEach((b, k) => {
          along([[0, WAIT[k]], [T_WADE + 0.3 * k, WAIT[k]], [T_WADE + 3 + 0.3 * k, b]], tt, w);
          const deep = ss(Math.hypot(w.x - BANK.x, w.z - BANK.z) / U, 1.5, 5) * 0.48;
          walk(engineers, k, w, s, t + k, { y: gy(w.x, w.z) - deep * s, yaw: w.go ? undefined : facing(b, BANK) });
        });
        above(workAt, SPOTS[1], 1.0 * F);
        // the Russian guns on the far bank fire on the crossing
        let flash = 0;
        GUNS.forEach((q, k) => { stand(guns, k, q, RIGHT - 0.3, 0.8 * s); flash = Math.max(flash, shoot(smokeC, 7 * k, q, RIGHT - 0.3, [T_CROSS + 0.5 + 1.1 * k, T_CROSS + 3.5 + 1.1 * k, T_CROSS + 6.5 + k, T_FIRE + 1 + k], tt, p, true)); });
        RUSS.forEach((q, k) => stand(russians, k, q, RIGHT - 0.2, s));
        fx.flash = Math.max(fx.flash, 0.1 * flash);
        // those left behind stand on the bank, and sink down at the last
        if (S.told() > AT - 0.5) LEFTB.forEach((k, j) => {
          const m = army.members[k];
          army.lend(k);
          const f = ss(tt, T_SINK + 2 + 0.8 * j, T_SINK + 3 + 0.8 * j);
          if (f > 0) down(m.c, m.i, STAY[j], STAY[j].yaw + Math.PI, F, f, false);
          else stand(m.c, m.i, STAY[j], STAY[j].yaw + (tt > T_FIRE ? Math.PI : 0), F);
        });
        // the bridges burn
        lay.bays.forEach((b, j) => {
          if (j >= 4) return;
          const on1 = burn * (1 - ss(tt, T_SINK + 2, T_SINK + 4));
          if (on1 > 0) fire(flames, j, b.x, c.deck, b.z, 0.5 * s * on1, time); else flames.hide(j);
          plume(burnC, 10 * j, 10, b.x, c.deck + 0.2 * s, b.z, time, { on: on1, rise: 26 * U, size: 1.6 * U, seed: j * 0.37 });
        });
        above(fireAt, lay.bays[1], 1.0 * F);
        this.focus.copy(on(0, 0));
        tell(this, t, local, [[0, riverAt, 'ne'], [T_WADE, workAt, 'n'], [T_FIRE, fireAt, 'n']]);
      } }));
  }

  // ---- IX. Smorgon. The eye looks north over the snow. Of the army there is Ney, and Napoleon riding beside him. A
  // sleigh waits on the road ahead; Napoleon rides to it, gets down, goes in, and it drives away west, to the left.
  // Off the road to the right, the fires of the night: men lie frozen about them, and Cossacks lead away two who are
  // still on their feet.
  {
    const g = S.group(), AT = kmOf('Smorgon'), { on, RIGHT, LEFT, AWAY } = sight('Smorgon');
    const T_DOWN = 4.5, T_IN = 7, T_GO = 8, T_COLD = 10, T_NIGHT = 14;
    const sleigh = crowd(g, S.fig('sleigh')), grey = crowd(g, S.fig('grey_horse')), nap = crowd(g, S.fig('napoleon'));
    const logsC = crowd(g, K.logs(), 3), flames = crowd(g, K.flame(), 3, { cast: false }), puffs = crowd(g, K.puff([0.56, 0.54, 0.52], 1), 30, { cast: false });
    const frozen = crowd(g, S.fig('fusilier'), 7, { tints: TINTS }), stragglers = crowd(g, S.fig('fusilier'), 2, { tints: TINTS.slice(3) });
    const cossacks = crowd(g, S.fig('cossack'), 2), dirt = crowd(g, K.puff([0.90, 0.90, 0.92], 2), 10, { cast: false });
    const SLEIGH = army.lateral(AT + 13, 0, {}), DOOR = army.lateral(AT + 7.8, -2.4, {}), DISMOUNT = army.lateral(AT + 4.5, -6.5, {});
    const SLEIGH_OFF = army.lateral(AT + 120, 0, {});
    army.napoleonLeaves(AT + 0.5);
    const FIRES = [on(16, 8), on(26, 13), on(21, 21)];
    const LYING = [[0, 0.6, 2.6], [0, 3.6, 3.0], [1, 1.2, 2.4], [1, 4.0, 2.8], [1, 5.6, 2.2], [2, 2.0, 2.6], [2, 4.6, 2.7]].map(([f, a, d]) => ({ q: near(FIRES[f], Math.cos(a) * d, Math.sin(a) * d), yaw: a + Math.PI }));
    const HUDDLE = [near(FIRES[2], -2.4, 0.6), near(FIRES[2], 1.6, 2.2)];
    const COSS = [on(40, 70), on(46, 72)], NEAR = [step(HUDDLE[0], 0.4, 3.4), step(HUDDLE[1], 0.6, 3.6)];
    const w = {}, napW = {}, sleighAt = new V(), coldAt = new V(), fireAt = new V();
    add(withArmy({ key: keyOf('Smorgon'), centre: on(4, 2), radius: 0.06, group: g, rest: 12, focus: new V(),
      update({ t, local, p, time }) {
        const s = F * p, tt = hurried(t, AT);
        // the sleigh waits, and when he is in it drives away west along the road
        along([[0, SLEIGH], [T_GO, SLEIGH], [T_GO + 9, SLEIGH_OFF]], tt, w);
        walk(sleigh, 0, w, s, t);
        above(sleighAt, w, 1.0 * F);
        // Napoleon rides to it from beside the column, gets down from his grey, and goes in
        const nw = napoleonAt(AT, [[1, army.napSlot(AT, {})], [T_DOWN - 0.4, DISMOUNT], [T_DOWN, DISMOUNT]], tt, napW);
        const off = ss(tt, T_DOWN, T_DOWN + 0.6);
        if (nw && tt < T_DOWN) { walk(army.crowds.napoleon, 0, nw, F, t); grey.hide(0); nap.hide(0); }
        else if (tt >= T_DOWN) {
          if (nw) army.crowds.napoleon.hide(0);
          stand(grey, 0, DISMOUNT, napW.yaw ?? DISMOUNT.yaw, s);
          const foot = step(DISMOUNT, (napW.yaw ?? DISMOUNT.yaw) - Math.PI / 2, 1.2);
          along([[T_DOWN, foot], [T_DOWN + 0.6, foot], [T_IN, DOOR]], tt, w);
          if (nw && tt < T_IN) walk(nap, 0, w, F, t, { lift: 0.42 * (1 - off) }); else nap.hide(0);
        } else { grey.hide(0); nap.hide(0); }
        // the fires of the night: men lie frozen about them; two stand there still, and are led away by Cossacks
        FIRES.forEach((q, k) => { campfire(logsC, flames, k, q, s, time, k === 1 ? 0 : 0.8); plume(puffs, 10 * k, 10, q.x, q.y + 0.2 * s, q.z, time, { rise: 18 * U, size: 1.0 * U, seed: k * 0.3, on: k === 1 ? 0.3 : 1 }); });
        LYING.forEach((l, k) => fallen(frozen, k, l.q, l.yaw, s, 1, { lie: lyingAt(l.q, l.yaw, s) }));
        above(fireAt, FIRES[0], 0.8 * F);
        COSS.forEach((q, k) => {
          along([[0, q], [T_NIGHT + 0.5 + 0.3 * k, q], [T_NIGHT + 3.5 + 0.3 * k, NEAR[k]], [T_NIGHT + 5 + 0.3 * k, NEAR[k]], [T_NIGHT + 10 + 0.3 * k, q]], tt, w);
          walk(cossacks, k, w, s, t + k, { turn: 1 });
          dust(dirt, 5 * k, 5, w, time, 1.6 * U * p);
        });
        HUDDLE.forEach((q, k) => {
          const away = step(COSS[k], facing(COSS[k], q), 5);
          along([[0, q], [T_NIGHT + 5 + 0.3 * k, q], [T_NIGHT + 10.5 + 0.3 * k, away]], tt, w);
          walk(stragglers, k, w, s, t + k, { yaw: w.go ? undefined : facing(q, FIRES[2]), turn: 1 });
        });
        above(coldAt, army.slot(0, AT, {}), 1.3 * F);
        this.focus.copy(on(8, 4));
        tell(this, t, local, [[0, sleighAt, 'n'], [T_COLD, coldAt, 'n'], [T_NIGHT, fireAt, 'n']]);
      } }));
  }

  // ---- X. Kovno. The eye looks west over the frozen Niemen, the town on the right. Ney, the last of the army, comes up
  // from the eye and crosses the ice to the left; Cossacks come after him to the bank. On the far side he turns, brings
  // up his musket and fires, and they turn back. He stays there, at the end of the road, while the chart is shown.
  {
    const g = S.group(), AT = kmOf('Kovno'), c = CROSS.kovno, { on, RIGHT, LEFT, TOWARD } = sight('Kovno');
    const T_CROSS = 2, T_TURN = 10.5, T_FIRE = 13, ADV = END_ROAD - AT;
    ribbon(g, NIEMEN, WATER, { colour: [0.84, 0.89, 0.96], ripple: 0, inner: 0.7 });
    const homes = town(g, { at: on(14, 7), r: 12, pitch: 3.6, yaw: 0.35, seed: 17, trees: 0.15,
      kinds: [['izba', 0.48, 4], ['town_house', 0.52, 1.6], ['church', 0.6, 0.6]], clear: [...roadSide(AT - 40, END_ROAD, 10), [army.lateral(c.km, 0, {}), WATER + 7]] });
    const cossacks = crowd(g, S.fig('cossack'), 3), dirt = crowd(g, K.puff([0.90, 0.90, 0.92], 2), 15, { cast: false }), smokeC = crowd(g, K.puff([0.86, 0.85, 0.82], 2), 7, { cast: false });
    const BANK = army.lateral(c.km - WATER - 3.5, 0, {});
    // (they ride back only some way, and stand: ridden on past the eye they would take the lens's focus with them)
    const CHASE = [-1, 0, 1].map(j => ({ from: army.lateral(AT - 70, 3.5 * j, {}), to: army.lateral(c.km - WATER - 3.2 - 1.2 * Math.abs(j), 3.8 * j, {}),
      back: army.lateral(c.km - WATER - 30 - 1.2 * Math.abs(j), 3.6 * j, {}) }));
    const END = army.lateral(END_ROAD, 0, {});
    const w = {}, iceAt = new V(), neyAt = new V();
    add(withArmy({ key: keyOf('Kovno'), centre: on(0, 0), radius: 0.06, group: g, rest: 15, focus: new V(), span: [-0.56, 1.56],
      update({ t, local, p, time, fx }) {
        const s = F * p, tt = hurried(t, AT), adv = ADV * ss(tt, T_CROSS, T_CROSS + 7.5);
        pushFrom(AT, adv, Math.min(0, local));
        homes(p);
        above(iceAt, army.lateral(c.km, 0, {}), 0.6 * F);
        // the Cossacks ride up the road after him, to the bank, and turn back when he fires; a way off they stop, and
        // turn round to watch him
        CHASE.forEach((ch, k) => {
          const halt = T_FIRE + 4.4 + 0.3 * k;
          along([[0, ch.from], [T_CROSS + 1 + 0.3 * k, ch.from], [T_TURN + 1 + 0.3 * k, ch.to], [T_FIRE + 1.2 + 0.3 * k, ch.to], [halt, ch.back]], tt, w);
          const yaw = w.go ? undefined : tt < halt ? facing(ch.to, END) : turnTo(w.yaw, facing(ch.back, END), ss(tt, halt, halt + 0.8));
          walk(cossacks, k, w, s, t + k, { yaw, turn: 1 });
          dust(dirt, 5 * k, 5, w, time, 1.6 * U * p);
        });
        // Ney: the column is he; on the far side he turns, aims and fires
        const m = army.members[0];
        if (tt > T_CROSS + 7.5 && army.eased(0, AT, w)) {
          const at = army.slot(0, army.headNow(), {}), back = facing(at, BANK), turn = ss(tt, T_TURN, T_TURN + 0.8), aim = ss(tt, T_TURN + 1, T_TURN + 1.9) * (1 - ss(tt, T_FIRE + 3.5, T_FIRE + 4.5));
          w.x = at.x; w.z = at.z; w.go = false;
          stand(m.c, m.i, at, turnTo(at.yaw, back, turn), s, { arms: [0, AIM * aim] });
          w.yaw = back;
          fx.flash = Math.max(fx.flash, 0.1 * shoot(smokeC, 0, at, back, [T_FIRE], tt, p));
        }
        above(neyAt, army.slot(0, army.headNow(), {}), 1.3 * F);
        this.focus.copy(on(0, 0));
        tell(this, t, local, [[0, iceAt, 'n'], [T_TURN, neyAt, 'n'], [T_FIRE + 3, neyAt, 'n']]);
      } }));
  }

  // ---- the afterword, Minard's chart: the page's heading stands in the open ground south of the bands, east of the
  // Dnieper, and keeps off his title, which the chart writes above them (chart.py, TITLE_AT)
  {
    const keep = [], head = P(32.3, 54.0);
    for (let lo = 28.0; lo <= 32.8; lo += 0.4) for (let la = 55.95; la <= 56.66; la += 0.175) { const q = P(lo, la); keep.push(q.x, gy(q.x, q.z), q.z); }
    add({ key: last + 1, centre: P(30.4, 56.3), radius: 0, group: S.group(), keep: new Float32Array(keep), head: new V(head.x, gy(head.x, head.z), head.z), update() {} });
  }

  // ---- the army on the road: added last, so that the scenes of the stops have borrowed whom they need before it walks the rest
  add({ key: 0, centre: new V(), radius: 0.04, group: army.g, span: [-0.56, last + 1.56], dim: 0,
    update({ t, p, dt, time }) { army.march(t, dt, p, time); } });

  const lineup = new URLSearchParams(location.search).get('lineup');
  if (lineup !== null) {
    // the sculpted pieces, stood in a row at the first stop to judge their shapes: ?lineup all small, ?lineup=2 the third six large
    const names = ['fusilier', 'fusilier_fire', 'grenadier', 'ney', 'ney_fire', 'napoleon', 'pontonnier', 'russian', 'russian_fire', 'napoleon_horse', 'cuirassier', 'lancer',
      'cossack', 'horse', 'grey_horse', 'gun', 'wagon', 'sleigh', 'izba', 'church', 'cathedral', 'bell_tower', 'kremlin_wall', 'kremlin_tower', 'town_house', 'redoubt',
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
