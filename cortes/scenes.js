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
      (where the action is), and [[place, km, to], ...]: a lane that far either side of the way from place to `to` (where
      someone walks through the town); o.keep(q): any other test a lot must pass; o.wet: it may stand on a lake (Tenochtitlan's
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
      if (clear.some(([p, far, to]) => {
        const dx = to ? to.x - p.x : 0, dz = to ? to.z - p.z : 0, f = to ? clamp01(((q.x - p.x) * dx + (q.z - p.z) * dz) / (dx * dx + dz * dz || 1e-12)) : 0;
        return Math.hypot(q.x - p.x - f * dx, q.z - p.z - f * dz) < far * U;
      }) || !keep(q)) continue;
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
  function lines(mid, yaw, n, m, a, back = 11, { apart = APART, second = 4.4, bows = 12 } = {}) {
    const away = yaw + Math.PI, wide = rank(step(mid, away, 2.4), yaw, n + 4, apart);
    const theirs = [...rank(step(mid, yaw, 1.3), away, m, apart), ...rank(step(mid, yaw, second), away, m, apart, 0.6)];
    return { ours: rank(step(mid, away, 1.3), yaw, n, apart), wings: [wide[0], wide.at(-1)], theirs,
      archers: rank(step(mid, yaw, bows), away, a, 5), waiting: theirs.map(q => step(q, yaw, back)) };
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

  /** For a town's o.clear: the road from km `from` to km `to` of it, `far` km either side (where the column walks through). */
  const roadSide = (from, to, far) => { const out = []; for (let k = from; k <= to; k += 1.5) out.push([S.onRoad(k, new V()), far]); return out; };

  // ---- the company on the road on foot. Whoever walks it is one of these, in this order from the front: Cortés, his
  // standard, the horsemen, Malintzin and Aguilar, the friar, the soldiers, the arquebusiers, the gun, the porters and
  // the Totonac warriors; from
  // Tlaxcala a file of Tlaxcalan warriors walks beside them. Each scene on the road borrows those it needs (lend),
  // and puts them back where the column would have them (slot) when it is done.
  const company = (() => {
    const g = S.group();
    g.userData.company = true;                        // (for the page's tests)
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
          it has come). Before the company has landed, or a Tlaxcalan before Tlaxcala, there is no column to ease it
          into: it stays as the scene has it. Changes w to where it is to be; false when the column has it. */
      eased(k, at, w) {
        const told = S.told(), f = told < SEA_END || members[k].ally && told < kmOf('Tlaxcala') ? 0 : ss(Math.abs(told - at), 0, EASE);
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
      /** The column on the road, every member no scene has borrowed. There is none before the company has come ashore
          at Cempoala (it is aboard), and Tlaxcalans walk with it from Tlaxcala on. */
      march(t, dt, p) {
        const head = Math.min(S.told(), END), moved = was === null ? 0 : Math.abs(head - was), v = dt > 0 ? moved / dt : 0;
        was = head;
        walked += Math.min(moved, PACE * Math.max(dt, 0));
        const joined = head >= kmOf('Tlaxcala') - 1, landed = S.told() >= SEA_END;
        members.forEach((m, k) => {
          if (lent[k]) { lent[k] = false; return; }
          if (!landed || m.ally && !joined) { m.c.hide(m.i); return; }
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
  /** A scene's clock as the company's part in it goes: the scene's own, and once the story has gone on from the stop
      at km `at`, LEAVE seconds more for every km it has gone, so that what the company was still to do there is done,
      hurried, while it is eased into the column (and nobody is left aboard, or in a town, to appear in it from nowhere). */
  const LEAVE = 3;
  const hurried = (t, at) => t + LEAVE * Math.max(0, S.told() - at);
  const member = name => company.members.findIndex(m => m.name === name);
  const CORTES = member('cortes_horse'), MALINTZIN = member('malintzin'), AGUILAR = member('aguilar'), FRIAR = member('friar');
  const SOLDIERS = company.members.map((m, k) => m.name === 'soldier' || m.name === 'pikeman' ? k : -1).filter(k => k >= 0);
  const RIDERS = company.members.map((m, k) => m.name === 'rider' ? k : -1).filter(k => k >= 0);

  // ---- the fleet: ten ships besides the flagship. They keep to one way over the water, each behind the one before her,
  // so that none can cross another's path or run into another: from the north coast of Cuba, where they come from
  // Havana, to their anchorage behind the flagship off Cape San Antonio, and from there along her own road, every
  // other one LANE km to the other side of it. At the cape they lie at anchor CLOSE km apart, and they close up so
  // again as they come in to Cempoala, where they are run aground. At Cozumel they wait further back along the way,
  // out of the picture, and come up again once she sails on.
  // Where each one is hangs only on where the story is: scrolled back, they go back the way they came.
  const fleet = (() => {
    const SIZE = 0.55, N = 10, ships = Array.from({ length: N }, () => S.vessel(SIZE)), long = S.len * SIZE;
    const LAG = 32, CLOSE = 15, FIRST = 34, LANE = 8, CATCH = 2;   // km apart under way, at anchor; how far behind her the first; to the side; how much faster than her they come up
    const wet = (x, z, yaw, len) => [-0.5, 0, 0.5].every(f => gy(x + Math.cos(yaw) * len * f, z - Math.sin(yaw) * len * f) < LAND * 0.5);
    // The way they keep. In to the cape from the east along the north coast of Cuba (km east and south of where she lies
    // there); then her road, except where it doubles back on itself (she goes in to a berth and out again the way she
    // came): there they turn across short of it, on an easy curve. Distances along it are its own (`way` km, 0 where
    // the road starts, less than 0 on the way in); wayOf(s) is where on it she is when she is s km along her road.
    const A = S.onRoad(0, new V());
    let IN = [[0, 0], [25, -55], [70, -120], [150, -170], [250, -195], [340, -215]].map(([e, so]) => near(A, e, so));
    for (let r = 0; r < 3; r++) IN = [IN[0], ...IN.slice(0, -1).flatMap((q, i) => [q.clone().lerp(IN[i + 1], 0.25), q.clone().lerp(IN[i + 1], 0.75)]), IN.at(-1)];
    const STEP = 2, road = [];
    for (let k = 0; k < SEA_END; k += STEP) road.push({ k, p: S.onRoad(k, new V()) });
    road.push({ k: SEA_END, p: S.onRoad(SEA_END, new V()) });
    const headOf = (i, j) => facing(road[Math.max(0, Math.min(road.length - 1, i))].p, road[Math.max(0, Math.min(road.length - 1, j))].p);
    // Where the road doubles back, the way leaves it on the way in at i0 and joins it again on the way out at i1, by the
    // shortest path that never turns tighter than TURN km and keeps to open water: an arc, a straight and an arc (a
    // Dubins path), from the pair of places that makes the whole way shortest.
    const TURN = [24, 18, 13];
    const sides = [[1, 1], [-1, -1], [1, -1], [-1, 1]];                   // which way each arc turns: 1 left, -1 right
    function roundTurn(p0, h0, p1, h1, r) {
      // worked in (x, north); n(s, h): from the middle of an arc turning s to the ship on it heading h
      const x0 = p0.x, y0 = -p0.z, x1 = p1.x, y1 = -p1.z, nx = (s, h) => s * Math.sin(h), ny = (s, h) => -s * Math.cos(h), mod = a => ((a % TAU) + TAU) % TAU;
      let best = null;
      for (const [s0, s1] of sides) {
        const ax = x0 - r * nx(s0, h0), ay = y0 - r * ny(s0, h0), bx = x1 - r * nx(s1, h1), by = y1 - r * ny(s1, h1), d = Math.hypot(bx - ax, by - ay), psi = Math.atan2(by - ay, bx - ax);
        const tries = s0 === s1 ? [psi] : d < 2 * r ? [] : [1, -1].flatMap(e => [psi + Math.PI / 2 + e * Math.acos(2 * r / d), psi - Math.PI / 2 + e * Math.acos(2 * r / d)]);
        for (const phi of tries) {
          const tx0 = ax + r * nx(s0, phi), ty0 = ay + r * ny(s0, phi), tx1 = bx + r * nx(s1, phi), ty1 = by + r * ny(s1, phi);
          const L = (tx1 - tx0) * Math.cos(phi) + (ty1 - ty0) * Math.sin(phi), off = (tx1 - tx0) * Math.sin(phi) - (ty1 - ty0) * Math.cos(phi);
          if (L < 0 || Math.abs(off) > 1e-7) continue;
          const sw0 = s0 > 0 ? mod(phi - h0) : mod(h0 - phi), sw1 = s1 > 0 ? mod(h1 - phi) : mod(phi - h1), len = r * (sw0 + sw1) + L;
          if (!best || len < best.len) best = { len, s0, s1, ax, ay, bx, by, phi, sw0, sw1, tx0, ty0, L };
        }
      }
      if (!best) return null;
      const { s0, s1, ax, ay, bx, by, phi, sw0, sw1, tx0, ty0, L } = best, out = [], every = 2 * U;
      const put = (x, y, h) => out.push(Object.assign(new V(x, 0, -y), { yaw: h }));
      for (let a = every / r; a < sw0; a += every / r) { const h = h0 + s0 * a; put(ax + r * nx(s0, h), ay + r * ny(s0, h), h); }
      for (let m = 0; m <= L; m += every) put(tx0 + Math.cos(phi) * m, ty0 + Math.sin(phi) * m, phi);
      for (let a = 0; a < sw1 - 0.5 * every / r; a += every / r) { const h = phi + s1 * a; put(bx + r * nx(s1, h), by + r * ny(s1, h), h); }
      return { len: best.len, pts: out };
    }
    // open water: a ship on it, her length along and a lane to either side, is afloat
    const open = q => [-0.6, 0, 0.6].every(f => [-5, 0, 5].every(o => {
      const x = q.x + Math.cos(q.yaw) * long * f + Math.sin(q.yaw) * o * U, z = q.z - Math.sin(q.yaw) * long * f + Math.cos(q.yaw) * o * U;
      return gy(x, z) < LAND * 0.5;
    }));
    const turns = [];
    for (let i = 10; i < road.length - 10; i++) {
      const turn = Math.abs(Math.atan2(Math.sin(headOf(i + 2, i + 10) - headOf(i - 10, i - 2)), Math.cos(headOf(i + 2, i + 10) - headOf(i - 10, i - 2))));
      if (turn <= 2.1) continue;
      const last = turns.at(-1);
      if (last && i <= last.a1 + 1) last.a1 = i; else turns.push({ a0: i, a1: i });
    }
    const cut = new Array(road.length).fill(-1), pts = IN.slice(1).reverse(), at = [];   // (cut: which turn a road point is cut by)
    turns.forEach((tn, n) => {
      for (const r of TURN) {
        let best = null;
        for (let i0 = Math.max(4, tn.a0 - 40); i0 <= tn.a0; i0 += 2) for (let i1 = tn.a1; i1 <= Math.min(road.length - 5, tn.a1 + 40); i1 += 2) {
          const way = roundTurn(road[i0].p, headOf(i0 - 3, i0), road[i1].p, headOf(i1, i1 + 3), r * U);
          if (!way || (best && way.len / U + road[i0].k - road[i1].k >= best.score) || !way.pts.every(open)) continue;
          best = { score: way.len / U + road[i0].k - road[i1].k, i0, i1, pts: way.pts };
        }
        if (best) { Object.assign(tn, best); break; }
      }
      if (tn.pts) for (let j = tn.i0 + 1; j < tn.i1; j++) cut[j] = n;
    });
    for (let i = 0; i < road.length; i++) {
      if (cut[i] < 0) { at.push(pts.length); pts.push(road[i].p); continue; }
      if (cut[i - 1] === cut[i]) continue;
      const tn = turns[cut[i]], base = pts.length - 1;
      pts.push(...tn.pts);
      for (let j = tn.i0 + 1; j < tn.i1; j++) at.push(base + (j - tn.i0) / (tn.i1 - tn.i0) * (tn.pts.length + 1));   // (in proportion along it)
    }
    const wayKm = [0];
    for (let i = 1; i < pts.length; i++) wayKm.push(wayKm[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z) / U);
    const zero = wayKm[IN.length - 1];
    for (let i = 0; i < wayKm.length; i++) wayKm[i] -= zero;
    const kmAtPoint = f => { const i = Math.floor(f); return i >= wayKm.length - 1 ? wayKm.at(-1) : lerp(wayKm[i], wayKm[i + 1], f - i); };
    const wayOf = s => { const f = Math.max(0, Math.min(road.length - 1.001, s / STEP)), i = Math.floor(f); return lerp(kmAtPoint(at[i]), kmAtPoint(at[i + 1]), f - i); };
    /** The point k km along the fleet's way. */
    function onWay(k, out) {
      let lo = 0, hi = wayKm.length - 1;
      k = Math.max(wayKm[0], Math.min(wayKm[hi], k));
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (wayKm[mid] <= k) lo = mid; else hi = mid; }
      const f = (k - wayKm[lo]) / ((wayKm[hi] - wayKm[lo]) || 1);
      return out.set(lerp(pts[lo].x, pts[hi].x, f), 0, lerp(pts[lo].z, pts[hi].z, f));
    }
    const a = new V(), b = new V();
    /** A ship k km along the way, `side` km to the right of it (less where the water there is too shallow for her). */
    function placeOn(k, side, out) {
      onWay(k - 8, a); onWay(k + 8, b);
      const yaw = facing(a, b), px = Math.sin(yaw) * U, pz = Math.cos(yaw) * U;
      onWay(k, out);
      let lo = 0, hi = 1;
      if (wet(out.x + px * side, out.z + pz * side, yaw, long)) lo = 1;
      else for (let r = 0; r < 6; r++) { const m = (lo + hi) / 2; if (wet(out.x + px * side * m, out.z + pz * side * m, yaw, long)) lo = m; else hi = m; }
      out.x += px * side * lo; out.z += pz * side * lo; out.yaw = yaw;
      return out;
    }
    const sideOf = j => (j % 2 ? -1 : 1) * LANE;
    // how far apart they keep: LAG under way, closing up to CLOSE over the last of the way to Cempoala
    const lagAt = s => lerp(LAG, CLOSE, ss(s, SEA_END - 150, SEA_END - 10));
    // At Cozumel, where a canoe crosses the strait behind her, they would stand among what is done: there the first of
    // them comes no further along the way than keeps every one of them out of the picture (and off its edges). At
    // the other stops they lie in line behind her, out on the water (at Ulúa Moctezuma's painters draw them).
    const q = new V();
    const unseen = (stop, Q) => {
      const { seen } = sight(stop.name), lag = lagAt(stop.km);
      return ships.every((_, j) => {
        placeOn(Q - j * lag, sideOf(j), q);
        const bx = Math.cos(q.yaw) * long / 2, bz = -Math.sin(q.yaw) * long / 2;
        return !seen(q.x + bx, 0, q.z + bz) && !seen(q.x - bx, 0, q.z - bz) && !seen(q.x, 0.67 * long, q.z);
      });
    };
    const holds = S.stops.filter(st => st.name === 'Cozumel').map(st => {
      let Q = wayOf(st.km) - FIRST;
      while (Q > wayOf(st.km) - 600 && !unseen(st, Q)) Q -= 4;
      return [st.km, Q];
    });
    // Where the first of them is when she is s km along her road: FIRST km behind her, or held back at a stop; once she
    // sails on from it they come up CATCH times as fast as she goes, till they are in their places behind her again.
    // Worked out every km, and smoothed, so that they slow, stop and set off again gently.
    const HOLD_W = 30, n = Math.ceil(SEA_END) + 1, raw = new Float32Array(n), lead = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let v = wayOf(i) - FIRST;
      for (const [K, Q] of holds) v = Math.min(v, i <= K + HOLD_W / 2 ? Q : Q + (1 + CATCH) * (wayOf(i) - wayOf(K + HOLD_W / 2)));
      raw[i] = v;
    }
    const box = (src, dst) => {
      const h = HOLD_W / 2, get = i => i < 0 ? src[0] + i : src[Math.min(n - 1, i)];       // (before the road starts she is still)
      let sum = 0;
      for (let i = -h; i <= h; i++) sum += get(i);
      for (let i = 0; i < n; i++) { dst[i] = sum / (2 * h + 1); sum += get(i + h + 1) - get(i - h); }
    };
    box(raw, lead); box(lead, raw);
    const leadAt = s => { const f = Math.max(0, Math.min(n - 1.001, s)), i = Math.floor(f); return lerp(raw[i], raw[i + 1], f - i); };
    // The gathering at the cape: ship j comes in along the way from FAR km out, starting T_IN + EVERY * j seconds into
    // the scene there and taking SAIL seconds, and anchors CLOSE km behind the one before her. She weighs anchor when
    // her place in the line behind the flagship comes up to her, and goes out along the way the others went.
    const T_IN = 4.6, EVERY = 0.7, SAIL = 5.0, FAR = 220, R = 8, GATHERED = T_IN + EVERY * (N - 1) + SAIL;
    const soft = x => x <= -R ? 0 : x >= R ? x : (x + R) * (x + R) / (4 * R);    // 0, and then x, with the corner rounded
    const anchor = j => -FIRST - j * CLOSE;
    const kmAt = (j, s, gathered) => {
      const line = leadAt(s) - j * lagAt(s), k = anchor(j) + soft(line - anchor(j));
      return k - FAR * (1 - sm(seg(gathered, T_IN + EVERY * j, T_IN + EVERY * j + SAIL)));
    };
    /** Put ship j at x, z heading yaw, heeled over by `heel` and settled by `sink` (of her length). */
    function sit(j, x, z, yaw, on, time, heel = 0, sink = 0) {
      const v = ships[j];
      v.visible = on;
      v.position.set(x, -long * (0.010 + sink) + long * 0.0012 * Math.sin(time * 1.2 + j * 1.9) * (1 - Math.min(1, heel * 4)), z);
      v.rotation.set(heel + 0.02 * Math.sin(time * 0.8 + j) * (1 - Math.min(1, heel * 4)), yaw, 0);
      v.scale.setScalar(long);
    }
    // Run aground at Cempoala: from where she lies at anchor there, ship j turns in to the shore on the landward side
    // and is driven up until her bow is well up the sand; the nearest to the flagship first.
    const grounding = [];
    const groundOf = j => grounding[j] ||= (() => {
      const from = placeOn(kmAt(j, SEA_END, GATHERED), sideOf(j), new V());
      let best = null;
      for (const turn of [1, -1]) {
        const yaw = from.yaw + turn * Math.PI / 2, dx = Math.cos(yaw), dz = -Math.sin(yaw);
        let m = 0;
        while (m < 60 * U && gy(from.x + dx * m, from.z + dz * m) < LAND * 0.2) m += 0.5 * U;
        if (m < 60 * U && (!best || m < best.m)) best = { m, yaw, dx, dz };
      }
      const g = best || { m: 0, yaw: from.yaw, dx: 0, dz: 0 }, in_ = g.m + 0.12 * long;
      return { from, to: new V(from.x + g.dx * in_, 0, from.z + g.dz * in_), yaw: g.yaw + (j % 3 - 1) * 0.04, mid: new V(from.x + Math.cos(from.yaw) * 0.45 * in_, 0, from.z - Math.sin(from.yaw) * 0.45 * in_) };
    })();
    // and nothing ever stands in another: ships nearer than their hulls allow are eased apart (the flagship keeps her
    // place); a ship that would be put on land stays where she was
    const hulls = [], hull = (x, z, yaw, len) => ({ x, z, cx: Math.cos(yaw) * len * 0.35, cz: -Math.sin(yaw) * len * 0.35, r: len * 0.14 });
    const near2 = (p, q) => {
      // the nearest points of two hulls (segments), as the gap between them and the way from q to p
      let best = { d: Infinity };
      for (const [u, v, f] of [[p, q, 1], [q, p, -1]]) for (const e of [-1, 1]) {
        const px = u.x + u.cx * e, pz = u.z + u.cz * e, l = v.cx * v.cx + v.cz * v.cz, t = Math.max(-1, Math.min(1, ((px - v.x) * v.cx + (pz - v.z) * v.cz) / (l || 1)));
        const dx = (px - v.x - v.cx * t) * f, dz = (pz - v.z - v.cz * t) * f, d = Math.hypot(dx, dz);
        if (d < best.d) best = { d, dx, dz };
      }
      return best;
    };
    function keepApart(her) {
      hulls.length = 0;
      hulls.push(her ? hull(her.position.x, her.position.z, her.rotation.y, S.len) : hull(S.shipAt.x, S.shipAt.z, S.sail.yaw, S.len));
      ships.forEach(v => hulls.push(v.visible ? hull(v.position.x, v.position.z, v.rotation.y, long) : null));
      let moved = 0;
      for (let pass = 0; pass < 4; pass++) for (let i = 0; i < hulls.length; i++) for (let k = i + 1; k < hulls.length; k++) {
        const p = hulls[i], o = hulls[k];
        if (!p || !o) continue;
        const { d, dx, dz } = near2(o, p), want = p.r + o.r + 3 * U;
        if (d >= want || d < 1e-9) continue;
        const push = (want - d) / d, share = i === 0 ? 1 : 0.5;          // (the flagship is 0, and is not moved)
        for (const [h, sgn, f] of [[o, 1, share], [p, -1, i === 0 ? 0 : 0.5]]) {
          if (!f) continue;
          const x = h.x + dx * push * f * sgn, z = h.z + dz * push * f * sgn;
          if (gy(x, z) < LAND * 0.5) { h.x = x; h.z = z; moved++; }
        }
      }
      ships.forEach((v, j) => { const h = hulls[j + 1]; if (h) { v.position.x = h.x; v.position.z = h.z; } });
      return moved;
    }
    const state = { gathered: 0, aground: 0, pushed: 0 };
    /** Every ship, now: `gathered` how far on the clock of the cape the gathering is, `aground` 0..1 how far the
        running aground at Cempoala; `on` whether they are on stage; `her`: the flagship as she is shown, when that is
        not where the story has her (run aground). */
    function update(gathered, aground, on, time, her) {
      ships.forEach((_, j) => {
        placeOn(kmAt(j, S.sail.km, gathered), sideOf(j), q);
        let x = q.x, z = q.z, yaw = q.yaw, heel = 0, sink = 0;
        const f = aground > 0 ? clamp01(aground * 1.6 - 0.6 * j / (N - 1)) : 0;
        if (f > 0) {
          // along a curve from where she lay, turning in towards the shore, and up the beach
          const G = groundOf(j), e = sm(f), u1 = 1 - e;
          x = u1 * u1 * G.from.x + 2 * u1 * e * G.mid.x + e * e * G.to.x; z = u1 * u1 * G.from.z + 2 * u1 * e * G.mid.z + e * e * G.to.z;
          const tx = 2 * u1 * (G.mid.x - G.from.x) + 2 * e * (G.to.x - G.mid.x), tz = 2 * u1 * (G.mid.z - G.from.z) + 2 * e * (G.to.z - G.mid.z);
          yaw = e < 0.999 ? turnTo(q.yaw, Math.atan2(-tz, tx), ss(f, 0, 0.15)) : G.yaw;
          if (e >= 0.95) yaw = turnTo(Math.atan2(-tz, tx), G.yaw, ss(f, 0.95, 1));
          heel = 0.32 * ss(f, 0.75, 1); sink = 0.02 * ss(f, 0.75, 1);
        }
        sit(j, x, z, yaw, on, time, heel, sink);
      });
      state.pushed = on ? keepApart(her) : 0;
    }
    /** Where the gathered fleet lies at anchor: the place of the n-th of them. */
    const anchoredAt = (k, out) => placeOn(anchor(k), sideOf(k), out);
    return { ships, update, state, anchoredAt, anchor, FAR, onWay: (k, side, out) => placeOn(k, side * LANE, out), GATHERED, T_IN, EVERY, SAIL, kmAt, holds, long };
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

  // ---- I. Cape San Antonio: the fleet comes in from Havana along the north coast of Cuba, one ship after another, and
  // anchors in two lines behind the flagship
  const cape = { t: 0 };
  {
    const g = S.group(), shipAt = new V(), comeAt = new V(), lineAt = new V();
    const MIDDLE = fleet.anchoredAt(fleet.ships.length * 0.45, new V()).clone();
    // words keep off where the ships will lie at anchor, and the way they come in by, though they are not there yet
    // when the words are set
    const keep = [];
    for (let k = fleet.anchor(fleet.ships.length - 1) - fleet.FAR; k <= fleet.anchor(0); k += 6) for (const side of [-1, 1]) {
      const q = fleet.onWay(k, side, new V());
      for (const h of [0, 0.35, 0.7]) keep.push(q.x, h * fleet.long, q.z);
    }
    add({ key: keyOf('Cape San Antonio'), centre: P(-85.02, 21.86), radius: 0.06, group: g, head: P(-85.20, 22.15), rest: fleet.GATHERED + 1.5, focus: new V(), keep,
      update({ t, local, dry }) {
        if (!dry) cape.t = t;              // (not while the page runs through the scene to learn where it goes: the fleet would take it for the real clock)
        above(shipAt, S.shipAt, 12 * U);
        above(lineAt, MIDDLE, 10 * U);
        // where the ships come into the picture, on their way in
        fleet.anchoredAt(fleet.ships.length + 3.5, comeAt); above(comeAt, comeAt, 10 * U);
        this.focus.copy(S.shipAt).lerp(MIDDLE, 0.6 * ss(t, fleet.T_IN, fleet.T_IN + 2));
        tell(this, t, local, [[0, shipAt, 'ne'], [2.4, comeAt, 'n'], [fleet.T_IN + fleet.EVERY * 4, lineAt, 'nw']]);
      } });
  }

  // ---- the fleet, from the gathering at the cape to the beach at Villa Rica, and lying there after
  const cempoala = { t: 0, aground: 22.5 };           // the clock of the scene at Cempoala, and when on it the ships are run aground
  {
    const g = S.group(), keyCape = keyOf('Cape San Antonio'), keyCemp = keyOf('Cempoala'), lastKey = last + 2;
    const beachTo = P(-96.42, 19.80), flag = S.vessel(1);     // the flagship herself, when she is run aground with the rest
    let gathered = 0, ground = 0;
    const HURRY = 4, STILL = matchMedia('(prefers-reduced-motion: reduce)').matches;
    add({ key: keyCape, centre: new V(), radius: 0, group: g, span: [-0.56, lastKey - keyCape + 0.6], dim: 0, also: [...fleet.ships, flag],
      leave() { gathered = 0; ground = 0; },
      update({ local, p, time, fx, dt, dry }) {
        if (dry) return;
        const u = keyCape + local, atCape = u - keyCape, atCemp = u - keyCemp;
        // the gathering runs on the cape's clock; a reader who goes on before it is over hurries the last of them in,
        // at most HURRY times as fast (they follow her out as they come), and it is not undone by going back to the cape
        if (atCape > -0.56 && atCape < 0.56) gathered = Math.max(gathered, cape.t, Math.min(fleet.GATHERED * ss(atCape, 0.02, 0.45), gathered + HURRY * dt));
        // gone on before it was over, the last of them follow her at up to HURRY times the pace till all are in their
        // places: else they would be left far behind, and at Cempoala come up all at once. From Cozumel on (where they
        // wait out of the picture) they are all in their places: a reader who jumps there, or further, finds them so.
        else if (atCape >= 0.56) gathered = STILL || atCape >= 1 ? fleet.GATHERED : Math.min(fleet.GATHERED, gathered + HURRY * dt);
        // running aground goes by the clock at Cempoala; going on from there, they are aground at once if they were not
        // yet; going back towards Ulúa they come off the beach again
        if (Math.abs(atCemp) < 0.34) ground = Math.max(ground, ss(cempoala.t, cempoala.aground, cempoala.aground + 4.5));
        else if (atCemp > 0.56 || atCemp < -0.45) ground = 0;
        const aground = Math.min(Math.max(ground, ss(atCemp, 0.12, 0.35)), ss(atCemp, -0.42, -0.2));
        // the flagship goes in last, and lies nearest Villa Rica
        if (aground > 0) {
          const f = clamp01(aground * 1.4 - 0.4), b = flagBeach();
          const heel = 0.30 * ss(f, 0.75, 1);
          flag.visible = true;
          flag.position.set(lerp(b.from.x, b.x, sm(f)), -S.len * (0.010 + 0.02 * ss(f, 0.75, 1)), lerp(b.from.z, b.z, sm(f)));
          flag.rotation.set(-heel, turnTo(b.fromYaw, b.yaw, sm(f)), 0);
          flag.scale.setScalar(S.len);
          fx.gone = 1;
        } else flag.visible = false;
        fleet.update(gathered, aground, p > 0, time, flag.visible ? flag : null);
      } });
    let flagAt = null;
    function flagBeach() {
      return flagAt ||= (() => {
        const at = S.lies(SEA_END, new V()), yaw = S.sail.yaw, d = Math.hypot(beachTo.x - at.x, beachTo.z - at.z), dx = (beachTo.x - at.x) / d, dz = (beachTo.z - at.z) / d;
        let m = 0;
        while (m < d + 30 * U && gy(at.x + dx * m, at.z + dz * m) < LAND * 0.2) m += 0.5 * U;
        return { x: at.x + dx * (m - 4 * U), z: at.z + dz * (m - 4 * U), yaw: Math.atan2(-dz, dx) - 0.4, from: at.clone(), fromYaw: yaw };
      })();
    }
  }

  // ---- II. Cozumel: the shrine of Ixchel, the cross, and Aguilar. The island is small, and the eye looks west across
  // it from the open sea, so that its length runs across the picture and each thing is done in its own part of it,
  // nothing in front of another. From the right: the ship at the island's northern tip; the Spaniards who come ashore
  // from her, near the eye; beyond them, on the far shore, the beach where the canoe from the mainland lands, straight
  // over the strait, and where Cortés meets Aguilar; the shrine, facing the eye, so that the images are seen to fall
  // down its steps; and the pilgrims beyond it. (What stands near the eye is lower in the picture than what stands
  // further off: the Spaniards near the east shore do not hide the beach on the west shore.) (The island is
  // so small on this map that its people stand a little shorter than elsewhere, SMALLER, to leave room between them.)
  {
    const SMALLER = 0.8, g = S.group(), size = F * SMALLER, O = P(-86.981, 20.570), at = (x, z) => near(O, x, z);     // places km east and south of where she lies
    const LANDING = P(-86.962, 20.498), TEMPLE = at(6, 21), FROM = at(-34, 13.6), BEACH = at(-4.4, 13.6), ASHORE = at(0.4, 14.2), MEET = at(3.0, 9.6), OFF = at(-11, 13.6);
    const FACE = 0;                                       // the way the shrine's steps face: east, to the eye
    const temple = crowd(g, S.fig('temple')), idols = crowd(g, S.fig('idol'), 2), cross = crowd(g, crossPiece());
    const pilgrims = crowd(g, S.fig('woman'), 3, { tints: COTTONS });
    const cortes = crowd(g, S.fig('cortes')), friar = crowd(g, S.fig('friar')), men = crowd(g, S.fig('soldier'), 1, { tints: TINTS });
    const canoe = crowd(g, S.fig('canoe')), paddlers = crowd(g, S.fig('paddler'), 2, { tints: COTTONS }), aguilar = crowd(g, S.fig('aguilar'));
    const T_LAND = 0.8, T_DOWN = 7.0, T_CANOE = 11.0, T_ROW = 6.5, T_MEET = 20.0, T_BACK = 25.0;   // ashore; the images are taken down; the canoe sets out, and how long it takes; Aguilar meets Cortés; all go back aboard
    const LANDS = T_CANOE + T_ROW;
    const deck = new V(), w = {}, c = new V();
    // the Spaniards stand between the ship and the shrine, facing it, each clear of the others; the friar nearest
    const cortesSpot = at(11, 8.6), friarSpot = at(11.2, 15.4), spots = [at(13.6, 6.2)];
    // the pilgrims on its far side from them, facing it
    const pilgrimAt = [at(4.8, 25.8), at(2.2, 27.2), at(4.2, 28.8)];
    // where the lines of the tale are about: the pilgrims; the images; the canoe half way over
    const pilgrimsAt = above(new V(), at(3.7, 27.2), 1.25 * size), idolsAt = new V(), canoeAt = new V();
    const crossOver = Object.assign(between(FROM, BEACH, 0.5, {}), { y: 0 });
    above(canoeAt, crossOver, 0.8 * size);
    // words keep off the canoe's way over the strait, and where it lands, though it is not there yet when they are set
    const keep = [];
    for (let f = 0; f <= 1.001; f += 0.1) { const q = between(FROM, BEACH, f, {}); for (const h of [0, 0.6, 1.2]) keep.push(q.x, h * size, q.z); }
    for (const q of [ASHORE, MEET]) for (const h of [0, 1]) keep.push(q.x, q.y + h * size, q.z);
    add({ key: keyOf('Cozumel'), centre: at(4, 14), radius: 0.05, group: g, berth: { to: LANDING, gap: 1 }, head: at(-18, -16), rest: 22, focus: new V(), keep,
      update({ t, local, p, time }) {
        const s = size * p, T = 10 * U * p, Ty = gy(TEMPLE.x, TEMPLE.z), fc = Math.cos(FACE), fs = -Math.sin(FACE), sc = Math.cos(FACE + Math.PI / 2), ssn = -Math.sin(FACE + Math.PI / 2);
        S.aboard(-0.2, 0.10, 0, deck); gangway(g, -0.2, LANDING, p);
        temple.put(0, TEMPLE.x, Ty, TEMPLE.z, FACE, T);
        // the images on the front of the shrine's platform: they are tipped over and fall down its steps to its foot, and
        // the cross is raised where they stood
        const fall = ss(t, T_DOWN, T_DOWN + 1.1), raise = ss(t, T_DOWN + 1.6, T_DOWN + 2.6), top = Ty + T * 0.48, edge = 0.17 * T;
        [-1, 1].forEach((side, k) => {
          const out = edge + 0.55 * T * fall, x = TEMPLE.x + sc * side * 0.15 * T + fc * out, z = TEMPLE.z + ssn * side * 0.15 * T + fs * out;
          idols.put(k, x, lerp(top, gy(x, z), fall * fall) + 0.2 * U, z, FACE, 0.85 * s, -1.45 * fall);
        });
        cross.put(0, TEMPLE.x + fc * edge, top, TEMPLE.z + fs * edge, FACE, 0.95 * s * raise);
        above(idolsAt, TEMPLE, T * 0.62);
        // the pilgrims at the shrine, bowing to it; they draw back when the images come down
        const back = ss(t, T_DOWN + 0.3, T_DOWN + 1.5);
        pilgrimAt.forEach((q, k) => {
          const away = near(q, (q.x - TEMPLE.x) / U * 0.2 * back, (q.z - TEMPLE.z) / U * 0.2 * back);
          stand(pilgrims, k, away, facing(q, TEMPLE), s * 0.95, { pitch: -0.3 * bump(t, 0.6 + 0.25 * k, 4.4 + 0.25 * k) });
        });
        // the Spaniards come ashore and walk up to the shrine; the friar holds up the cross; Cortés goes down to the shore
        // to meet the canoe; then all go back aboard
        const party = [[cortes, 0, cortesSpot, 0], [friar, 0, friarSpot, 1], [men, 0, spots[0], 2]];
        party.forEach(([c2, i, spot, n]) => {
          const down = T_LAND + 0.4 * n, up = T_BACK + 0.4 * (party.length - 1 - n);
          if (crossing(c2, i, deck, G.foot, down, up, t, s)) return;
          const marks = c2 === cortes ? [[down + CROSS + 2.4, spot], [LANDS - 2.6, spot], [LANDS + 0.4, MEET], [up - 2.8, MEET]] : [[down + CROSS + 2.4, spot], [up - 2.4, spot]];
          along(outAndBack(G.foot, down, marks, up), t, w);
          const look = c2 === cortes ? (t > T_CANOE && t < LANDS - 2.6 ? facing(spot, BEACH) : t >= LANDS - 2.6 ? facing(MEET, ASHORE) : facing(spot, TEMPLE)) : facing(spot, TEMPLE);
          walk(c2, i, w, s, t + n, { yaw: w.go ? undefined : look, turn: 1, arms: c2 === friar ? [-0.3 + 1.9 * ss(t, T_DOWN + 1.6, T_DOWN + 2.6) * (1 - ss(t, T_DOWN + 6, T_DOWN + 7)), 0] : c2 === men ? [LOW, 0] : undefined });
          if (c2 === cortes) c.set(w.x, 0, w.z);
        });
        // a canoe crosses the strait from the mainland, two men paddling and Aguilar sitting between them; it is run up
        // on the beach, and Aguilar steps out and goes up to Cortés; the canoe puts off again, and lies out on the water
        const row = ss(t, T_CANOE, LANDS), off = ss(t, LANDS + 1.2, LANDS + 3.4), cy = facing(FROM, BEACH), seenC = ss(t, T_CANOE - 1.2, T_CANOE - 0.2);
        if (off > 0) between(BEACH, OFF, off, w); else between(FROM, BEACH, row, w);
        const cx = w.x, cz = w.z, cs = 1.3 * s * seenC, water = Math.max(gy(cx, cz), 0);
        canoe.put(0, cx, water + 0.1 * U, cz, cy, cs);
        const paddling = (row > 0 && row < 1) || (off > 0 && off < 1) ? 1 : 0;
        [0.28, -0.26].forEach((f, k) => {
          paddlers.gait(k, 0, 0); paddlers.arms(k, 0.5 * Math.sin(time * 3.4 + k * 2) * paddling, 0);
          paddlers.put(k, cx + Math.cos(cy) * f * cs, water + 0.02 * cs, cz - Math.sin(cy) * f * cs, cy, s * 0.9 * seenC);
        });
        const out = LANDS + 0.3, upA = T_BACK + 0.4 * party.length, by = near(MEET, -1.0, 2.6);
        if (t < out) { aguilar.gait(0, 0, 0); aguilar.arms(0, 0, 0); aguilar.put(0, cx, water - 0.3 * s, cz, cy, s * seenC); }      // standing in the canoe, his legs hidden in its hull
        else if (t >= upA) leap(aguilar, 0, G.foot, deck, seg(t, upA, upA + CROSS), t < upA + CROSS ? s : 0, { to: SMALL });
        else {
          along([[out, ASHORE], [T_MEET, by], [upA - 3.2, by], [upA, G.foot]], t, w);
          walk(aguilar, 0, w, s, t, { yaw: w.go ? undefined : facing(by, c), turn: 1 });
        }
        // the light follows what is being done: the shrine, then the canoe on its way, then the two men meeting
        this.focus.copy(TEMPLE).lerp(crossOver, ss(t, T_CANOE, T_CANOE + 1.5) * (1 - ss(t, LANDS - 1, LANDS + 1))).lerp(MEET, ss(t, LANDS - 1, LANDS + 1) * (1 - ss(t, T_BACK - 1, T_BACK)));
        tell(this, t, local, [[0, pilgrimsAt, 'w', 34], [T_DOWN, idolsAt, 'sw', 40], [T_CANOE, canoeAt, 'nw', 34]]);
      } });
  }

  // ---- III. Potonchán: the Maya bar the shore; the battle on the plain of Centla, where the horses break their ranks;
  // the lords' gifts and the women, Malintzin among them. The eye looks along the coast, the sea on its right. The
  // Spaniards come from the ship and draw up on the right, facing left; the Maya come from their town on the left and
  // face them: the two lines meet across the picture, not one behind the other, so that each is seen whole and the
  // ground between them is open (each line runs a little away from the eye, SLANT, so that its men do not stand behind
  // one another). The horse ride round the near end of the lines, in full sight, and fall on the Maya from behind.
  {
    const g = S.group(), { on, RIGHT, LEFT, AWAY, TOWARD } = sight('Potonchán', -6), LANDING = near(P(-92.64, 18.58), 1, -3), TOWN = on(-30, 34);
    const T_LAND = 1.2, T_FIGHT = 10.0, T_CHARGE = 12.6, T_BREAK = 14.2, T_PEACE = 19.0, T_MAL = 24.0, T_SPEAK = 26.0, T_BACK = 31.0;
    const SLANT = 0.3, SP = LEFT - SLANT, MY = SP + Math.PI, MID = on(0, 0);      // the ways the Spaniards and the Maya face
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
    const FELL = { 1: T_FIGHT + 2.4, 2: T_FIGHT + 3.6, 8: T_BREAK - 0.2 };            // who falls, and when (in the far half of the line, clear of where the peace is made)
    const MAYA = theirs.map((q, k) => ({ q, wait: waiting[k], off: on(-17 - 3 * (k % 4), 22 + 3.2 * Math.floor(k / 4)), yaw: MY, front: k < 7, fell: FELL[k] }));
    const RIDE = [1.4, 2.6, 3.6, 4.4, 5.8], ride = i => [on(15 + 2 * i, -12 - i), on(5 + 2 * i, -19 - 1.2 * i), on(-9 + 2 * i, -18 - 1.2 * i), on(-15 + 1.6 * i, -8 - 1.6 * i), on(-10 + 1.6 * i, -1 - 2 * i)];
    // the peace is made nearer the eye than the battle was, clear of where the dead lie
    const MEET = on(3, -15), BESIDE = on(3.5, -19), LORDS_AT = [on(-2.5, -13), on(-2.5, -16.5)], BEARERS_AT = [on(-6.5, -12), on(-6.5, -18)], giftAt = [on(0, -12.5), on(0, -17)];
    const womenAt = rank(on(-7, -7), TOWARD, 6, 2.6), MAL = 2, malSpot = on(0.5, -20.5);
    // the town: an open square at its middle, where those who come out to the peace come from, and no hut where the
    // Maya who run stand, or on the ways out to the peace
    const huts = town(g, { at: TOWN, r: 13, pitch: 5.4, yaw: 0.2, square: 11, kinds: [['hut', 0.6, 5], ['temple', 0.8, 0.4], ['palm', 0.9, 1.4]], trees: 0.1, seed: 3,
      clear: [...MAYA.map(m => [m.off, 3]), ...[0, 1].flatMap(k => [[near(TOWN, 4, 2 * k), 3, LORDS_AT[k]], [near(TOWN, 4, 2 * k + 1.5), 3, BEARERS_AT[k]]]),
        ...[0, 1, 2, 3, 4, 5].map(n => [near(TOWN, 5, -1 + 1.2 * n), 3, womenAt[n]])] });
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
    // (the gun comes ashore last and goes back aboard first)
    const party = [[cortes, 0, cortesAt], [malintzin, 0, malAt], [aguilar, 0, aguilarAt], ...[0, 1, 2, 3].map(k => [men, k, menAt[k]]), ...[0, 1].map(k => [riders, k, shore(-6, 4 + 2.6 * k)]), [gun, 0, FIRE_AT]];
    const upOf = n => T_BACK + 0.32 * n, CARRY = [3, 4];                                // which of the party (soldiers) carry the discs aboard
    add({ key: keyOf('San Juan de Ulúa'), centre: on(0, 0), radius: 0.06, group: g, berth: { to: LANDING, gap: 1 }, head: on(4, 52), rest: 23, focus: new V(),
      update({ t, local, p, time, fx }) {
        const s = F * p;
        S.aboard(-0.2, 0.10, 0, deck); gangway(g, -0.2, LANDING, p);
        // the gun is fired once from the dunes, facing the sea, while the painters work
        const shots = [T_FIRE];
        fx.flash = Math.max(fx.flash, 0.15 * shoot(puffs, 0, FIRE_AT, LEFT, shots, t, p, true));
        // the Spaniards come ashore, with the gun, and set up their camp; the horsemen run on the beach; all go back aboard
        party.forEach(([c, i, spot], n) => {
          const down = T_LAND + 0.32 * n, up = c === gun ? upOf(0) - 1.6 : upOf(n), carry = CARRY.indexOf(n);
          if (c === gun) {
            if (!ashore(c, i, deck, down, [[down + CROSS + 2.4, spot], [up - 2.4, spot]], up, t, s, w)) return;
            // hauled up the dunes and back down to the plank; it jumps back as it fires
            if (w.go) walk(c, i, w, 0.9 * s, t);
            else stand(c, i, step(FIRE_AT, RIGHT, 1.2 * bump(t, T_FIRE, T_FIRE + 0.6)), LEFT, 0.9 * s);
            return;
          }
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
          if (sat) painters.gait(k, 0, 0); else painters.stride(k);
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
  // down the plank, act, and go to where the column waits for them. The eye looks south down the coast, the way the
  // fleet lies at anchor, so that the ships are seen running in to the beach: the sea, the ships and the beach where
  // she lands on the left, and each thing on the land in its own part of the picture, none standing before another:
  // the lord and his people in the middle with the Spaniards in rows before them, his town behind them, the
  // collectors brought in from the road on the right and held there, Villa Rica rising on the hills nearer the eye,
  // and the column on the road at last.
  {
    const g = S.group(), { on, RIGHT, TOWARD } = sight('Cempoala'), LANDING = near(P(-96.40, 19.55), 1, -16);
    const T_LAND = 0.8, T_OUT = 2.0, T_WALK = 5.0, T_TALK = 12.0, T_SEIZE = 15.0, T_FOUND = 19.5, T_SET = 27.0;
    // (laid out as the window sees them: rows across it far enough apart that none stands before another)
    const TOWN = on(15, 35), GATE = on(13, 28), FORT = on(12, -30), CROSS_AT = on(20, -30.5), FROM = on(76, 3);
    const LORD = on(9, 7.4), PEOPLE = [on(-1.5, 7.4), on(3.5, 7.4), on(16, 7.4)], CORTES_AT = on(7, -6.3);
    // where the collectors are brought to stand, and the two who hold each of them
    const COLL = [[28, -2], [36, -2], [44, -2]], collAt = COLL.map(([r, f]) => on(r, f)), guardOf = j => [on(COLL[j][0] - 3, COLL[j][1] - 2.5), on(COLL[j][0] + 3, COLL[j][1] - 2.5)];
    const cacique = crowd(g, S.fig('cacique')), people = crowd(g, S.fig('totonac'), 3, { tints: COTTONS }), collectors = crowd(g, S.fig('collector'), 3);
    const fort = crowd(g, S.fig('fort')), cross = crowd(g, crossPiece());
    const deck = new V(), w = {}, villaAt = new V(), setAt = new V(), talkAt = new V(), shrine = on(15, 39);
    // where each of the company stands at the meeting, in two rows across the picture facing the lord's: Cortés before
    // him, Malintzin and Aguilar on one side, his standard, the friar and the horsemen on the other; behind them the
    // six who will hold the collectors with the arquebusiers and a pikeman at either end, and the gun nearer the beach.
    // The Totonacs who will go with him wait in the square of their town until the company sets out.
    const SPOT = { cortes_horse: [[7, -6.3]], alferez: [[1.8, -6.3]], malintzin: [[12.1, -6.3]], aguilar: [[16.5, -6.3]], friar: [[-2.6, -6.3]],
      rider: [[-12.9, -6.3], [-7.7, -6.3]], arquebusier: [[-12.5, -17], [21.1, -17]], cannon: [[-5.8, -25.8]] };
    const GUARDS = SOLDIERS.slice(0, 6), LINE = [-7.7, -2.9, 1.9, 6.7, 11.5, 16.3];
    const spotOf = k => {
      const m = company.members[k], n = company.members.slice(0, k).filter(o => o.name === m.name).length;
      if (SPOT[m.name]) return on(...SPOT[m.name][n]);
      const guard = GUARDS.indexOf(k);
      if (guard >= 0) return on(LINE[guard], -17);
      if (m.name === 'soldier' || m.name === 'pikeman') return on(25.9, -17);
      const j = k - member('porter');                                       // porters and Totonac warriors, in the square
      return on(15 + 2.6 * (j % 4 - 1.5), 32 - 2.4 * Math.floor(j / 4));
    };
    const TOTONACS = company.members.map((m, k) => m.name === 'porter' || m.name === 'maya' ? k : -1).filter(k => k >= 0);
    const SPANIARDS = company.members.map((m, k) => !m.ally && !TOTONACS.includes(k) ? k : -1).filter(k => k >= 0);
    const waiting = company.members.map(() => ({}));
    // the town: houses of white plaster round its square and temple, palms and gardens among them, the meeting before
    // it and the road out of it left clear
    const homes = town(g, { at: TOWN, r: 15, pitch: 4.6, yaw: 0.1, square: 13, seed: 5, trees: 0.12,
      kinds: [['house', 0.62, 5], ['house_long', 0.6, 2], ['court_house', 0.7, 1.4], ['palm', 1.0, 1.4]],
      clear: [[LORD, 4], [GATE, 3], ...PEOPLE.map(q => [q, 3]), ...company.members.map((_, k) => [company.slot(k, SEA_END, {}), 3]),
        ...TOTONACS.map(k => [spotOf(k), 3, company.slot(k, SEA_END, {})]), ...collAt.map(q => [q, 3, GATE]), [GATE, 3, LORD]] });
    const temple = crowd(g, S.fig('temple'));
    add(withCompany({ key: keyOf('Cempoala'), centre: on(2, -2), radius: 0.07, group: g, berth: { to: LANDING, gap: 1 }, head: on(0, 56), rest: 26, focus: new V(),
      update({ t, local, p, dry }) {
        if (!dry) cempoala.t = t;
        const s = F * p;
        S.aboard(-0.2, 0.10, 0, deck); gangway(g, -0.2, LANDING, p);
        // the town, its temple at the back of the square; Villa Rica rises towards the beach, and its cross is set up by it
        homes(p);
        temple.put(0, shrine.x, shrine.y, shrine.z, TOWARD, 9 * U * p);
        const rise = ss(t, T_FOUND, T_FOUND + 2.4);
        fort.put(0, FORT.x, FORT.y, FORT.z, RIGHT, rise > 0 ? 14 * U * p : 0, 0, 0, Math.max(0.02, rise));
        cross.put(0, CROSS_AT.x, CROSS_AT.y, CROSS_AT.z, 0, 0.8 * s * ss(t, T_FOUND + 1.8, T_FOUND + 2.8));
        above(villaAt, FORT, 4 * U);
        // the lord of Cempoala and his people come out of the town to meet Cortés; he speaks of the tribute, and
        // later bids him farewell
        along([[T_OUT, GATE], [T_OUT + 5, LORD]], t, w);
        if (!w.go) w.yaw = facing(LORD, CORTES_AT);
        walk(cacique, 0, w, s, t, { arms: [1.3 * (bump(t, T_TALK, T_TALK + 1.8) + bump(t, T_SET + 1, T_SET + 2.6)), 0] });
        above(talkAt, LORD, s * 1.2);
        PEOPLE.forEach((q, k) => {
          along([[T_OUT + 0.4 * (k + 1), GATE], [T_OUT + 5.4 + 0.4 * k, q]], t, w);
          if (!w.go) w.yaw = facing(q, CORTES_AT);
          walk(people, k, w, s, t + k * 0.5);
        });
        // Moctezuma's collectors come down the road from inland, proud; they are seized, and stand held between
        // Spaniards; when the company sets out they are taken into the town
        collAt.forEach((q, j) => {
          const enter = T_SEIZE - 4.5 + 0.4 * j;
          along([[enter, near(FROM, 0, 3 * j)], [T_SEIZE + 1.2 + 0.3 * j, q], [T_SET + 0.5 * j, q], [T_SET + 6 + 0.5 * j, GATE]], t, w);
          const held = ss(t, T_SEIZE + 3.6, T_SEIZE + 4.4), inside = t > T_SET + 6 + 0.5 * j;
          walk(collectors, j, w, t > enter && !inside ? s : 0, t + j, { yaw: w.go ? undefined : facing(q, LORD), turn: 1, pitch: 0.28 * held * (t < T_SET ? 1 : 0) });
        });
        // the company, from the ship (on its own clock: hurried if the reader goes on before it is over)
        const tc = hurried(t, SEA_END);
        company.members.forEach((m, k) => {
          if (m.ally) return;
          const spot = spotOf(k), wait = company.slot(k, SEA_END, waiting[k]), guard = GUARDS.indexOf(k), totonac = TOTONACS.includes(k);
          const set = [[T_SET + 0.12 * k, spot], [T_SET + 4.5 + 0.12 * k, wait]], hold = guard >= 0 ? guardOf(guard >> 1)[guard & 1] : null;
          if (totonac) along([[T_SET + 0.2 * (k % 4), spot], [T_SET + 6 + 0.2 * (k % 4), wait]], tc, w);
          else {
            const down = T_LAND + 0.3 * SPANIARDS.indexOf(k);
            if (tc < down + CROSS) { if (company.eased(k, SEA_END, w)) leap(m.c, m.i, deck, G.foot, seg(tc, down, down + CROSS), tc > down ? F : 0, { from: SMALL }); return; }
            const marks = hold ? [[down + CROSS + T_WALK, spot], [T_SEIZE + 2.2, spot], [T_SEIZE + 3.6, hold], [T_SET, hold], set[1]]
              : [[down + CROSS + T_WALK, spot], ...set];
            along([[down + CROSS, G.foot], ...marks], tc, w);
          }
          const face = hold && tc > T_SEIZE + 3.6 && tc < T_SET ? facing(hold, collAt[guard >> 1]) : tc > T_SET + 4 ? wait.yaw : totonac ? facing(spot, CORTES_AT) : facing(spot, LORD);
          const speak = m.name === 'malintzin' ? bump(tc, T_TALK + 2, T_TALK + 3.6) : 0;
          if (!w.go) w.yaw = face;
          if (!company.eased(k, SEA_END, w)) return;
          // (the company at its full size whatever the scene's: it is not part of the place, to come and go with it; the
          // Totonacs are, till they fall in with it)
          walk(m.c, m.i, w, totonac ? lerp(s, F, ss(tc, T_SET, T_SET + 1)) : F, t + k * 0.37, { arms: speak > 0 ? [1.3 * speak, 0] : m.name === 'soldier' || m.name === 'maya' ? [LOW, 0] : undefined });
          if (k === CORTES) above(setAt, wait, F);
        });
        const F2 = this.focus.copy(on(7, -4));
        if (t > T_FOUND) F2.lerp(FORT, 0.6 * ss(t, T_FOUND, T_FOUND + 1.5) * (1 - ss(t, T_SET, T_SET + 2)));
        tell(this, t, local, [[0, talkAt, 'ne'], [T_FOUND, villaAt, 'nw'], [T_SET, setAt, 'se']]);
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
  // comes to make peace, and some of its warriors go on with Cortés. The eye looks west over the plain north of
  // Tlaxcala, on the road the column came in by (well away from Cholula, which is down the road to the south, off the
  // left of the picture): the column halted on the road at the left, coming towards the eye; the battle on the open
  // plain to its right, the Spaniards facing right, the Tlaxcalans coming from the right, each line running on a slant
  // (SLANT) away from the eye so that its men stand beside one another, not behind; the horse ride round the near end
  // of it; the four towns in a row along the top, their lords waiting at the edge of each; the peace made between the
  // column and the towns, clear of both and of the battle. Those who go with Cortés are in the army's last rank from
  // the first, and cross over to the column after the peace.
  {
    const g = S.group(), AT = kmOf('Tlaxcala'), { on, RIGHT, TOWARD } = sight('Tlaxcala', -6);
    const T_FORM = 2.0, T_FIGHT = 8.0, T_CHARGE = 10.6, T_BREAK = 12.4, T_PEACE = 16.0, T_COUNCIL = 17.4, T_JOIN = 23.0;
    const SLANT = 0.6, SP = RIGHT + SLANT, TL = SP + Math.PI, MID = on(18, 4);     // the ways the Spaniards and the Tlaxcalans face
    // (the towns in a row across the top of the picture, none behind another; each with a gate on the side towards the eye)
    const TOWNS = [on(8, 46), on(20, 58), on(32, 50), on(46, 60)], GATES = TOWNS.map(q => step(q, TOWARD, 9));
    const COUNCIL_AT = [on(-4, 31), on(-0.5, 31), on(3, 31), on(6.5, 31)];          // (where the lords of the council stand, below)
    const towns = TOWNS.map((at, k) => town(g, { at, r: 6, pitch: 4.0, yaw: 0.4 * k, square: 3, seed: 11 + k, trees: 0.15,
      kinds: [['house', 0.55, 4], ['court_house', 0.6, 1], ['tree', 0.8, 0.6]], clear: GATES.map((q, j) => [q, 3, COUNCIL_AT[j]]) }));   // (the lords' ways to the council)
    const temples = crowd(g, S.fig('temple'), 4), lords = crowd(g, S.fig('lord'), 4, { tints: COTTONS });
    const army = crowd(g, S.fig('tlaxcalan'), 16, { tints: REDS }), banners = crowd(g, S.fig('tlaxcalan_standard'), 2, { tints: REDS }), arrows = crowd(g, S.fig('arrow'), 4);
    const smoke = crowd(g, K.puff([0.86, 0.85, 0.82], 2), 21, { cast: false }), dirt = crowd(g, K.puff([0.58, 0.54, 0.46], 2), 10, { cast: false });
    const w = {}, home = {}, townAt = new V(), fightAt = new V(), lordsAt = new V();
    // the Spanish line and the Tlaxcalan army: two ranks of eight and archers behind them; three of them fall
    const { ours: FRONT, theirs, archers, waiting } = lines(MID, SP, 7, 6, 4, 12, { apart: 4.6, second: 8.5, bows: 16 });
    const wings = [step(FRONT[0], TL, 3.4), step(FRONT.at(-1), TL, 3.4)];             // the arquebusiers, just behind the ends of the line
    const FELL = { 1: T_FIGHT + 2.0, 4: T_FIGHT + 3.2, 8: T_BREAK - 0.3 };
    const off = k => on(46 + 3.4 * (k % 4) - 2 * Math.floor(k / 4), 10 + 3.4 * Math.floor(k / 4));   // where they draw back to, at the right
    const ARMY = [...theirs, ...archers].map((q, k) => ({ q, wait: k < 12 ? waiting[k] : q, off: off(k), yaw: TL, front: k < 6, fell: FELL[k] }));
    const BANNERS = [step(theirs[2], SP, 2.2), step(theirs[4], SP, 2.2)].map((q, k) => ({ q, wait: step(q, SP, 12), off: off(17 + k), yaw: TL }));
    // who of the company does what: the foot in the line, the arquebusiers at its ends, the gun behind it, the standard
    // and Cortés behind the middle, the horse round the right of the army; at the council Cortés, Malintzin, Aguilar
    const FIGHTERS = SOLDIERS.slice(0, 7), SHOTS = kinds('arquebusier'), GUN = kinds('cannon')[0], FLAG = kinds('alferez')[0];
    const SPOTS = { [CORTES]: step(MID, TL, 9), [FLAG]: rank(step(MID, TL, 8), SP, 3, 5)[2], [GUN]: rank(step(MID, TL, 9), SP, 3, 9)[0],
      [MALINTZIN]: step(step(MID, TL, 14), TOWARD, 3), [AGUILAR]: step(step(MID, TL, 15), TOWARD, -2) };
    // the peace, in one row across the picture well beyond the head of the column: Aguilar, Cortés and Malintzin on
    // the left facing right, the four lords of the council, come from their towns, on the right facing left
    const COUNCIL = { [CORTES]: on(-14, 30), [MALINTZIN]: on(-10.5, 29), [AGUILAR]: on(-17.5, 30) }, council = COUNCIL_AT;
    // the Tlaxcalan warriors who will go with Cortés: in the last rank of their army, drawn back with it, till the peace
    const ALLY_AT = rank(step(MID, SP, 24), SP, 6, 3.6), allyAt = a => ALLY_AT[a], allyOff = a => off(19 + a);
    const WAIT = j => on(8 + 3.5 * j, -10 - 2 * j);
    const ride = j => [on(16 - 2 * j, -14 - j), on(30 - 2 * j, -16 - j), on(46 - 2 * j, -4 - j), on(47 - 2 * j, 12 + j), on(40 - 2 * j, 20 + j)];
    const RIDE = [1.2, 2.4, 3.4, 4.4, 5.6];
    add(withCompany({ key: keyOf('Tlaxcala'), centre: MID, radius: 0.07, group: g, head: on(4, 62), rest: 27, focus: new V(),
      update({ t, local, p, time, fx }) {
        const s = F * p;
        towns.forEach(put => put(p));
        TOWNS.forEach((q, k) => temples.put(k, q.x, q.y, q.z, facing(q, MID), 7 * U * p));
        above(townAt, TOWNS[0], 9 * U);
        // the army: drawn up before the hills, it comes on, fights, loses three, and draws back to the hills when the
        // horse come round on it; the archers loose over the line till then; the banners go with the army
        ARMY.forEach((m, k) => k < 12 ? foe(army, k, k, m, T_FIGHT, T_BREAK, t, s, w)
          : (along([[0, m.q], [T_BREAK + 0.3, m.q], [T_BREAK + 4.3, m.off]], t, w), walk(army, k, w, s, t + k, { yaw: w.go ? undefined : TL, turn: 1, arms: [t < T_BREAK ? 0.6 * bump((t + k) % 1.6, 0.2, 1.2) : LOW, 0] })));
        BANNERS.forEach((m, k) => { along([[0, m.wait], [T_FIGHT - 2.2, m.wait], [T_FIGHT + 0.4, m.q], [T_BREAK + 0.2, m.q], [T_BREAK + 4.4, m.off]], t, w); walk(banners, k, w, s, t + k, { yaw: w.go ? undefined : TL, turn: 1 }); });
        volley(arrows, 0, archers, FRONT.slice(1, 5), t, T_FIGHT - 2, T_BREAK, 1.6, 2.2 * U * p);
        above(fightAt, theirs[2], s * 1.3);
        // the company: from the column into the line, and back into the column when peace is made; the Tlaxcalans of
        // the column come from the edge of their towns after the council and fall in beside it (on a clock of their
        // own, hurried if the reader goes on before then)
        let flash = 0;
        company.members.forEach((m, k) => {
          const back = homeOf(k, AT, home), f = FIGHTERS.indexOf(k), a = ALLIES.indexOf(k), r = RIDERS.indexOf(k), q = SHOTS.indexOf(k), spot = SPOTS[k], meet = COUNCIL[k];
          let marks;
          if (f >= 0) marks = [[T_FORM + 0.15 * f, back], [T_FORM + 3.4 + 0.15 * f, FRONT[f]], [T_PEACE + 0.4, FRONT[f]], [T_PEACE + 3.4, back]];
          else if (q >= 0) marks = [[T_FORM + 0.3, back], [T_FORM + 3.6, wings[q]], [T_PEACE + 0.4, wings[q]], [T_PEACE + 3.4, back]];
          else if (r >= 0) marks = [[T_FORM, back], [T_FORM + 3, WAIT(r)], [T_FIGHT - 0.6, WAIT(r)],
            ...ride(r).map((at, j) => [T_FIGHT - 0.6 + RIDE[j] + 0.2 * r, at]), [T_PEACE, on(30 - 3.5 * r, 6)], [T_PEACE + 4.4, back]];
          else if (a >= 0) marks = [[0, allyAt(a)], [T_BREAK + 0.5, allyAt(a)], [T_BREAK + 4.5, allyOff(a)], [T_JOIN + 0.3 * a, allyOff(a)], [T_JOIN + 4.4 + 0.3 * a, back]];
          else if (meet) marks = [[T_FORM, back], [T_FORM + 3.4, spot], [T_PEACE, spot], [T_COUNCIL, meet], [T_JOIN + 1.5, meet], [T_JOIN + 4.5, back]];
          else if (spot) marks = [[T_FORM, back], [T_FORM + 3.6, spot], [T_PEACE + 0.4, spot], [T_PEACE + 3.4, back]];
          else return;                                                              // the rest stand in the column
          // (the company at its full size whatever the scene's; those who join it are of the army till they do)
          const tm = a >= 0 ? hurried(t, AT) : t, ms = a >= 0 ? lerp(s, F, ss(tm, T_JOIN, T_JOIN + 1)) : F;
          if (!acts(k, AT, marks, tm, w)) return;
          if (f >= 0 && !w.go && t > T_FIGHT && t < T_BREAK + 0.4) {
            fight(m.c, m.i, FRONT[f], SP, ms, beat(t, 1.3, 0.37 * f + 0.5), beat(t, 1.3, 0.37 * f), ss(t, T_FIGHT + 0.2, T_FIGHT + 0.8) * (1 - ss(t, T_BREAK, T_BREAK + 0.4)), { thrust: m.name === 'pikeman' });
            return;
          }
          if (r >= 0) dust(dirt, 5 * r, 5, w, t, 1.8 * U * p);
          const shots = q >= 0 ? [T_FIGHT - 1.2 + 0.9 * q, T_FIGHT + 1.4 + 0.9 * q, T_FIGHT + 3.4 + 0.6 * q] : k === GUN ? [T_FIGHT - 1.6, T_FIGHT + 2.4] : NONE;
          if (!w.go && t > T_FORM + 3 && t < T_PEACE && a < 0) w.yaw = SP;
          if (!w.go && a >= 0 && tm < T_JOIN) w.yaw = TL;
          if (!w.go && meet && t > T_COUNCIL) w.yaw = RIGHT;
          const speak = k === MALINTZIN ? bump(t, T_COUNCIL + 3.0, T_COUNCIL + 4.8) : 0;
          if (k === GUN) stand(m.c, m.i, step(w, TL, 1.2 * shots.reduce((most, at) => Math.max(most, bump(t, at, at + 0.6)), 0)), w.yaw, ms);
          else walk(m.c, m.i, w, ms, t + k * 0.37, { arms: speak > 0 ? [1.3 * speak, 0] : q >= 0 && t > T_PEACE ? [-1.1, -1.1] : m.name === 'soldier' || a >= 0 ? [LOW, 0] : undefined });
          if (shots.length && !w.go) flash = Math.max(flash, shoot(smoke, k === GUN ? 14 : 7 * q, w, SP, shots, t, p, k === GUN));
        });
        fx.flash = Math.max(fx.flash, 0.12 * flash);
        // the council of the four towns waits at their edge, comes to Cortés, bows, and speaks for peace; then its
        // lords go home
        council.forEach((q, k) => {
          const from = GATES[k];
          along([[0, from], [T_PEACE - 1, from], [T_COUNCIL + 0.6, q], [T_JOIN + 1 + 0.3 * k, q], [T_JOIN + 5.4 + 0.3 * k, from]], t, w);
          const bow = 0.35 * bump(t, T_COUNCIL + 0.8, T_COUNCIL + 2.4), speak = k === 1 ? bump(t, T_COUNCIL + 5, T_COUNCIL + 6.8) : 0;
          walk(lords, k, w, s, t + k, { yaw: w.go ? undefined : t < T_PEACE ? facing(from, MID) : t < T_JOIN + 1 ? RIGHT + Math.PI : facing(from, COUNCIL[CORTES]), turn: 1, pitch: bow, arms: speak > 0 ? [1.3 * speak, 0] : undefined });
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
    const g = S.group(), AT = kmOf('Cholula'), { on, TOWARD } = sight('Cholula', -6), COURT = on(-10, -3);
    const PYR = near(P(-98.3017, 19.0575), -2.9, 0.8);      // (set back 3 km from the eye, so that the column halted on the road stands clear of it)
    const T_WARN = 4.5, T_GATHER = 11.0, T_KILL = 15.5, T_SMOKE = 18.5, T_BACK = 24.0;
    const pyramid = crowd(g, S.fig('great_pyramid')), precinct = crowd(g, S.fig('precinct')), nobles = crowd(g, S.fig('lord'), 6, { tints: COTTONS });
    const woman = crowd(g, S.fig('woman'), 1, { tints: COTTONS }), puffs = crowd(g, K.puff([0.42, 0.40, 0.38], 3), 36, { cast: false });
    const WOMAN = on(21, -15), malTo = on(15, -13), fires = [on(-24, 6), on(-6, 15), on(-19, -15)];
    const gathered = [...rank(COURT, TOWARD, 3, 2.6), ...rank(step(COURT, TOWARD + Math.PI, 2.6), TOWARD, 3, 2.6)];
    const doorOf = k => step(fires[k % 3], facing(fires[k % 3], gathered[k]) + (k < 3 ? 0.5 : -0.5), 4.5);    // where noble k waits, outside a house that will burn
    // round the courtyard: the foot, the arquebusiers and the Tlaxcalans
    const RING = [...SOLDIERS, ...kinds('arquebusier'), ...ALLIES], ring = RING.map((_, j) => { const a = TAU * j / RING.length; return near(COURT, Math.cos(a) * 9, Math.sin(a) * 9); });
    const homes = town(g, { at: on(-4, 2), r: 27, pitch: 5.0, yaw: 0.25, seed: 7, trees: 0.12,
      kinds: [['house', 0.55, 5], ['court_house', 0.65, 1.2], ['palace', 0.6, 0.5], ['tree', 0.85, 0.8]],
      clear: [[PYR, 11], [COURT, 13], [WOMAN, 3, malTo], [malTo, 4], ...company.members.map((_, k) => [homeOf(k, AT, {}), 6]),     // (the column halted on the road stands clear of the houses)
        ...RING.map((k, j) => [homeOf(k, AT, {}), 3, ring[j]]), [homeOf(MALINTZIN, AT, {}), 3, malTo], ...gathered.map((q, k) => [doorOf(k), 3, q]),
        ...roadSide(AT - 36, AT + 14, 6)] });   // (and the ways to the courtyard, and the road on through the town)
    const w = {}, home = {}, warnAt = new V(), courtAt = new V(), pyrAt = new V();
    add(withCompany({ key: keyOf('Cholula'), centre: on(-2, 0), radius: 0.07, group: g, head: on(-6, 52), rest: 22, focus: new V(),
      update({ t, local, p, time }) {
        const s = F * p;
        homes(p);
        pyramid.put(0, PYR.x, PYR.y, PYR.z, facing(PYR, COURT), 2.6 * F * p);
        precinct.put(0, COURT.x, COURT.y, COURT.z, facing(COURT, PYR), 13 * U * p);
        above(pyrAt, PYR, 1.2 * F);
        // a woman of the town (standing at her door from the first, not appearing from nowhere) comes to Malintzin with a
        // warning, and Malintzin takes it to Cortés
        along([[T_WARN - 2, WOMAN], [T_WARN + 0.6, step(malTo, facing(malTo, WOMAN), 2.4)], [T_WARN + 3.6, step(malTo, facing(malTo, WOMAN), 2.4)], [T_WARN + 7, WOMAN]], t, w);
        walk(woman, 0, w, s, t, { yaw: w.go ? undefined : facing(WOMAN, malTo), turn: 1, arms: [1.2 * bump(t, T_WARN + 0.8, T_WARN + 2.6), 0] });
        above(warnAt, malTo, s * 1.2);
        // the nobles, about the town from the first (by the doors of the houses that will burn), come into the courtyard;
        // the Spaniards and Tlaxcalans stand round it; the nobles are killed
        gathered.forEach((q, k) => {
          const struck = ss(t, T_KILL + 0.35 * k, T_KILL + 0.35 * k + 0.8), from = doorOf(k);
          if (struck > 0) { fallen(nobles, k, q, TOWARD, s, struck, { lie: lyingAt(q, TOWARD, s) }); return; }
          along([[T_GATHER - 3.4 + 0.3 * k, from], [T_GATHER + 1.5 + 0.3 * k, q]], t, w);
          walk(nobles, k, w, s, t + k, { yaw: w.go ? undefined : t < T_GATHER - 3.4 ? facing(from, COURT) : TOWARD, turn: 1 });
        });
        above(courtAt, COURT, s * 1.2);
        company.members.forEach((m, k) => {
          const back = homeOf(k, AT, home), j = RING.indexOf(k);
          let marks;
          if (j >= 0) marks = [[T_GATHER - 1 + 0.12 * j, back], [T_GATHER + 3.4 + 0.12 * j, ring[j]], [T_BACK + 0.2 * j, ring[j]], [T_BACK + 4.4 + 0.2 * j, back]];
          else if (k === MALINTZIN) marks = [[T_WARN - 1.5, back], [T_WARN + 0.5, malTo], [T_WARN + 3.6, malTo], [T_WARN + 6, back]];
          else return;
          if (!acts(k, AT, marks, hurried(t, AT), w)) return;      // (hurried if the reader goes on: back by the way they came, not across the houses)
          if (j >= 0 && !w.go && t > T_KILL - 0.5 && t < T_KILL + 3.5) {
            fight(m.c, m.i, ring[j], facing(ring[j], COURT), F, beat(t, 1.6, 0.21 * j), 0, bump(t, T_KILL - 0.5, T_KILL + 3.5), { thrust: m.name === 'pikeman' });
            return;
          }
          if (!w.go && j >= 0 && t > T_GATHER + 3) w.yaw = facing(ring[j], COURT);
          const speak = k === MALINTZIN ? bump(t, T_WARN + 4.6, T_WARN + 6) : 0;
          walk(m.c, m.i, w, F, t + k * 0.37, { arms: speak > 0 ? [1.3 * speak, 0] : m.name === 'soldier' || m.ally ? [LOW, 0] : m.name === 'arquebusier' ? [-1.1, -1.1] : undefined });
        });
        // the town burns
        fires.forEach((q, j) => plume(puffs, 12 * j, 12, q.x, q.y + 0.5 * s, q.z, time, { on: ss(t, T_SMOKE + 0.6 * j, T_SMOKE + 2 + 0.6 * j), rise: 28 * U, size: 1.8 * U, seed: j * 0.37 }));
        this.focus.copy(COURT).lerp(malTo, bump(t, T_WARN - 1, T_WARN + 6) * 0.6);
        tell(this, t, local, [[0, pyrAt, 'n'], [T_WARN, warnAt, 'ne'], [T_GATHER, courtAt, 'nw']]);
      } }));
  }

  // ---- VIII. The pass between the volcanoes: Popocatépetl smokes; Ordaz climbs part of the way; the Valley of
  // Mexico below. The eye looks west through the pass, the column on the road in it coming towards the eye:
  // Popocatépetl on the left, Iztaccíhuatl on the right, the valley and its lakes beyond. Ordaz climbs out of the
  // column up the slope on the left, where he is seen against the mountain; at the last Cortés and those about him
  // walk out of it to a spur on its right, beside it and not behind it, and stand in a row looking down into the valley.
  {
    const g = S.group(), AT = kmOf('Paso de Cortés'), H = P(-98.648, 19.087), at = (e, s) => near(H, e, s), CRATER = P(-98.622, 19.023), VALLEY = P(-98.95, 19.25);
    const T_CLIMB = 4.0, T_HIGH = 9.5, T_VIEW = 14.5;
    const puffs = crowd(g, K.puff([0.86, 0.85, 0.82], 4), 28, { cast: false }), ORDAZ = SOLDIERS[0];
    const w = {}, home = {}, headAt = new V(), plumeAt = new V(), valleyAt = new V(), high = new V(), climbAt = new V();
    // who walks out to look, and where each stands in the row (km east and south of the pass)
    const LOOKERS = [FRIAR, AGUILAR, CORTES, kinds('alferez')[0], MALINTZIN, ...RIDERS], ROW = LOOKERS.map((k, i) => at(-3 - 0.6 * i, -10 - 3.3 * i));
    add(withCompany({ key: keyOf('Paso de Cortés'), centre: at(0, 2), radius: 0.06, group: g, head: P(-98.95, 18.96), rest: 19, focus: new V(),
      update({ t, local, p, time }) {
        const s = F * p;
        plume(puffs, 0, 28, CRATER.x, gy(CRATER.x, CRATER.z) + 0.2 * U, CRATER.z, time, { rise: 40 * U, size: 2.4 * U, every: 8, wx: 0.6, wz: -0.1, on: p });
        above(plumeAt, CRATER, 12 * U);
        homeOf(ORDAZ, AT, home); high.set(lerp(home.x, CRATER.x, 0.86), 0, lerp(home.z, CRATER.z, 0.86));
        const ordaz = company.members[ORDAZ];
        if (acts(ORDAZ, AT, [[T_CLIMB, homeOf(ORDAZ, AT, home)], [T_HIGH - 1, high], [T_HIGH + 1.5, high], [T_VIEW - 0.5, homeOf(ORDAZ, AT, {})]], t, w)) {
          if (!w.go && t > T_HIGH - 1 && t < T_HIGH + 1.5) w.yaw = facing(high, CRATER);
          walk(ordaz.c, ordaz.i, w, F, t, { arms: [LOW, 0] });
        }
        above(climbAt, high, s * 1.1);
        LOOKERS.forEach((k, i) => {
          const m = company.members[k], back = homeOf(k, AT, {});
          if (!acts(k, AT, [[T_VIEW - 1.5 + 0.25 * i, back], [T_VIEW + 2.5 + 0.25 * i, ROW[i]]], t, w)) return;
          if (!w.go && t > T_VIEW) w.yaw = facing(ROW[i], VALLEY);
          walk(m.c, m.i, w, F, t + i * 0.4);
          if (k === CORTES) above(headAt, w, F * 1.2);
        });
        above(valleyAt, VALLEY, 4 * U);
        this.focus.copy(at(0, 0)).lerp(CRATER, 0.5 * bump(t, T_CLIMB, T_VIEW)).lerp(VALLEY, 0.6 * ss(t, T_VIEW, T_VIEW + 2));
        tell(this, t, local, [[0, headAt, 'ne'], [T_CLIMB, climbAt, 'nw'], [T_VIEW, valleyAt, 'ne']]);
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
    const MOC_AT = on(-1.5, 0), LITTER_TO = on(-10, 1.5), CORTES_TO = on(4.5, 0), HELD = [on(1.4, -1.7), on(1.4, 1.7)], BESIDE = [on(-3.2, -2.4), on(-3.2, 2.4)];
    const T_LITTER = 2.0, T_STEP = 8.0, T_DOWN = 9.0, T_HELD = 11.5, T_BEADS = 14.5, T_LODGE = 20.0, INTO = 130;
    const g = S.group(), city = heart(g), frame = crowd(g, S.fig('litter')), bearers = crowd(g, S.fig('litter_bearer'), 4, { tints: COTTONS });
    const seated = crowd(g, S.fig('moctezuma_seated')), moctezuma = crowd(g, S.fig('moctezuma')), lords = crowd(g, S.fig('lord'), 4, { tints: COTTONS });
    const horse = crowd(g, S.fig('horse')), cortes = crowd(g, S.fig('cortes')), glints = crowd(g, K.glint(C.gold, 1), 10, { cast: false });
    const SEAT = 0.92 - 0.20, BEARERS = [[0.8, 0.17], [0.8, -0.17], [-0.8, 0.17], [-0.8, -0.17]];   // (LITTER in the cast: its seat, less the seated figure's own height, and where its bearers walk)
    // the way down the causeway to the meeting, from where the litter waits at its city end (there from the first, not
    // appearing from nowhere: its bearers, front and back, are longer than the temple is wide)
    const DOWN = CAUSEWAY.slice().reverse(), DOWNWARD = facing(DOWN[0], DOWN[1]);
    // when the litter is at each of DOWN after the first: at an even pace from its setting out at T_LITTER to the meeting
    // at T_THERE, where it turns to face the city (its bearers, front and back, out of the way of the meeting and of the
    // company going by) and stays
    const T_THERE = T_STEP - 1.6, UP = DOWNWARD + Math.PI, ARRIVE = facing(DOWN.at(-1), LITTER_TO), MOC_STEP = step(LITTER_TO, RIGHT, 1.6);
    const DOWN_AT = (() => { const legs = [...DOWN.slice(1), LITTER_TO].map((q, j) => Math.hypot(q.x - DOWN[j].x, q.z - DOWN[j].z)), all = legs.reduce((a, b) => a + b);
      let d = 0; return DOWN.slice(1).map((_, j) => T_LITTER + (T_THERE - T_LITTER) * (d += legs[j]) / all); })();
    // how the company goes into the city: as it marches, three abreast and ROW km between ranks, all at the pace PACE_IN
    // from GO: along the road from where each stands in the halted column, up the causeway, and in at the palace. The
    // Tlaxcalans, who walk beside the column, wait where they are and fall in behind it as it passes.
    const GO = T_LODGE + 2, PACE_IN = 4, ROW = 3, ACROSS = DOWNWARD + Math.PI / 2;
    const roadAt = (km, lat) => {
      const a = S.onRoad(km, new V()), b = S.onRoad(km + 1.5, new V()), l = Math.hypot(b.x - a.x, b.z - a.z) || 1, x = a.x - (b.z - a.z) / l * lat * U, z = a.z + (b.x - a.x) / l * lat * U;
      return new V(x, gy(x, z), z);
    };
    const ROUTES = company.members.map((m, k) => {
      const j = k - company.ALLY, row = m.ally ? 8 + Math.floor(j / 3) : Math.floor(k / 3), col = (m.ally ? j : k) % 3 - 1;
      const from = company.slot(k, AT, {}), at = from.d / U, K0 = company.END - row * ROW, lat = col * 2.4 + (m.ally ? 0 : row % 2 ? 0.4 : -0.4);
      const pts = [];
      for (let km = m.ally ? at : K0; km < AT; km += 1.5) pts.push(roadAt(km, lat));
      pts.push(roadAt(AT, lat), ...CAUSEWAY.slice(1).map(q => step(q, ACROSS, col * 2.4)), PALACE);
      const t0 = GO + (m.ally ? (at - K0) / PACE_IN : 0), marks = m.ally ? [[t0 - 1.2, new V(from.x, gy(from.x, from.z), from.z)]] : [];
      let d = 0;
      pts.forEach((q, i) => { if (i) d += Math.hypot(q.x - pts[i - 1].x, q.z - pts[i - 1].z) / U; marks.push([t0 + d / PACE_IN, q]); });
      return marks;
    });
    const w = {}, home = {}, lit = {}, cityAt = new V(), heldAt = new V(), palaceAt = new V();
    add(withCompany({ key: keyOf('Tenochtitlan'), centre: on(0, 4), radius: 0.07, group: g, head: on(24, 46), rest: 17, focus: new V(),
      update({ t, local, p, time }) {
        const s = F * p;
        city(p);
        above(cityAt, TEMPLO, 1.3 * F); above(palaceAt, PALACE, 0.9 * F);
        // the litter comes down the causeway from the city, its bearers in step; Moctezuma gets down from it and walks on,
        // a lord at either side; at the end he goes back before the company into the city
        along([[T_LITTER, DOWN[0]], ...DOWN.slice(1).map((q, k) => [DOWN_AT[k], q]), [T_THERE, LITTER_TO]], t, lit);
        const ly = lit.go ? lit.yaw : t < T_LITTER ? DOWNWARD : turnTo(ARRIVE, UP, ss(t, T_THERE, T_THERE + 1)), cy = Math.cos(ly), sy = Math.sin(ly), shown = s;
        frame.put(0, lit.x, gy(lit.x, lit.z), lit.z, ly, shown);
        BEARERS.forEach(([fx, fz], k) => {
          const x = lit.x + (fx * cy + fz * sy) * s, z = lit.z + (-fx * sy + fz * cy) * s;
          walk(bearers, k, { x, z, yaw: ly, go: lit.go, v: lit.v, d: lit.d, near: lit.near }, shown, t + k * 0.5);
        });
        const down = ss(t, T_STEP, T_STEP + 1.2);
        if (down <= 0) seated.put(0, lit.x, gy(lit.x, lit.z) + SEAT * s, lit.z, ly, shown);
        else seated.hide(0);
        along([[T_STEP, MOC_STEP], [T_STEP + 1.6, MOC_AT], [T_LODGE + 0.5, MOC_AT], [T_LODGE + 3, CAUSEWAY[1]], [T_LODGE + 4.6, CAUSEWAY[2]], [T_LODGE + 6.1, CAUSEWAY[3]], [T_LODGE + 8, TEMPLO]], t, w);
        walk(moctezuma, 0, w, down > 0 && t < T_LODGE + 8 ? s : 0, t, { yaw: w.go ? undefined : RIGHT, turn: 1, arms: [1.1 * bump(t, T_BEADS + 2.4, T_BEADS + 4.4), 0] });
        // the lords: two walk beside Moctezuma, two step out between him and Cortés with their arms held out
        [0, 1, 2, 3].forEach(k => {
          // (they wait by the litter from the first, go down with it, and at the end go back up into the temple)
          const by = DOWNWARD + (k % 2 ? -1 : 1) * Math.PI / 2, side = BESIDE[k % 2], guard = k >= 2 ? HELD[k - 2] : side, from = step(step(DOWN[0], by, 2.2), DOWNWARD, k < 2 ? 0 : -3);
          along([[T_LITTER + 0.3 * k, from], ...DOWN.slice(1).map((q, j) => [DOWN_AT[j] + 0.3 * k, step(q, by, 2.2)]), [T_STEP - 0.4 + 0.2 * k, step(MOC_STEP, TOWARD + (k % 2) * Math.PI, k < 2 ? 2.2 : 4.4)], [T_STEP + 1.6, side], [T_HELD - 0.8, side], [T_HELD + 0.4, guard],
            [T_LODGE + 0.6, guard], [T_LODGE + 3.2, step(CAUSEWAY[1], by, 2.2)], [T_LODGE + 5.6, step(CAUSEWAY[3], by, 2.2)], [T_LODGE + 8.2, TEMPLO]], t, w);
          const hold = k >= 2 ? bump(t, T_HELD + 0.2, T_BEADS + 0.5) : 0;
          walk(lords, k, w, t < T_LODGE + 8.2 ? s : 0, t + k, { yaw: w.go ? undefined : t < T_LITTER ? DOWNWARD : RIGHT, turn: 1, arms: hold > 0 ? [1.5 * hold, 0] : undefined });
        });
        above(heldAt, HELD[0], s * 1.2);
        // the company halts short of the meeting; Cortés gets down from his horse, walks forward, is held back; the
        // necklaces; then he mounts again and all go along the road and the causeway into the city as they march, and
        // in at the palace (ROUTES). Its clock
        // is hurried as the reader goes on from here, so that it is in the palace by the time the scene goes (else it
        // would be left on the causeway, to vanish there). It keeps its full size whatever the scene's.
        const tc = t + INTO * Math.max(0, local - 0.06);
        company.members.forEach((m, k) => {
          const back = homeOf(k, AT, home), marks = ROUTES[k], there = marks.at(-1)[0];
          if (k === CORTES) {
            if (tc > T_DOWN && tc < T_LODGE + 1.6) {
              if (!company.eased(k, AT, w)) return;
              m.c.hide(m.i);
              stand(horse, 0, back, back.yaw, F);
              const off = step(back, LEFT, 1.6);
              along([[T_DOWN, off], [T_HELD, CORTES_TO], [T_LODGE, CORTES_TO], [T_LODGE + 1.6, off]], tc, w);
              walk(cortes, 0, w, F, tc, { yaw: w.go ? undefined : LEFT, turn: 1, arms: [1.1 * bump(tc, T_BEADS, T_BEADS + 2), 0] });
              return;
            }
            horse.hide(0); cortes.hide(0);
          }
          if (!acts(k, AT, marks, tc, w)) return;
          const inside = ss(tc, there - 0.8, there);
          if (inside >= 1) { m.c.hide(m.i); return; }
          walk(m.c, m.i, w, F, t + k * 0.37, { tall: 1 - 0.6 * inside, arms: m.name === 'arquebusier' ? [-1.1, -1.1] : m.name === 'soldier' || m.ally ? [LOW, 0] : undefined });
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
    const clear = [[on(0, 0), 11], [on(-10, 1.5), 9], [PALACE, 5.5], [TEMPLO, 7], ...way.map(q => [q, 3]), ...[TEMPLO, PALACE].map(q => [new V(lerp(q.x, CAUSEWAY[3].x, 0.5), 0, lerp(q.z, CAUSEWAY[3].z, 0.5)), 3])];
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
