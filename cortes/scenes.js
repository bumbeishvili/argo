// The scenes of the road to Tenochtitlan: what is acted out on the map at each stop, and which line of the tale goes with it.
// What a scene is, and the shared ways of acting, are described in engine/stagecraft.js.
import { stagecraft } from '../engine/stagecraft.js';

export function makeScenes(S) {
  const { K, THREE, C, U, V, TAU, clamp01, lerp, sm, seg, ss, bump, gy, P, near, facing, turnTo, rnd, scenes, crowd, add, along, place, walk, stand, handOf,
    HAIL, LOW, wave, beat, fight, lyingAt, fallen, LAND, G, gangway, leap, SMALL, wayFrom, homeBy, smoke, plume, tell, above } = stagecraft(S);
  const F = 7.5 * U;                                  // how tall a figure stands on this map, as on the Argo's
  const keyOf = S.keyOf, last = S.stops.length, kmOf = name => S.stops[keyOf(name) - 1].km;
  const SEA_END = kmOf('Cempoala');                   // where the road by sea ends: from here the company walks

  // cloth: the Spaniards' doublets in thin washes of madder, woad, walnut and undyed wool; the cotton of Mexico white,
  // or dyed with cochineal, indigo and ochre
  const TINTS = [[0.88, 0.72, 0.64], [0.74, 0.76, 0.80], [0.80, 0.72, 0.60], [0.92, 0.90, 0.84], [0.70, 0.62, 0.56], [0.84, 0.80, 0.68]];
  const COTTONS = [[1.0, 1.0, 1.0], [0.96, 0.90, 0.78], [0.92, 0.80, 0.72], [0.86, 0.88, 0.90], [1.0, 0.95, 0.86]];
  const REDS = [[1.0, 0.86, 0.80], [0.96, 0.78, 0.72], [1.0, 0.92, 0.88]];
  const CROSS = 1.4;                                  // how long one takes between the deck and the shore
  const v1 = new V(), v2 = new V();
  /** A walker's place on a straight way from a to b, f of the way along. */
  const between = (a, b, f, out) => { out.x = lerp(a.x, b.x, f); out.z = lerp(a.z, b.z, f); out.yaw = facing(a, b); out.go = f > 0 && f < 1; return out; };
  /** One who goes ashore over the plank at tDown and back aboard at tUp, from and to q. True while on the plank or aboard. */
  function crossing(c, i, deck, q, tDown, tUp, t, s, o = {}) {
    const down = seg(t, tDown, tDown + CROSS), up = seg(t, tUp, tUp + CROSS);
    if (down < 1) { leap(c, i, deck, q, down, down > 0 ? s : 0, { from: SMALL, ...o }); return true; }
    if (up > 0) { leap(c, i, q, deck, up, up < 1 ? s : 0, { to: SMALL, ...o }); return true; }
    return false;
  }
  /** A walk out from q and back: marks [[t, place], ...] that start and end at q, the last one before tUp. */
  const outAndBack = (q, tDown, marks, tUp) => [[tDown + CROSS, q], ...marks, [tUp, q]];
  const BEFORE = -1e9;                                // (for one who comes to the ship from the shore, and was never aboard)
  /** One of a landing party: down the plank at tDown, along `marks` ([[t, place], ...]) once ashore, back aboard at tUp.
      Fills w for walk(); false while crossing() has put it on the plank or aboard. */
  function ashore(c, i, deck, tDown, marks, tUp, t, s, w) {
    if (crossing(c, i, deck, G.foot, tDown, tUp, t, s)) return false;
    along(tDown === BEFORE ? [...marks, [tUp, G.foot]] : outAndBack(G.foot, tDown, marks, tUp), t, w);
    return true;
  }
  /** n places in a rank about q, `apart` km from one another, across the way `yaw` faces; every other one `stagger` km
      further back. */
  const rank = (q, yaw, n, apart, stagger = 0) => Array.from({ length: n }, (_, k) => {
    const across = (k - (n - 1) / 2) * apart, back = (k % 2) * stagger, side = yaw + Math.PI / 2;
    return near(q, Math.cos(side) * across - Math.cos(yaw) * back, -Math.sin(side) * across + Math.sin(yaw) * back);
  });
  const NORTH = Math.PI / 2, SOUTH = -Math.PI / 2, EAST_OF = 0, WEST_OF = Math.PI, NONE = [];
  /** The place km from q the way yaw faces. */
  const step = (q, yaw, km) => near(q, Math.cos(yaw) * km, -Math.sin(yaw) * km);
  /** What the eye sees at a stop, as its camera (cam, look) has it: on(r, f) is the place r km to the right of the place
      `beyond` km past the middle of the picture, and f km further off (figures stand up from their feet, so a scene whose
      ground is set a little short of the middle, `beyond` < 0, fills the middle); RIGHT, LEFT, AWAY and TOWARD are the
      ways to face to look so;
      seen(x, y, z) whether a point is in the picture, or near its edge, in a window WIDE times as broad as it is tall. */
  const WIDE = 1.8;
  function sight(name, beyond = 0) {
    const st = S.stops[keyOf(name) - 1], h = st.cam[0] * Math.PI / 180, e = st.cam[1] * Math.PI / 180, d = st.cam[2];
    const mid = new V(st.look[0], 0, -st.look[1]), fx = Math.sin(h), fz = -Math.cos(h), rx = -fz, rz = fx;
    mid.y = gy(mid.x, mid.z);
    const eye = new V(mid.x - fx * d * Math.cos(e), mid.y + d * Math.sin(e), mid.z - fz * d * Math.cos(e));
    const ahead = mid.clone().sub(eye).normalize(), right = new V(rx, 0, rz), up = new V().crossVectors(right, ahead), v = new V();
    const tv = Math.tan(S.fov / 2 * Math.PI / 180) * 1.25, th = tv * WIDE;
    const seen = (x, y, z) => { v.set(x - eye.x, y - eye.y, z - eye.z); const a = v.dot(ahead); return a > 0 && Math.abs(v.dot(right)) < a * th && Math.abs(v.dot(up)) < a * tv; };
    const on = (r, f) => { const x = mid.x + (rx * r + fx * (f + beyond)) * U, z = mid.z + (rz * r + fz * (f + beyond)) * U; return new V(x, gy(x, z), z); };
    const way = (x, z) => Math.atan2(-z, x);
    return { mid, on, seen, RIGHT: way(rx, rz), LEFT: way(-rx, -rz), AWAY: way(fx, fz), TOWARD: way(-fx, -fz) };
  }

  /** A town, laid out once in blocks along its streets: o.at its middle; o.r how far it reaches (km), with a ragged
      edge; o.pitch one block (km); o.yaw the way its streets run; o.square: the open square at its middle (km across);
      o.kinds [[piece, size (of a figure's height), how often], ...]; o.clear [[place, km], ...]: where nothing may stand
      (where the action is); o.keep(q): any other test a lot must pass; o.wet: it may stand on a lake (Tenochtitlan's
      houses stood on the water); o.trees: the share of lots left as a garden with a tree. A house stands level, set
      into the ground under it a little more than halfway up from the lowest of it to the highest, its footing reaching
      down to the lowest (the map's relief is raised, and its plains are seldom flat); a lot too steep for that is a
      garden.
      Returns put(p), which sets every piece of it, p of its full size. */
  function town(g, o) {
    const { at, r, pitch, yaw = 0, square = 0, kinds, clear = [], keep = () => true, wet = false, trees = 0.2, seed = 1 } = o;
    const lots = kinds.map(() => []), gardens = [], c = Math.cos(yaw), sn = Math.sin(yaw), n = Math.ceil(r / pitch) + 1;
    const all = kinds.reduce((a, k) => a + k[2], 0);
    let k = 0;
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      k++;
      const e = (i + (rnd(k, seed) - 0.5) * 0.25) * pitch, so = (j + (rnd(k, seed + 7) - 0.5) * 0.25) * pitch, d = Math.hypot(e, so);
      if (d > r * (0.8 + 0.4 * rnd(k, seed + 3)) || d < square / 2) continue;
      const q = near(at, e * c + so * sn, -e * sn + so * c);
      if (clear.some(([p, far]) => Math.hypot(q.x - p.x, q.z - p.z) < far * U) || !keep(q)) continue;
      let pick = 0, w = rnd(k, seed + 11) * all;
      while (w > kinds[pick][2]) w -= kinds[pick++][2];
      const size = kinds[pick][1] * F * (0.9 + 0.2 * rnd(k, seed + 19)), half = 0.55 * size;
      const hs = [[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 0]].map(([a, b]) => gy(q.x + a * half, q.z + b * half));
      const top = Math.max(...hs), low = Math.min(...hs);
      if (!wet && low < LAND) continue;
      const lot = { x: q.x, y: lerp(low, top, 0.55), z: q.z, yaw: yaw + Math.PI / 2 * Math.floor(rnd(k, seed + 5) * 4), size };
      if (top - low > 0.36 * size || rnd(k, seed + 17) < trees) gardens.push({ ...lot, y: hs[4], size: F * (0.55 + 0.25 * rnd(k, seed + 23)) });
      else lots[pick].push(lot);
    }
    const crowds = kinds.map(([name], m) => lots[m].length ? crowd(g, S.fig(name), lots[m].length, { scenery: true }) : null);
    const grove = gardens.length ? crowd(g, S.fig('tree'), gardens.length, { scenery: true }) : null;
    return p => {
      lots.forEach((list, m) => list.forEach((h, i) => crowds[m].put(i, h.x, h.y, h.z, h.yaw, h.size * p)));
      gardens.forEach((h, i) => grove.put(i, h.x, h.y, h.z, h.yaw, h.size * p));
    };
  }
  /** Arrows loosed in volleys: each of `from` shoots at its own one of `to` every `every` seconds between t0 and t1 (the
      archers a little apart in time); an arrow flies 1.1 s in an arc `high` km at its top, and is gone where it lands. */
  const FLIGHT = 1.1;
  function volley(c, first, from, to, t, t0, t1, every, size, high = 5) {
    from.forEach((a, k) => {
      const b = to[k % to.length], since = t - t0 - (k % 4) * 0.21, f = (((since % every) + every) % every) / FLIGHT;
      if (since < 0 || f >= 1 || t - f * FLIGHT > t1) { c.hide(first + k); return; }
      const ya = gy(a.x, a.z) + 0.85 * F, yb = gy(b.x, b.z) + 0.1 * F, far = Math.hypot(b.x - a.x, b.z - a.z);
      const y = lerp(ya, yb, f) + 4 * high * U * f * (1 - f), rise = (yb - ya) + 4 * high * U * (1 - 2 * f);
      c.put(first + k, lerp(a.x, b.x, f), y, lerp(a.z, b.z, f), facing(a, b), size, Math.atan2(rise, far));
    });
  }
  /** Gun smoke: a gun fired at `when` (a list of moments) from its muzzle at q, facing yaw: a burst of puffs that
      drives forward, swells, rises a little and thins away. Returns how bright the flash is now (0..1). */
  function gunfire(c, first, n, q, yaw, t, when, size) {
    let flash = 0;
    const last = when.reduce((m, w) => t >= w ? w : m, -1e9), f = (t - last) / 2.8;
    for (let k = 0; k < n; k++) {
      if (f < 0 || f >= 1) { c.hide(first + k); continue; }
      const out = size * (0.4 + 2.2 * Math.sqrt(f) * (0.6 + 0.4 * rnd(k, 5))), side = size * 0.6 * (rnd(k, 9) - 0.5) * f;
      c.put(first + k, q.x + Math.cos(yaw) * out + Math.sin(yaw) * side, q.y + size * (0.15 + 0.6 * f * rnd(k, 13)), q.z - Math.sin(yaw) * out + Math.cos(yaw) * side,
        k * 1.7, size * (0.35 + 0.9 * f) * Math.min(1, f * 12));
      c.thin(first + k, Math.pow(f, 1.3));
    }
    if (last > -1e9) flash = 1 - seg(t, last, last + 0.2);
    return flash;
  }
  /** The places of two lines of battle meeting at `mid`: ours facing `yaw`, theirs facing back, each line running across
      the way it faces, APART km between neighbours. ours: our front rank (n); wings: just beyond its ends (for guns);
      theirs: their two ranks (m each, the front first); archers (a) behind them; waiting: where their ranks stand
      before they come on, `back` km further off. */
  const APART = 3.8;
  function lines(mid, yaw, n, m, a, back = 11) {
    const away = yaw + Math.PI, wide = rank(step(mid, away, 2.4), yaw, n + 4, APART);
    const theirs = [...rank(step(mid, yaw, 1.3), away, m, APART), ...rank(step(mid, yaw, 4.4), away, m, APART, 0.6)];
    return { ours: rank(step(mid, away, 1.3), yaw, n, APART), wings: [wide[0], wide.at(-1)], theirs,
      archers: rank(step(mid, yaw, 12), away, a, 5), waiting: theirs.map(q => step(q, yaw, back)) };
  }
  /** One of the enemy in a battle, the k-th (copy i of crowd c): it stands at `wait`, comes on to q at tOn, trades blows
      there until tBreak if it is in the front rank, and then goes to `off`; or it falls at `fell`, and lies there. yaw:
      the way it faces the foe. */
  function foe(c, i, k, { q, wait, off, yaw, front, fell }, tOn, tBreak, t, s, w) {
    if (fell !== undefined && t > fell) { fallen(c, i, q, yaw, s, ss(t, fell, fell + 0.8), { lie: lyingAt(q, yaw, s) }); return; }
    const go = tBreak + 0.12 * k;
    along([[0, wait], [tOn - 2.4 + 0.08 * k, wait], [tOn + 0.2 + 0.08 * k, q], [go, q], [go + 4.0, off]], t, w);
    if (front && !w.go && t > tOn && t < tBreak) { fight(c, i, q, yaw, s, beat(t, 1.3, 0.37 * k), beat(t, 1.3, 0.37 * k + 0.5), ss(t, tOn + 0.2, tOn + 0.8)); return; }
    walk(c, i, w, s, t + k, { yaw: w.go ? undefined : t > go ? yaw + Math.PI : yaw, turn: 1, arms: [LOW, 0] });
  }
  /** A gun fired at the moments `shots` from where w stands, facing yaw: its smoke (copies first.. of `smoke`, seven to a
      gun); big: a cannon, else an arquebus. Returns how bright its flash is now. */
  const muzzleAt = new V();
  const shoot = (smoke, first, w, yaw, shots, t, p, big) => gunfire(smoke, first, 7, above(muzzleAt, step(w, yaw, (big ? 0.7 : 0.62) * F * p), (big ? 0.35 : 0.78) * F * p),
    yaw, t, shots, (big ? 2.4 : 1.6) * U * p);
  /** Dust kicked up behind a horse at a gallop (w from along, its pace in w.v): puffs that hang and thin where it passed. */
  function dust(c, first, n, w, t, size) {
    for (let k = 0; k < n; k++) {
      const f = ((t * 1.6 + k / n) % 1), back = f * 2.2 * size, on = w.go && w.v > 3 * U ? 1 : 0;
      c.put(first + k, w.x - Math.cos(w.yaw) * back + size * 0.3 * (rnd(k, 3) - 0.5), gy(w.x, w.z) + size * 0.12 * (1 + f), w.z + Math.sin(w.yaw) * back + size * 0.3 * (rnd(k, 7) - 0.5),
        k * 2.1, size * (0.25 + 0.5 * f) * on * Math.min(1, f * 8));
      c.thin(first + k, 0.35 + 0.65 * f);
    }
  }

  // ---- the company on the road on foot. Whoever walks it is one of these, in this order from the front: Cortés, his
  // standard, the horsemen, Malintzin and Aguilar, the friar, the soldiers, the arquebusiers, the gun, the porters and
  // the Totonac warriors; from
  // Tlaxcala a file of Tlaxcalan warriors walks beside them. Each scene on the road borrows those it needs (lend),
  // and puts them back where the column would have them (slot) when it is done.
  const company = (() => {
    const g = S.group();
    const ROLES = [['cortes_horse', 1], ['alferez', 1], ['rider', 2, TINTS], ['malintzin', 1], ['aguilar', 1], ['friar', 1], ['soldier', 4, TINTS], ['pikeman', 3, TINTS.slice(2)],
      ['arquebusier', 2, TINTS], ['cannon', 1], ['porter', 4, COTTONS], ['maya', 3, COTTONS], ['tlaxcalan', 6, REDS]];
    const CARRY = { arquebusier: [-1.1, -1.1] };      // how those with something in their hands carry it on the march (arms, as to arms())
    const crowds = {}, members = [];
    for (const [name, n, tints] of ROLES) {
      crowds[name] = crowd(g, S.fig(name), n, tints ? { tints } : {});
      for (let i = 0; i < n; i++) members.push({ c: crowds[name], i, name, ally: name === 'tlaxcalan' });
    }
    const N = members.filter(m => !m.ally).length, ROW = 3.0, ROWS = Math.ceil(N / 3), ALLY = members.findIndex(m => m.ally);
    const a = new V(), b = new V();
    // where on the road the company waits to set out: OUTSIDE km on from the place nearest the town of the stop where it
    // goes ashore, clear of the town's houses
    const OUTSIDE = 16, town = P(...S.stops[keyOf('Cempoala') - 1].place), START = OUTSIDE + Array.from({ length: 121 }, (_, i) => SEA_END + i * 0.5)
      .reduce((m, k) => { S.onRoad(k, a); const d = Math.hypot(a.x - town.x, a.z - town.z); return d < m.d ? { k, d } : m; }, { k: SEA_END, d: Infinity }).k;
    // where it halts: short of the road's end on the causeway, where Moctezuma comes to meet it
    const HALT = 18, END = S.stops[last - 1].km - HALT;
    /** Where member k stands when the head of the column is at km `head` of the road: x, z, the way it faces, and how
        far it has walked (d, for its stride). The company walks three abreast, ROW km between ranks, the Tlaxcalans two
        abreast beside it; before the head has come to where they wait, the ranks stand there, and the head goes no
        further than END. Where the ground beside the road is water (a causeway) the ranks close in to it. */
    function slot(k, at, out) {
      const m = members[k], head = Math.min(at, END);
      let km, lat;
      if (m.ally) { const j = k - ALLY; km = Math.max(head - (0.5 + Math.floor(j / 2)) * ROW, START); lat = (5.2 + (j % 2) * 2.4) * U; }
      else {
        const row = Math.floor(k / 3), col = k % 3;
        km = Math.max(head - row * ROW, START + (ROWS - 1 - row) * ROW);
        lat = ((col - 1) * 2.4 + (row % 2 ? 0.4 : -0.4)) * U;
      }
      S.onRoad(km, a); S.onRoad(km + 1.5, b);
      const l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l;
      if (gy(a.x + nx * lat, a.z + nz * lat) < LAND) lat *= 0.25;
      out.x = a.x + nx * lat; out.z = a.z + nz * lat; out.yaw = facing(a, b); out.d = km * U;
      return out;
    }
    const lent = new Array(members.length).fill(false), w = {};
    // however fast the reader scrolls, the column's legs keep a marching pace: they swing as if it walked PACE km of
    // map a second, and no faster
    const PACE = 9;
    let was = null, walked = 0;
    const EASE = 10, there = {};                       // over how many km of the road a borrowed member is eased back into its place
    const self = { g, crowds, members, N, ALLY, START, END, lent, slot,
      /** Member k, put by a scene this frame: the column leaves it be. */
      lend(k) { lent[k] = true; return members[k]; },
      /** Member k acting in the scene of a stop at km `at` of the road, where w says: it is borrowed while the head of
          the column is there, and eased back into its place in the column over EASE km as the head walks on (or before
          it has come). Changes w to where it is to be; false when the column has it. */
      eased(k, at, w) {
        const f = ss(Math.abs(S.told() - at), 0, EASE);
        if (f >= 1) return false;
        lent[k] = true;
        if (f > 0) {
          // its legs go as far as it walks back to its place, and no further
          slot(k, S.told(), there);
          w.d = (w.d || 0) + f * Math.hypot(there.x - w.x, there.z - w.z);
          w.x = lerp(w.x, there.x, f); w.z = lerp(w.z, there.z, f); w.yaw = turnTo(w.yaw ?? there.yaw, there.yaw, f); w.go = true;
        }
        return true;
      },
      /** The column on the road, every member no scene has borrowed. Tlaxcalans walk with it from Tlaxcala on. */
      march(t, dt, p) {
        const head = Math.min(S.told(), END), moved = was === null ? 0 : Math.abs(head - was), v = dt > 0 ? moved / dt : 0;
        was = head;
        walked += Math.min(moved, PACE * Math.max(dt, 0));
        const joined = head >= kmOf('Tlaxcala') - 1;
        members.forEach((m, k) => {
          if (lent[k]) { lent[k] = false; return; }
          if (m.ally && !joined) { m.c.hide(m.i); return; }
          slot(k, head, w);
          w.go = v > 0.5; w.v = Math.min(v, PACE) * U; w.near = F; w.d = walked * U;
          walk(m.c, m.i, w, F * p, t + k * 0.37, { arms: CARRY[m.name] || (m.name === 'soldier' || m.name.startsWith('maya') || m.ally ? [LOW, 0] : undefined) });
        });
      } };
    return self;
  })();
  /** A scene in which the company acts: its figures are the scene's own where the page keeps words clear of the action,
      and when the page runs through the scene to learn where it goes (dry), the column stands with it. */
  const withCompany = sc => {
    const act = sc.update;
    sc.crowds = Object.values(company.crowds);
    sc.update = function (a) { act.call(this, a); if (a.dry) company.march(0, 0, a.p); };
    return sc;
  };
  const member = name => company.members.findIndex(m => m.name === name);
  const CORTES = member('cortes_horse'), MALINTZIN = member('malintzin'), AGUILAR = member('aguilar'), FRIAR = member('friar');
  const SOLDIERS = company.members.map((m, k) => m.name === 'soldier' || m.name === 'pikeman' ? k : -1).filter(k => k >= 0);
  const RIDERS = company.members.map((m, k) => m.name === 'rider' ? k : -1).filter(k => k >= 0);

  // ---- the fleet: ten ships besides the flagship, in her company from Cuba to the coast of Mexico. Under way they sail
  // in line astern of her, on the water she has sailed. At a stop they come to anchor well out, where they stand
  // neither between the eye and what is done there nor over it. At Cempoala they are run aground, and lie on the beach.
  const fleet = (() => {
    const SIZE = 0.55, N = 10, ships = Array.from({ length: N }, () => S.vessel(SIZE)), long = S.len * SIZE;
    const wet = (x, z, yaw, len) => [-0.5, 0, 0.5].every(f => gy(x + Math.cos(yaw) * len * f, z - Math.sin(yaw) * len * f) < LAND * 0.5);
    // in line: each LAG km behind the one before her, every other one up to SIDE km to one side of the track, as far as
    // the water there allows
    const LAG = 30, SIDE = 6, a = new V(), b = new V();
    function track(km, side, out) {
      S.onRoad(Math.max(0, km), a); S.onRoad(Math.max(0, km) + 4, b);
      const yaw = facing(a, b), px = Math.sin(yaw) * U, pz = Math.cos(yaw) * U;
      let lo = 0, hi = 1;
      if (wet(a.x + px * side, a.z + pz * side, yaw, long)) lo = 1;
      else for (let k = 0; k < 6; k++) { const m = (lo + hi) / 2; if (wet(a.x + px * side * m, a.z + pz * side * m, yaw, long)) lo = m; else hi = m; }
      out.set(a.x + px * side * lo, 0, a.z + pz * side * lo); out.yaw = yaw;
      return out;
    }
    // Where they anchor at a stop: of the places on the water in rings round where she comes in (RINGS km out, ROUND to a
    // ring), the nearest ones out of the picture there; a place in it counts SEEN times as far, and one near a place the
    // scene keeps clear (the way a canoe crosses) FAR times; no two nearer than APART km. At the first stop, where the
    // fleet gathering is the story, the other way about: the nearest in the picture.
    const RINGS = Array.from({ length: 12 }, (_, i) => 44 + 21 * i), ROUND = 40, SEEN = 12, FAR = 4, APART = 1.4 * long / U;
    const anchorages = new Map(), kept = new Map();
    function anchorage(stop) {
      if (anchorages.has(stop)) return anchorages.get(stop);
      const A = S.onRoad(stop.km, new V()), fore = S.onRoad(stop.km + 7, new V()), aft = S.onRoad(Math.max(0, stop.km - 7), new V());
      const yaw = facing(aft, fore), { seen } = sight(stop.name), gather = stop === S.stops[0], keep = kept.get(stop.name) || [], mast = 0.6 * long, bx = Math.cos(yaw) * long * 0.6, bz = -Math.sin(yaw) * long * 0.6;
      const spots = RINGS.flatMap(r => Array.from({ length: ROUND }, (_, i) => ({ x: A.x + Math.cos(TAU * i / ROUND) * r * U, z: A.z + Math.sin(TAU * i / ROUND) * r * U, r })))
        .filter(o => wet(o.x, o.z, yaw, long * 1.3))
        .map(o => {
          const inView = seen(o.x + bx, 0, o.z + bz) || seen(o.x - bx, 0, o.z - bz) || seen(o.x, mast, o.z), clash = keep.some(([q, km]) => Math.hypot(o.x - q.x, o.z - q.z) < km * U);
          return { ...o, yaw, score: o.r * (inView !== gather ? SEEN : 1) * (clash ? FAR : 1) };
        })
        .sort((m, n) => m.score - n.score);
      const chosen = spots.reduce((got, o) => got.length < N && got.every(e => Math.hypot(e.x - o.x, e.z - o.z) > APART * U) ? [...got, o] : got, []);
      anchorages.set(stop, chosen);
      return chosen;
    }
    const ANCHOR = [15, 120], sea = S.stops.filter(st => st.km <= SEA_END);   // over how many km before a stop (and after it) they come to anchor
    /** Ship j's place now: in line astern of the flagship under way (before her turn comes, at anchor off the cape where
        the fleet gathered), and at her anchorage near each stop, eased between the two over ANCHOR km, or over less where
        the next stop is near: a stop's pull ends halfway to the stop beside it, so that none reaches into another's. */
    function station(j, out) {
      const km = S.sail.km - (j + 1) * LAG, home = anchorage(sea[0])[j];
      track(km, (j % 2 ? 1 : -1) * SIDE, out);
      if (home) { const f = ss(km, -12, 12); out.x = lerp(home.x, out.x, f); out.z = lerp(home.z, out.z, f); out.yaw = turnTo(home.yaw, out.yaw, f); }
      for (const [n, stop] of sea.entries()) {
        const d = S.sail.km - stop.km, gap = d < 0 ? (n ? stop.km - sea[n - 1].km : Infinity) : (n < sea.length - 1 ? sea[n + 1].km - stop.km : Infinity);
        const far = Math.min(ANCHOR[1], gap / 2), w = 1 - ss(Math.abs(d), Math.min(ANCHOR[0], 0.6 * far), far), spot = w > 0 && anchorage(stop)[j];
        if (spot) { out.x = lerp(out.x, spot.x, w); out.z = lerp(out.z, spot.z, w); out.yaw = turnTo(out.yaw, spot.yaw, w); }
      }
      return true;
    }
    /** Put ship j at x, z heading yaw, heeled over by `heel` and settled by `sink` (of her length). */
    function sit(j, x, z, yaw, p, time, heel = 0, sink = 0) {
      const v = ships[j];
      v.visible = p > 0;
      v.position.set(x, -long * (0.010 + sink) + long * 0.0012 * Math.sin(time * 1.2 + j * 1.9) * (1 - Math.min(1, heel * 4)), z);
      v.rotation.set(heel + 0.02 * Math.sin(time * 0.8 + j) * (1 - Math.min(1, heel * 4)), yaw, 0);
      v.scale.setScalar(long * p);
    }
    /** A scene keeps the anchored fleet off places of its own (the way a canoe crosses): [[place, km], ...]. */
    const keepClear = (name, places) => kept.set(name, places);
    return { ships, station, sit, SIZE, keepClear };
  })();

  // ---- the opening view: where the fleet gathers, and where the road ends
  {
    const g = S.group(), city = P(-99.133, 19.433), ship = new V(), at = new V();
    const temple = crowd(g, S.fig('twin_temple'));
    add({ key: 0, centre: city, radius: 0, group: g, focus: new V(), dim: 0.08, rest: 20,
      update({ t, local, p }) {
        above(ship, S.shipAt, 12 * U);
        const west = ss(t, 5.2, 7.2);
        this.focus.copy(S.shipAt).lerp(city, west);
        temple.put(0, city.x, gy(city.x, city.z), city.z, 0, 34 * U * p * ss(t, 5.4, 6.6));
        tell(this, t, local, [[0, ship, 'ne', 30], [5.6, above(at, city, 30 * U), 'ne', 30]]);
      } });
  }

  // ---- I. Cape San Antonio: the fleet gathers at the western tip of Cuba
  const cape = { t: 0 };
  {
    const g = S.group(), CAPE = P(-84.952, 21.866), EAST = P(-85.10, 21.74);
    const T_IN = 4.6, EVERY = 0.75, SAIL = 3.6;       // when the first of the ships comes up from the south-east, how long after one another the rest, how long each takes
    const from = fleet.ships.map((_, j) => P(-84.58 - 0.04 * (j % 4), 21.50 - 0.035 * Math.floor(j / 4)));
    const shipAt = new V(), fleetAt = new V(), lastAt = new V(), q = new V(), w = {};
    add({ key: keyOf('Cape San Antonio'), centre: P(-85.02, 21.86), radius: 0.06, group: g, head: P(-85.20, 22.15), rest: 16, focus: new V(),
      update({ t, local, p, time }) {
        cape.t = t;
        above(shipAt, S.shipAt, 12 * U);
        // the ships come in round the cape one after another and take their places about the flagship
        fleet.ships.forEach((_, j) => {
          const f = seg(t, T_IN + EVERY * j, T_IN + EVERY * j + SAIL);
          if (!fleet.station(j, q)) { fleet.sit(j, 0, 0, 0, 0, time); return; }
          const half = clamp01(f * 2), rest = clamp01(f * 2 - 1);
          if (f < 0.5) between(from[j], EAST, sm(half), w); else between(EAST, q, sm(rest), w);
          const yaw = f >= 1 ? q.yaw : turnTo(w.yaw, q.yaw, ss(f, 0.8, 1));
          fleet.sit(j, w.x, w.z, yaw, p * (f > 0 ? 1 : 0), time);
          if (j === 0) above(fleetAt, w, 10 * U);
          if (j === fleet.ships.length - 1) above(lastAt, f > 0 ? w : q, 10 * U);
        });
        this.focus.copy(S.shipAt).lerp(EAST, 0.5 * ss(t, T_IN, T_IN + 2) * (1 - ss(t, 10.5, 12.5)));
        tell(this, t, local, [[0, shipAt, 'ne'], [T_IN, fleetAt, 'sw'], [T_IN + EVERY * 9 + SAIL - 1, lastAt, 'nw']]);
      } });
    void CAPE;
  }

  // ---- the fleet, from the moment it has gathered at the cape to the beach at Villa Rica
  const cempoala = { t: 0, aground: 22.5 };           // the clock of the scene at Cempoala, and when on it the ships are run aground
  {
    const g = S.group(), q = new V(), keyCape = keyOf('Cape San Antonio'), keyCemp = keyOf('Cempoala');
    const beachTo = P(-96.395, 19.672), beach = [];
    // Where ship j comes to lie: on the beach north of Villa Rica, one beside another APART km apart up the coast from
    // FIRST km north of the town, her bow driven in until her keel is on the sand, and slewed a little as she grounds.
    const FIRST = 10, APART = 13;
    const beachOf = j => beach[j] ||= (() => {
      fleet.station(j, q);
      const z = beachTo.z - (FIRST + j * APART) * U;
      let x = beachTo.x + 60 * U;
      while (x > beachTo.x - 60 * U && gy(x, z) < LAND * 0.2) x -= 0.5 * U;            // from the sea in to the sand
      return { x: x + 3 * U, z, yaw: Math.PI + (j % 2 ? 0.35 : -0.35), from: q.clone(), fromYaw: q.yaw };
    })();
    const flag = S.vessel(1);                          // the flagship herself, when she is run aground with the rest
    add({ key: keyCape, centre: new V(), radius: 0, group: g, span: [0.05, keyCemp - keyCape + 0.9], dim: 0, also: [...fleet.ships, flag],
      update({ local, p, time, fx }) {
        const u = keyCape + local;
        // at the cape the scene there brings them in; after it they keep their places, until they are driven ashore
        const aground = u > keyCemp + 0.35 ? 1 : Math.abs(u - keyCemp) < 0.35 ? ss(cempoala.t, cempoala.aground, cempoala.aground + 3) : 0;
        const show = u > keyCape + 0.3 ? p : 0;
        fleet.ships.forEach((_, j) => {
          if (aground > 0) {
            const b = beachOf(j), f = clamp01(aground * 1.4 - 0.4 * (j / 9));
            fleet.sit(j, lerp(b.from.x, b.x, sm(f)), lerp(b.from.z, b.z, sm(f)), turnTo(b.fromYaw, b.yaw, sm(f)), p, time, 0.32 * ss(f, 0.75, 1), 0.02 * ss(f, 0.75, 1));
            return;
          }
          if (!fleet.station(j, q)) { fleet.sit(j, 0, 0, 0, 0, time); return; }
          fleet.sit(j, q.x, q.z, q.yaw, show, time);
        });
        // the flagship goes in last, and lies nearest Villa Rica
        if (aground > 0) {
          const f = clamp01(aground * 1.4 - 0.4), b = beach.flag ||= (() => {
            const d = Math.hypot(beachTo.x - S.shipAt.x, beachTo.z - S.shipAt.z), dx = (beachTo.x - S.shipAt.x) / d, dz = (beachTo.z - S.shipAt.z) / d;
            let m = 0;
            while (m < d + 30 * U && gy(S.shipAt.x + dx * m, S.shipAt.z + dz * m) < LAND * 0.2) m += 0.5 * U;
            return { x: S.shipAt.x + dx * (m - 4 * U), z: S.shipAt.z + dz * (m - 4 * U), yaw: Math.atan2(-dz, dx) - 0.4, from: S.shipAt.clone(), fromYaw: S.sail.yaw };
          })();
          const len = S.len, heel = 0.30 * ss(f, 0.75, 1);
          flag.visible = true;
          flag.position.set(lerp(b.from.x, b.x, sm(f)), -len * (0.010 + 0.02 * ss(f, 0.75, 1)), lerp(b.from.z, b.z, sm(f)));
          flag.rotation.set(-heel, turnTo(b.fromYaw, b.yaw, sm(f)), 0);
          flag.scale.setScalar(len * p);
          fx.gone = 1;
        } else flag.visible = false;
      } });
  }

  // ---- II. Cozumel: the shrine of Ixchel, the cross, and Aguilar
  {
    const g = S.group(), size = F;
    const LANDING = P(-86.962, 20.498), TEMPLE = P(-86.928, 20.490), MAINLAND = P(-87.045, 20.592), BEACH = P(-86.953, 20.530);
    const temple = crowd(g, S.fig('temple')), idols = crowd(g, S.fig('idol'), 2), cross = crowd(g, crossPiece());
    const pilgrims = crowd(g, S.fig('woman'), 3, { tints: COTTONS }), lords = crowd(g, S.fig('lord'), 2, { tints: COTTONS.slice(1) });
    const cortes = crowd(g, S.fig('cortes')), friar = crowd(g, S.fig('friar')), men = crowd(g, S.fig('soldier'), 3, { tints: TINTS });
    const canoe = crowd(g, S.fig('canoe')), paddlers = crowd(g, S.fig('paddler'), 2, { tints: COTTONS }), aguilar = crowd(g, S.fig('aguilar'));
    const T_LAND = 0.8, T_DOWN = 6.6, T_CANOE = 10.4, T_ROW = 6.0, T_MEET = 20.5, T_BACK = 26.0;   // ashore; the images are taken down; the canoe sets out, and how long it takes; Aguilar comes to Cortés; all go back aboard
    const deck = new V(), shrineAt = new V(), downAt = new V(), canoeAt = new V(), w = {}, c = new V();
    const spots = [near(TEMPLE, -5, 5), near(TEMPLE, -6, -3), near(TEMPLE, -3, 8)], cortesSpot = near(TEMPLE, -8, 1), friarSpot = near(TEMPLE, -6, 4.5);
    const pilgrimAt = [near(TEMPLE, 3, -8), near(TEMPLE, 7, -6), near(TEMPLE, 6, 6)], lordAt = [near(TEMPLE, 5, 8.5), near(TEMPLE, 8.5, 1)];
    // the village round the shrine: huts of wattle and thatch among palms, clear of the shrine's yard and of the way up from the sea
    const village = town(g, { at: near(TEMPLE, 10, 2), r: 13, pitch: 5.2, yaw: 0.3, kinds: [['hut', 0.6, 3], ['palm', 0.9, 2]], trees: 0.1, seed: 2,
      clear: [[TEMPLE, 9], ...pilgrimAt.map(q => [q, 3]), ...lordAt.map(q => [q, 3])] });
    fleet.keepClear('Cozumel', [0.15, 0.5, 0.85].map(f => [new V(lerp(MAINLAND.x, BEACH.x, f), 0, lerp(MAINLAND.z, BEACH.z, f)), 32]));
    const aim = new V();
    add({ key: keyOf('Cozumel'), centre: P(-86.95, 20.51), radius: 0.05, group: g, berth: { to: LANDING, gap: 1 }, head: P(-86.86, 20.43), rest: 21, focus: new V(),
      update({ t, local, p, time, fx }) {
        const s = size * p, T = 12 * U * p, Ty = gy(TEMPLE.x, TEMPLE.z);
        S.aboard(-0.2, 0.10, 0, deck); gangway(g, -0.2, LANDING, p);
        village(p);
        temple.put(0, TEMPLE.x, Ty, TEMPLE.z, facing(TEMPLE, LANDING), T);
        // the images on the shrine's platform: they are tipped over and fall to its foot, and the cross is raised where they stood
        const fall = ss(t, T_DOWN, T_DOWN + 1.0), raise = ss(t, T_DOWN + 1.4, T_DOWN + 2.4), sea = facing(TEMPLE, LANDING);
        [-1, 1].forEach((side, k) => {
          const x = TEMPLE.x + Math.cos(sea + Math.PI / 2) * side * 2.0 * U, z = TEMPLE.z - Math.sin(sea + Math.PI / 2) * side * 2.0 * U;
          const outX = Math.cos(sea) * 6.5 * U * fall, outZ = -Math.sin(sea) * 6.5 * U * fall;
          idols.put(k, x + Math.cos(sea) * 2.3 * U + outX, Ty + T * (0.48 * (1 - fall * fall)) + 0.2 * U, z - Math.sin(sea) * 2.3 * U + outZ, sea, 3.0 * U * p, -1.45 * fall);
        });
        cross.put(0, TEMPLE.x + Math.cos(sea) * 2.3 * U, Ty + T * 0.48, TEMPLE.z - Math.sin(sea) * 2.3 * U, sea, 4.6 * U * p * raise);
        above(shrineAt, TEMPLE, T * 1.1); above(downAt, TEMPLE, T * 0.7);
        // the people of the island: pilgrims and lords at the shrine; they draw back when the images come down
        const back = ss(t, T_DOWN + 0.3, T_DOWN + 1.5);
        [...pilgrimAt, ...lordAt].forEach((q, k) => {
          const c2 = k < 3 ? pilgrims : lords, i = k < 3 ? k : k - 3, away = near(q, (q.x - TEMPLE.x) / U * 0.35 * back, (q.z - TEMPLE.z) / U * 0.35 * back);
          stand(c2, i, away, facing(q, TEMPLE), s * 0.95, { pitch: -0.25 * bump(t, 1.0 + 0.2 * k, 3.4 + 0.2 * k) });
        });
        // the Spaniards come ashore and walk up to the shrine; the friar holds up the cross; then all go back aboard
        const party = [[cortes, 0, cortesSpot, 0], [friar, 0, friarSpot, 1], ...[0, 1, 2].map(k => [men, k, spots[k], 2 + k])];
        party.forEach(([c2, i, spot, n]) => {
          const down = T_LAND + 0.35 * n, up = T_BACK + 0.35 * (party.length - 1 - n);
          if (crossing(c2, i, deck, G.foot, down, up, t, s)) return;
          along(outAndBack(G.foot, down, [[down + CROSS + 1.8, spot], [up - 1.8, spot]], up), t, w);
          const watch = c2 === cortes && t > T_CANOE + 1 && t < T_MEET + 1;
          walk(c2, i, w, s, t + n, { yaw: w.go ? undefined : watch ? facing(spot, BEACH) : facing(spot, TEMPLE), turn: 1, arms: c2 === friar ? [-0.3 + 0.3 * ss(t, T_DOWN + 1.4, T_DOWN + 2.4), 0] : c2 === men ? [LOW, 0] : undefined });
          if (c2 === cortes) c.set(w.x, 0, w.z);
        });
        // a canoe crosses the strait from the mainland, two men paddling and Aguilar sitting between them; it is run up
        // on the beach, and Aguilar walks up to Cortés
        const row = ss(t, T_CANOE, T_CANOE + T_ROW), land = seg(t, T_CANOE + T_ROW + 0.3, T_MEET), cy = facing(MAINLAND, BEACH), seenC = t > T_CANOE - 0.8 ? 1 : 0;
        between(MAINLAND, BEACH, row, w);
        const cx = w.x, cz = w.z, cs = 1.3 * s * seenC, water = Math.max(gy(cx, cz), 0);
        canoe.put(0, cx, water + 0.1 * U, cz, cy, cs);
        [0.28, -0.26].forEach((f, k) => {
          paddlers.gait(k, 0, 0); paddlers.arms(k, 0.35 * Math.sin(time * 3.4 + k * 2) * (row > 0 && row < 1 ? 1 : 0), 0);
          paddlers.put(k, cx + Math.cos(cy) * f * cs, water + 0.02 * cs, cz - Math.sin(cy) * f * cs, cy, s * 0.9 * seenC);
        });
        above(canoeAt, w, s * 1.2);
        if (row > 0 && row < 1) fx.aim = aim.set(lerp(cx, TEMPLE.x, 0.35), water, lerp(cz, TEMPLE.z, 0.35)), fx.near = 0.9;
        const meet = near(c, 3, -2.5);
        if (land <= 0) { aguilar.gait(0, 0, 0); aguilar.arms(0, 0, 0); aguilar.put(0, cx, water - 0.3 * s, cz, cy, s * seenC); }      // standing in the canoe, his legs hidden in its hull
        else {
          const upA = T_BACK + 0.35 * party.length;
          if (t >= upA) leap(aguilar, 0, G.foot, deck, seg(t, upA, upA + CROSS), t < upA + CROSS ? s : 0, { to: SMALL });
          else {
            along([[T_CANOE + T_ROW + 0.3, BEACH], [T_MEET, meet], [T_BACK - 1.6, meet], [upA, G.foot]], t, w);
            walk(aguilar, 0, w, s, t, { yaw: w.go ? undefined : facing(meet, c), turn: 1 });
          }
        }
        this.focus.copy(TEMPLE).lerp(BEACH, ss(t, T_CANOE, T_CANOE + 2) - ss(t, T_MEET - 1, T_MEET + 1) * 0.6);
        tell(this, t, local, [[0, shrineAt, 'ne'], [T_DOWN, downAt, 'e'], [T_CANOE, canoeAt, 'nw']]);
      } });
  }

  // ---- III. Potonchán: the Maya bar the shore; the battle on the plain of Centla, where the horses break their ranks;
  // the lords' gifts and the women, Malintzin among them. The eye looks along the coast, the sea on its right. The
  // Spaniards come from the ship and draw up nearer the eye; the Maya stand beyond them, before their town; each line
  // runs across the picture, and they meet on a slant (SLANT from straight ahead), so that both lines, the gap between
  // them, the fighting and the rout are all in sight.
  {
    const g = S.group(), { on, RIGHT, LEFT, AWAY, TOWARD } = sight('Potonchán', -6), LANDING = near(P(-92.64, 18.58), 1, -3), TOWN = on(-30, 34);
    const T_LAND = 1.2, T_FIGHT = 10.0, T_CHARGE = 12.6, T_BREAK = 14.2, T_PEACE = 19.0, T_MAL = 24.0, T_SPEAK = 26.0, T_BACK = 31.0;
    const SLANT = 0.5, SP = AWAY + SLANT, MY = SP + Math.PI, MID = on(0, 0);      // the ways the Spaniards and the Maya face
    const maya = crowd(g, S.fig('maya'), 18, { tints: COTTONS }), arrows = crowd(g, S.fig('arrow'), 4);
    const men = crowd(g, S.fig('soldier'), 4, { tints: TINTS }), pikes = crowd(g, S.fig('pikeman'), 2, { tints: TINTS }), guns = crowd(g, S.fig('arquebusier'), 2, { tints: TINTS });
    const cortes = crowd(g, S.fig('cortes')), aguilar = crowd(g, S.fig('aguilar')), riders = crowd(g, S.fig('rider'), 3, { tints: TINTS }), flag = crowd(g, S.fig('alferez')), cannon = crowd(g, S.fig('cannon'));
    const lords = crowd(g, S.fig('lord'), 2, { tints: COTTONS.slice(1) }), bearers = crowd(g, S.fig('bearer'), 2, { tints: COTTONS });
    const women = crowd(g, S.fig('woman'), 5, { tints: COTTONS }), malintzin = crowd(g, S.fig('malintzin'));
    const gifts = crowd(g, giftPiece(), 2), glints = crowd(g, K.glint(C.gold, 1), 6, { cast: false });
    const smoke = crowd(g, K.puff([0.86, 0.85, 0.82], 2), 21, { cast: false }), dirt = crowd(g, K.puff([0.62, 0.57, 0.46], 2), 15, { cast: false });
    const deck = new V(), w = {}, hand = {}, tmp = new V(), barAt = new V(), chargeAt = new V(), peaceAt = new V();
    // the Spaniards' line; before it the Maya, two ranks deep, and their archers behind them. The Maya stand first well
    // back, come on to meet the line, fight, and break when the horse fall on them from behind
    const { ours: FRONT, wings: GUNS, theirs, archers: ARCHERS, waiting } = lines(MID, SP, 6, 7, 4);
    const GUN = rank(step(MID, MY, 7), SP, 3, 6)[2], FLAG = step(MID, MY, 4.6), CORTES_AT = rank(step(MID, MY, 6.4), SP, 3, 4.4)[0], AGUILAR_AT = rank(step(MID, MY, 9), SP, 3, 4.4)[0];
    const FELL = { 2: T_FIGHT + 2.4, 5: T_FIGHT + 3.6, 9: T_BREAK - 0.2 };            // who falls, and when
    const MAYA = theirs.map((q, k) => ({ q, wait: waiting[k], off: on(-17 - 3 * (k % 4), 22 + 3.2 * Math.floor(k / 4)), yaw: MY, front: k < 7, fell: FELL[k] }));
    const RIDE = [1.4, 2.6, 3.6, 4.4, 5.8], ride = i => [on(17, 4), on(9 + 2 * i, 18 + i), on(-3 + 2 * i, 10 + 1.6 * i), on(-9 + 2 * i, 3 + 1.6 * i), on(-16 + 2 * i, 0 + 1.6 * i)];
    const huts = town(g, { at: TOWN, r: 13, pitch: 5.4, yaw: 0.2, kinds: [['hut', 0.6, 5], ['temple', 0.8, 0.4], ['palm', 0.9, 1.4]], trees: 0.1, seed: 3 });
    // the peace is made nearer the eye than the battle was, clear of where the dead lie
    const MEET = on(3, -15), BESIDE = on(3.5, -19), LORDS_AT = [on(-2.5, -13), on(-2.5, -16.5)], BEARERS_AT = [on(-6.5, -12), on(-6.5, -18)], giftAt = [on(0, -12.5), on(0, -17)];
    const womenAt = rank(on(-7, -7), TOWARD, 6, 2.6), MAL = 2, malSpot = on(0.5, -20.5);
    // who goes ashore, in the order they come down the plank: the foot, the guns, the standard, Cortés, Aguilar, the horse
    const party = [...[0, 1, 2, 3].map(k => [men, k, FRONT[k + 1]]), [pikes, 0, FRONT[0]], [pikes, 1, FRONT[5]], ...[0, 1].map(k => [guns, k, GUNS[k]]), [cannon, 0, GUN], [flag, 0, FLAG],
      [cortes, 0, CORTES_AT], [aguilar, 0, AGUILAR_AT], ...[0, 1, 2].map(k => [riders, k, on(12 + 2.6 * k, -6 - 1.4 * k)])];
    const homeward = [...party.map(m => m.slice(0, 2)), ...[0, 1, 2, 3, 4].map(k => [women, k]), [malintzin, 0]];
    const upOf = (c, i) => T_BACK + 0.3 * homeward.findIndex(m => m[0] === c && m[1] === i);
    add({ key: keyOf('Potonchán'), centre: MID, radius: 0.06, group: g, berth: { to: LANDING, gap: 1 }, head: on(-10, 48), rest: 28, focus: new V(),
      update({ t, local, p, time, fx }) {
        const s = F * p;
        S.aboard(-0.2, 0.10, 0, deck); gangway(g, -0.2, LANDING, p);
        huts(p);
        // the Maya: drawn up well back, they come on to meet the Spaniards and fight; some fall; when the horse come on
        // them from behind they break and run for the town
        MAYA.forEach((m, k) => foe(maya, k, k, m, T_FIGHT, T_BREAK, t, s, w));
        // the archers loose at the Spaniards until the rout; then they run too
        ARCHERS.forEach((q, j) => {
          const k = 14 + j, go = T_BREAK + 0.3 + 0.1 * j;
          along([[0, q], [go, q], [go + 4.0, MAYA[j * 3 + 1].off]], t, w);
          walk(maya, k, w, s, t + k, { yaw: w.go ? undefined : MY, turn: 1, arms: [t < go ? 0.6 * bump(t % 1.6, 0.2, 1.2) : LOW, 0] });
        });
        volley(arrows, 0, ARCHERS, FRONT.slice(1, 5), t, T_LAND + 5, T_BREAK, 1.6, 2.2 * U * p);
        // the Spaniards come down and form their line; the foot fight; the guns fire past them; the horse ride round
        // behind the Maya and fall on them; then all stand for the peace, and go back aboard
        let flash = 0;
        party.forEach(([c, i, spot], n) => {
          const down = T_LAND + 0.25 * n, up = upOf(c, i), rider = c === riders;
          const marks = rider ? [[down + CROSS + 3, spot], [T_FIGHT - 0.6, spot], ...ride(i).map((q, k) => [T_FIGHT - 0.6 + RIDE[k] + 0.2 * i, q]), [T_PEACE, on(-12 + 2 * i, -3)], [T_PEACE + 2.4, on(9 + 2.6 * i, -12 - 1.4 * i)], [up - 3, on(9 + 2.6 * i, -12 - 1.4 * i)]]
            : c === cortes ? [[down + CROSS + 3, spot], [T_PEACE + 0.6, spot], [T_PEACE + 2.4, MEET], [up - 3, MEET]]
            : c === aguilar ? [[down + CROSS + 3, spot], [T_PEACE + 0.6, spot], [T_PEACE + 2.4, BESIDE], [up - 3, BESIDE]]
            : [[down + CROSS + 3, spot], [up - 3, spot]];
          if (!ashore(c, i, deck, down, marks, up, t, s, w)) return;
          const n2 = c === men ? i + 1 : c === pikes ? i * 5 : -1;
          if (n2 >= 0 && !w.go && t > T_FIGHT && t < T_BREAK + 0.4) {
            fight(c, i, spot, SP, s, beat(t, 1.3, 0.37 * n2 + 0.5), beat(t, 1.3, 0.37 * n2), ss(t, T_FIGHT + 0.2, T_FIGHT + 0.8) * (1 - ss(t, T_BREAK, T_BREAK + 0.4)), { thrust: c === pikes });
            return;
          }
          if (rider) { dust(dirt, 5 * i, 5, w, t, 1.8 * U * p); if (i === 1) above(chargeAt, w, s * 1.3); }
          const talk = t > T_SPEAK && t < T_BACK, face = (c === cortes || c === aguilar) && t > T_PEACE + 2.4 ? (talk ? facing(w, malSpot) : LEFT) : SP;
          const raise = c === cortes ? bump(t, T_SPEAK, T_SPEAK + 1.8) : c === aguilar ? bump(t, T_SPEAK + 1.8, T_SPEAK + 3.6) : 0;
          const shots = c === cannon ? [T_FIGHT - 1, T_FIGHT + 2.6] : c === guns ? [T_FIGHT - 0.8 + 1.1 * i, T_FIGHT + 1.4 + 1.1 * i, T_FIGHT + 3.2 + 0.6 * i] : NONE;
          if (c === cannon) stand(cannon, 0, step(w, MY, 1.2 * shots.reduce((m, q) => Math.max(m, bump(t, q, q + 0.6)), 0)), SP, 0.9 * s);     // it jumps back as it fires
          else walk(c, i, w, s, t + n, { yaw: w.go ? undefined : face, turn: 1, arms: c === men || c === pikes ? [LOW, 0] : raise > 0 ? [1.4 * raise, 0] : undefined });
          if (shots.length && !w.go) flash = Math.max(flash, shoot(smoke, c === cannon ? 14 : 7 * i, w, SP, shots, t, p, c === cannon));
        });
        fx.flash = Math.max(fx.flash, 0.12 * flash);
        above(barAt, theirs[3], s * 1.3);
        // the lords come from the town with their gifts, and bow; the women follow, and stand in a row
        [0, 1].forEach(k => {
          along([[T_PEACE, near(TOWN, 4, 2 * k)], [T_PEACE + 4.4, LORDS_AT[k]]], t, w);
          const bow = 0.35 * ss(t, T_PEACE + 4.6, T_PEACE + 5.4) * (1 - ss(t, T_PEACE + 7, T_PEACE + 8));
          walk(lords, k, w, t > T_PEACE - 1 ? s : 0, t + k, { yaw: w.go ? undefined : RIGHT, turn: 1, pitch: bow });
          along([[T_PEACE + 0.6, near(TOWN, 4, 2 * k + 1.5)], [T_PEACE + 5.2, BEARERS_AT[k]]], t, w);
          const laid = t > T_PEACE + 6;
          walk(bearers, k, w, t > T_PEACE - 1 ? s : 0, t + k + 2, { yaw: w.go ? undefined : RIGHT, turn: 1, at: hand });
          handOf(S.fig('bearer'), hand, 'right', 0, tmp);
          const g2 = laid ? giftAt[k] : tmp, gy2 = laid ? gy(g2.x, g2.z) : tmp.y - 0.08 * s;
          gifts.put(k, g2.x, gy2, g2.z, RIGHT + k, t > T_PEACE - 1 ? 0.5 * s : 0);
          [0, 1, 2].forEach(j => glints.put(3 * k + j, g2.x + (j - 1) * 0.5 * U, gy2 + 0.3 * s, g2.z, j * 1.7, laid ? 1.2 * U * p * Math.pow(Math.max(0, Math.sin(time * (1.7 + j * 0.4) + k * 2 + j)), 6) : 0));
        });
        above(peaceAt, LORDS_AT[0], s * 1.2);
        // the women; Malintzin steps out of the row to Cortés and Aguilar, and speaks for them
        [...[0, 1, 2, 3, 4].map(k => [women, k, womenAt[k < MAL ? k : k + 1]]), [malintzin, 0, womenAt[MAL]]].forEach(([c, i, q], n) => {
          const mine = c === malintzin, from = near(TOWN, 5, -1 + 1.2 * n);
          const marks = [[T_PEACE + 1.4 + 0.3 * n, from], [T_PEACE + 6.4 + 0.3 * n, q], ...(mine ? [[T_MAL, q], [T_MAL + 2.2, malSpot]] : []), [upOf(c, i) - 4.4, mine ? malSpot : q]];
          if (!ashore(c, i, deck, BEFORE, marks, upOf(c, i), t, t > T_PEACE + 1 ? s : 0, w)) return;
          const face = mine && t > T_MAL + 2.2 ? facing(malSpot, MEET) : TOWARD;
          walk(c, i, w, t > T_PEACE + 1 ? s : 0, t + n, { yaw: w.go ? undefined : face, turn: 1, arms: mine && t > T_SPEAK + 3.4 ? [1.3 * bump(t, T_SPEAK + 3.6, T_SPEAK + 5.6), 0] : undefined });
        });
        this.focus.copy(MID).lerp(MEET, 0.7 * ss(t, T_PEACE, T_PEACE + 2));
        tell(this, t, local, [[0, barAt, 'nw'], [T_CHARGE, chargeAt, 'n'], [T_PEACE, peaceAt, 'sw']]);
      } });
  }

  // ---- IV. San Juan de Ulúa: Moctezuma's officials; his painters set down the strangers on cloth while the horses run
  // on the beach and a gun is fired; the discs of gold and silver, and the message. The eye looks south along the
  // coast, the sea on its left: the camp on the dunes, the officials facing Cortés across the picture, the painters
  // nearer, the hills beyond.
  {
    const g = S.group(), { on, RIGHT, LEFT, AWAY } = sight('San Juan de Ulúa', -6), LANDING = near(P(-96.14, 19.21), 1.5, 0);
    const T_LAND = 0.8, T_OFF = 2.4, T_PAINT = 9.0, T_FIRE = 12.0, T_GIFTS = 15.0, T_MSG = 21.0, T_LEAVE = 25.0, T_LIFT = 26.0, T_BACK = 29.5;
    const cortes = crowd(g, S.fig('cortes')), malintzin = crowd(g, S.fig('malintzin')), aguilar = crowd(g, S.fig('aguilar'));
    const men = crowd(g, S.fig('soldier'), 4, { tints: TINTS }), riders = crowd(g, S.fig('rider'), 2, { tints: TINTS }), gun = crowd(g, S.fig('cannon'));
    const lords = crowd(g, S.fig('lord'), 2, { tints: COTTONS }), painters = crowd(g, S.fig('painter'), 2, { tints: COTTONS }), cloths = crowd(g, clothPiece(), 2);
    const bearers = crowd(g, S.fig('bearer'), 2, { tints: COTTONS }), discs = crowd(g, discPiece(C.gold), 1), moon = crowd(g, discPiece([0.86, 0.87, 0.88]), 1);
    const puffs = crowd(g, K.puff([0.86, 0.85, 0.82], 2), 7, { cast: false }), glints = crowd(g, K.glint(C.gold, 1), 4, { cast: false });
    const deck = new V(), w = {}, hand = {}, tmp = new V(), campAt = new V(), paintAt = new V(), giftAt = new V();
    /** The edge of the dunes at f km into the picture: the first dry ground, going right from the sea, km further in. */
    const shore = (f, km) => { let r = -40; while (r < 40 && gy(on(r, f).x, on(r, f).z) < LAND) r += 0.5; return on(r + km, f); };
    // Cortés and his interpreters face right, the officials face left, the gifts are laid between them; the soldiers
    // stand behind Cortés towards the sea; the painters sit nearer the eye, looking at the ships, the horses and the gun
    const cortesAt = on(-2, 0), malAt = on(-4, -3.4), aguilarAt = on(-4.6, 3.2), menAt = [on(-9, 2.6), on(-12, -1.4), on(-14, 4), on(-10.4, 7)];
    const lordAt = [on(7, -1.6), on(8.6, 2.6)], painterAt = [on(6, -13), on(10, -10.5)], laidAt = [on(2.4, -1.2), on(3, 2.6)], FROM = on(14, 46);
    const FIRE_AT = shore(-4, 6), gallop = k => [shore(-10, 3 + 2.4 * k), shore(26, 3 + 2.4 * k)];                  // the horsemen run along the beach and back
    const party = [[cortes, 0, cortesAt], [malintzin, 0, malAt], [aguilar, 0, aguilarAt], ...[0, 1, 2, 3].map(k => [men, k, menAt[k]]), ...[0, 1].map(k => [riders, k, shore(-6, 4 + 2.6 * k)])];
    const upOf = n => T_BACK + 0.32 * n, CARRY = [3, 4];                                // which of the party (soldiers) carry the discs aboard
    add({ key: keyOf('San Juan de Ulúa'), centre: on(0, 0), radius: 0.06, group: g, berth: { to: LANDING, gap: 1 }, head: on(4, 52), rest: 23, focus: new V(),
      update({ t, local, p, time, fx }) {
        const s = F * p;
        S.aboard(-0.2, 0.10, 0, deck); gangway(g, -0.2, LANDING, p);
        // the gun, on the dunes facing the sea: it is fired once, while the painters work
        const shots = [T_FIRE];
        stand(gun, 0, step(FIRE_AT, RIGHT, 1.2 * bump(t, T_FIRE, T_FIRE + 0.6)), LEFT, 0.9 * s);                  // it jumps back as it fires
        fx.flash = Math.max(fx.flash, 0.15 * shoot(puffs, 0, FIRE_AT, LEFT, shots, t, p, true));
        // the Spaniards come ashore and set up their camp; the horsemen run on the beach; all go back aboard
        party.forEach(([c, i, spot], n) => {
          const down = T_LAND + 0.32 * n, up = upOf(n), carry = CARRY.indexOf(n);
          const marks = c === riders ? [[down + CROSS + 2.4, spot], [T_PAINT + 0.4, spot], ...gallop(i).map((q, k) => [T_PAINT + 0.4 + 2.4 * (k + 1) + 0.3 * i, q]), [T_PAINT + 7.6, spot], [up - 2.4, spot]]
            : carry >= 0 ? [[down + CROSS + 2.4, spot], [T_LIFT, spot], [T_LIFT + 1.6, step(laidAt[carry], LEFT, 1.2)]]
            : [[down + CROSS + 2.4, spot], [up - 2.4, spot]];
          if (carry >= 0 && t > T_LIFT + 1.6) {
            // he carries the disc to the ship and up the plank before him
            const way = wayFrom([step(laidAt[carry], LEFT, 1.2)]), leave = up - (way.length - way.s[way.first + 2]) / (8 * U);
            way.leave = Math.max(leave, T_LIFT + 2.0);
            homeBy(way, t, 8 * U, s, w);
            walk(c, i, w, w.size, t + n, { y: w.y, tall: w.tall, arms: [-1.3, 0], at: hand });
            above(tmp, { x: w.x + Math.cos(w.yaw) * 0.32 * s, z: w.z - Math.sin(w.yaw) * 0.32 * s, y: w.y }, 0.5 * s);
            (carry ? moon : discs).put(0, tmp.x, tmp.y, tmp.z, w.yaw, w.size > 0 && t > T_LIFT ? 0.62 * s : 0, Math.PI / 2);
            return;
          }
          if (!ashore(c, i, deck, down, marks, up, t, s, w)) return;
          const speaking = c === malintzin && t > T_MSG + 1.8 && t < T_LEAVE;
          const face = c === malintzin ? (speaking ? facing(malAt, cortesAt) : facing(malAt, lordAt[0])) : c === riders ? LEFT : RIGHT;
          walk(c, i, w, s, t + n, { yaw: w.go ? undefined : face, turn: 1, arms: c === men ? [LOW, 0] : speaking ? [1.3 * bump(t, T_MSG + 1.9, T_MSG + 3.8), 0] : undefined });
          if (c === cortes) above(campAt, w, s * 1.1);
        });
        // Moctezuma's officials come up the coast and stand before Cortés; one speaks his message; then they go
        [0, 1].forEach(k => {
          along([[T_OFF + 0.4 * k, near(FROM, 2 * k, 0)], [T_OFF + 5.4 + 0.4 * k, lordAt[k]], [T_LEAVE + 0.3 * k, lordAt[k]], [T_LEAVE + 6 + 0.3 * k, near(FROM, 2 * k, 0)]], t, w);
          const speak = k === 0 ? bump(t, T_MSG, T_MSG + 1.8) : 0;
          walk(lords, k, w, t > T_OFF - 0.5 && t < T_LEAVE + 6 ? s : 0, t + k, { yaw: w.go ? undefined : LEFT, turn: 1, arms: speak > 0 ? [1.3 * speak, 0] : undefined });
        });
        // the painters sit with their cloths, looking at the ships, the horses and the gun
        [0, 1].forEach(k => {
          along([[T_OFF + 0.8 + 0.4 * k, near(FROM, -2 - 2 * k, 1.5)], [T_OFF + 6.4 + 0.4 * k, painterAt[k]], [T_LEAVE + 0.6, painterAt[k]], [T_LEAVE + 6.6, near(FROM, -2 - 2 * k, 0)]], t, w);
          const seen = t > T_OFF && t < T_LEAVE + 6.6 ? s : 0, sat = !w.go && t > T_OFF + 6.4 && t < T_LEAVE + 0.6;
          painters.gait(k, sat ? 0 : (w.d || 0) / (0.9 * F) * TAU, sat ? 0 : 0.5);
          painters.arms(k, sat ? 0.3 * Math.max(0, Math.sin(time * 2.2 + k * 2)) : 0, 0);
          painters.put(k, w.x, gy(w.x, w.z), w.z, sat ? LEFT : w.yaw, seen);
          const cl = step(painterAt[k], LEFT, 0.55 * F);
          cloths.put(k, cl.x, gy(cl.x, cl.z), cl.z, 0, sat ? 0.5 * s : 0);
        });
        above(paintAt, painterAt[0], s);
        // the gifts: carried up from the south and laid on mats before Cortés
        [0, 1].forEach(k => {
          along([[T_GIFTS + 0.5 * k, near(FROM, 1 + 2 * k, 2)], [T_GIFTS + 5.2 + 0.5 * k, step(laidAt[k], RIGHT, 2)], [T_LEAVE + 0.9, step(laidAt[k], RIGHT, 2)], [T_LEAVE + 6.9, near(FROM, 1 + 2 * k, 2)]], t, w);
          const laid = t > T_GIFTS + 5.6 + 0.5 * k, seen = t > T_GIFTS - 0.5 && t < T_LEAVE + 6.9 ? s : 0;
          walk(bearers, k, w, seen, t + k, { yaw: w.go ? undefined : LEFT, turn: 1, at: hand });
          if (t > T_LIFT + 1.6) return;                                                // a soldier has it now
          handOf(S.fig('bearer'), hand, 'right', 0, tmp);
          const q = laidAt[k], y = laid ? gy(q.x, q.z) + 0.01 * s : tmp.y;
          const lifted = t > T_LIFT + 0.6 ? ss(t, T_LIFT + 0.6, T_LIFT + 1.6) : 0;
          (k ? moon : discs).put(0, laid ? q.x : tmp.x, y + lifted * 0.5 * s, laid ? q.z : tmp.z, laid ? 0 : w.yaw, seen > 0 || laid ? 0.62 * s : 0, laid ? Math.PI / 2 * lifted : Math.PI / 2);
          if (k === 0) for (let j = 0; j < 4; j++) glints.put(j, q.x + (j - 1.5) * 0.9 * U, y + 0.3 * U, q.z + ((j % 2) - 0.5) * U, j * 1.3, laid && t < T_LIFT ? 1.3 * U * p * Math.pow(Math.max(0, Math.sin(time * (1.5 + j * 0.3) + j * 2)), 6) : 0);
        });
        above(giftAt, laidAt[0], s * 0.6);
        this.focus.copy(cortesAt).lerp(painterAt[0], 0.5 * ss(t, T_PAINT, T_PAINT + 1.5) * (1 - ss(t, T_GIFTS, T_GIFTS + 1.5)));
        tell(this, t, local, [[0, campAt, 'nw'], [T_PAINT, paintAt, 'sw'], [T_GIFTS, giftAt, 'n']]);
      } });
  }

  // ---- V. Cempoala: the Totonac lord and his complaint; Moctezuma's collectors seized; Villa Rica founded; the ships
  // run aground; the company drawn up on the road inland. The company here is the column's own people: they come
  // down the plank, act, and go to where the column waits for them. The eye looks north up the coast: the town nearer
  // it and towards the sea, the meeting before the town, Villa Rica beyond, the beach beyond that, the mountains on
  // the left.
  {
    const g = S.group(), { on, RIGHT, LEFT, AWAY, TOWARD } = sight('Cempoala', -6), LANDING = near(P(-96.40, 19.55), 1, -16);
    const T_LAND = 0.8, T_WALK = 5.0, T_TALK = 12.0, T_SEIZE = 15.0, T_FOUND = 19.5, T_SET = 27.0;
    const MEET = on(0, 0), TOWN = P(-96.408, 19.444), FORT = on(5, 16), CROSS_AT = step(FORT, LEFT, 9), WEST = on(-36, 8);
    const cacique = crowd(g, S.fig('cacique')), people = crowd(g, S.fig('totonac'), 3, { tints: COTTONS }), collectors = crowd(g, S.fig('collector'), 3);
    const temple = crowd(g, S.fig('temple')), fort = crowd(g, S.fig('fort')), cross = crowd(g, crossPiece());
    const deck = new V(), w = {}, caciqueAt = on(5.5, -1.5), seizeAt = new V(), villaAt = new V(), setAt = new V(), talkAt = new V();
    const peopleAt = [on(8.5, -4.5), on(9.4, -0.6), on(8.6, 3.2)], collAt = rank(on(2.6, 6.5), TOWARD, 3, 3.4), guardOf = j => [step(collAt[j], LEFT, 2.2), step(collAt[j], RIGHT, 2.2)];
    // where each of the company stands at the meeting: Cortés before the lord, the interpreters beside him, the foot
    // behind him on a slant, the horse and the gun further back; the Totonacs come out of the town and stand by them
    const spotOf = k => {
      const m = company.members[k], n = company.members.slice(0, k).filter(o => o.name === m.name).length;
      if (m.name === 'cortes_horse') return MEET;
      if (m.name === 'rider') return on(-4 - 3 * n, -7 - 1.5 * n);
      if (m.name === 'malintzin') return on(2, -3.6);
      if (m.name === 'aguilar') return on(1.2, 3.6);
      if (m.name === 'friar') return on(-3, 4.6);
      if (m.name === 'cannon') return on(-9, 3);
      if (m.name === 'alferez') return on(-2.4, -2.2);
      if (m.name === 'arquebusier') return on(-11 - 3 * n, -4 + 2 * n);
      if (m.name === 'soldier' || m.name === 'pikeman') return rank(on(-5, 0.5), RIGHT - 0.6, 7, 3)[SOLDIERS.indexOf(k)];
      return rank(on(1, -12), AWAY, 7, 2.6)[k - member('porter')];                  // porters and Totonac warriors
    };
    const TOTONACS = company.members.map((m, k) => m.name === 'porter' || m.name === 'maya' ? k : -1).filter(k => k >= 0);
    const SPANIARDS = company.members.map((m, k) => !m.ally && !TOTONACS.includes(k) ? k : -1).filter(k => k >= 0);
    const GUARDS = SOLDIERS.slice(0, 6);                                            // two to each collector
    const waiting = company.members.map(() => ({}));
    // the town: houses of white plaster round its square and temple, palms and gardens among them, the meeting and
    // the road out of it left clear
    const homes = town(g, { at: TOWN, r: 14, pitch: 5.0, yaw: 0.1, square: 9, seed: 5, trees: 0.12,
      kinds: [['house', 0.62, 5], ['house_long', 0.6, 2], ['court_house', 0.7, 1.4], ['palm', 1.0, 1.4]],
      clear: [[MEET, 5], [caciqueAt, 4], ...peopleAt.map(q => [q, 2.6]), ...company.members.map((_, k) => [company.slot(k, SEA_END, {}), 2.6])] });
    add(withCompany({ key: keyOf('Cempoala'), centre: on(3, 2), radius: 0.07, group: g, berth: { to: LANDING, gap: 1 }, head: on(-6, 50), rest: 26, focus: new V(),
      update({ t, local, p }) {
        cempoala.t = t;
        const s = F * p;
        S.aboard(-0.2, 0.10, 0, deck); gangway(g, -0.2, LANDING, p);
        // the town, its temple in the square; Villa Rica rises on the coast, and its cross is set up
        homes(p);
        temple.put(0, TOWN.x, TOWN.y, TOWN.z, facing(TOWN, MEET), 9 * U * p);
        fort.put(0, FORT.x, FORT.y, FORT.z, LEFT, 14 * U * p, 0, 0, Math.max(0.02, ss(t, T_FOUND, T_FOUND + 2.4)));
        cross.put(0, CROSS_AT.x, CROSS_AT.y, CROSS_AT.z, 0, 0.8 * s * ss(t, T_FOUND + 1.8, T_FOUND + 2.8));
        above(villaAt, FORT, 4 * U);
        // the lord of Cempoala, before his town: he speaks of the tribute; his people stand by
        stand(cacique, 0, caciqueAt, LEFT, s, { arms: [1.3 * (bump(t, T_TALK, T_TALK + 1.8) + bump(t, T_SEIZE + 4.6, T_SEIZE + 6)), 0] });
        above(talkAt, caciqueAt, s * 1.2);
        peopleAt.forEach((q, k) => stand(people, k, q, facing(q, MEET), s));
        // Moctezuma's collectors come in from the west, proud; they are seized, and stand held between Spaniards
        collAt.forEach((q, j) => {
          along([[T_SEIZE - 3.5 + 0.3 * j, near(WEST, 0, 2.5 * j)], [T_SEIZE + 1.5 + 0.3 * j, q]], t, w);
          const held = ss(t, T_SEIZE + 3.6, T_SEIZE + 4.4);
          walk(collectors, j, w, t > T_SEIZE - 4 ? s : 0, t + j, { yaw: w.go ? undefined : facing(q, caciqueAt), turn: 1, pitch: 0.28 * held });
        });
        above(seizeAt, collAt[1], s * 1.2);
        // the company, from the ship
        company.members.forEach((m, k) => {
          if (m.ally) return;
          const spot = spotOf(k), wait = company.slot(k, SEA_END, waiting[k]), guard = GUARDS.indexOf(k), totonac = TOTONACS.includes(k);
          const set = [[T_SET + 0.12 * k, spot], [T_SET + 4.5 + 0.12 * k, wait]];
          if (totonac) along([[T_SEIZE + 4.5, near(TOWN, 0, -2)], [T_SEIZE + 8 + 0.2 * (k % 4), spot], ...set], t, w);
          else {
            const down = T_LAND + 0.3 * SPANIARDS.indexOf(k);
            if (t < down + CROSS) { if (company.eased(k, SEA_END, w)) leap(m.c, m.i, deck, G.foot, seg(t, down, down + CROSS), t > down ? s : 0, { from: SMALL }); return; }
            const marks = guard >= 0 ? [[down + CROSS + T_WALK, spot], [T_SEIZE + 2.2, spot], [T_SEIZE + 3.6, guardOf(guard >> 1)[guard & 1]], [T_SET, guardOf(guard >> 1)[guard & 1]], set[1]]
              : [[down + CROSS + T_WALK, spot], ...set];
            along([[down + CROSS, G.foot], ...marks], t, w);
          }
          const face = m.name === 'malintzin' && t > T_TALK + 1.8 && t < T_SEIZE ? facing(spot, MEET) : guard >= 0 && t > T_SEIZE + 3.6 && t < T_SET ? facing(w, collAt[guard >> 1]) : t > T_SET + 4 ? wait.yaw : totonac ? AWAY : RIGHT;
          const speak = m.name === 'malintzin' ? bump(t, T_TALK + 2, T_TALK + 3.6) : 0;
          if (!w.go) w.yaw = face;
          if (!company.eased(k, SEA_END, w)) return;
          walk(m.c, m.i, w, s, t + k * 0.37, { arms: speak > 0 ? [1.3 * speak, 0] : m.name === 'soldier' || m.name === 'maya' ? [LOW, 0] : undefined });
          if (k === CORTES) above(setAt, wait, s);
        });
        const F2 = this.focus.copy(MEET);
        if (t > T_FOUND) F2.lerp(FORT, 0.6 * ss(t, T_FOUND, T_FOUND + 1.5) * (1 - ss(t, T_SET, T_SET + 2)));
        tell(this, t, local, [[0, talkAt, 'se'], [T_FOUND, villaAt, 'nw'], [T_SET, setAt, 'sw']]);
      } }));
  }

  // The company at a stop on the road: where member k stands in the column when its head is at km `at` (into `out`),
  // and the members of some kind.
  const homeOf = (k, at, out) => company.slot(k, at, out);
  const kinds = (...names) => company.members.map((m, k) => names.includes(m.name) ? k : -1).filter(k => k >= 0);
  const ALLIES = kinds('tlaxcalan');
  /** Member k of the company in a stop's scene at km `at`: from its place in the column along `marks`, then eased back
      into the column as the march goes on (company.eased). False when the column has it. */
  function acts(k, at, marks, t, w) {
    along([[0, homeOf(k, at, w)], ...marks], t, w);
    return company.eased(k, at, w);
  }

  // ---- VI. Tlaxcala: the four towns of the republic on their hills; its army comes down on the column, and is met by
  // the foot, the arquebuses and the gun; the horse ride round it, and it draws back, leaving its dead; its council
  // comes to make peace, and its warriors go on with Cortés. The eye looks west up the valley: the towns on the hills to
  // the right, the column on the road nearer it, and the two armies meeting on a slant across the valley floor.
  {
    const g = S.group(), AT = kmOf('Tlaxcala'), { on, AWAY, TOWARD } = sight('Tlaxcala', -6);
    const T_FORM = 2.0, T_FIGHT = 8.0, T_CHARGE = 10.6, T_BREAK = 12.4, T_PEACE = 16.0, T_COUNCIL = 17.4, T_JOIN = 23.0;
    const SP = AWAY - 0.6, TL = SP + Math.PI, MID = on(0, 0);                    // the ways the Spaniards and the Tlaxcalans face
    const TOWNS = [on(24, 12), on(36, -2), on(14, 30), on(42, 20)];
    const towns = TOWNS.map((at, k) => town(g, { at, r: 11, pitch: 4.4, yaw: 0.4 * k, square: 4, seed: 11 + k, trees: 0.15,
      kinds: [['house', 0.55, 4], ['court_house', 0.6, 1], ['tree', 0.8, 0.6]] }));
    const temples = crowd(g, S.fig('temple'), 4), lords = crowd(g, S.fig('lord'), 4, { tints: REDS });
    const army = crowd(g, S.fig('tlaxcalan'), 16, { tints: REDS }), banners = crowd(g, S.fig('tlaxcalan_standard'), 2, { tints: REDS }), arrows = crowd(g, S.fig('arrow'), 4);
    const smoke = crowd(g, K.puff([0.86, 0.85, 0.82], 2), 21, { cast: false }), dirt = crowd(g, K.puff([0.58, 0.54, 0.46], 2), 10, { cast: false });
    const w = {}, home = {}, townAt = new V(), fightAt = new V(), lordsAt = new V();
    // the Spanish line and the Tlaxcalan army: two ranks of eight and archers behind them; three of them fall
    const { ours: FRONT, wings, theirs, archers, waiting } = lines(MID, SP, 7, 6, 4, 12);
    const FELL = { 1: T_FIGHT + 2.0, 4: T_FIGHT + 3.2, 8: T_BREAK - 0.3 };
    const ARMY = [...theirs, ...archers].map((q, k) => ({ q, wait: k < 12 ? waiting[k] : q, off: near(TOWNS[k % 4], -6 + (k % 3) * 2, 5), yaw: TL, front: k < 6, fell: FELL[k] }));
    const BANNERS = [step(theirs[2], SP, 2.2), step(theirs[4], SP, 2.2)].map(q => ({ q, wait: step(q, SP, 12), off: near(TOWNS[0], 0, 5), yaw: TL }));
    // who of the company does what: the foot in the line, the arquebusiers at its ends, the gun behind it, the standard
    // and Cortés behind the middle, the horse round the right of the army; at the council Cortés, Malintzin, Aguilar
    const FIGHTERS = SOLDIERS.slice(0, 7), SHOTS = kinds('arquebusier'), GUN = kinds('cannon')[0], FLAG = kinds('alferez')[0];
    const SPOTS = { [CORTES]: step(MID, TL, 7), [FLAG]: rank(step(MID, TL, 5), SP, 3, 4)[2], [GUN]: rank(step(MID, TL, 6.5), SP, 3, 7)[0],
      [MALINTZIN]: step(step(MID, TL, 8), TOWARD, 3), [AGUILAR]: step(step(MID, TL, 9.5), TOWARD, 1) };
    const COUNCIL = { [CORTES]: on(-4, -10), [MALINTZIN]: on(-6.5, -12.5), [AGUILAR]: on(-1.5, -12.5) }, council = rank(on(4, -9), TOWARD, 4, 3.2);
    const ride = j => [on(16, -4 + 2 * j), on(22, 14 + 2 * j), on(8 + 2 * j, 24), on(3 + 2 * j, 12), on(-4 + 2 * j, 6)];
    const RIDE = [1.2, 2.4, 3.4, 4.4, 5.6];
    add(withCompany({ key: keyOf('Tlaxcala'), centre: MID, radius: 0.07, group: g, head: on(10, 54), rest: 27, focus: new V(),
      update({ t, local, p, time, fx }) {
        const s = F * p;
        towns.forEach(put => put(p));
        TOWNS.forEach((q, k) => temples.put(k, q.x, q.y, q.z, facing(q, MID), 7 * U * p));
        above(townAt, TOWNS[0], 9 * U);
        // the army: drawn up before the towns, it comes on, fights, loses three, and goes back up to the towns when the
        // horse come round on it; the archers loose over the line till then; the banners go with the army
        ARMY.forEach((m, k) => k < 12 ? foe(army, k, k, m, T_FIGHT, T_BREAK, t, s, w)
          : (along([[0, m.q], [T_BREAK + 0.3, m.q], [T_BREAK + 4.3, m.off]], t, w), walk(army, k, w, s, t + k, { yaw: w.go ? undefined : TL, turn: 1, arms: [t < T_BREAK ? 0.6 * bump((t + k) % 1.6, 0.2, 1.2) : LOW, 0] })));
        BANNERS.forEach((m, k) => { along([[0, m.wait], [T_FIGHT - 2.2, m.wait], [T_FIGHT + 0.4, m.q], [T_BREAK + 0.2, m.q], [T_BREAK + 4.4, m.off]], t, w); walk(banners, k, w, s, t + k, { yaw: w.go ? undefined : TL, turn: 1 }); });
        volley(arrows, 0, archers, FRONT.slice(1, 5), t, T_FIGHT - 2, T_BREAK, 1.6, 2.2 * U * p);
        above(fightAt, theirs[2], s * 1.3);
        // the company: from the column into the line, and back into the column when peace is made; the Tlaxcalans of
        // the column come out of the towns after the council and fall in beside it
        let flash = 0;
        company.members.forEach((m, k) => {
          const back = homeOf(k, AT, home), f = FIGHTERS.indexOf(k), a = ALLIES.indexOf(k), r = RIDERS.indexOf(k), q = SHOTS.indexOf(k), spot = SPOTS[k], meet = COUNCIL[k];
          let marks;
          if (f >= 0) marks = [[T_FORM + 0.15 * f, back], [T_FORM + 3.4 + 0.15 * f, FRONT[f]], [T_PEACE + 0.4, FRONT[f]], [T_PEACE + 3.4, back]];
          else if (q >= 0) marks = [[T_FORM + 0.3, back], [T_FORM + 3.6, wings[q]], [T_PEACE + 0.4, wings[q]], [T_PEACE + 3.4, back]];
          else if (r >= 0) marks = [[T_FORM, back], [T_FORM + 3, on(10 + 3 * r, -8 - 2 * r)], [T_FIGHT - 0.6, on(10 + 3 * r, -8 - 2 * r)],
            ...ride(r).map((at, j) => [T_FIGHT - 0.6 + RIDE[j] + 0.2 * r, at]), [T_PEACE, on(-2 + 3 * r, 4)], [T_PEACE + 3.4, back]];
          else if (a >= 0) { const from = near(TOWNS[a % 4], -3, 6); marks = [[T_JOIN + 0.3 * a, from], [T_JOIN + 4.4 + 0.3 * a, back]]; }
          else if (meet) marks = [[T_FORM, back], [T_FORM + 3.4, spot], [T_PEACE, spot], [T_COUNCIL, meet], [T_JOIN + 1.5, meet], [T_JOIN + 4.5, back]];
          else if (spot) marks = [[T_FORM, back], [T_FORM + 3.6, spot], [T_PEACE + 0.4, spot], [T_PEACE + 3.4, back]];
          else return;                                                              // the rest stand in the column
          if (a >= 0 && t < T_JOIN) { if (acts(k, AT, marks, t, w)) m.c.hide(m.i); return; }
          if (!acts(k, AT, marks, t, w)) return;
          if (f >= 0 && !w.go && t > T_FIGHT && t < T_BREAK + 0.4) {
            fight(m.c, m.i, FRONT[f], SP, s, beat(t, 1.3, 0.37 * f + 0.5), beat(t, 1.3, 0.37 * f), ss(t, T_FIGHT + 0.2, T_FIGHT + 0.8) * (1 - ss(t, T_BREAK, T_BREAK + 0.4)), { thrust: m.name === 'pikeman' });
            return;
          }
          if (r >= 0) dust(dirt, 5 * r, 5, w, t, 1.8 * U * p);
          const shots = q >= 0 ? [T_FIGHT - 1.2 + 0.9 * q, T_FIGHT + 1.4 + 0.9 * q, T_FIGHT + 3.4 + 0.6 * q] : k === GUN ? [T_FIGHT - 1.6, T_FIGHT + 2.4] : NONE;
          if (!w.go && t > T_FORM + 3 && t < T_PEACE) w.yaw = SP;
          if (!w.go && meet && t > T_COUNCIL) w.yaw = facing(meet, council[1]);
          const speak = k === MALINTZIN ? bump(t, T_COUNCIL + 3.0, T_COUNCIL + 4.8) : 0;
          if (k === GUN) stand(m.c, m.i, step(w, TL, 1.2 * shots.reduce((most, at) => Math.max(most, bump(t, at, at + 0.6)), 0)), w.yaw, s);
          else walk(m.c, m.i, w, s, t + k * 0.37, { arms: speak > 0 ? [1.3 * speak, 0] : q >= 0 && t > T_PEACE ? [-1.1, -1.1] : m.name === 'soldier' || a >= 0 ? [LOW, 0] : undefined });
          if (shots.length && !w.go) flash = Math.max(flash, shoot(smoke, k === GUN ? 14 : 7 * q, w, SP, shots, t, p, k === GUN));
        });
        fx.flash = Math.max(fx.flash, 0.12 * flash);
        // the council of the four towns comes to Cortés, bows, and speaks for peace; then its lords go home
        council.forEach((q, k) => {
          const from = near(TOWNS[k], -3, 5);
          along([[T_PEACE - 1, from], [T_COUNCIL + 0.6, q], [T_JOIN + 1 + 0.3 * k, q], [T_JOIN + 5.4 + 0.3 * k, from]], t, w);
          const bow = 0.35 * bump(t, T_COUNCIL + 0.8, T_COUNCIL + 2.4), speak = k === 1 ? bump(t, T_COUNCIL + 5, T_COUNCIL + 6.8) : 0;
          walk(lords, k, w, t > T_PEACE - 1.5 ? s : 0, t + k, { yaw: w.go ? undefined : facing(q, COUNCIL[CORTES]), turn: 1, pitch: bow, arms: speak > 0 ? [1.3 * speak, 0] : undefined });
        });
        above(lordsAt, council[1], s * 1.2);
        this.focus.copy(MID).lerp(COUNCIL[CORTES], ss(t, T_PEACE, T_PEACE + 2));
        tell(this, t, local, [[0, townAt, 'n'], [T_FIGHT, fightAt, 'n'], [T_PEACE, lordsAt, 'sw']]);
      } }));
  }

  // ---- VII. Cholula: the great pyramid in its town; a warning; the nobles gathered in a temple's courtyard and killed;
  // the town burns. Told soberly: they fall, and lie where they fell. The eye looks west-south-west, the volcanoes
  // beyond: the column halted on the road at the right, the pyramid beyond it, the courtyard among the houses on the left.
  {
    const g = S.group(), AT = kmOf('Cholula'), { on, TOWARD } = sight('Cholula', -6), PYR = P(-98.3017, 19.0575), COURT = on(-10, -3);
    const T_WARN = 4.5, T_GATHER = 11.0, T_KILL = 15.5, T_SMOKE = 18.5, T_BACK = 24.0;
    const pyramid = crowd(g, S.fig('great_pyramid')), precinct = crowd(g, S.fig('precinct')), nobles = crowd(g, S.fig('lord'), 6, { tints: COTTONS });
    const woman = crowd(g, S.fig('woman'), 1, { tints: COTTONS }), puffs = crowd(g, K.puff([0.42, 0.40, 0.38], 3), 36, { cast: false });
    const WOMAN = on(21, -15), malTo = on(15, -13), fires = [on(-24, 6), on(-6, 15), on(-19, -15)];
    const gathered = [...rank(COURT, TOWARD, 3, 2.6), ...rank(step(COURT, TOWARD + Math.PI, 2.6), TOWARD, 3, 2.6)];
    // round the courtyard: the foot, the arquebusiers and the Tlaxcalans
    const RING = [...SOLDIERS, ...kinds('arquebusier'), ...ALLIES], ring = RING.map((_, j) => { const a = TAU * j / RING.length; return near(COURT, Math.cos(a) * 9, Math.sin(a) * 9); });
    const homes = town(g, { at: on(-4, 2), r: 27, pitch: 5.0, yaw: 0.25, seed: 7, trees: 0.12,
      kinds: [['house', 0.55, 5], ['court_house', 0.65, 1.2], ['palace', 0.6, 0.5], ['tree', 0.85, 0.8]],
      clear: [[PYR, 11], [COURT, 11.5], [WOMAN, 3], [malTo, 4], ...company.members.map((_, k) => [homeOf(k, AT, {}), 3.2])] });
    const w = {}, home = {}, warnAt = new V(), courtAt = new V(), pyrAt = new V();
    add(withCompany({ key: keyOf('Cholula'), centre: on(-2, 0), radius: 0.07, group: g, head: on(-6, 52), rest: 22, focus: new V(),
      update({ t, local, p, time }) {
        const s = F * p;
        homes(p);
        pyramid.put(0, PYR.x, PYR.y, PYR.z, facing(PYR, COURT), 2.6 * F * p);
        precinct.put(0, COURT.x, COURT.y, COURT.z, facing(COURT, PYR), 13 * U * p);
        above(pyrAt, PYR, 1.2 * F);
        // a woman of the town comes to Malintzin with a warning, and Malintzin takes it to Cortés
        along([[T_WARN - 2, WOMAN], [T_WARN + 0.6, step(malTo, facing(malTo, WOMAN), 2.4)], [T_WARN + 3.6, step(malTo, facing(malTo, WOMAN), 2.4)], [T_WARN + 7, WOMAN]], t, w);
        walk(woman, 0, w, t > T_WARN - 2.5 && t < T_WARN + 7.5 ? s : 0, t, { yaw: w.go ? undefined : facing(WOMAN, malTo), turn: 1, arms: [1.2 * bump(t, T_WARN + 0.8, T_WARN + 2.6), 0] });
        above(warnAt, malTo, s * 1.2);
        // the nobles come into the courtyard; the Spaniards and Tlaxcalans stand round it; the nobles are killed
        gathered.forEach((q, k) => {
          const struck = ss(t, T_KILL + 0.35 * k, T_KILL + 0.35 * k + 0.8), from = fires[k % 3];
          if (struck > 0) { fallen(nobles, k, q, TOWARD, s, struck, { lie: lyingAt(q, TOWARD, s) }); return; }
          along([[T_GATHER - 3.4 + 0.3 * k, from], [T_GATHER + 1.5 + 0.3 * k, q]], t, w);
          walk(nobles, k, w, t > T_GATHER - 3.9 ? s : 0, t + k, { yaw: w.go ? undefined : TOWARD, turn: 1 });
        });
        above(courtAt, COURT, s * 1.2);
        company.members.forEach((m, k) => {
          const back = homeOf(k, AT, home), j = RING.indexOf(k);
          let marks;
          if (j >= 0) marks = [[T_GATHER - 1 + 0.12 * j, back], [T_GATHER + 3.4 + 0.12 * j, ring[j]], [T_BACK + 0.2 * j, ring[j]], [T_BACK + 4.4 + 0.2 * j, back]];
          else if (k === MALINTZIN) marks = [[T_WARN - 1.5, back], [T_WARN + 0.5, malTo], [T_WARN + 3.6, malTo], [T_WARN + 6, back]];
          else return;
          if (!acts(k, AT, marks, t, w)) return;
          if (j >= 0 && !w.go && t > T_KILL - 0.5 && t < T_KILL + 3.5) {
            fight(m.c, m.i, ring[j], facing(ring[j], COURT), s, beat(t, 1.6, 0.21 * j), 0, bump(t, T_KILL - 0.5, T_KILL + 3.5), { thrust: m.name === 'pikeman' });
            return;
          }
          if (!w.go && j >= 0 && t > T_GATHER + 3) w.yaw = facing(ring[j], COURT);
          const speak = k === MALINTZIN ? bump(t, T_WARN + 4.6, T_WARN + 6) : 0;
          walk(m.c, m.i, w, s, t + k * 0.37, { arms: speak > 0 ? [1.3 * speak, 0] : m.name === 'soldier' || m.ally ? [LOW, 0] : m.name === 'arquebusier' ? [-1.1, -1.1] : undefined });
        });
        // the town burns
        fires.forEach((q, j) => plume(puffs, 12 * j, 12, q.x, q.y + 0.5 * s, q.z, time, { on: ss(t, T_SMOKE + 0.6 * j, T_SMOKE + 2 + 0.6 * j), rise: 28 * U, size: 1.8 * U, seed: j * 0.37 }));
        this.focus.copy(COURT).lerp(malTo, bump(t, T_WARN - 1, T_WARN + 6) * 0.6);
        tell(this, t, local, [[0, pyrAt, 'n'], [T_WARN, warnAt, 'ne'], [T_GATHER, courtAt, 'nw']]);
      } }));
  }

  // ---- VIII. The pass between the volcanoes: Popocatépetl smokes; Ordaz climbs part of the way; the Valley of
  // Mexico below
  {
    const g = S.group(), AT = kmOf('Paso de Cortés'), H = P(-98.648, 19.087), at = (e, s) => near(H, e, s), CRATER = P(-98.622, 19.023), VALLEY = P(-98.95, 19.25);
    const T_CLIMB = 4.0, T_HIGH = 9.5, T_VIEW = 14.5;
    const puffs = crowd(g, K.puff([0.86, 0.85, 0.82], 4), 28, { cast: false }), ORDAZ = SOLDIERS[0];
    const w = {}, home = {}, headAt = new V(), plumeAt = new V(), valleyAt = new V(), high = new V(), look = at(-5, -0.5);
    add(withCompany({ key: keyOf('Paso de Cortés'), centre: at(0, 2), radius: 0.06, group: g, head: P(-98.84, 19.00), rest: 18, focus: new V(),
      update({ t, local, p, time }) {
        const s = F * p;
        plume(puffs, 0, 28, CRATER.x, gy(CRATER.x, CRATER.z) + 0.2 * U, CRATER.z, time, { rise: 40 * U, size: 2.4 * U, every: 8, wx: 0.6, wz: -0.1, on: p });
        above(plumeAt, CRATER, 12 * U);
        homeOf(ORDAZ, AT, home); high.set(lerp(home.x, CRATER.x, 0.5), 0, lerp(home.z, CRATER.z, 0.5));
        [ORDAZ, CORTES].forEach(k => {
          const m = company.members[k], back = homeOf(k, AT, home);
          const marks = k === ORDAZ ? [[T_CLIMB, back], [T_HIGH - 1, high], [T_HIGH + 1, high], [T_VIEW - 0.5, back]] : [[T_VIEW - 1.5, back], [T_VIEW + 1, look]];
          if (!acts(k, AT, marks, t, w)) return;
          if (!w.go && k === ORDAZ && t > T_HIGH - 1 && t < T_HIGH + 1) w.yaw = facing(high, CRATER);
          walk(m.c, m.i, w, s, t, { arms: k === ORDAZ ? [LOW, 0] : undefined });
          if (k === CORTES) above(headAt, w, s * 1.2);
        });
        above(valleyAt, VALLEY, 4 * U);
        this.focus.copy(at(0, 0)).lerp(CRATER, 0.5 * bump(t, T_CLIMB, T_VIEW)).lerp(VALLEY, 0.6 * ss(t, T_VIEW, T_VIEW + 2));
        tell(this, t, local, [[0, headAt, 'ne'], [T_CLIMB, plumeAt, 'ne'], [T_VIEW, valleyAt, 'nw']]);
      } }));
  }

  // ---- IX. Tenochtitlan: where the causeway from Iztapalapa turns north to the city, Moctezuma comes to meet Cortés,
  // carried in his litter; Cortés walks up to him and is held back from embracing him; they exchange necklaces; the
  // company is taken along the causeway into the city, to the palace of Axayacatl. The eye looks north over the lake:
  // the meeting across the near causeway, the city spread on the water beyond it.
  const tenoch = sight('Tenochtitlan', -6), TEMPLO = tenoch.on(-2, 21), PALACE = tenoch.on(-9, 17);
  const CAUSEWAY = [tenoch.on(1, -0.3), tenoch.on(-1.4, 3.5), tenoch.on(-1.8, 9), tenoch.on(-2, 14)];        // from the meeting into the city
  /** The city's own pieces, in a scene's group: the twin temple on its precinct, and the palace. */
  function heart(g) {
    const temple = crowd(g, S.fig('twin_temple')), wall = crowd(g, S.fig('precinct')), palace = crowd(g, S.fig('palace')), round = crowd(g, S.fig('round_temple'));
    const EHECATL = step(step(TEMPLO, tenoch.TOWARD, 3.4), tenoch.RIGHT, 2.6);     // the round temple of the wind god, before the great one
    return (p, sink = 0) => {
      temple.put(0, TEMPLO.x, TEMPLO.y - 0.9 * F * sink, TEMPLO.z, tenoch.TOWARD, 1.1 * F * p * (1 - 0.3 * sink));
      round.put(0, EHECATL.x, EHECATL.y - 0.5 * F * sink, EHECATL.z, tenoch.TOWARD, 0.6 * F * p * (1 - 0.3 * sink));
      wall.put(0, TEMPLO.x, TEMPLO.y, TEMPLO.z, tenoch.TOWARD, 11 * U * p);
      palace.put(0, PALACE.x, PALACE.y, PALACE.z, facing(PALACE, CAUSEWAY[3]), 0.9 * F * p);
    };
  }
  {
    const { on, RIGHT, LEFT, TOWARD } = tenoch, AT = kmOf('Tenochtitlan');
    const MOC_AT = on(-1.5, 0), LITTER_TO = on(-6, 1.2), CORTES_TO = on(4.5, 0), HELD = [on(1.4, -1.7), on(1.4, 1.7)], BESIDE = [on(-3.2, -2.4), on(-3.2, 2.4)];
    const T_LITTER = 2.0, T_STEP = 8.0, T_DOWN = 9.0, T_HELD = 11.5, T_BEADS = 14.5, T_LODGE = 20.0;
    const g = S.group(), city = heart(g), frame = crowd(g, S.fig('litter')), bearers = crowd(g, S.fig('litter_bearer'), 4, { tints: COTTONS });
    const seated = crowd(g, S.fig('moctezuma_seated')), moctezuma = crowd(g, S.fig('moctezuma')), lords = crowd(g, S.fig('lord'), 4, { tints: COTTONS });
    const horse = crowd(g, S.fig('horse')), cortes = crowd(g, S.fig('cortes')), glints = crowd(g, K.glint(C.gold, 1), 10, { cast: false });
    const SEAT = 0.92 - 0.20, BEARERS = [[0.8, 0.17], [0.8, -0.17], [-0.8, 0.17], [-0.8, -0.17]];   // (LITTER in the cast: its seat, less the seated figure's own height, and where its bearers walk)
    const DOWN = [TEMPLO, ...CAUSEWAY.slice().reverse()];                                            // the way from the temple down to the meeting
    const w = {}, home = {}, lit = {}, cityAt = new V(), heldAt = new V(), palaceAt = new V();
    add(withCompany({ key: keyOf('Tenochtitlan'), centre: on(0, 4), radius: 0.07, group: g, head: on(24, 46), rest: 17, focus: new V(),
      update({ t, local, p, time }) {
        const s = F * p;
        city(p);
        above(cityAt, TEMPLO, 1.3 * F); above(palaceAt, PALACE, 0.9 * F);
        // the litter comes down the causeway from the city, its bearers in step; Moctezuma gets down from it and walks on,
        // a lord at either side; at the end he goes back before the company into the city
        along([[T_LITTER, DOWN[0]], ...DOWN.slice(1).map((q, k) => [T_LITTER + 1.6 * (k + 1), q]), [T_STEP - 0.6, LITTER_TO], [T_LODGE + 1, LITTER_TO], [T_LODGE + 9, DOWN[1]], [T_LODGE + 11, DOWN[0]]], t, lit);
        const ly = lit.go ? lit.yaw : RIGHT, cy = Math.cos(ly), sy = Math.sin(ly), shown = t > T_LITTER - 0.5 && t < T_LODGE + 11 ? s : 0;
        frame.put(0, lit.x, gy(lit.x, lit.z), lit.z, ly, shown);
        BEARERS.forEach(([fx, fz], k) => {
          const x = lit.x + (fx * cy + fz * sy) * s, z = lit.z + (-fx * sy + fz * cy) * s;
          walk(bearers, k, { x, z, yaw: ly, go: lit.go, v: lit.v, d: lit.d, near: lit.near }, shown, t + k * 0.5);
        });
        const down = ss(t, T_STEP, T_STEP + 1.2);
        if (down <= 0) seated.put(0, lit.x, gy(lit.x, lit.z) + SEAT * s, lit.z, ly, shown);
        else seated.hide(0);
        along([[T_STEP, step(LITTER_TO, RIGHT, 1.6)], [T_STEP + 1.6, MOC_AT], [T_LODGE + 0.5, MOC_AT], [T_LODGE + 3, CAUSEWAY[1]], [T_LODGE + 8, DOWN[0]]], t, w);
        walk(moctezuma, 0, w, down > 0 && t < T_LODGE + 8 ? s : 0, t, { yaw: w.go ? undefined : RIGHT, turn: 1, arms: [1.1 * bump(t, T_BEADS + 2.4, T_BEADS + 4.4), 0] });
        // the lords: two walk beside Moctezuma, two step out between him and Cortés with their arms held out
        [0, 1, 2, 3].forEach(k => {
          const side = BESIDE[k % 2], guard = k >= 2 ? HELD[k - 2] : side, from = step(DOWN[1], k % 2 ? RIGHT : LEFT, 2);
          along([[T_LITTER + 0.3 * k, from], [T_STEP - 0.4 + 0.2 * k, step(LITTER_TO, TOWARD + (k % 2) * Math.PI, 2.2)], [T_STEP + 1.6, side], [T_HELD - 0.8, side], [T_HELD + 0.4, guard],
            [T_LODGE + 0.6, guard], [T_LODGE + 3.2, step(CAUSEWAY[1], k % 2 ? RIGHT : LEFT, 2)], [T_LODGE + 8.2, from]], t, w);
          const hold = k >= 2 ? bump(t, T_HELD + 0.2, T_BEADS + 0.5) : 0;
          walk(lords, k, w, t > T_LITTER - 0.5 && t < T_LODGE + 8.2 ? s : 0, t + k, { yaw: w.go ? undefined : RIGHT, turn: 1, arms: hold > 0 ? [1.5 * hold, 0] : undefined });
        });
        above(heldAt, HELD[0], s * 1.2);
        // the company halts short of the meeting; Cortés gets down from his horse, walks forward, is held back; the
        // necklaces; then he mounts again and all go along the causeway into the city, and in at the palace
        company.members.forEach((m, k) => {
          const back = homeOf(k, AT, home), go = T_LODGE + 2 + 0.18 * k;
          const marks = [[go, back], ...CAUSEWAY.map((q, j) => [go + 3 + 2.6 * j, q]), [go + 13.4, PALACE]], there = go + 13.4;
          if (k === CORTES) {
            if (t > T_DOWN && t < T_LODGE + 1.6) {
              if (!company.eased(k, AT, w)) return;
              m.c.hide(m.i);
              stand(horse, 0, back, back.yaw, s);
              const off = step(back, LEFT, 1.6);
              along([[T_DOWN, off], [T_HELD, CORTES_TO], [T_LODGE, CORTES_TO], [T_LODGE + 1.6, off]], t, w);
              walk(cortes, 0, w, s, t, { yaw: w.go ? undefined : LEFT, turn: 1, arms: [1.1 * bump(t, T_BEADS, T_BEADS + 2), 0] });
              return;
            }
            horse.hide(0); cortes.hide(0);
          }
          if (!acts(k, AT, marks, t, w)) return;
          const inside = ss(t, there - 0.8, there);
          if (inside >= 1) { m.c.hide(m.i); return; }
          walk(m.c, m.i, w, s, t + k * 0.37, { tall: 1 - 0.6 * inside, arms: m.name === 'arquebusier' ? [-1.1, -1.1] : m.name === 'soldier' || m.ally ? [LOW, 0] : undefined });
        });
        // the necklaces: glass beads from Cortés, then shell and gold from Moctezuma
        for (let j = 0; j < 10; j++) {
          const give = j < 4, f = give ? seg(t, T_BEADS + 0.5, T_BEADS + 2) : seg(t, T_BEADS + 2.8, T_BEADS + 4.4), a = give ? CORTES_TO : MOC_AT, b = give ? MOC_AT : CORTES_TO;
          const x = lerp(a.x, b.x, f) + Math.cos(j * 2.1) * 0.4 * U, z = lerp(a.z, b.z, f) + Math.sin(j * 2.1) * 0.4 * U;
          glints.put(j, x, gy(x, z) + (0.55 + 0.35 * Math.sin(Math.PI * f)) * s, z, j, f > 0 && f < 1 ? 1.1 * U * p : 0);
        }
        this.focus.copy(on(0, 0)).lerp(PALACE, ss(t, T_LODGE + 2, T_LODGE + 10) * 0.7);
        tell(this, t, local, [[0, cityAt, 'n'], [T_HELD, heldAt, 'nw'], [T_LODGE + 2, palaceAt, 'nw']]);
      } }));
  }
  // the houses of the city and the gardens round it, from the stop at Tenochtitlan to the end: houses on the island and
  // over the water about it, canals between them, the causeway into the city and the meeting left clear; round the
  // houses a ring of chinampas, gardens raised out of the lake
  {
    const g = S.group(), { on } = tenoch, MIDDLE = on(-2, 22), R = 22;
    const way = CAUSEWAY.flatMap((q, j) => j ? [0.25, 0.5, 0.75, 1].map(f => new V(lerp(CAUSEWAY[j - 1].x, q.x, f), 0, lerp(CAUSEWAY[j - 1].z, q.z, f))) : [q]);
    const clear = [[on(0, 0), 11], [PALACE, 5.5], [TEMPLO, 7], ...way.map(q => [q, 3]), ...[TEMPLO, PALACE].map(q => [new V(lerp(q.x, CAUSEWAY[3].x, 0.5), 0, lerp(q.z, CAUSEWAY[3].z, 0.5)), 3])];
    const from = q => Math.hypot(q.x - MIDDLE.x, q.z - MIDDLE.z) / U;
    const houses = town(g, { at: MIDDLE, r: R, pitch: 4.6, yaw: 0.05, wet: true, seed: 21, trees: 0.08, clear,
      kinds: [['house', 0.5, 6], ['house_long', 0.5, 2.4], ['court_house', 0.6, 1.6], ['palace', 0.55, 0.3]] });
    const fields = town(g, { at: MIDDLE, r: R + 9, pitch: 5.0, yaw: 0.05, wet: true, seed: 23, trees: 0.25, clear, keep: q => from(q) > R + 1,
      kinds: [['chinampa', 0.75, 1]] });
    add({ key: keyOf('Tenochtitlan'), centre: MIDDLE, radius: 0.07, group: g, span: [-0.56, 1.56], dim: 0,
      update({ p }) { houses(p); fields(p); } });
  }

  // ---- what followed: the city rises against the Spaniards and they flee by night; sickness; the brigantines on the
  // lake; the city falls, its temple is pulled down, and a cross stands where it stood
  {
    const g = S.group(), city = heart(g), key = last + 1, { on } = tenoch, MIDDLE = on(-2, 22);
    const T_NIGHT = 1.5, T_SICK = 9.0, T_LAKE = 13.0, T_NOW = 19.0, BOATS = 13, RING = 30;
    const boats = Array.from({ length: BOATS }, () => S.vessel(0.3)), cross = crowd(g, crossPiece());
    const puffs = crowd(g, K.puff([0.40, 0.38, 0.36], 5), 30, { cast: false });
    const cityAt = new V(), sickAt = new V(), lakeAt = new V();
    add({ key, centre: MIDDLE, radius: 0.08, group: g, head: on(30, 70), rest: 24, also: boats, focus: MIDDLE,
      update({ t, local, p, time, fx }) {
        const s = F * p, fall = ss(t, T_NOW, T_NOW + 3);
        city(p, fall);
        cross.put(0, TEMPLO.x, TEMPLO.y, TEMPLO.z, 0, 1.4 * s * ss(t, T_NOW + 2.4, T_NOW + 3.6));
        fx.night = Math.max(fx.night, 0.5 * bump(t, T_NIGHT, T_NIGHT + 6));
        plume(puffs, 0, 30, TEMPLO.x, TEMPLO.y + 0.8 * F, TEMPLO.z, time, { on: p * bump(t, T_NIGHT, T_NOW + 2), rise: 50 * U, size: 3 * U, every: 9 });
        boats.forEach((b, j) => {
          // round the city on an oval, each heading along it
          const a = j * TAU / BOATS + time * 0.03, x = MIDDLE.x + Math.cos(a) * RING * 1.15 * U, z = MIDDLE.z + Math.sin(a) * RING * U, len = S.len * 0.3;
          b.visible = p > 0 && t > T_LAKE && t < T_NOW + 2;
          b.position.set(x, gy(x, z) - len * 0.01, z); b.rotation.set(0, Math.atan2(-Math.cos(a), -1.15 * Math.sin(a)), 0);
          b.scale.setScalar(len * p * ss(t, T_LAKE + 0.1 * j, T_LAKE + 1 + 0.1 * j) * (1 - ss(t, T_NOW, T_NOW + 2)));
        });
        above(cityAt, TEMPLO, 2 * F); above(sickAt, near(MIDDLE, -14, 6), F); above(lakeAt, near(MIDDLE, RING * 1.15, 0), F);
        tell(this, t, local, [[0, cityAt, 'ne'], [T_SICK, sickAt, 'sw'], [T_LAKE, lakeAt, 'se']]);
      } });
  }

  // ---- the company on the road: added last, so that the scenes of the stops have borrowed whom they need before it walks the rest
  add({ key: keyOf('Cempoala'), centre: new V(), radius: 0.04, group: company.g, span: [-0.56, last - keyOf('Cempoala') + 0.56], dim: 0,
    update({ t, p, dt }) { company.march(t, dt, p); } });

  const lineup = new URLSearchParams(location.search).get('lineup');
  if (lineup !== null) {
    // the sculpted pieces, stood in a row on the sea west of Cuba to judge their shapes: ?lineup shows them all small,
    // ?lineup=2 the third six of them large
    const names = ['soldier', 'pikeman', 'arquebusier', 'alferez', 'cortes', 'friar', 'aguilar', 'malintzin', 'woman', 'maya', 'tlaxcalan', 'tlaxcalan_standard', 'lord', 'cacique',
      'collector', 'totonac', 'porter', 'bearer', 'painter', 'paddler', 'moctezuma', 'moctezuma_seated', 'rider', 'cortes_horse', 'horse', 'cannon', 'canoe', 'arrow', 'idol',
      'temple', 'twin_temple', 'round_temple', 'great_pyramid', 'precinct', 'palace', 'house', 'house_long', 'court_house', 'hut', 'fort', 'palm', 'tree', 'chinampa', 'litter', 'litter_bearer'];
    const page = lineup === '' ? null : +lineup, shown = page === null ? names : names.slice(page * 6, page * 6 + 6);
    const g = S.group(), mid = S.ll(-85.02, 21.88), size = (page === null ? 10 : 26) * U, gap = page === null ? 0.016 : 0.034, row = page === null ? 9 : 6;
    const crowds = shown.map(n => crowd(g, S.fig(n)));
    add({ key: 1, centre: mid, radius: 0.09, group: g, update({ p }) {
      crowds.forEach((c2, i) => c2.put(0, mid.x + ((i % row) - (row - 1) / 2) * gap, 0.0001, mid.z + (Math.floor(i / row) - 1.5 * (page === null)) * 0.02, -0.5, size * p));
    } });
  }
  return scenes;

  /** A bundle of gifts, 1 across: cloth folded over gold. */
  function giftPiece() {
    return new K.Build().box(1, 0.35, 0.7, K.at(0, 0.175, 0), [0.92, 0.88, 0.78], { rough: 0.9 }).box(0.7, 0.18, 0.45, K.at(0, 0.44, 0), C.gold, { rough: 0.35 }).done();
  }
  /** A disc of beaten metal, 1 across, lying flat: a raised rim and a boss in the middle. */
  function discPiece(colour) {
    const METAL = { rough: 0.25, glow: 0.04 };
    const t = new K.Build().add(new THREE.CylinderGeometry(0.5, 0.5, 0.035, 32), K.at(0, 0.0175, 0), colour, METAL);
    t.add(new THREE.TorusGeometry(0.47, 0.025, 6, 32), K.at(0, 0.035, 0, Math.PI / 2, 0, 0), colour, METAL);
    return t.add(new THREE.SphereGeometry(0.12, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), K.at(0, 0.035, 0), colour, METAL).done();
  }
  /** A painter's cloth spread on the ground, 1 long. */
  function clothPiece() {
    return new K.Build().box(1, 0.01, 0.7, K.at(0, 0.005, 0), [0.96, 0.94, 0.88], { rough: 0.95 }).done();
  }
  /** A wooden cross, 1 high, its arms across the way it faces. */
  function crossPiece() {
    return new K.Build().box(0.06, 1, 0.06, K.at(0, 0.5, 0), C.wood, { rough: 0.8 }).box(0.06, 0.06, 0.5, K.at(0, 0.72, 0), C.wood, { rough: 0.8 }).done();
  }
}
