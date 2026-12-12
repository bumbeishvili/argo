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
  const NORTH = Math.PI / 2, SOUTH = -Math.PI / 2, EAST_OF = 0, WEST_OF = Math.PI;

  // ---- the company on the road on foot. Whoever walks it is one of these, in this order from the front: Cortés, the
  // horsemen, Malintzin and Aguilar, the friar, the soldiers, the gun, the porters and the Totonac warriors; from
  // Tlaxcala a file of Tlaxcalan warriors walks beside them. Each scene on the road borrows those it needs (lend),
  // and puts them back where the column would have them (slot) when it is done.
  const company = (() => {
    const g = S.group();
    const ROLES = [['cortes_horse', 1], ['rider', 2, TINTS], ['malintzin', 1], ['aguilar', 1], ['friar', 1], ['soldier', 4, TINTS], ['pikeman', 3, TINTS.slice(2)],
      ['cannon', 1], ['porter', 4, COTTONS], ['maya', 3, COTTONS], ['tlaxcalan', 6, REDS]];
    const crowds = {}, members = [];
    for (const [name, n, tints] of ROLES) {
      crowds[name] = crowd(g, S.fig(name), n, tints ? { tints } : {});
      for (let i = 0; i < n; i++) members.push({ c: crowds[name], i, name, ally: name === 'tlaxcalan' });
    }
    const N = members.filter(m => !m.ally).length, ROW = 3.0, ROWS = Math.ceil(N / 3), ALLY = members.findIndex(m => m.ally);
    const a = new V(), b = new V();
    // where on the road the company waits to set out: the place nearest the town of the stop where it goes ashore
    const town = P(...S.stops[keyOf('Cempoala') - 1].place), START = Array.from({ length: 121 }, (_, i) => SEA_END + i * 0.5)
      .reduce((m, k) => { S.onRoad(k, a); const d = Math.hypot(a.x - town.x, a.z - town.z); return d < m.d ? { k, d } : m; }, { k: SEA_END, d: Infinity }).k;
    // where it halts: short of the road's end on the causeway, where Moctezuma comes to meet it
    const HALT = 10, END = S.stops[last - 1].km - HALT;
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
    let was = null;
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
          slot(k, S.told(), there);
          w.x = lerp(w.x, there.x, f); w.z = lerp(w.z, there.z, f); w.yaw = turnTo(w.yaw ?? there.yaw, there.yaw, f); w.go = true; w.d = lerp(w.d || 0, there.d, f);
        }
        return true;
      },
      /** The column on the road, every member no scene has borrowed. Tlaxcalans walk with it from Tlaxcala on. */
      march(t, dt, p) {
        const head = Math.min(S.told(), END), v = was === null || dt <= 0 ? 0 : Math.abs(head - was) / dt;
        was = head;
        const joined = head >= kmOf('Tlaxcala') - 1;
        members.forEach((m, k) => {
          if (lent[k]) { lent[k] = false; return; }
          if (m.ally && !joined) { m.c.hide(m.i); return; }
          slot(k, head, w);
          w.go = v > 0.5; w.v = v * U; w.near = F;
          walk(m.c, m.i, w, F * p, t + k * 0.37, { arms: m.name === 'soldier' || m.name.startsWith('maya') || m.ally ? [LOW, 0] : undefined });
        });
      } };
    return self;
  })();
  const member = name => company.members.findIndex(m => m.name === name);
  const CORTES = member('cortes_horse'), MALINTZIN = member('malintzin'), AGUILAR = member('aguilar'), FRIAR = member('friar');
  const SOLDIERS = company.members.map((m, k) => m.name === 'soldier' || m.name === 'pikeman' ? k : -1).filter(k => k >= 0);
  const RIDERS = company.members.map((m, k) => m.name === 'rider' ? k : -1).filter(k => k >= 0);

  // ---- the fleet: ten ships besides the flagship, in her company from Cuba to the coast of Mexico. Under way they keep
  // their places astern of her (on the water: a place that falls on land is taken on her other side, or closer in).
  // Near a stop they come to anchor where they are not between the eye and what is done there. At Cempoala they are
  // run aground, and lie on the beach.
  const fleet = (() => {
    const SIZE = 0.65, ships = Array.from({ length: 10 }, () => S.vessel(SIZE));
    const PLACES = [[-28, 14], [-28, -14], [-54, 0], [-56, 28], [-56, -28], [-82, 14], [-84, -14], [-108, 0], [-110, 28], [-110, -28]];
    const q = new V(), yawOf = new Array(10).fill(0);
    const wet = (x, z, yaw, len) => [-0.5, 0, 0.5].every(f => gy(x + Math.cos(yaw) * len * f, z - Math.sin(yaw) * len * f) < LAND * 0.5);
    /** Ship j's place astern of the flagship, as she sails now. */
    function astern(j, out) {
      const at = S.shipAt, yaw = S.sail.yaw, c = Math.cos(yaw), s = Math.sin(yaw), [fx, fz] = PLACES[j];
      for (const [kx, kz] of [[1, 1], [1, -1], [1, 0.5], [1, -0.5], [0.6, 0], [0.4, 0]]) {
        const lx = fx * kx * U, lz = fz * kz * U;
        out.set(at.x + lx * c + lz * s, 0, at.z - lx * s + lz * c);
        if (wet(out.x, out.z, yaw, S.len * SIZE)) { out.yaw = yaw; return true; }
      }
      return false;
    }
    // Where they anchor at a stop: of the places on the water in rings round where she comes in (RINGS km out, ROUND
    // to a ring), the nearest ones, a place on the camera's side of her counting CLOSER times as far, and one within
    // CLEAR km of what the camera looks at as far again; no two nearer than APART km. Worked out once for each stop.
    const RINGS = Array.from({ length: 9 }, (_, i) => 30 + 22.5 * i), ROUND = 36, CLOSER = 4, CLEAR = 30, APART = 24;
    const anchorages = new Map();
    function anchorage(stop) {
      if (anchorages.has(stop)) return anchorages.get(stop);
      const A = S.onRoad(stop.km, new V()), fore = S.onRoad(stop.km + 7, new V()), aft = S.onRoad(Math.max(0, stop.km - 7), new V());
      const yaw = facing(aft, fore), h = stop.cam[0] * Math.PI / 180, dx = Math.sin(h), dz = -Math.cos(h);
      const lookX = stop.look ? stop.look[0] : A.x, lookZ = stop.look ? -stop.look[1] : A.z;
      const spots = RINGS.flatMap(r => Array.from({ length: ROUND }, (_, i) => ({ x: A.x + Math.cos(TAU * i / ROUND) * r * U, z: A.z + Math.sin(TAU * i / ROUND) * r * U, r })))
        .filter(o => wet(o.x, o.z, yaw, S.len * SIZE))
        .map(o => {
          const beyond = ((o.x - A.x) * dx + (o.z - A.z) * dz) / U, inView = Math.hypot(o.x - lookX, o.z - lookZ) / U < CLEAR;
          return { ...o, yaw, score: o.r * (beyond < 0 ? CLOSER : 1) * (inView ? 2 : 1) };
        })
        .sort((m, n) => m.score - n.score);
      const chosen = spots.reduce((got, o) => got.length < ships.length && got.every(e => Math.hypot(e.x - o.x, e.z - o.z) > APART * U) ? [...got, o] : got, []);
      anchorages.set(stop, chosen);
      return chosen;
    }
    const ANCHOR = [15, 120];                           // over how many km before a stop (and after it) they come to anchor
    const there = new V();
    /** Ship j's place now: astern of the flagship under way, at her anchorage near a stop, and between in the last
        ANCHOR km before it. False if she has no place on the water. */
    function station(j, out) {
      const stop = S.stops.reduce((m, n) => Math.abs(n.km - S.sail.km) < Math.abs(m.km - S.sail.km) ? n : m);
      const spot = anchorage(stop)[j], f = spot ? 1 - ss(Math.abs(stop.km - S.sail.km), ...ANCHOR) : 0;
      const sails = astern(j, there);
      if (!sails && !spot) return false;
      if (!sails) { out.set(spot.x, 0, spot.z); out.yaw = spot.yaw; return true; }
      out.set(lerp(there.x, spot ? spot.x : 0, f), 0, lerp(there.z, spot ? spot.z : 0, f));
      out.yaw = spot ? turnTo(there.yaw, spot.yaw, f) : there.yaw;
      return true;
    }
    /** Put ship j at x, z heading yaw, heeled over by `heel` and settled by `sink` (of her length). */
    function sit(j, x, z, yaw, p, time, heel = 0, sink = 0) {
      const v = ships[j], len = S.len * SIZE;
      v.visible = p > 0;
      v.position.set(x, -len * (0.010 + sink) + len * 0.0012 * Math.sin(time * 1.2 + j * 1.9) * (1 - Math.min(1, heel * 4)), z);
      v.rotation.set(heel + 0.02 * Math.sin(time * 0.8 + j) * (1 - Math.min(1, heel * 4)), yaw, 0);
      v.scale.setScalar(len * p);
    }
    return { ships, station, sit, q, yawOf, SIZE };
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
    const FIRST = 9, APART = 9;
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
    const LANDING = P(-86.962, 20.498), TEMPLE = P(-86.915, 20.478), MAINLAND = P(-87.080, 20.600), BEACH = P(-86.968, 20.515);
    const temple = crowd(g, S.fig('temple')), idols = crowd(g, S.fig('idol'), 2), cross = crowd(g, crossPiece());
    const pilgrims = crowd(g, S.fig('woman'), 2, { tints: COTTONS }), lords = crowd(g, S.fig('lord'), 2, { tints: COTTONS.slice(1) });
    const cortes = crowd(g, S.fig('cortes')), friar = crowd(g, S.fig('friar')), men = crowd(g, S.fig('soldier'), 3, { tints: TINTS });
    const canoe = crowd(g, S.fig('canoe')), paddlers = crowd(g, S.fig('paddler'), 2, { tints: COTTONS }), aguilar = crowd(g, S.fig('aguilar'));
    const T_LAND = 0.8, T_DOWN = 6.6, T_CANOE = 10.4, T_MEET = 15.8, T_BACK = 22.5;   // ashore; the images are taken down; the canoe sets out; Aguilar comes to Cortés; all go back aboard
    const deck = new V(), shrineAt = new V(), downAt = new V(), canoeAt = new V(), meetAt = new V(), w = {}, c = new V();
    const spots = [near(TEMPLE, 6, 6), near(TEMPLE, 7, -2), near(TEMPLE, 3, 9)], cortesSpot = near(TEMPLE, 9, 1.5), friarSpot = near(TEMPLE, 7.5, 5);
    const pilgrimAt = [near(TEMPLE, -2, -9), near(TEMPLE, 3, -10)], lordAt = [near(TEMPLE, -5, 7), near(TEMPLE, -8, -3)];
    const top = 0.48 + 0.32;                            // the floor of the shrine on top of its platform, of the temple's height
    add({ key: keyOf('Cozumel'), centre: P(-86.94, 20.50), radius: 0.05, group: g, berth: { to: LANDING, gap: 1 }, head: P(-87.10, 20.33), rest: 18, focus: new V(),
      update({ t, local, p, time }) {
        const s = size * p, T = 13 * U * p, Ty = gy(TEMPLE.x, TEMPLE.z);
        S.aboard(-0.2, 0.10, 0, deck); gangway(g, -0.2, LANDING, p);
        temple.put(0, TEMPLE.x, Ty, TEMPLE.z, facing(TEMPLE, LANDING), T);
        // the images on the shrine's platform: they are tipped over and fall to its foot, and the cross is raised where they stood
        const fall = ss(t, T_DOWN, T_DOWN + 1.0), raise = ss(t, T_DOWN + 1.4, T_DOWN + 2.4), sea = facing(TEMPLE, LANDING);
        [-1, 1].forEach((side, k) => {
          const x = TEMPLE.x + Math.cos(sea + Math.PI / 2) * side * 2.2 * U, z = TEMPLE.z - Math.sin(sea + Math.PI / 2) * side * 2.2 * U;
          const outX = Math.cos(sea) * 7 * U * fall, outZ = -Math.sin(sea) * 7 * U * fall;
          idols.put(k, x + Math.cos(sea) * 2.5 * U + outX, Ty + T * (0.48 * (1 - fall * fall)) + 0.2 * U, z - Math.sin(sea) * 2.5 * U + outZ, sea, 3.2 * U * p, -1.45 * fall);
        });
        cross.put(0, TEMPLE.x + Math.cos(sea) * 2.5 * U, Ty + T * 0.48, TEMPLE.z - Math.sin(sea) * 2.5 * U, sea, 5 * U * p * raise);
        above(shrineAt, TEMPLE, T * 1.1); above(downAt, TEMPLE, T * 0.7);
        // the people of the island: they stand at the shrine, and draw back when the images come down
        const back = ss(t, T_DOWN + 0.3, T_DOWN + 1.5);
        [...pilgrimAt, ...lordAt].forEach((q, k) => {
          const c2 = k < 2 ? pilgrims : lords, i = k % 2, away = near(q, (q.x - TEMPLE.x) / U * 0.35 * back, (q.z - TEMPLE.z) / U * 0.35 * back);
          stand(c2, i, away, facing(q, TEMPLE), s * 0.95, { pitch: -0.25 * bump(t, 1.0 + 0.2 * k, 3.4 + 0.2 * k) });
        });
        // the Spaniards come ashore and walk up to the shrine; the friar holds up the cross; then all go back aboard
        const party = [[cortes, 0, cortesSpot, 0], [friar, 0, friarSpot, 1], ...[0, 1, 2].map(k => [men, k, spots[k], 2 + k])];
        party.forEach(([c2, i, spot, n]) => {
          const down = T_LAND + 0.35 * n, up = T_BACK + 0.35 * (party.length - 1 - n);
          if (crossing(c2, i, deck, G.foot, down, up, t, s)) return;
          along(outAndBack(G.foot, down, [[down + CROSS + 1.8, spot], [up - 1.8, spot]], up), t, w);
          const watch = c2 === cortes && t > T_CANOE + 1 && t < T_MEET + 1;
          walk(c2, i, w, s, t + n, { yaw: w.go ? undefined : watch ? facing(spot, BEACH) : facing(spot, TEMPLE), turn: w.go ? 1 : 1, arms: c2 === friar ? [-0.3 + 0.3 * ss(t, T_DOWN + 1.4, T_DOWN + 2.4), 0] : c2 === men ? [LOW, 0] : undefined });
          if (c2 === cortes) c.set(w.x, 0, w.z);
        });
        // a canoe crosses the strait from the mainland: Aguilar is in it, and walks up from the beach to Cortés
        const row = ss(t, T_CANOE, T_CANOE + 3.4), land = seg(t, T_CANOE + 3.6, T_MEET), cy = facing(MAINLAND, BEACH);
        between(MAINLAND, BEACH, row, w);
        const cx = w.x, cz = w.z, cs = 1.5 * s * (t > T_CANOE - 0.5 ? 1 : 0);
        canoe.put(0, cx, Math.max(gy(cx, cz), 0) + 0.1 * U, cz, cy, cs);
        [0.25, -0.22].forEach((f, k) => {
          paddlers.gait(k, 0, 0); paddlers.arms(k, 0.25 * Math.sin(time * 3 + k * 2) * (row > 0 && row < 1 ? 1 : 0), 0);
          paddlers.put(k, cx + Math.cos(cy) * f * cs, Math.max(gy(cx, cz), 0) + 0.02 * cs, cz - Math.sin(cy) * f * cs, cy, s * 0.95 * (t > T_CANOE - 0.5 ? 1 : 0));
        });
        above(canoeAt, w, s * 1.2);
        const meet = near(c, 3, -2.5), home = t > T_BACK - 1.8 ? 1 : 0;
        if (land <= 0) stand(aguilar, 0, { x: cx, z: cz }, cy, s * (t > T_CANOE - 0.5 ? 1 : 0), { lift: 0.02 });
        else {
          const upA = T_BACK + 0.35 * party.length;
          if (t >= upA) leap(aguilar, 0, G.foot, deck, seg(t, upA, upA + CROSS), t < upA + CROSS ? s : 0, { to: SMALL });
          else {
            along([[T_CANOE + 3.6, BEACH], [T_MEET, meet], [T_BACK - 1.6 + home * 0, meet], [upA, G.foot]], t, w);
            walk(aguilar, 0, w, s, t, { yaw: w.go ? undefined : facing(meet, c), turn: 1 });
          }
        }
        above(meetAt, meet, s);
        this.focus.copy(TEMPLE).lerp(BEACH, ss(t, T_CANOE, T_CANOE + 2) - ss(t, T_MEET - 1, T_MEET + 1) * 0.6);
        tell(this, t, local, [[0, shrineAt, 'ne'], [T_DOWN, downAt, 'e'], [T_CANOE, canoeAt, 'nw'], [T_MEET, meetAt, 'sw']]);
      } });
  }

  // ---- III. Potonchán: the Maya bar the shore; the battle on the plain of Centla, where the horses break their ranks;
  // the lords' gifts and the women, Malintzin among them
  {
    const g = S.group(), C0 = P(-92.64, 18.58), at = (e, s) => near(C0, e, s);
    const LANDING = at(1, -3), FRONT = at(4, 8), MAYA = at(4, 13), TOWN = at(-20, 12), MEET = at(2, 9);
    const T_LAND = 3.0, T_FIGHT = 8.0, T_CHARGE = 9.6, T_BREAK = 12.6, T_PEACE = 16.0, T_MAL = 21.5, T_SPEAK = 24.5, T_BACK = 29.0;
    const huts = crowd(g, S.fig('hut'), 4), palms = crowd(g, S.fig('palm'), 3);
    const maya = crowd(g, S.fig('maya'), 10, { tints: COTTONS }), men = crowd(g, S.fig('soldier'), 4, { tints: TINTS }), pikes = crowd(g, S.fig('pikeman'), 2, { tints: TINTS });
    const cortes = crowd(g, S.fig('cortes')), aguilar = crowd(g, S.fig('aguilar')), riders = crowd(g, S.fig('rider'), 3, { tints: TINTS });
    const lords = crowd(g, S.fig('lord'), 2, { tints: COTTONS.slice(1) }), bearers = crowd(g, S.fig('bearer'), 2, { tints: COTTONS });
    const women = crowd(g, S.fig('woman'), 5, { tints: COTTONS }), malintzin = crowd(g, S.fig('malintzin'));
    const gifts = crowd(g, giftPiece(), 2), glints = crowd(g, K.glint(C.gold, 1), 6, { cast: false });
    const deck = new V(), w = {}, hand = {}, tmp = new V(), shoreAt = new V(), fightAt = new V(), lordsAt = new V(), malAt = new V(), trioAt = new V();
    const shore = rank(at(4, 0), NORTH, 10, 2.5, 0.8), back = rank(MAYA, NORTH, 6, 2.8).concat(rank(at(4, 15.5), NORTH, 4, 3.2));
    const front = rank(FRONT, NORTH, 6, 2.8), FELL = [1, 4];                        // which of the Maya fall when the horsemen ride into them
    const flee = shore.map((_, k) => at(-14 + 2.6 * k, 22 + 1.5 * (k % 3)));
    const CHARGE = [at(14, 5), at(19, 12), at(15, 19), at(-6, 19)];
    const huts_at = [at(-22, 10), at(-18, 13.5), at(-23.5, 14.5), at(-19, 9)], palms_at = [at(-26, 12), at(-16, 10.5), at(-21, 17.5)];
    const cortesAt = at(2, 6.5), aguilarAt = at(-1, 7), malSpot = at(-3.6, 8.5), lordAt = [at(1, 13), at(4, 13.4)], bearerAt = [at(-0.5, 15), at(5.5, 15.4)];
    const womenAt = rank(at(-7, 13), NORTH, 6, 2.3), MAL = 2;                      // Malintzin stands third in the row
    const giftAt = [at(1, 11.2), at(4, 11.4)];
    // who goes ashore, in the order they come down the plank: the foot soldiers, Cortés, Aguilar, the horsemen
    const party = [...[0, 1, 2, 3].map(k => [men, k, front[k]]), ...[0, 1].map(k => [pikes, k, front[4 + k]]), [cortes, 0, cortesAt], [aguilar, 0, aguilarAt], ...[0, 1, 2].map(k => [riders, k, at(10 + 2.5 * k, 4 + 1.2 * k)])];
    const homeward = [...party.map(m => m.slice(0, 2)), ...[0, 1, 2, 3, 4].map(k => [women, k]), [malintzin, 0]];
    const upOf = (c, i) => T_BACK + 0.3 * homeward.findIndex(m => m[0] === c && m[1] === i);
    add({ key: keyOf('Potonchán'), centre: at(0, 11), radius: 0.06, group: g, berth: { to: LANDING, gap: 1 }, head: P(-92.42, 18.80), rest: 26, focus: new V(),
      update({ t, local, p, time }) {
        const s = F * p;
        S.aboard(-0.2, 0.10, 0, deck); gangway(g, -0.2, LANDING, p);
        huts_at.forEach((q, k) => huts.put(k, q.x, q.y, q.z, 0.4 + k * 1.3, 1.2 * s));
        palms_at.forEach((q, k) => palms.put(k, q.x, q.y, q.z, k * 2.1, 1.3 * s));
        // the Maya: on the shore against the landing, then drawn up on the plain; they break when the horses come on them
        shore.forEach((q, k) => {
          if (FELL.includes(k) && t > T_BREAK) { fallen(maya, k, back[k], NORTH, s, ss(t, T_BREAK, T_BREAK + 0.8), { lie: lyingAt(back[k], NORTH, s) }); return; }
          const row = k < 6;
          if (t < T_FIGHT || !row || t > T_BREAK) {
            along([[T_LAND + 0.8, q], [T_LAND + 4.2, back[k]], [T_BREAK + 0.2 * k, back[k]], [T_BREAK + 3.4 + 0.2 * k, flee[k]]], t, w);
            const to = t > T_BREAK + 3.4 + 0.2 * k ? NORTH : undefined;
            walk(maya, k, w, s, t + k, { yaw: to, turn: 1, arms: t > T_BREAK ? [LOW, 0] : undefined });
          } else fight(maya, k, back[k], NORTH, s, beat(t, 1.3, 0.37 * k), beat(t, 1.3, 0.37 * k + 0.5), ss(t, T_FIGHT, T_FIGHT + 0.6));
        });
        // the Spaniards come down and form up; the foot fight, the horse ride round behind the Maya and into them
        party.forEach(([c, i, spot], n) => {
          const down = T_LAND + 0.32 * n, up = upOf(c, i), rider = c === riders;
          const marks = rider ? [[down + CROSS + 1.6, spot], [T_CHARGE + 0.25 * i, spot], ...CHARGE.map((q, k) => [T_CHARGE + 0.25 * i + 0.75 * (k + 1), near(q, 0, (i - 1) * 2.2)]),
            [T_PEACE, at(12 + 2.5 * i, 8 + 1.2 * i)], [up - 2.2, at(12 + 2.5 * i, 8 + 1.2 * i)]]
            : c === cortes ? [[down + CROSS + 2, spot], [T_PEACE + 1, spot], [T_PEACE + 2.4, MEET], [up - 2.4, MEET]]
            : c === aguilar ? [[down + CROSS + 2, spot], [T_PEACE + 1, spot], [T_PEACE + 2.4, near(MEET, -3, -0.6)], [up - 2.4, near(MEET, -3, -0.6)]]
            : [[down + CROSS + 2, spot], [up - 2.4, spot]];
          if (!ashore(c, i, deck, down, marks, up, t, s, w)) return;
          const n2 = c === men ? i : c === pikes ? 4 + i : -1;
          if (n2 >= 0 && t > T_FIGHT && t < T_BREAK + 0.6 && !w.go) { fight(c, i, spot, SOUTH, s, beat(t, 1.3, 0.37 * n2 + 0.5), beat(t, 1.3, 0.37 * n2), ss(t, T_FIGHT, T_FIGHT + 0.6) * (1 - ss(t, T_BREAK, T_BREAK + 0.6)), { thrust: c === pikes }); return; }
          const face = c === cortes && t > T_SPEAK && t < T_BACK ? facing(MEET, near(MEET, -3, -0.6)) : c === aguilar && t > T_SPEAK + 1.6 ? facing(near(MEET, -3, -0.6), malSpot) : c === aguilar ? facing(near(MEET, -3, -0.6), MEET) : SOUTH;
          const raise = c === cortes ? bump(t, T_SPEAK, T_SPEAK + 1.8) : c === aguilar ? bump(t, T_SPEAK + 1.8, T_SPEAK + 3.6) : 0;
          walk(c, i, w, s, t + n, { yaw: w.go ? undefined : face, turn: 1, arms: c === men ? [LOW, 0] : raise > 0 ? [1.4 * raise, 0] : undefined });
          if (c === cortes) above(trioAt, w, s * 1.1);
        });
        above(shoreAt, shore[4], s); above(fightAt, MAYA, s * 1.2);
        // the lords come from the town with their gifts, and bow; the women follow, and stand in a row
        [0, 1].forEach(k => {
          along([[T_PEACE, near(TOWN, 2 * k, 0)], [T_PEACE + 3.4, lordAt[k]]], t, w);
          const bow = 0.35 * ss(t, T_PEACE + 3.6, T_PEACE + 4.4) * (1 - ss(t, T_PEACE + 6, T_PEACE + 7));
          walk(lords, k, w, t > T_PEACE - 1 ? s : 0, t + k, { yaw: w.go ? undefined : NORTH, turn: 1, pitch: bow });
          along([[T_PEACE + 0.6, near(TOWN, 2 * k + 1, 1.5)], [T_PEACE + 4.2, bearerAt[k]]], t, w);
          const laid = t > T_PEACE + 5;
          walk(bearers, k, w, t > T_PEACE - 1 ? s : 0, t + k + 2, { yaw: w.go ? undefined : NORTH, turn: 1, at: hand });
          handOf(S.fig('bearer'), hand, 'right', 0, tmp);
          const g2 = laid ? giftAt[k] : tmp, gy2 = laid ? gy(g2.x, g2.z) : tmp.y - 0.08 * s;
          gifts.put(k, g2.x, gy2, g2.z, NORTH + k, t > T_PEACE - 1 ? 0.5 * s : 0);
          [0, 1, 2].forEach(j => glints.put(3 * k + j, g2.x + (j - 1) * 0.5 * U, gy2 + 0.3 * s, g2.z, j * 1.7, laid ? 1.2 * U * p * Math.pow(Math.max(0, Math.sin(time * (1.7 + j * 0.4) + k * 2 + j)), 6) : 0));
        });
        above(lordsAt, lordAt[0], s * 1.1);
        // the women; Malintzin steps out of the row to Cortés and Aguilar, and speaks for them
        [...[0, 1, 2, 3, 4].map(k => [women, k, womenAt[k < MAL ? k : k + 1]]), [malintzin, 0, womenAt[MAL]]].forEach(([c, i, q], n) => {
          const mine = c === malintzin, from = near(TOWN, -1 + 1.2 * n, 2.5);
          const marks = [[T_PEACE + 1.4 + 0.3 * n, from], [T_PEACE + 5.4 + 0.3 * n, q], ...(mine ? [[T_MAL, q], [T_MAL + 2.2, malSpot]] : []), [upOf(c, i) - 3.4, mine ? malSpot : q]];
          if (!ashore(c, i, deck, BEFORE, marks, upOf(c, i), t, t > T_PEACE + 1 ? s : 0, w)) return;
          const face = mine && t > T_SPEAK + 3.4 ? SOUTH : mine && t > T_MAL + 2.2 ? facing(malSpot, near(MEET, -3, -0.6)) : NORTH;
          walk(c, i, w, t > T_PEACE + 1 ? s : 0, t + n, { yaw: w.go ? undefined : face, turn: 1, arms: mine && t > T_SPEAK + 3.4 ? [1.3 * bump(t, T_SPEAK + 3.6, T_SPEAK + 5.6), 0] : undefined });
          if (mine) above(malAt, w, s * 1.1);
        });
        this.focus.copy(LANDING).lerp(MAYA, ss(t, T_LAND + 2, T_FIGHT)).lerp(MEET, ss(t, T_PEACE, T_PEACE + 2));
        tell(this, t, local, [[0, shoreAt, 'ne'], [T_FIGHT, fightAt, 'e'], [T_PEACE, lordsAt, 'sw'], [T_MAL, malAt, 'w'], [T_SPEAK, trioAt, 'nw']]);
      } });
  }

  // ---- IV. San Juan de Ulúa: Moctezuma's officials; his painters set down the strangers on cloth while the horses run
  // and a gun is fired; the discs of gold and silver; the message
  {
    const g = S.group(), C0 = P(-96.14, 19.21), at = (e, s) => near(C0, e, s);
    const LANDING = at(1.5, 0), SOUTH_ROAD = at(-12, 42), FIRE_AT = at(-3, 3), FROM = at(-9, 30);
    const T_LAND = 0.8, T_OFF = 2.4, T_PAINT = 9.0, T_FIRE = 12.0, T_GIFTS = 15.0, T_MSG = 21.0, T_LEAVE = 25.0, T_LIFT = 26.0, T_BACK = 29.5;
    const cortes = crowd(g, S.fig('cortes')), malintzin = crowd(g, S.fig('malintzin')), aguilar = crowd(g, S.fig('aguilar'));
    const men = crowd(g, S.fig('soldier'), 4, { tints: TINTS }), riders = crowd(g, S.fig('rider'), 2, { tints: TINTS }), gun = crowd(g, S.fig('cannon'));
    const lords = crowd(g, S.fig('lord'), 2, { tints: COTTONS }), painters = crowd(g, S.fig('painter'), 2, { tints: COTTONS }), cloths = crowd(g, clothPiece(), 2);
    const bearers = crowd(g, S.fig('bearer'), 2, { tints: COTTONS }), discs = crowd(g, discPiece(C.gold), 1), moon = crowd(g, discPiece([0.86, 0.87, 0.88]), 1);
    const puffs = crowd(g, K.puff([0.86, 0.85, 0.82], 2), 7, { cast: false }), glints = crowd(g, K.glint(C.gold, 1), 4, { cast: false });
    const deck = new V(), w = {}, hand = {}, tmp = new V(), campAt = new V(), paintAt = new V(), giftAt = new V(), msgAt = new V();
    const cortesAt = at(-8, 2.5), malAt = at(-10.5, 4.6), aguilarAt = at(-11, 0.6), menAt = rank(at(-5, 7.5), SOUTH, 4, 2.6);
    const lordAt = [at(-10, 12), at(-13.5, 12.5)], painterAt = [at(-19, 7), at(-19, 2)], laidAt = [at(-8, 7.6), at(-11.5, 8)];
    const gallop = k => [at(-9 + k * 1.5, -9), at(4 + k * 1.5, 11)];                   // the horsemen run along the beach and back
    const party = [[cortes, 0, cortesAt], [malintzin, 0, malAt], [aguilar, 0, aguilarAt], ...[0, 1, 2, 3].map(k => [men, k, menAt[k]]), ...[0, 1].map(k => [riders, k, at(-4 + 2.5 * k, -4)])];
    const upOf = n => T_BACK + 0.32 * n, CARRY = [3, 4];                                // which of the party (soldiers) carry the discs aboard
    add({ key: keyOf('San Juan de Ulúa'), centre: at(-9, 6), radius: 0.06, group: g, berth: { to: LANDING, gap: 1 }, head: P(-95.95, 19.36), rest: 23, focus: new V(),
      update({ t, local, p, time, fx }) {
        const s = F * p;
        S.aboard(-0.2, 0.10, 0, deck); gangway(g, -0.2, LANDING, p);
        // the gun, on the dunes facing the sea: it is fired once, while the painters work
        const fire = seg(t, T_FIRE, T_FIRE + 2.6), gy0 = gy(FIRE_AT.x, FIRE_AT.z);
        gun.put(0, FIRE_AT.x - Math.cos(0) * 0.12 * s * bump(t, T_FIRE, T_FIRE + 0.4), gy0, FIRE_AT.z, 0, 0.9 * s);
        for (let k = 0; k < 7; k++) {
          const f = clamp01(fire * 1.25 - k * 0.04), out = (2 + 9 * Math.sqrt(f)) * U * (0.5 + k / 12);
          puffs.put(k, FIRE_AT.x + out, gy0 + 0.25 * s + f * 4 * U * (k % 3) / 2, FIRE_AT.z + (k - 3) * f * 1.2 * U, k * 1.7, (1.2 + 3 * f) * U * p * (f > 0 && f < 1 ? 1 : 0));
          puffs.thin(k, f * f);
        }
        fx.flash = Math.max(fx.flash, 0.25 * (1 - ss(t, T_FIRE, T_FIRE + 0.25)) * (t > T_FIRE ? 1 : 0));
        // the Spaniards come ashore and set up their camp; the horsemen run on the beach; all go back aboard
        party.forEach(([c, i, spot], n) => {
          const down = T_LAND + 0.32 * n, up = upOf(n), carry = CARRY.indexOf(n);
          const marks = c === riders ? [[down + CROSS + 1.4, spot], [T_PAINT + 0.4, spot], ...gallop(i).map((q, k) => [T_PAINT + 0.4 + 2.2 * (k + 1) + 0.3 * i, q]), [T_PAINT + 7.2, spot], [up - 1.8, spot]]
            : carry >= 0 ? [[down + CROSS + 1.8, spot], [T_LIFT, spot], [T_LIFT + 1.4, near(laidAt[carry], 0, -1.2)]]
            : [[down + CROSS + 1.8, spot], [up - 1.8, spot]];
          if (carry >= 0 && t > T_LIFT + 1.4) {
            // he carries the disc to the ship and up the plank before him
            const way = wayFrom([near(laidAt[carry], 0, -1.2)]), leave = up - (way.length - way.s[way.first + 2]) / (6 * U);
            way.leave = Math.max(leave, T_LIFT + 1.8);
            homeBy(way, t, 6 * U, s, w);
            walk(c, i, w, w.size, t + n, { y: w.y, tall: w.tall, arms: [-1.3, 0], at: hand });
            above(tmp, { x: w.x + Math.cos(w.yaw) * 0.32 * s, z: w.z - Math.sin(w.yaw) * 0.32 * s, y: w.y }, 0.5 * s);
            (carry ? moon : discs).put(0, tmp.x, tmp.y, tmp.z, w.yaw, w.size > 0 && t > T_LIFT ? 0.62 * s : 0, Math.PI / 2);
            return;
          }
          if (!ashore(c, i, deck, down, marks, up, t, s, w)) return;
          const speaking = c === malintzin && t > T_MSG + 1.8 && t < T_LEAVE;
          const face = c === malintzin ? (speaking ? facing(malAt, cortesAt) : facing(malAt, lordAt[0])) : c === riders ? EAST_OF : SOUTH;
          walk(c, i, w, s, t + n, { yaw: w.go ? undefined : face, turn: 1, arms: c === men ? [LOW, 0] : speaking ? [1.3 * bump(t, T_MSG + 1.9, T_MSG + 3.8), 0] : undefined });
          if (c === cortes) above(campAt, w, s * 1.1);
        });
        // Moctezuma's officials come up the coast and stand before Cortés; one speaks his message; then they go
        [0, 1].forEach(k => {
          along([[T_OFF + 0.4 * k, near(FROM, 2 * k, 0)], [T_OFF + 4.6 + 0.4 * k, lordAt[k]], [T_LEAVE + 0.3 * k, lordAt[k]], [T_LEAVE + 6 + 0.3 * k, near(SOUTH_ROAD, 2 * k, 0)]], t, w);
          const speak = k === 0 ? bump(t, T_MSG, T_MSG + 1.8) : 0;
          walk(lords, k, w, t > T_OFF - 0.5 && t < T_LEAVE + 6 ? s : 0, t + k, { yaw: w.go ? undefined : NORTH, turn: 1, arms: speak > 0 ? [1.3 * speak, 0] : undefined });
        });
        above(msgAt, lordAt[0], s * 1.1);
        // the painters sit with their cloths, looking at the ships, the horses and the gun
        [0, 1].forEach(k => {
          along([[T_OFF + 0.8 + 0.4 * k, near(FROM, -2 - 2 * k, 1.5)], [T_OFF + 5.4 + 0.4 * k, painterAt[k]], [T_LEAVE + 0.6, painterAt[k]], [T_LEAVE + 6.6, near(SOUTH_ROAD, -2 - 2 * k, 0)]], t, w);
          const seen = t > T_OFF && t < T_LEAVE + 6.6 ? s : 0, sat = !w.go && t > T_OFF + 5.4 && t < T_LEAVE + 0.6;
          painters.gait(k, sat ? 0 : (w.d || 0) / (0.9 * F) * TAU, sat ? 0 : 0.5);
          painters.arms(k, sat ? 0.3 * Math.max(0, Math.sin(time * 2.2 + k * 2)) : 0, 0);
          painters.put(k, w.x, gy(w.x, w.z), w.z, sat ? EAST_OF : w.yaw, seen);
          const cx = painterAt[k].x + 0.55 * s, cz = painterAt[k].z;
          cloths.put(k, cx, gy(cx, cz), cz, 0, sat ? 0.5 * s : 0);
        });
        above(paintAt, painterAt[0], s);
        // the gifts: carried up from the south and laid on mats before Cortés
        [0, 1].forEach(k => {
          along([[T_GIFTS + 0.5 * k, near(FROM, 1 + 2 * k, 2)], [T_GIFTS + 4.2 + 0.5 * k, near(laidAt[k], 0, 2)], [T_LEAVE + 0.9, near(laidAt[k], 0, 2)], [T_LEAVE + 6.9, near(SOUTH_ROAD, 1 + 2 * k, 2)]], t, w);
          const laid = t > T_GIFTS + 4.6 + 0.5 * k, seen = t > T_GIFTS - 0.5 && t < T_LEAVE + 6.9 ? s : 0;
          walk(bearers, k, w, seen, t + k, { yaw: w.go ? undefined : NORTH, turn: 1, at: hand });
          if (CARRY.length && t > T_LIFT + 1.4) return;                               // a soldier has it now
          handOf(S.fig('bearer'), hand, 'right', 0, tmp);
          const q = laidAt[k], y = laid ? gy(q.x, q.z) + 0.01 * s : tmp.y;
          const lifted = t > T_LIFT + 0.6 ? ss(t, T_LIFT + 0.6, T_LIFT + 1.4) : 0;
          (k ? moon : discs).put(0, laid ? q.x : tmp.x, y + lifted * 0.5 * s, laid ? q.z : tmp.z, laid ? 0 : w.yaw, seen > 0 || laid ? 0.62 * s : 0, laid ? Math.PI / 2 * lifted : Math.PI / 2);
          if (k === 0) for (let j = 0; j < 4; j++) glints.put(j, q.x + (j - 1.5) * 0.9 * U, y + 0.3 * U, q.z + ((j % 2) - 0.5) * U, j * 1.3, laid && t < T_LIFT ? 1.3 * U * p * Math.pow(Math.max(0, Math.sin(time * (1.5 + j * 0.3) + j * 2)), 6) : 0);
        });
        above(giftAt, laidAt[0], s * 0.6);
        this.focus.copy(cortesAt).lerp(painterAt[0], 0.5 * ss(t, T_PAINT, T_PAINT + 1.5) * (1 - ss(t, T_GIFTS, T_GIFTS + 1.5)));
        tell(this, t, local, [[0, campAt, 'nw'], [T_PAINT, paintAt, 'sw'], [T_GIFTS, giftAt, 'se'], [T_MSG, msgAt, 'sw']]);
      } });
  }

  // ---- V. Cempoala: the Totonac lord and his complaint; Moctezuma's collectors seized; Villa Rica founded; the ships
  // run aground; the company drawn up on the road inland. The company here is the column's own people: they come
  // down the plank, act, and go to where the column waits for them.
  {
    const g = S.group(), C0 = P(-96.40, 19.55), at = (e, s) => near(C0, e, s);
    const LANDING = at(1, -16), MEET = at(-1, 5), VILLA = [at(-3.5, -13), at(-1.2, -10.8)], CROSS_AT = at(-5.2, -11.4), WEST = at(-30, 14);
    const T_LAND = 0.8, T_WALK = 5.0, T_TALK = 12.0, T_SEIZE = 15.0, T_FOUND = 19.5, T_AGROUND = cempoala.aground, T_SET = 27.0;
    const houses = crowd(g, S.fig('houses'), 5), temple = crowd(g, S.fig('temple')), palms = crowd(g, S.fig('palm'), 3), cross = crowd(g, crossPiece());
    const cacique = crowd(g, S.fig('cacique')), people = crowd(g, S.fig('totonac'), 3, { tints: COTTONS }), collectors = crowd(g, S.fig('collector'), 3);
    const deck = new V(), w = {}, caciqueAt = at(-1, 11.5), seizeAt = new V(), villaAt = new V(), beachAt = new V(), setAt = new V(), talkAt = new V();
    const homes = [[at(-3.5, 16), 0.3], [at(2.5, 15.5), 1.4], [at(-0.5, 20), 2.2]], templeAt = at(1.5, 19), palmAt = [at(-6.5, 14), at(5.5, 18), at(-4.5, 21.5)];
    const peopleAt = [at(-4, 13.5), at(2, 13.5), at(0.5, 15)], collAt = rank(at(-4.5, 8.5), NORTH, 3, 2.4), guardOf = j => [near(collAt[j], -1.6, -1.2), near(collAt[j], 1.6, -1.2)];
    // where each of the company stands at the meeting: Cortés before the lord, the interpreters beside him, the foot
    // in a rank behind, the horse to the side; the Totonacs come out of the town and stand by them
    const spotOf = k => {
      const m = company.members[k], n = company.members.slice(0, k).filter(o => o.name === m.name).length;
      if (m.name === 'cortes_horse') return MEET;
      if (m.name === 'rider') return at(3 - 3 * n, -1 + 0.5 * n);
      if (m.name === 'malintzin') return at(-3.5, 6);
      if (m.name === 'aguilar') return at(-4.8, 4);
      if (m.name === 'friar') return at(2, 4);
      if (m.name === 'cannon') return at(-7, 0);
      if (m.name === 'soldier' || m.name === 'pikeman') return rank(at(-1, 1.5), SOUTH, 7, 2.4)[SOLDIERS.indexOf(k)];
      return rank(at(-9, 4), SOUTH, 7, 2.2)[k - member('porter')];                  // porters and Totonac warriors
    };
    const TOTONACS = company.members.map((m, k) => m.name === 'porter' || m.name === 'maya' ? k : -1).filter(k => k >= 0);
    const SPANIARDS = company.members.map((m, k) => !m.ally && !TOTONACS.includes(k) ? k : -1).filter(k => k >= 0);
    const GUARDS = SOLDIERS.slice(0, 6);                                            // two to each collector
    const waiting = company.members.map(() => ({}));
    add({ key: keyOf('Cempoala'), centre: at(-1, 5), radius: 0.07, group: g, berth: { to: LANDING, gap: 1 }, head: P(-96.20, 19.62), rest: 26, focus: new V(),
      update({ t, local, p, time }) {
        cempoala.t = t;
        const s = F * p;
        S.aboard(-0.2, 0.10, 0, deck); gangway(g, -0.2, LANDING, p);
        // the town: houses, the temple, palms; Villa Rica's houses rise on the coast, and its cross is set up
        homes.forEach(([q, yaw], k) => houses.put(k, q.x, q.y, q.z, yaw, 1.5 * s));
        VILLA.forEach((q, k) => houses.put(3 + k, q.x, q.y, q.z, 0.8 + k, 1.5 * s * ss(t, T_FOUND + 0.4 * k, T_FOUND + 1.6 + 0.4 * k)));
        temple.put(0, templeAt.x, templeAt.y, templeAt.z, facing(templeAt, MEET), 1.0 * F * p);
        palmAt.forEach((q, k) => palms.put(k, q.x, q.y, q.z, k * 2.3, 1.1 * s));
        cross.put(0, CROSS_AT.x, CROSS_AT.y, CROSS_AT.z, 0, 0.8 * s * ss(t, T_FOUND + 1.4, T_FOUND + 2.4));
        above(villaAt, VILLA[0], s * 1.2);
        // the lord of Cempoala, before his town: he speaks of the tribute; his people stand by
        stand(cacique, 0, caciqueAt, NORTH, s, { arms: [1.3 * (bump(t, T_TALK, T_TALK + 1.8) + bump(t, T_SEIZE + 4.6, T_SEIZE + 6)), 0] });
        above(talkAt, caciqueAt, s * 1.2);
        peopleAt.forEach((q, k) => stand(people, k, q, facing(q, MEET), s));
        // Moctezuma's collectors come in from the west, proud; they are seized, and stand held between Spaniards
        collAt.forEach((q, j) => {
          along([[T_SEIZE - 2.5 + 0.3 * j, near(WEST, 0, 2 * j)], [T_SEIZE + 1.5 + 0.3 * j, q]], t, w);
          const held = ss(t, T_SEIZE + 3.6, T_SEIZE + 4.4);
          walk(collectors, j, w, t > T_SEIZE - 3 ? s : 0, t + j, { yaw: w.go ? undefined : facing(q, caciqueAt), turn: 1, pitch: 0.28 * held });
        });
        above(seizeAt, collAt[1], s * 1.2);
        // the company, from the ship
        company.members.forEach((m, k) => {
          if (m.ally) return;
          const spot = spotOf(k), wait = company.slot(k, SEA_END, waiting[k]), guard = GUARDS.indexOf(k), totonac = TOTONACS.includes(k);
          const set = [[T_SET + 0.12 * k, spot], [T_SET + 4.5 + 0.12 * k, wait]];
          if (totonac) {
            const from = homes[k % 3][0];
            along([[T_SEIZE + 4.5, near(from, 0, -2)], [T_SEIZE + 8 + 0.2 * (k % 4), spot], ...set], t, w);
          } else {
            const down = T_LAND + 0.3 * SPANIARDS.indexOf(k);
            if (t < down + CROSS) { if (company.eased(k, SEA_END, w)) leap(m.c, m.i, deck, G.foot, seg(t, down, down + CROSS), t > down ? s : 0, { from: SMALL }); return; }
            const marks = guard >= 0 ? [[down + CROSS + T_WALK, spot], [T_SEIZE + 2.2, spot], [T_SEIZE + 3.6, guardOf(guard >> 1)[guard & 1]], [T_SET, guardOf(guard >> 1)[guard & 1]], set[1]]
              : [[down + CROSS + T_WALK, spot], ...set];
            along([[down + CROSS, G.foot], ...marks], t, w);
          }
          const face = m.name === 'malintzin' && t > T_TALK + 1.8 && t < T_SEIZE ? facing(spot, MEET) : guard >= 0 && t > T_SEIZE + 3.6 && t < T_SET ? facing(w, collAt[guard >> 1]) : t > T_SET + 4 ? wait.yaw : SOUTH;
          const speak = m.name === 'malintzin' ? bump(t, T_TALK + 2, T_TALK + 3.6) : 0;
          if (!w.go) w.yaw = face;
          if (!company.eased(k, SEA_END, w)) return;
          walk(m.c, m.i, w, s, t + k * 0.37, { arms: speak > 0 ? [1.3 * speak, 0] : m.name === 'soldier' || m.name === 'maya' ? [LOW, 0] : undefined });
          if (k === CORTES) above(setAt, wait, s);
        });
        above(beachAt, P(-96.395, 19.672), 3 * U);
        const F2 = this.focus.copy(MEET);
        if (t > T_FOUND) F2.lerp(VILLA[0], ss(t, T_FOUND, T_FOUND + 1.5) * (1 - ss(t, T_SET, T_SET + 2) * 0.6));
        tell(this, t, local, [[0, talkAt, 'se'], [T_SEIZE, seizeAt, 'sw'], [T_FOUND, villaAt, 'nw'], [T_AGROUND, beachAt, 'ne'], [T_SET, setAt, 'sw']]);
      } });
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

  // ---- VI. Tlaxcala: the four towns of the republic; their warriors fight the Spaniards; the council makes peace;
  // the Tlaxcalans go on with Cortés
  {
    const g = S.group(), AT = kmOf('Tlaxcala'), H = P(-98.24, 19.31), at = (e, s) => near(H, e, s);
    const T_TOWNS = 3.0, T_FIGHT = 7.0, T_PEACE = 13.5, T_COUNCIL = 15.5, T_JOIN = 21.5;
    const towns = [at(-24, -16), at(-31, -2), at(-25, 12), at(-9, -25)];
    const houses = crowd(g, S.fig('houses'), 4), temples = crowd(g, S.fig('temple'), 4), lords = crowd(g, S.fig('lord'), 4, { tints: REDS });
    const w = {}, home = {}, headAt = new V(), townAt = new V(), fightAt = new V(), lordsAt = new V(), joinAt = new V();
    const FRONT = rank(at(-7, 4), WEST_OF, 6, 2.8), FOE = rank(at(-12.5, 4), WEST_OF, 6, 2.8), council = rank(at(-10, -3.5), WEST_OF, 4, 2.8);
    const ride = j => [at(-2, 14 + 1.5 * j), at(-17, 13 + 1.5 * j), at(-18, -5 + 1.5 * j)];
    const FIGHTERS = SOLDIERS.slice(0, 6), SPOTS = { [CORTES]: at(-5, -3.5), [MALINTZIN]: at(-5.5, -6.5), [AGUILAR]: at(-2.5, -7) };
    add({ key: keyOf('Tlaxcala'), centre: at(-12, 0), radius: 0.07, group: g, head: P(-98.02, 19.50), rest: 25, focus: new V(),
      update({ t, local, p }) {
        const s = F * p;
        towns.forEach((q, k) => {
          houses.put(k, q.x, q.y, q.z, k * 1.7, 1.6 * s);
          const tq = near(q, 2.4, -1.6);
          temples.put(k, tq.x, tq.y, tq.z, facing(tq, H), 0.8 * F * p);
        });
        above(townAt, towns[1], s * 1.4);
        company.members.forEach((m, k) => {
          const back = homeOf(k, AT, home), f = FIGHTERS.indexOf(k), a = ALLIES.indexOf(k), r = RIDERS.indexOf(k), spot = SPOTS[k];
          let marks;
          if (f >= 0) marks = [[T_FIGHT - 2.4 + 0.15 * f, back], [T_FIGHT, FRONT[f]], [T_PEACE + 0.4, FRONT[f]], [T_PEACE + 3, back]];
          else if (r >= 0) marks = [[T_FIGHT + 0.5, back], ...ride(r).map((q, j) => [T_FIGHT + 0.5 + 1.8 * (j + 1), q]), [T_PEACE + 1.5, back]];
          else if (a >= 0) {
            const town = near(towns[a % 4], 2, 1.5);
            marks = [[T_FIGHT - 3, town], [T_FIGHT, FOE[a]], [T_PEACE + 0.4, FOE[a]], [T_PEACE + 3.4, town], [T_JOIN + 0.3 * a, town], [T_JOIN + 4 + 0.3 * a, back]];
          } else if (spot) marks = [[T_COUNCIL - 2.4, back], [T_COUNCIL, spot], [T_JOIN + 1.5, spot], [T_JOIN + 4, back]];
          else return;                                                              // the rest stand in the column
          const fights = (f >= 0 || a >= 0) && t > T_FIGHT && t < T_PEACE + 0.4;
          if (a >= 0 && t < T_FIGHT - 3) { if (acts(k, AT, marks, t, w)) m.c.hide(m.i); return; }
          if (!acts(k, AT, marks, t, w)) return;
          if (fights && !w.go) {
            const n = Math.max(f, a), on = ss(t, T_FIGHT, T_FIGHT + 0.6) * (1 - ss(t, T_PEACE, T_PEACE + 0.4));
            fight(m.c, m.i, f >= 0 ? FRONT[n] : FOE[n], f >= 0 ? WEST_OF : EAST_OF, s, beat(t, 1.3, 0.37 * n + (f >= 0 ? 0.5 : 0)), beat(t, 1.3, 0.37 * n + (f >= 0 ? 0 : 0.5)), on, { thrust: m.name === 'pikeman' });
            return;
          }
          const speak = k === MALINTZIN ? bump(t, T_COUNCIL + 2.6, T_COUNCIL + 4.4) : 0;
          if (!w.go && spot && t > T_COUNCIL && t < T_JOIN + 1.5) w.yaw = WEST_OF;
          walk(m.c, m.i, w, s, t + k * 0.37, { arms: speak > 0 ? [1.3 * speak, 0] : m.name === 'soldier' || a >= 0 ? [LOW, 0] : undefined });
          if (k === CORTES) above(headAt, w, s * 1.2);
          if (a === 0) above(joinAt, w, s);
        });
        above(fightAt, at(-10, 4), s * 1.2);
        // the council of the four towns comes to Cortés, bows, and speaks for peace; then its lords go home
        council.forEach((q, k) => {
          const town = towns[k];
          along([[T_COUNCIL - 4, near(town, -1, 2)], [T_COUNCIL + 0.4, q], [T_JOIN + 1 + 0.3 * k, q], [T_JOIN + 5 + 0.3 * k, near(town, -1, 2)]], t, w);
          const bow = 0.35 * bump(t, T_COUNCIL + 0.6, T_COUNCIL + 2.2), speak = k === 1 ? bump(t, T_COUNCIL + 4.6, T_COUNCIL + 6.4) : 0;
          walk(lords, k, w, s, t + k, { yaw: w.go ? undefined : EAST_OF, turn: 1, pitch: bow, arms: speak > 0 ? [1.3 * speak, 0] : undefined });
        });
        above(lordsAt, council[1], s * 1.2);
        this.focus.copy(at(-8, -1)).lerp(at(-10, 4), ss(t, T_FIGHT - 1, T_FIGHT + 1) * (1 - ss(t, T_PEACE, T_PEACE + 2)));
        tell(this, t, local, [[0, headAt, 'ne'], [T_TOWNS, townAt, 'nw'], [T_FIGHT, fightAt, 'sw'], [T_COUNCIL, lordsAt, 'nw'], [T_JOIN, joinAt, 'se']]);
      } });
  }

  // ---- VII. Cholula: the great pyramid; a warning; the nobles gathered in the temple's courtyard and killed; the
  // town burns. Told soberly: they fall, and lie where they fell.
  {
    const g = S.group(), AT = kmOf('Cholula'), H = P(-98.29, 19.07), at = (e, s) => near(H, e, s);
    const PYR = at(-6, 9), COURT = at(-6, 1.5), T_WARN = 4.5, T_GATHER = 11.0, T_KILL = 15.5, T_SMOKE = 18.5, T_BACK = 24.0;
    const pyramid = crowd(g, S.fig('great_pyramid')), houses = crowd(g, S.fig('houses'), 5), nobles = crowd(g, S.fig('lord'), 6, { tints: COTTONS });
    const woman = crowd(g, S.fig('woman'), 1, { tints: COTTONS }), puffs = crowd(g, K.puff([0.42, 0.40, 0.38], 3), 36, { cast: false });
    const homesAt = [at(-15, 4), at(5, 7), at(-14, 13), at(3, 15), at(-11, -6)], fires = [homesAt[0], homesAt[2], homesAt[4]];
    const gathered = [...rank(COURT, SOUTH, 3, 2.4), ...rank(near(COURT, 0, -2.2), SOUTH, 3, 2.4)];
    const RING = [...SOLDIERS.slice(0, 6), ...ALLIES], ring = RING.map((_, j) => { const a = Math.PI * (1.1 + 0.8 * j / (RING.length - 1)); return near(COURT, Math.cos(a) * 7.5, Math.sin(a) * 6); });   // round the courtyard on the side away from the pyramid
    const w = {}, home = {}, warnAt = new V(), courtAt = new V(), smokeAt = new V(), pyrAt = new V(), malTo = at(2.5, -3.5);
    add({ key: keyOf('Cholula'), centre: at(-5, 4), radius: 0.07, group: g, head: P(-98.10, 19.16), rest: 22, focus: new V(),
      update({ t, local, p, time }) {
        const s = F * p;
        pyramid.put(0, PYR.x, PYR.y, PYR.z, NORTH, 2.6 * F * p);
        homesAt.forEach((q, k) => houses.put(k, q.x, q.y, q.z, k * 1.3, 1.5 * s));
        above(pyrAt, PYR, 2 * F);
        // a woman of the town comes to Malintzin with a warning, and Malintzin takes it to Cortés
        along([[T_WARN - 2, near(homesAt[1], -2, -1)], [T_WARN + 0.6, near(malTo, 2, -0.5)], [T_WARN + 3.6, near(malTo, 2, -0.5)], [T_WARN + 7, near(homesAt[1], -2, -1)]], t, w);
        walk(woman, 0, w, t > T_WARN - 2.5 && t < T_WARN + 7.5 ? s : 0, t, { yaw: w.go ? undefined : WEST_OF, turn: 1, arms: [1.2 * bump(t, T_WARN + 0.8, T_WARN + 2.6), 0] });
        above(warnAt, malTo, s * 1.2);
        // the nobles come into the courtyard; the Spaniards and Tlaxcalans stand round it; the nobles are killed
        gathered.forEach((q, k) => {
          const struck = ss(t, T_KILL + 0.35 * k, T_KILL + 0.35 * k + 0.8), from = near(homesAt[k % 5], 0, -2);
          if (struck > 0) { fallen(nobles, k, q, SOUTH, s, struck, { lie: lyingAt(q, SOUTH, s) }); return; }
          along([[T_GATHER - 3 + 0.3 * k, from], [T_GATHER + 1.5 + 0.3 * k, q]], t, w);
          walk(nobles, k, w, t > T_GATHER - 3.5 ? s : 0, t + k, { yaw: w.go ? undefined : SOUTH, turn: 1 });
        });
        above(courtAt, COURT, s * 1.2);
        company.members.forEach((m, k) => {
          const back = homeOf(k, AT, home), j = RING.indexOf(k);
          let marks;
          if (j >= 0) marks = [[T_GATHER - 1 + 0.15 * j, back], [T_GATHER + 3 + 0.15 * j, ring[j]], [T_BACK + 0.2 * j, ring[j]], [T_BACK + 4 + 0.2 * j, back]];
          else if (k === MALINTZIN) marks = [[T_WARN - 1.5, back], [T_WARN + 0.5, malTo], [T_WARN + 3.6, malTo], [T_WARN + 6, back]];
          else return;
          if (!acts(k, AT, marks, t, w)) return;
          if (j >= 0 && !w.go && t > T_KILL - 0.5 && t < T_KILL + 3.5) {
            fight(m.c, m.i, ring[j], facing(ring[j], COURT), s, beat(t, 1.6, 0.21 * j), 0, bump(t, T_KILL - 0.5, T_KILL + 3.5), { thrust: m.name === 'pikeman' });
            return;
          }
          if (!w.go && j >= 0 && t > T_GATHER + 3) w.yaw = facing(ring[j], COURT);
          const speak = k === MALINTZIN ? bump(t, T_WARN + 4.6, T_WARN + 6) : 0;
          walk(m.c, m.i, w, s, t + k * 0.37, { arms: speak > 0 ? [1.3 * speak, 0] : m.name === 'soldier' || m.ally ? [LOW, 0] : undefined });
        });
        // the town burns
        fires.forEach((q, j) => plume(puffs, 12 * j, 12, q.x, q.y + 0.6 * s, q.z, time, { on: ss(t, T_SMOKE + 0.6 * j, T_SMOKE + 2 + 0.6 * j), rise: 28 * U, size: 1.8 * U, seed: j * 0.37 }));
        above(smokeAt, fires[0], 3 * F);
        this.focus.copy(COURT).lerp(malTo, bump(t, T_WARN - 1, T_WARN + 6) * 0.6);
        tell(this, t, local, [[0, pyrAt, 'nw'], [T_WARN, warnAt, 'ne'], [T_GATHER, courtAt, 'sw'], [T_SMOKE, smokeAt, 'nw']]);
      } });
  }

  // ---- VIII. The pass between the volcanoes: Popocatépetl smokes; Ordaz climbs part of the way; the Valley of
  // Mexico below
  {
    const g = S.group(), AT = kmOf('Paso de Cortés'), H = P(-98.648, 19.087), at = (e, s) => near(H, e, s), CRATER = P(-98.622, 19.023), VALLEY = P(-98.95, 19.25);
    const T_CLIMB = 4.0, T_HIGH = 9.5, T_VIEW = 14.5;
    const puffs = crowd(g, K.puff([0.86, 0.85, 0.82], 4), 28, { cast: false }), ORDAZ = SOLDIERS[0];
    const w = {}, home = {}, headAt = new V(), plumeAt = new V(), valleyAt = new V(), high = new V(), look = at(-5, -0.5);
    add({ key: keyOf('Paso de Cortés'), centre: at(0, 2), radius: 0.06, group: g, head: P(-98.84, 19.00), rest: 18, focus: new V(),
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
      } });
  }

  // ---- IX. Tenochtitlan: on the causeway at Xoloc Moctezuma comes to meet Cortés, carried in his litter; Cortés gets
  // down from his horse and is held back from embracing him; they exchange necklaces; the company is taken into the
  // city, to the palace of Axayacatl
  {
    const g = S.group(), AT = kmOf('Tenochtitlan'), H = P(-99.134, 19.393), CITY = P(-99.133, 19.433), at = (e, s) => near(H, e, s);
    // the meeting is laid out along the causeway's last stretch: `way(d, across)` is d km on toward the city from Xoloc
    // (back toward the company when d < 0), `across` km to the left of the way
    const UP = facing(S.onRoad(AT - 10, new V()), S.onRoad(AT, new V())), BACK = UP + Math.PI;
    const way = (d, across = 0) => near(H, d * Math.cos(UP) - across * Math.sin(UP), -d * Math.sin(UP) - across * Math.cos(UP));
    const PALACE = near(CITY, -4.5, 1.5), LITTER_TO = way(-1.2), MOC_AT = way(-3), CORTES_TO = way(-6.8), HELD = [way(-4.9, 1.5), way(-4.9, -1.5)];
    const T_LITTER = 3.0, T_STEP = 8.0, T_DOWN = 9.0, T_HELD = 11.5, T_BEADS = 14.5, T_LODGE = 20.0;
    const frame = crowd(g, S.fig('litter')), bearers = crowd(g, S.fig('litter_bearer'), 4, { tints: COTTONS });
    const seated = crowd(g, S.fig('moctezuma_seated')), moctezuma = crowd(g, S.fig('moctezuma')), lords = crowd(g, S.fig('lord'), 4, { tints: COTTONS });
    const horse = crowd(g, S.fig('horse')), cortes = crowd(g, S.fig('cortes')), temple = crowd(g, S.fig('twin_temple')), houses = crowd(g, S.fig('houses'), 6);
    const glints = crowd(g, K.glint(C.gold, 1), 10, { cast: false });
    const SEAT = 0.92 - 0.20, BEARERS = [[0.8, 0.17], [0.8, -0.17], [-0.8, 0.17], [-0.8, -0.17]];   // (LITTER in the cast: its seat, less the seated figure's own height, and where its bearers walk)
    const homesAt = [[-6, 0.5], [6, 0], [-4.5, -5], [4.5, -5.5], [0, -7.5], [-9, -3]].map(([e, sth]) => near(CITY, e, sth));   // none on the causeway side
    const w = {}, home = {}, lit = {}, headAt = new V(), litterAt = new V(), heldAt = new V(), beadAt = new V(), palaceAt = new V();
    add({ key: keyOf('Tenochtitlan'), centre: way(-3), radius: 0.07, group: g, head: P(-99.28, 19.36), rest: 17, focus: new V(),
      update({ t, local, p, time }) {
        const s = F * p;
        temple.put(0, CITY.x, CITY.y, CITY.z, SOUTH, 1.3 * F * p);
        homesAt.forEach((q, k) => houses.put(k, q.x, q.y, q.z, k * 1.1, 1.1 * s));
        above(palaceAt, PALACE, s * 1.2);
        // the litter comes down the causeway from the city, its bearers in step; Moctezuma gets down from it and walks on,
        // a lord at either side; at the end he goes back before the company into the city
        along([[T_LITTER, near(CITY, 0, 2.2)], [T_STEP - 0.6, LITTER_TO], [T_LODGE + 1, LITTER_TO], [T_LODGE + 7, near(CITY, 0.5, 2.2)]], t, lit);
        const ly = lit.go ? lit.yaw : BACK, cy = Math.cos(ly), sy = Math.sin(ly), shown = t > T_LITTER - 0.5 ? s : 0;
        frame.put(0, lit.x, gy(lit.x, lit.z), lit.z, ly, shown);
        BEARERS.forEach(([fx, fz], k) => {
          const x = lit.x + (fx * cy + fz * sy) * s, z = lit.z + (-fx * sy + fz * cy) * s;
          walk(bearers, k, { x, z, yaw: ly, go: lit.go, v: lit.v, d: lit.d, near: lit.near }, shown, t + k * 0.5);
        });
        const down = ss(t, T_STEP, T_STEP + 1.2);
        if (down <= 0) seated.put(0, lit.x, gy(lit.x, lit.z) + SEAT * s, lit.z, ly, shown);
        else seated.hide(0);
        along([[T_STEP, way(-1.6)], [T_STEP + 1.4, MOC_AT], [T_LODGE + 0.5, MOC_AT], [T_LODGE + 7, near(CITY, 1, 4.5)]], t, w);
        walk(moctezuma, 0, w, down > 0 ? s : 0, t, { yaw: w.go ? undefined : BACK, turn: 1, arms: [1.1 * bump(t, T_BEADS + 2.4, T_BEADS + 4.4), 0] });
        above(litterAt, lit, s * 1.4);
        // the lords: two walk beside Moctezuma, two step out between him and Cortés with their arms held out
        [0, 1, 2, 3].forEach(k => {
          const side = k % 2 ? 1.8 : -1.8, beside = way(-2.4, side), guard = k >= 2 ? HELD[k - 2] : beside;
          along([[T_LITTER + 0.3 * k, near(CITY, side, 3.5)], [T_STEP + 0.2 * k, way(-1.2, side)], [T_STEP + 1.6, beside], [T_HELD - 0.8, beside], [T_HELD + 0.4, guard], [T_LODGE + 0.6, guard], [T_LODGE + 7.2, near(CITY, side, 4.6)]], t, w);
          const hold = k >= 2 ? bump(t, T_HELD + 0.2, T_BEADS + 0.5) : 0;
          walk(lords, k, w, t > T_LITTER - 0.5 ? s : 0, t + k, { yaw: w.go ? undefined : BACK, turn: 1, arms: hold > 0 ? [1.5 * hold, 0] : undefined });
        });
        above(heldAt, HELD[0], s * 1.2);
        // the company halts short of the meeting; Cortés gets down from his horse, walks forward, is held back; the
        // necklaces; then he mounts again and all go into the city, and are lost among its houses at the palace
        company.members.forEach((m, k) => {
          const back = homeOf(k, AT, home), go = T_LODGE + 2 + 0.3 * k, there = go + 7 + 0.2 * k;
          const marks = [[go, back], [there, PALACE]];
          if (k === CORTES) {
            if (t > T_DOWN && t < T_LODGE + 1.6) {
              if (!company.eased(k, AT, w)) return;
              m.c.hide(m.i);
              stand(horse, 0, back, back.yaw, s);
              along([[T_DOWN, near(back, 1.4, 0)], [T_HELD, CORTES_TO], [T_LODGE, CORTES_TO], [T_LODGE + 1.6, near(back, 1.4, 0)]], t, w);
              walk(cortes, 0, w, s, t, { yaw: w.go ? undefined : UP, turn: 1, arms: [1.1 * bump(t, T_BEADS, T_BEADS + 2), 0] });
              above(beadAt, w, s * 1.2);
              return;
            }
            horse.hide(0); cortes.hide(0);
          }
          if (!acts(k, AT, marks, t, w)) return;
          const inside = ss(t, there - 0.6, there);
          if (inside >= 1) { m.c.hide(m.i); return; }
          walk(m.c, m.i, w, s, t + k * 0.37, { tall: 1 - 0.6 * inside, arms: m.name === 'soldier' || m.ally ? [LOW, 0] : undefined });
          if (k === CORTES) above(headAt, w, s * 1.2);
        });
        // the necklaces: glass beads from Cortés, then shell and gold from Moctezuma
        for (let j = 0; j < 10; j++) {
          const give = j < 4, f = give ? seg(t, T_BEADS + 0.5, T_BEADS + 2) : seg(t, T_BEADS + 2.8, T_BEADS + 4.4), a = give ? CORTES_TO : MOC_AT, b = give ? MOC_AT : CORTES_TO;
          const x = lerp(a.x, b.x, f) + Math.cos(j * 2.1) * 0.4 * U, z = lerp(a.z, b.z, f) + Math.sin(j * 2.1) * 0.4 * U;
          glints.put(j, x, gy(x, z) + (0.55 + 0.35 * Math.sin(Math.PI * f)) * s, z, j, f > 0 && f < 1 ? 1.1 * U * p : 0);
        }
        this.focus.copy(way(-3)).lerp(PALACE, ss(t, T_LODGE + 2, T_LODGE + 8) * 0.7);
        tell(this, t, local, [[0, headAt, 'se'], [T_LITTER, litterAt, 'ne'], [T_HELD, heldAt, 'nw'], [T_BEADS, beadAt, 'se'], [T_LODGE + 3, palaceAt, 'ne']]);
      } });
  }

  // ---- what followed: the city rises against the Spaniards and they flee by night; the brigantines on the lake; the
  // city falls; Mexico City over it
  {
    const g = S.group(), CITY = P(-99.133, 19.433), key = last + 1;
    const T_NIGHT = 4.5, T_SICK = 10.0, T_LAKE = 14.0, T_NOW = 20.0, BOATS = 13, RING = 11;
    const boats = Array.from({ length: BOATS }, () => S.vessel(0.3)), temple = crowd(g, S.fig('twin_temple')), houses = crowd(g, S.fig('houses'), 8);
    const puffs = crowd(g, K.puff([0.40, 0.38, 0.36], 5), 30, { cast: false });
    const homesAt = Array.from({ length: 8 }, (_, k) => near(CITY, Math.cos(k * TAU / 8 + 0.3) * 9, Math.sin(k * TAU / 8 + 0.3) * 7));
    const cityAt = new V(), nightAt = new V(), lakeAt = new V(), nowAt = new V();
    add({ key, centre: CITY, radius: 0.08, group: g, head: P(-98.80, 19.62), rest: 24, also: boats, focus: CITY,
      update({ t, local, p, time, fx }) {
        const s = F * p, rising = ss(t, T_NOW, T_NOW + 3);
        temple.put(0, CITY.x, CITY.y, CITY.z, SOUTH, 2.4 * F * p * (1 - rising));
        homesAt.forEach((q, k) => houses.put(k, q.x, q.y, q.z, k, 1.8 * s * ss(t, T_NOW + 0.3 * k, T_NOW + 2 + 0.3 * k)));
        fx.night = Math.max(fx.night, 0.8 * bump(t, T_NIGHT - 0.5, T_SICK));
        plume(puffs, 0, 30, CITY.x, CITY.y + 0.8 * F, CITY.z, time, { on: p * bump(t, T_NIGHT, T_NOW), rise: 50 * U, size: 3 * U, every: 9 });
        boats.forEach((b, j) => {
          // round the island on an oval, each heading along it
          const a = j * TAU / BOATS + time * 0.03, x = CITY.x + Math.cos(a) * RING * 1.6 * U, z = CITY.z + Math.sin(a) * RING * U, len = S.len * 0.3;
          b.visible = p > 0 && t > T_LAKE && t < T_NOW + 2;
          b.position.set(x, gy(x, z) - len * 0.01, z); b.rotation.set(0, Math.atan2(-Math.cos(a), -1.6 * Math.sin(a)), 0);
          b.scale.setScalar(len * p * ss(t, T_LAKE + 0.1 * j, T_LAKE + 1 + 0.1 * j) * (1 - ss(t, T_NOW, T_NOW + 2)));
        });
        above(cityAt, CITY, 2 * F); above(nightAt, near(CITY, -10, 3), F); above(lakeAt, near(CITY, 14, 0), F); above(nowAt, homesAt[2], 2 * F);
        tell(this, t, local, [[0, cityAt, 'ne'], [T_NIGHT, nightAt, 'sw'], [T_SICK, cityAt, 'nw'], [T_LAKE, lakeAt, 'se'], [T_NOW, nowAt, 'ne']]);
      } });
  }

  // ---- the company on the road: added last, so that the scenes of the stops have borrowed whom they need before it walks the rest
  add({ key: keyOf('Cempoala'), centre: new V(), radius: 0.04, group: company.g, span: [-0.56, last - keyOf('Cempoala') + 0.56], dim: 0,
    update({ t, p, dt }) { company.march(t, dt, p); } });

  const lineup = new URLSearchParams(location.search).get('lineup');
  if (lineup !== null) {
    // the sculpted pieces, stood in a row on the sea west of Cuba to judge their shapes: ?lineup shows them all small,
    // ?lineup=2 the third six of them large
    const names = ['soldier', 'pikeman', 'cortes', 'friar', 'aguilar', 'malintzin', 'woman', 'maya', 'tlaxcalan', 'lord', 'cacique', 'collector', 'totonac', 'porter', 'bearer',
      'painter', 'paddler', 'moctezuma', 'moctezuma_seated', 'rider', 'cortes_horse', 'horse', 'cannon', 'canoe', 'idol', 'temple', 'twin_temple', 'great_pyramid', 'houses', 'hut', 'palm', 'litter', 'litter_bearer'];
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
