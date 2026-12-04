// The scenes of the story: what is acted out on the map at each stop, and which line of the tale goes with it.
//
// A scene is { key, centre, radius, group, update(...) } and may add:
//   span      how far either side of its key it stays on stage, in keys (default -0.56 .. 0.56)
//   rest      the moment shown to people who ask for less motion (seconds on its clock); a scene whose timings hang on
//             the ground sets it again as it learns them
//   head      where on the map the stop's heading stands; headSpan: when it shows (default -0.30 .. 0.30)
//   focus     where the light holds while the rest of the sheet dims (default: centre); dim: by how much
//   also      meshes outside its group (things aboard the ship) that come and go with it
// update({ t, local, p, dt, fx, time }) is called every frame the scene is on stage:
//   t      seconds since its heading came up        local   how far the story is from its key (-1 .. 1)
//   p      how much of it is on stage (0..1)         time    the page's clock
//   fx     what it asks of the engine this frame: night, flash, shake, furl, wind, rough, calm, gold, aim, and
//          out: how far along her road beyond where the story has her the ship is to be (km), for a scene that
//          sends her out and brings her back
// It sets this.say = { i, beats } (see tell) to have the lines of the stop's text up to line i shown, each beside its own place.
//
// Places are longitude and latitude (P), sizes are kilometres of map (U). The pieces come from kit.js.
export function makeScenes(S) {
  const { K, THREE } = S, C = K.C, U = S.km, V = THREE.Vector3;
  const F = 7.5 * U;                                  // how tall a figure stands on this map: larger than life, as heroes are drawn, but near the Argo's own crew
  const TAU = Math.PI * 2, clamp01 = v => Math.min(1, Math.max(0, v)), lerp = (a, b, t) => a + (b - a) * t;
  const sm = v => v * v * (3 - 2 * v), seg = (t, a, b) => clamp01((t - a) / (b - a)), ss = (t, a, b) => sm(seg(t, a, b));
  const bump = (t, a, b) => Math.sin(Math.PI * seg(t, a, b));                 // up and down again between a and b
  const gy = (x, z) => S.groundY(x, z);
  const P = (lon, lat) => S.ll(lon, lat);
  const near = (q, e, s) => { const o = new V(q.x + e * U, 0, q.z + s * U); o.y = gy(o.x, o.z); return o; };   // a place so many km east and south of another
  const facing = (a, b) => Math.atan2(-(b.z - a.z), b.x - a.x);
  const turnTo = (a, b, f) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * f;
  const rnd = K.rnd;
  const scenes = [];

  /** Copies of a piece, in a scene's group. */
  const crowd = (g, geo, n = 1, o = {}) => { const c = S.crowd(geo, n, { parent: g, ...o }); (g.userData.crowds ||= []).push(c); return c; };
  const add = sc => {
    const act = sc.update;
    sc.act = act;                                     // the scene's own acting, which the page runs through once to learn where it goes
    sc.update = a => { act.call(sc, a); for (const c of sc.group.userData.crowds || []) c.done(); for (const c of sc.crowds || []) c.done(); };
    sc.say = null;
    sc.group.userData.km = sc.key >= 1 && sc.key <= S.stops.length ? S.stops[sc.key - 1].km : undefined;
    scenes.push(sc);
    return sc;
  };

  /** Where a walker is at a moment. Marks are [time, place] in order; it stands at a place until the next one's turn comes. */
  function along(marks, t, out) {
    let k = 0;
    while (k < marks.length - 2 && t >= marks[k + 1][0]) k++;
    const [t0, a] = marks[k], [t1, b] = marks[k + 1], f = clamp01((t - t0) / Math.max(t1 - t0, 1e-6)), far = Math.hypot(b.x - a.x, b.z - a.z);
    out.x = lerp(a.x, b.x, f); out.z = lerp(a.z, b.z, f);
    out.go = far > 0 && f > 0 && f < 1;
    out.v = far / Math.max(t1 - t0, 1e-6);            // how fast, and how far from where this stretch starts or ends
    out.near = Math.min(f, 1 - f) * far;
    out.d = f * far;
    for (let j = 0; j < k; j++) out.d += Math.hypot(marks[j + 1][1].x - marks[j][1].x, marks[j + 1][1].z - marks[j][1].z);
    let j = k;                                        // it faces along the stretch it is on, or the last one it walked
    while (j > 0 && marks[j][1].x === marks[j + 1][1].x && marks[j][1].z === marks[j + 1][1].z) j--;
    const c = marks[j][1], d = marks[j + 1][1];
    out.yaw = c.x !== d.x || c.z !== d.z ? facing(c, d) : 0;
    let i = j - 1;                                    // it turns into a new stretch over a moment, and does not snap round
    while (i >= 0 && marks[i][1].x === marks[i + 1][1].x && marks[i][1].z === marks[i + 1][1].z) i--;
    if (i >= 0 && j === k) out.yaw = turnTo(facing(marks[i][1], marks[i + 1][1]), out.yaw, ss(t, marks[j][0], marks[j][0] + 0.45));
    return out;
  }
  /** Put copy i of a figure, and note in `at` (when one is given) how it was put: what it holds is placed from that (handOf). */
  function place(c, i, at, x, y, z, yaw, size, pitch = 0, roll = 0, tall = 1) {
    c.put(i, x, y, z, yaw, size, pitch, roll, tall);
    if (at) { at.x = x; at.y = y; at.z = z; at.yaw = yaw; at.size = size; at.pitch = pitch; at.tall = tall; }
  }
  /** A figure on its feet at w (from along, a Path, or a way from the ship): it walks, legs and arms swinging in step with
      the ground it covers, and breaks into a run when it has far to go. o.y: the height it stands at when that is not
      the ground (a plank, the ship); o.at: a note of how it was put. */
  function walk(c, i, w, size, t, o = {}) {
    const v = w.go ? (w.v ?? 8 * U) / Math.max(size, 1e-9) : 0;                               // body heights a second
    const stride = Math.min(2.0, 0.8 + 0.3 * v), swing = w.go ? Math.min(0.75, 0.42 + 0.12 * v) * clamp01((w.near ?? size) / (0.3 * size)) : 0;
    c.gait(i, (w.d || 0) / Math.max(stride * size, 1e-9) * TAU + i * 1.3, swing);
    c.arms(i, o.arms ? o.arms[0] : 0, o.arms ? o.arms[1] : 0);
    const yaw = o.yaw === undefined ? w.yaw : o.turn === undefined ? o.yaw : turnTo(w.yaw, o.yaw, o.turn);
    place(c, i, o.at, w.x, (o.y ?? gy(w.x, w.z)) + size * (o.lift || 0), w.z, yaw, size, (o.pitch || 0) - (w.go ? Math.min(0.16, 0.05 * v) : 0), o.roll || 0, o.tall || 1);
  }
  const stand = (c, i, q, yaw, size, o = {}) => {
    c.gait(i, 0, 0); c.arms(i, o.arms ? o.arms[0] : 0, o.arms ? o.arms[1] : 0);
    place(c, i, o.at, q.x, gy(q.x, q.z) + size * (o.lift || 0), q.z, yaw, size, o.pitch || 0, o.roll || 0, o.tall || 1);
  };
  /** Where a figure's hand is on the map. body: its sculpt (S.fig); at: how it was put (the note walk and stand leave);
      side: 'right' or 'left'; arm: how far that arm is turned at the shoulder, as it was given to arms(). */
  const ARM = { right: 1, left: 2 };                  // which of a sculpt's limbs is which arm (tools/build_figures.py)
  function handOf(body, at, side, arm, out) {
    const { hands, limbs } = body.userData, [hx, hy, hz] = hands[side], [px, py] = limbs.find(l => l[2] === ARM[side]);
    const ca = Math.cos(arm), sa = Math.sin(arm), dx = hx - px, dy = hy - py;                // the arm turns at the shoulder,
    const lx = (px + dx * ca - dy * sa) * at.size, ly = (py + dx * sa + dy * ca) * at.size * at.tall;
    const cp = Math.cos(at.pitch), sp = Math.sin(at.pitch), fx = lx * cp - ly * sp, fy = lx * sp + ly * cp;   // the figure leans from its feet,
    const cy = Math.cos(at.yaw), sy = Math.sin(at.yaw), lz = hz * at.size;                   // and faces its own way
    return out.set(at.x + fx * cy + lz * sy, at.y + fy, at.z - fx * sy + lz * cy);
  }

  // ---- how the figures act. Nothing hops, sways or shakes: a figure stands, walks, turns, raises an arm, strikes,
  // bows or falls, and each of those is one plain movement. Arms turn at the shoulder from the way they are sculpted.
  const HAIL = 2.5, LOW = -2.5;                       // a hanging arm raised in greeting; a raised sword arm let down
  const wave = (time, k) => 0.2 * Math.sin(time * 2.3 + k * 1.7);                      // the slow to and fro of a raised hand
  const blow = f => f < 0.45 ? 0 : f < 0.6 ? sm((f - 0.45) / 0.15) : 1 - sm((f - 0.6) / 0.4);   // a stroke: held back, brought down fast, drawn back
  const beat = (t, every, shift = 0) => (((t / every + shift) % 1) + 1) % 1;
  /** A figure trading blows. at: where it stands; yaw: towards its enemy; mine, theirs 0..1: where each is in a stroke;
      on: how far it has taken guard. Swords are sculpted raised and come down; o.thrust: a spear, levelled and pushed home. */
  function fight(c, i, at, yaw, size, mine, theirs, on = 1, o = {}) {
    const hit = blow(mine) * on, ward = blow(theirs) * on, step = (o.thrust ? 0.15 : 0.10) * hit * size - 0.04 * ward * size;
    c.gait(i, 0, 0);
    c.arms(i, o.thrust ? -(1.25 + 0.2 * hit) * on : lerp(LOW, -1.55 * hit, on), 0.5 * ward);
    c.put(i, at.x + Math.cos(yaw) * step, gy(at.x, at.z), at.z - Math.sin(yaw) * step, yaw, size, -0.16 * hit + 0.07 * ward);
  }
  /** The pitch at which a figure lies on its back along the ground, its feet at q, having faced `yaw` when it stood. */
  const lyingAt = (q, yaw, size) => Math.PI / 2 - Math.asin(Math.max(-0.5, Math.min(0.5, (gy(q.x - Math.cos(yaw) * size, q.z + Math.sin(yaw) * size) - gy(q.x, q.z)) / size)));
  // A man struck down, in his own heights: how far back his feet slide as he goes over, how high he then lies (his back
  // on the ground), and how far over he goes.
  const FALL = { back: 0.25, lift: 0.12, pitch: 1.5 };
  /** A figure struck down: it goes over backwards, faster as it goes, and lies where it fell. f 0..1.
      o.lie: the pitch at which it comes to lie (lyingAt), on the ground its feet have slid to; without it, FALL.pitch. */
  function fallen(c, i, at, yaw, size, f, o = {}) {
    const d = f * f, back = FALL.back * size * d, x = at.x - Math.cos(yaw) * back, z = at.z + Math.sin(yaw) * back;
    c.gait(i, 0, 0); c.arms(i, o.arm ?? 0, 0);
    c.put(i, x, (o.lie ? gy(x, z) : gy(at.x, at.z)) + FALL.lift * size * d, z, yaw, size, (o.lie ?? FALL.pitch) * d);
  }
  /** How far behind the place where he stood the middle of a struck man comes to lie. */
  const lies = size => (FALL.back + 0.5 * Math.sin(FALL.pitch)) * size;

  // ---- between ship and shore: a short gangplank from her rail to dry ground, which the crew walk.
  // It is laid only while she lies still in her berth at that stop, and only if the shore is within its reach.
  const LAND = 0.0008, REACH = 15 * U, G = { foot: new V(), top: new V(), seat: new V(), on: false, rock: false, rx: 0, side: 1 }, railP = new V(), railM = new V();
  const SEAT = { high: 0.42, out: 0.3, tall: 0.5 };   // the place among the benches where one who boards is lost to sight: how high (of the rail), how far in from it (of her half beam), how much of him still shows
  /** Lay the plank from her rail, about x (ship lengths along her), to the nearest dry ground towards `shore`; `out` 0..1
      runs it out. rock = { r, y }: `shore` is a rock standing in the sea, and the plank goes to its edge, r from its middle. */
  function gangway(g, x, shore, out = 1, rock) {
    const plank = g.userData.plank ||= crowd(g, K.plank()), c = g.userData.lay ||= { x: NaN, z: NaN, yaw: NaN, ok: false };
    const at = S.shipAt, berthed = Math.abs(S.sail.km - (g.userData.km ?? S.sail.km)) < 3;
    G.on = false; G.rock = !!rock;
    if (!berthed) { plank.hide(0); return; }
    // where it goes is worked out once for the place she lies: the shortest way to the ground from the rail hereabouts
    if (!(Math.hypot(at.x - c.x, at.z - c.z) < 0.3 * U && Math.abs(S.sail.yaw - c.yaw) < 0.02)) {
      c.x = at.x; c.z = at.z; c.yaw = S.sail.yaw;
      let best = Infinity;
      for (const clear of [true, false]) {                                    // first away from her side; failing that, any way
        for (const sx of [0, -0.07, 0.07, -0.14, 0.14]) for (const side of [1, -1]) {
          const rx = Math.min(0.42, Math.max(-0.42, x + sx)), hb = S.beam(rx);
          S.aboard(rx, S.rail(rx), side * hb, railP); S.aboard(rx, S.rail(rx), 0, railM);
          const ox = railP.x - railM.x, oz = railP.z - railM.z, ol = Math.hypot(ox, oz) || 1;
          if (rock) {
            const dx = railP.x - shore.x, dz = railP.z - shore.z, far = Math.hypot(dx, dz) || 1, d = far - rock.r;
            if (d < best && (!clear || -(dx * ox + dz * oz) > 0.25 * far * ol)) { best = d; c.rx = rx; c.side = side; c.fx = shore.x + dx / far * rock.r; c.fy = rock.y; c.fz = shore.z + dz / far * rock.r; }
            continue;
          }
          const to = Math.atan2(shore.z - railP.z, shore.x - railP.x);
          for (let k = -6; k <= 6; k++) {
            const ca = Math.cos(to + k * 0.17), sa = Math.sin(to + k * 0.17);
            if (clear && ca * ox + sa * oz < 0.25 * ol) continue;
            let d = 1.2 * U;
            while (d < best && d < REACH && gy(railP.x + ca * d, railP.z + sa * d) < LAND) d += 0.4 * U;
            if (d < best && d < REACH) { best = d; c.rx = rx; c.side = side; c.fx = railP.x + ca * (d + 1.2 * U); c.fz = railP.z + sa * (d + 1.2 * U); c.fy = Math.max(gy(c.fx, c.fz), 0.0002); }
          }
        }
        if (best < Infinity) break;
      }
      c.ok = best < Infinity;
    }
    if (!c.ok) { plank.hide(0); return; }
    const hb = S.beam(c.rx), rail = S.rail(c.rx);
    G.rx = c.rx; G.side = c.side;
    S.aboard(c.rx, rail, c.side * hb, G.top); S.aboard(c.rx, rail * SEAT.high, c.side * hb * SEAT.out, G.seat);
    G.foot.set(c.fx, c.fy, c.fz);
    const len = G.foot.distanceTo(G.top), lay = len < REACH ? ss(S.sail.rest, 0.5, 0.95) : 0;          // run out from her rail once she is still
    G.on = lay > 0.85;
    g.userData.plankLen = len / U;
    plank.put(0, G.top.x, G.top.y, G.top.z, facing(G.top, G.foot), len * out * lay, -Math.atan2(G.top.y - G.foot.y, Math.hypot(G.top.x - G.foot.x, G.top.z - G.foot.z)));
  }
  /** A figure goes aboard from a (o.to given), or comes ashore to b (o.from given): over the ground to the foot of the
      plank, up it, and down among the benches, where it is lost among the rowers. f: 0..1. Call gangway() first.
      With no plank laid (she is not in her berth) nobody crosses: a figure is ashore, or aboard and unseen. */
  function leap(c, i, a, b, f, size, o = {}) {
    const aboard = o.to !== undefined, shore = aboard ? a : b, pts = [shore, G.foot, G.top, G.seat];
    c.arms(i, o.arms ? o.arms[0] : 0, o.arms ? o.arms[1] : 0);
    if (!G.on) {
      if ((aboard ? f < 0.5 : f >= 0.5) && size > 0) { c.gait(i, 0, 0); c.put(i, shore.x, G.rock ? shore.y : gy(shore.x, shore.z), shore.z, facing(shore, S.shipAt), size); } else c.hide(i);
      return;
    }
    const l = [Math.hypot(G.foot.x - shore.x, G.foot.z - shore.z), G.foot.distanceTo(G.top), G.top.distanceTo(G.seat)], all = l[0] + l[1] + l[2];
    const gone = (aboard ? f : 1 - f) * all;
    let d = gone, k = 0;
    while (k < 2 && d > l[k]) { d -= l[k]; k++; }
    const u = clamp01(d / Math.max(l[k], 1e-9)), A = pts[k], B = pts[k + 1], x = lerp(A.x, B.x, u), z = lerp(A.z, B.z, u);
    const y = k === 0 && !G.rock ? lerp(gy(x, z), G.foot.y, u * u * u) : lerp(A.y, B.y, u), down = k === 2 ? sm(u) : 0;
    c.gait(i, gone / Math.max(0.95 * size, 1e-9) * TAU + i * 1.3, 0.5 * (1 - down) * clamp01(Math.min(f, 1 - f) * 12));
    c.put(i, x, y, z, aboard ? facing(A, B) : facing(B, A), size, 0, 0, 1 - (1 - SEAT.tall) * down);
  }
  const SMALL = 1;                                    // (marks which way a figure crosses the plank)
  // ---- the same crossing for those who bring something ashore in their hands, or between two of them: a way is a road
  // from the benches over the rail, down the plank and on over the ground, and each walks it at his own distance.
  /** A way ashore over `marks`. lead: a place further along the benches where the way begins, for one who walks behind another. */
  function wayFrom(marks, lead) {
    const way = new K.Path([...(lead ? [lead] : []), G.seat, G.top, G.foot, ...marks]);
    way.first = lead ? 1 : 0;                         // which of its points is the seat
    return way;
  }
  /** Where a walker is, d along a way: x, z, heading, the height it stands at, and how much of it shows. */
  function wayAt(way, d, out) {
    way.at(d, out);
    const s = way.s, k = way.first, on = (a, b) => clamp01((d - s[a]) / Math.max(s[b] - s[a], 1e-9));
    if (d <= s[k]) { out.y = G.seat.y; out.tall = SEAT.tall; }
    else if (d <= s[k + 1]) { const u = on(k, k + 1); out.y = lerp(G.seat.y, G.top.y, u); out.tall = lerp(SEAT.tall, 1, sm(u)); }
    else if (d <= s[k + 2]) { out.y = lerp(G.top.y, G.foot.y, on(k + 1, k + 2)); out.tall = 1; }
    else { out.y = lerp(G.foot.y, gy(out.x, out.z), ss(d - s[k + 2], 0, 2 * U)); out.tall = 1; }
    return out;
  }
  /** A walker on a way: it sets out at t0 from d0 along it, at `pace`, and stops at d1. With d1 short of d0 it walks
      the way back towards the ship, facing her. Fills w for walk(). */
  function gone(way, t, t0, pace, d0, d1, w) {
    const far = Math.abs(d1 - d0), did = Math.min(far, pace * Math.max(0, t - t0)), home = d1 < d0;
    wayAt(way, home ? d0 - did : d0 + did, w);
    if (home) w.yaw += Math.PI;
    w.go = t > t0 && did < far; w.v = pace; w.near = Math.min(did, far - did);
    return w;
  }
  const nearer = (a, b) => a.toFoot - b.toFoot;
  /** Several walkers go back aboard, each by his own way, none setting out before t0. Sets way.leave, the moment each
      must go so that they come to the foot of the plank one behind another, `every` seconds apart, the nearest first
      (it puts `ways` in that order). */
  function inTurn(ways, pace, t0, every) {
    let lead = 0;
    ways.forEach(way => { way.toFoot = (way.length - way.s[way.first + 2]) / pace; });
    ways.sort(nearer).forEach((way, j) => { lead = Math.max(lead, way.toFoot - j * every); });
    ways.forEach((way, j) => { way.leave = t0 + lead + j * every - way.toFoot; });
  }
  const TURN = 0.45;                                  // how long a man takes to turn from where he stood to the way he goes
  /** One who goes back aboard by `way`, having left its far end at way.leave (inTurn). Fills w for walk(), and w.size:
      how large he shows, which is nothing once he is down among the benches. */
  function homeBy(way, t, pace, size, w) {
    gone(way, t, way.leave, pace, way.length, way.s[way.first], w);
    w.size = w.d > way.s[way.first] ? seen(way, w, size) : 0;
    return w;
  }
  /** How large one who is at q on a way shows, of `size`: with no plank laid, nobody is seen on it or aboard. */
  const seen = (way, q, size) => G.on || q.d >= way.s[way.first + 2] ? size : 0;
  /** Smoke, or spray: puffs that rise from a point, swelling and thinning as they go. */
  function smoke(c, first, n, x, y, z, time, o = {}) {
    const rise = o.rise ?? 16 * U, size = o.size ?? 2.4 * U, every = o.every ?? 5.5, on = o.on ?? 1, wx = o.wx ?? 0.5, wz = o.wz ?? -0.15;
    for (let k = 0; k < n; k++) {
      const f = (time / every + k / n + (o.seed || 0)) % 1, s = size * (0.5 + 1.2 * f) * Math.min(1, f * 6) * (1 - f * f) * on;
      c.put(first + k, x + rise * wx * f * f + size * 0.25 * Math.sin(k * 2.4), y + rise * f, z + rise * wz * f * f, k * 2.1 + time * 0.15, s);
    }
  }
  /** A furnace's smoke: many small puffs close together, so it reads as one stream that leans with the wind, widens and thins out to nothing. */
  function plume(c, first, n, x, y, z, time, o = {}) {
    const rise = o.rise ?? 28 * U, size = o.size ?? 1.5 * U, every = o.every ?? 6.5, on = o.on ?? 1, wx = o.wx ?? 0.5, wz = o.wz ?? -0.12;
    for (let k = 0; k < n; k++) {
      const f = (time / every + k / n + (o.seed || 0)) % 1, up = 1 - (1 - f) * (1 - f), side = size * 0.9 * f * (rnd(k, 31) - 0.5);
      c.put(first + k, x + rise * wx * f * f + side, y + rise * 0.62 * up, z + rise * wz * f * f + side * 0.6, k * 2.1, size * (0.7 + 2.6 * f) * Math.min(1, f * 14) * on);
      c.thin(first + k, 0.95 * Math.pow(f, 1.15));
    }
  }
  const fire = (c, i, x, y, z, size, time) => c.put(i, x, y, z, time * 1.3 + i, size * (0.94 + 0.06 * Math.sin(time * 23 + i * 3)), 0, 0, 1 + 0.2 * Math.sin(time * 17 + i * 2.3) + 0.1 * Math.sin(time * 31 + i));
  /** Which lines of the stop's text have been told, and beside what. Beats are [from, place, side, gap], one for each
      line: a line is told from its moment on the clock t, and then stays beside its place (side: where it would stand,
      gap: how far off, in pixels). Lines are told while the story is between `from` and 0.34 of the scene's key. */
  function tell(sc, t, local, beats, from = -0.34) {
    if (local < from || local > 0.34) { sc.say = null; return -1; }
    let i = 0;
    while (i < beats.length - 1 && t >= beats[i + 1][0]) i++;
    const s = sc.said ||= {};
    s.i = i; s.beats = beats;
    sc.say = s;
    return i;
  }
  const above = (out, q, h) => out.set(q.x, (q.y ?? gy(q.x, q.z)) + h, q.z);   // a point over a place, for words to hang on

  // ---- the pieces several scenes share
  // cloth: thin washes of madder, woad, weld and walnut over undyed linen, no stronger than the inks of the sheet
  const TINTS = [[0.88, 0.70, 0.64], [0.76, 0.78, 0.82], [0.82, 0.82, 0.70], [0.97, 0.94, 0.87], [0.92, 0.82, 0.66], [0.84, 0.75, 0.75], [0.79, 0.83, 0.79], [0.94, 0.88, 0.73]];
  const geo = {
    hero: S.fig('hero'),
    jason: S.fig('jason'),
    heracles: S.fig('heracles'),
    woman: S.fig('woman'),
    smoke: K.puff([0.80, 0.78, 0.74]),
    spray: K.puff([0.97, 0.97, 0.96], 3),
  };
  // ---- burying the dead. A barrow is heaped by the spadeful over a body that lies where it fell, or where it was carried:
  // the men who dig stand at its foot, and it rises as each load lands on it. It is laid over the ground (a crowd made
  // with drape), so it sits on a ridge or a slope as loose earth does.
  // its length on this map; how deep it is bedded; where on it a spadeful lands (of its length, from the middle), and how
  // long that takes to show; how much of it must be up before a man who lies under it is out of sight
  const BARROW = { piece: S.fig('barrow'), long: 14.5 * U, sunk: 0.25 * U, land: 0.3, settle: 0.45, covers: 0.62 };
  const barrows = (g, n = 1) => crowd(g, BARROW.piece, n, { drape: true });
  // A spade and the stroke made with it, in the digger's own heights: the spade's length, where along it the earth lies,
  // how far ahead of his feet the blade bites, how far his arms are raised to carry it. A stroke takes `every` seconds:
  // he bends `bow`, swings the arms up by `swing`; at `dug` of the stroke the blade comes up full, at `out` the earth
  // leaves it, and flies for `fly` of the stroke, `arc` high. clod: the size of a spadeful.
  const SPADE = { long: 0.85, load: 0.60, reach: 0.56, carry: 0.3, every: 1.2, bow: 0.30, swing: 0.80, dug: 0.36, out: 0.70, fly: 0.24, arc: 0.22, clod: 0.13 };
  const STROKES = 4, DIG = 10 * U;                    // the spadefuls each digger throws on a barrow; the pace at which he comes to it
  /** A barrow's bed: where it lies (c) and along which heading. at(u, v): the place u along it and v across (to the right
      of its heading); round(turn, off): the place `off` outside its rim, `turn` round it from its foot end (0) by its
      right flank (π/2) to its head (π); half, flank, top: its half length, half width and height. */
  function bedOf(c, yaw) {
    const ax = Math.cos(yaw), az = -Math.sin(yaw), { wide, high } = BARROW.piece.userData.shape, half = BARROW.long / 2, flank = half * wide;
    const at = (u, v, out = new V()) => { out.set(c.x + ax * u - az * v, 0, c.z + az * u + ax * v); out.y = gy(out.x, out.z); return out; };
    const round = (turn, off = 0, out) => at((half + off) * Math.cos(turn), (flank + off) * Math.sin(turn), out);
    return { x: c.x, z: c.z, yaw, at, round, half, flank, top: BARROW.long * high };
  }
  /** Where a digger stands to work at a barrow: off its rim, `turn` round it (as bed.round), facing its middle. */
  function postOf(bed, turn, size) {
    const post = bed.round(turn, SPADE.reach * size), reach = 2 * BARROW.land;
    post.yaw = facing(post, bed);
    post.to = bed.at(bed.half * reach * Math.cos(turn), bed.flank * reach * Math.sin(turn));      // where his earth lands
    post.to.y += 0.6 * bed.top;
    return post;
  }
  /** How much of a heap is up by t (0..1): the n spadefuls of a digger who starts at `from` land on it one by one. */
  function heaped(t, from, n) {
    let up = 0;
    for (let k = 0; k < n; k++) { const land = from + (k + SPADE.out + SPADE.fly) * SPADE.every; up += ss(t, land, land + BARROW.settle); }
    return up / n;
  }
  /** The barrow on its bed, so much of it heaped (0..1). A heap of loose earth spreads as it rises: half the earth
      makes a heap 0.7 as high on 0.84 of the ground. */
  function raise(c, i, bed, p, up) {
    const k = Math.pow(up, 0.25);
    if (up > 0) c.put(i, bed.x, -BARROW.sunk, bed.z, bed.yaw, BARROW.long * p * k, 0, 0, k); else c.hide(i);
  }
  /** n diggers for a scene, with their spades and the earth they throw. */
  const digParty = (g, n, tints) => ({ body: S.fig('digger'), men: crowd(g, S.fig('digger'), n, { tints }), spades: crowd(g, K.spade(), n), clods: crowd(g, K.puff(C.earth, 4), n, { cast: false }),
    at: Array.from({ length: n }, () => ({})), sp: Array.from({ length: n }, () => ({ load: new V() })) });
  const pose = {}, then = {}, was = { load: new V() }, hr = new V(), hl = new V();
  /** A stroke of the spade, f 0..1 through it: he bends and drives the blade into the ground at the heap's foot,
      straightens and swings it up, and brings it down again. */
  const stroke = (f, out) => { out.bow = SPADE.bow * (ss(f, 0, 0.26) - ss(f, 0.40, 0.66)); out.arm = SPADE.swing * (ss(f, 0.42, SPADE.out) - ss(f, 0.76, 1)); return out; };
  /** How a spade lies in a digger's hands, put as `at` records with his arms turned by `arm`: through both hands, the
      right the lower. Fills sp: the right hand, heading, slope, length, and where the earth on the blade is. */
  function spadeOf(body, at, arm, sp) {
    handOf(body, at, 'right', arm, hr); handOf(body, at, 'left', arm, hl);
    const dx = hr.x - hl.x, dy = hr.y - hl.y, dz = hr.z - hl.z, flat = Math.hypot(dx, dz), far = Math.hypot(flat, dy) || 1, len = SPADE.long * at.size, out = SPADE.load * len / far;
    sp.x = hr.x; sp.y = hr.y; sp.z = hr.z; sp.yaw = Math.atan2(-dz, dx); sp.pitch = Math.atan2(dy, flat); sp.len = len;
    sp.load.set(hr.x + dx * out, hr.y + dy * out, hr.z + dz * out);
    return sp;
  }
  /** Digger k's spade, in his hands as he was last put. */
  function spadeIn(party, k, arm) {
    const sp = spadeOf(party.body, party.at[k], arm, party.sp[k]);
    party.spades.put(k, sp.x, sp.y, sp.z, sp.yaw, sp.len, sp.pitch);
    return sp;
  }
  /** Digger k on his way to his post, the spade carried before him clear of the ground. w: where he is (as for walk). */
  function digWalk(party, k, w, size, t, o = {}) {
    walk(party.men, k, w, size, t, { ...o, arms: [SPADE.carry, SPADE.carry], at: party.at[k] });
    spadeIn(party, k, SPADE.carry); party.clods.hide(k);
  }
  /** Digger k at his post (postOf), where he came at `since` heading `came`: he turns to the heap and stands with the
      blade on the ground, and from `from` makes n strokes, each of which throws a spadeful onto it. until: when he
      goes back the way he came; just before it he lifts the spade again and turns round. */
  function digs(party, k, post, size, t, { since, came, from, n, until }) {
    const f = t < from || t >= from + n * SPADE.every ? 0 : ((t - from) / SPADE.every) % 1, at = party.at[k], clod = SPADE.clod * size;
    const settled = ss(t, since, since + 0.5), off = until === undefined ? 0 : ss(t, until - TURN, until);
    const arm = stroke(f, pose).arm + SPADE.carry * (1 - settled + off);
    stand(party.men, k, post, turnTo(turnTo(came, post.yaw, settled), came + Math.PI, off), size, { pitch: -pose.bow, arms: [arm, arm], at });
    const sp = spadeIn(party, k, arm), fly = (f - SPADE.out) / SPADE.fly;
    if (f > SPADE.dug && fly < 0) {                                           // the earth comes up on the blade,
      party.clods.put(k, sp.load.x, sp.load.y + 0.3 * clod, sp.load.z, k, clod * ss(f, SPADE.dug, SPADE.dug + 0.08)); party.clods.thin(k, 0);
    } else if (fly >= 0 && fly < 1) {                                         // and flies from where the blade was when it left it
      Object.assign(then, at).pitch = -stroke(SPADE.out, pose).bow;
      const a = spadeOf(party.body, then, pose.arm, was).load;
      party.clods.put(k, lerp(a.x, post.to.x, fly), lerp(a.y, post.to.y, fly) + SPADE.arc * size * 4 * fly * (1 - fly), lerp(a.z, post.to.z, fly), k, clod);
      party.clods.thin(k, ss(fly, 0.55, 1));
    } else party.clods.hide(k);
  }
  const keyOf = S.keyOf, last = S.stops.length;

  // ---- the opening view: where she lies, and where she is bound
  {
    const g = S.group(), ship = new V(), colchis = P(42.25, 42.30), at = new V();
    add({ key: 0, centre: colchis, radius: 0, group: g, focus: new V(), dim: 0.08, rest: 20,
      update({ t, local, p, fx }) {
        above(ship, S.shipAt, 12 * U);
        const east = ss(t, 5.2, 7.2);
        this.focus.copy(S.shipAt).lerp(colchis, east);
        fx.gold = Math.max(fx.gold || 0, p * (0.06 + 0.16 * east + 0.035 * Math.sin(t * 1.7)));      // a glimmer of what lies at the far end
        tell(this, t, local, [[0, ship, 'ne', 30], [5.6, above(at, colchis, 6 * U), 'nw', 30]]);
      } });
  }

  // ---- I. Iolcus: the usurper's errand, and the crew goes aboard
  {
    const g = S.group(), size = F;
    const D = P(22.74, 39.47), J1 = P(22.805, 39.44), W0 = P(22.50, 39.455), B = P(22.905, 39.385), Hd = P(22.70, 39.405), Wst = P(22.20, 39.40);
    const dais = crowd(g, K.dais()), king = crowd(g, S.fig('pelias'));
    const jason = crowd(g, geo.jason), heracles = crowd(g, geo.heracles), orpheus = crowd(g, S.fig('orpheus'));
    const heroes = crowd(g, geo.hero, 5, { tints: TINTS }), folk = crowd(g, geo.woman, 7, { tints: TINTS.slice(1) });
    const vision = crowd(g, K.fleece(), 1, { cast: false });
    const folkAt = [[22.86, 39.475], [22.90, 39.445], [22.975, 39.415], [22.66, 39.50], [22.60, 39.475], [22.83, 39.51], [22.955, 39.455]].map(q => P(...q));
    const path = new K.Path([Wst, Hd, B]), gap = 6.5 * U, pace = 11 * U, T0 = 10.8, BOARD = 1.5;
    const file = [[heracles, 0, 1.2], [orpheus, 0, 1], ...[0, 1, 2, 3, 4].map(k => [heroes, k, 1])];
    const tEnd = T0 + (path.length - (path.s[1] - (file.length - 1) * gap)) / pace + BOARD;
    const kingAt = new V(), jasonAt = new V(), fileAt = new V(), deck = new V(), w = {};
    add({ key: keyOf('Iolcus'), centre: P(22.74, 39.43), radius: 0.075, group: g, head: P(22.93, 39.72), rest: 60, focus: new V(),
      update({ t, local, p, fx, time }) {
        const s = size * p, sea = facing(D, S.shipAt), high = 6 * U * p * 0.44;
        S.aboard(-0.36, 0.10, 0, deck); gangway(g, -0.33, B, p);
        // the king on his high seat: he turns to Jason, then stretches out his arm towards the sea and the east
        const hears = ss(t, 3.6, 4.6) - ss(t, 5.6, 6.4), points = ss(t, 5.8, 6.6) - ss(t, 9.4, 10.2);
        dais.put(0, D.x, D.y, D.z, sea, 6 * U * p);
        king.arms(0, -0.95 * (1 - points), 0);
        king.put(0, D.x, D.y + high, D.z, turnTo(sea, facing(D, J1), hears), s * 1.08);
        above(kingAt, D, high + s * 1.0);
        // the townsfolk bow to him; when the crew goes down to the ship they turn to watch, and wave it off
        folkAt.forEach((q, i) => {
          const turn = ss(t, T0 + 0.2 * i, T0 + 1.0 + 0.2 * i), hail = ss(t, T0 + 1.4 + 0.35 * i, T0 + 2.3 + 0.35 * i);
          stand(folk, i, q, turnTo(facing(q, D), facing(q, S.shipAt), turn), s * 0.92, { pitch: -0.42 * bump(t, 0.9 + 0.1 * i, 2.9 + 0.1 * i), arms: [hail * (HAIL + wave(time, i)), 0] });
        });
        // Jason before him; then the Fleece he is sent for, shown in the air
        along([[3.2, W0], [5.0, J1], [10.0, J1], [11.2, B]], t, w);
        const f = seg(t, 11.2, 12.7);
        if (f > 0) leap(jason, 0, B, deck, f, s * (f < 1 ? 1 : 0), { to: SMALL });
        else walk(jason, 0, w, s, t, { yaw: t > 5 && t < 10 ? facing(J1, D) : undefined, turn: ss(t, 5, 5.6) });
        above(jasonAt, w, s * 0.9);
        vision.put(0, lerp(D.x, B.x, 0.55), D.y + 13 * U, lerp(D.z, B.z, 0.55), sea + Math.PI / 2, 8 * U * p * ss(t, 6.3, 7.2) * (1 - ss(t, 9.1, 9.9)));
        // the crew files down to the shore and goes aboard over the stern
        file.forEach(([c, i, big], m) => {
          const d = path.s[1] - m * gap + pace * Math.max(0, t - T0);
          if (d < path.length) { path.at(d, w); w.go = t > T0; w.v = pace; walk(c, i, w, s * big, t + m); if (m === 0 || d > path.s[1]) above(fileAt, w, s); }
          else { const h = (d - path.length) / (pace * BOARD); leap(c, i, B, deck, Math.min(h, 1), h < 1 ? s * big : 0, { to: SMALL }); }
        });
        if (t > tEnd) above(fileAt, S.shipAt, 9 * U);
        fx.furl = Math.max(fx.furl, p * (1 - ss(t, tEnd, tEnd + 2.4)));          // the sail is shaken out when the last is aboard
        this.focus.copy(D).lerp(B, 0.35 + 0.4 * ss(t, 9.5, 12));
        tell(this, t, local, [[0, kingAt, 'ne'], [3.4, jasonAt, 'e'], [10.2, fileAt, 'sw']]);
      } });
  }

  // ---- II. Lemnos: the round dance, and Heracles' reminder
  {
    const g = S.group(), size = F * 0.92;
    const FC = P(25.165, 39.905), R = 6.3 * U, TURN = 0.5, SP = P(25.075, 39.90), QE = P(25.335, 39.92), HP = P(25.09, 39.955);
    const women = crowd(g, geo.woman, 6, { tints: TINTS }), men = crowd(g, S.fig('dancer'), 3, { tints: TINTS.slice(3) });
    const queen = crowd(g, S.fig('hypsipyle')), heracles = crowd(g, geo.heracles);
    const logs = crowd(g, K.logs()), flame = crowd(g, K.flame(), 1, { cast: false }), puffs = crowd(g, geo.smoke, 8, { cast: false });
    const eastAt = [P(25.32, 39.865), P(25.345, 39.965), P(25.335, 39.815)], shoreAt = [P(25.085, 39.925), P(25.10, 39.87), P(25.08, 39.965)];
    const ringAt = new V(), queenAt = new V(), herAt = new V(), deck = new V(), q = { x: 0, y: 0, z: 0 };
    // a place in the ring round the fire, which turns slowly: they walk it, one behind another, arms raised
    const slot = (k, t) => { const an = TURN * t + k * TAU / 6; q.x = FC.x + R * Math.cos(an); q.z = FC.z + R * Math.sin(an); q.yaw = Math.atan2(-Math.cos(an), -Math.sin(an)); return q; };
    const UP = 1.9, step = (t, size) => R * TURN * t / Math.max(0.8 * size, 1e-9) * TAU;
    add({ key: keyOf('Lemnos'), centre: FC, radius: 0.045, group: g, head: P(25.22, 40.13), rest: 60, focus: FC,
      update({ t, local, p, fx, time }) {
        const s = size * p;
        S.aboard(0.30, 0.10, 0, deck); gangway(g, 0.26, SP, p);
        const blaze = 1 - 0.45 * ss(t, 16, 18);
        logs.put(0, FC.x, FC.y, FC.z, 0.4, 3.2 * U * p);
        fire(flame, 0, FC.x, FC.y + 0.3 * U, FC.z, 6.5 * U * p * blaze, time);
        smoke(puffs, 0, 8, FC.x, FC.y + 6 * U, FC.z, time, { on: p * blaze, rise: 17 * U, size: 2.9 * U });
        // three women walk the ring from the first; when the men have gone they come down to the shore and wave
        for (let k = 0; k < 3; k++) {
          slot(k * 2, t);
          const go = ss(t, 17.4 + 0.3 * k, 19.8 + 0.3 * k), to = shoreAt[k], x = lerp(q.x, to.x, go), z = lerp(q.z, to.z, go), far = Math.hypot(to.x - q.x, to.z - q.z);
          const up = UP * (1 - ss(go, 0, 0.2)), hail = ss(t, 20.2 + 0.3 * k, 21.0 + 0.3 * k);
          women.gait(k, go > 0 ? go * far / Math.max(0.8 * s, 1e-9) * TAU + k : step(t, s) + k, go < 1 ? 0.36 : 0);
          women.arms(k, up + hail * (HAIL + wave(time, k)), up);
          women.put(k, x, gy(x, z), z, turnTo(turnTo(q.yaw, facing(q, to), ss(go, 0, 0.15)), facing(to, S.shipAt), ss(go, 0.85, 1)), s);
        }
        // three more watch from the higher ground: they greet the ship as she comes in, then turn to the fire
        eastAt.forEach((e, k) => {
          const greet = 1 - ss(t, 2.4 + 0.3 * k, 3.4 + 0.3 * k);
          stand(women, 3 + k, e, turnTo(facing(e, FC), facing(e, S.shipAt), greet), s * 0.94, { arms: [greet * (HAIL + wave(time, k + 3)), 0] });
        });
        const welcome = ss(t, 3.6, 4.6) - ss(t, 8.6, 9.6);                 // the queen opens her arms to them
        stand(queen, 0, QE, facing(QE, FC), s * 1.06, { arms: [-1.3 * (1 - welcome), -1.3 * (1 - welcome)] });
        above(queenAt, QE, s * 1.05);
        // the crew come ashore and into the ring; they leave it one by one when Heracles has spoken
        for (let j = 0; j < 3; j++) {
          const t0 = 1.0 + 0.6 * j, tl = 11.8 + 1.3 * j, f0 = seg(t, t0, t0 + 1.4), f1 = seg(t, tl + 1.7, tl + 3.1);
          if (f0 < 1) { leap(men, j, deck, SP, f0, f0 > 0 ? s : 0, { from: SMALL }); continue; }
          if (f1 > 0) { leap(men, j, SP, deck, f1, f1 < 1 ? s : 0, { to: SMALL }); continue; }
          slot(j * 2 + 1, t);
          const k = ss(t, t0 + 1.4, t0 + 3.4) * (1 - ss(t, tl, tl + 1.7)), x = lerp(SP.x, q.x, k), z = lerp(SP.z, q.z, k), far = Math.hypot(q.x - SP.x, q.z - SP.z);
          men.gait(j, (k < 1 ? k * far / Math.max(0.8 * s, 1e-9) * TAU : step(t, s)) + j, 0.36);
          men.arms(j, UP * ss(k, 0.8, 1), UP * ss(k, 0.8, 1));
          men.put(j, x, gy(x, z), z, turnTo(t > tl ? facing(q, SP) : facing(SP, q), q.yaw, ss(k, 0.75, 1)), s);
        }
        // Heracles comes ashore, points them back to the ship, and goes aboard after them
        const h0 = seg(t, 9.6, 11.0), h1 = seg(t, 16.4, 17.8), scold = ss(t, 11.0, 11.7) - ss(t, 15.6, 16.3), toShip = ss(t, 12.2, 13.2);
        if (h0 < 1) leap(heracles, 0, deck, HP, h0, h0 > 0 ? s * 1.2 : 0, { from: SMALL });
        else if (h1 > 0) leap(heracles, 0, HP, deck, h1, h1 < 1 ? s * 1.2 : 0, { to: SMALL });
        else stand(heracles, 0, HP, turnTo(facing(HP, FC), facing(HP, S.shipAt), toShip), s * 1.2, { arms: [0, 1.45 * scold] });
        above(herAt, HP, s * 1.2); above(ringAt, FC, s * 1.1);
        tell(this, t, local, [[0, ringAt, 'se'], [3.6, queenAt, 'e'], [9.6, herAt, 'nw']]);
      } });
  }

  // ---- III. Cyzicus: the feast, the storm that drives her back, the fight in the dark, and the king's barrow
  {
    const g = S.group(), size = F * 0.95, KING = 1.06;                        // the king stands a little taller than other men
    const dolAt = [[27.735, 40.505], [27.725, 40.462], [27.675, 40.50], [27.665, 40.458]].map(q => P(...q)), argAt = [[27.865, 40.505], [27.875, 40.462], [27.925, 40.50], [27.935, 40.46]].map(q => P(...q));
    const kingHome = P(27.705, 40.482), jasonHome = P(27.848, 40.484), FC = P(27.79, 40.487), sky = P(27.80, 40.99);
    // The islet is small. Places on it are given in km east and south of O. She is berthed off its north-east point,
    // as near as she can lie with every oar over water (BERTH), and her plank comes down on that point (LANDING).
    const O = P(27.80, 40.466), km = (e, s) => near(O, e, s), BERTH = km(16, -15), LANDING = km(17.6, -2.1), PLANK = 0.12, DEG = Math.PI / 180;
    const ARM = 1.75 * U, E = 0, Wd = Math.PI, EVERY = 1.5;                   // a sword's length; facing east, facing west; how long one exchange of blows takes
    const west = q => new V(q.x - ARM, 0, q.z), east = q => new V(q.x + ARM, 0, q.z);
    // The king is buried where he falls, on the even ground under the south side of the ridge. The bed of his barrow,
    // head to the west, fixes where the two leaders meet, so that he goes down along its middle.
    const bed = bedOf(km(5.5, 2.5), E), kingFight = bed.at(lies(size * KING), 0), duel = east(kingFight), jasonFight = east(duel);
    const kingLie = lyingAt(near(kingFight, -FALL.back * size * KING / U, 0), E, size * KING);
    // where the others meet in the dark, along the ridge behind their leaders: the king's men to the west of each place, the crew to the east
    const meet = [[-2.4, -1.2], [1.6, -3.6], [5.6, -1.2], [9.6, -3.6]].map(q => km(...q));
    const dolFight = meet.map(west), argFight = meet.map(east);
    // Round the barrow afterwards. Places are given in degrees round its rim: 0 at its foot (east), 90 before it (south),
    // 180 at its head, 270 behind it. The mourners stand behind it and at its two ends, clear of the two who dig, and
    // nobody stands before it.
    const ROUND = 1.2 * U, round = deg => bed.round(deg * DEG, ROUND);
    const dolMourn = [170, 247, 297, 325].map(round), argMourn = [222, 272].map(round), jasonMourn = round(15);
    // Two of the crew go back aboard for spades (the last two of them, who fought nearest the plank), and heap the
    // barrow from its head and its foot. The one for the head goes round by the north shore, behind the mourners.
    const posts = [200, 0].map(deg => postOf(bed, deg * DEG, size)), shore = [km(11, -3.9), km(7.5, -4.9)];
    const ways = [wayFrom([...shore, km(-1, -5.1), km(-4.6, -3.6), posts[0]]), wayFrom([posts[1]])];
    // When the barrow is heaped the crew go back to the ship: the two who stood behind it by the north shore as well,
    // Jason straight from its foot, the two with spades as they came. homeward: the ways of all five.
    const wayArg = [wayFrom([...shore, km(-1, -5.1), argMourn[0]]), wayFrom([...shore, argMourn[1]])], wayJason = wayFrom([jasonMourn]);
    const homeward = [...ways, ...wayArg, wayJason], MOURN = 1.8, HOME = 0.75;                 // how long all stand at the finished barrow; how long after one another the crew reach the plank
    // When things happen, in seconds on the scene's clock: the crew land for the feast; they go back aboard; she puts
    // out; the storm turns her; she is back in her berth; they land again in the dark; the king's men run at them;
    // the lines meet; the king is struck; the fight stops at first light.
    const T_LAND = 0.6, T_PART = 5.2, T_SAIL = 7.8, T_TURN = 10.6, T_BACK = 13.2, T_SHORE = T_BACK + 1.3, T_RUSH = T_SHORE + 1.5, T_MEET = T_RUSH + 1.0, T_FALL = T_MEET + 2.5, T_OVER = T_MEET + 3.7;
    const CROSS = 1.4, NEXT = 0.3, OUT = 55;          // how long a man takes between the benches and his place ashore; how long after the man before him he sets out; how far she gets before the storm turns her, in km of her road
    const FETCH = [T_OVER + 0.3, T_OVER + 0.1], ABOARD = 1.5, T_OUT = [T_OVER + 2.0, T_OVER + 2.4];   // when each of the two leaves for the ship, how long the way takes, and when each comes down again with a spade
    const dol = crowd(g, S.fig('dolion'), 4, { tints: TINTS.slice(2) }), arg = crowd(g, S.fig('argonaut_sword'), 4, { tints: TINTS });
    const king = crowd(g, S.fig('cyzicus')), jason = crowd(g, S.fig('jason_sword'));
    const logs = crowd(g, K.logs()), flame = crowd(g, K.flame(), 1, { cast: false }), heap = barrows(g), party = digParty(g, posts.length, TINTS.slice(argMourn.length));
    const clouds = crowd(g, K.puff([0.36, 0.37, 0.42], 7), 7), rain = crowd(g, K.streak([0.84, 0.88, 0.95], 0.35), 80, { cast: false }), bolt = crowd(g, K.bolt(), 1, { cast: false });
    const strikes = [T_TURN - 0.6, T_TURN + 0.7, T_TURN + 1.9, T_MEET - 0.5, T_MEET + 1.4];
    const kingAt = new V(), shipAt = new V(), fightAt = new V(), graveAt = new V(), deck = new V(), berth = new V(), grave = bed.at(0, 0), w = {};
    /** One of the crew between the ship and the shore: he lands for the feast at q, goes back aboard, and lands again in
        the dark at q2. nth: his turn down the plank; nthOff: his turn back up it. False while he is on his feet ashore. */
    const crosses = (c, i, q, q2, nth, nthOff, t, s) => {
      const land = seg(t, T_LAND + NEXT * nth, T_LAND + NEXT * nth + CROSS), off = seg(t, T_PART + NEXT * nthOff, T_PART + NEXT * nthOff + CROSS), on = seg(t, T_SHORE + NEXT * nth, T_SHORE + NEXT * nth + CROSS);
      if (land >= 1 && (off <= 0 || on >= 1)) return false;
      if (land < 1) leap(c, i, deck, q, land, land > 0 ? s : 0, { from: SMALL, arms: [LOW, 0] });
      else if (off < 1) leap(c, i, q, deck, off, s, { to: SMALL, arms: [LOW, 0] });
      else leap(c, i, deck, q2, on, on > 0 ? s : 0, { from: SMALL, arms: [LOW, 0] });
      return true;
    };
    add({ key: keyOf('Cyzicus'), centre: FC, radius: 0.055, group: g, berth: { to: BERTH, gap: 1 }, head: P(27.82, 40.88), rest: 60, focus: new V(),
      update({ t, local, p, fx, time }) {
        const s = size * p, away = ss(t, T_SAIL, T_TURN) - ss(t, T_TURN, T_BACK), dark = ss(t, T_SAIL + 0.6, T_TURN - 0.2) - ss(t, T_OVER - 0.1, T_OVER + 2.6);
        const storm = ss(t, T_TURN - 1.4, T_TURN - 0.2) - ss(t, T_OVER - 0.2, T_OVER + 1.2);
        const guard = ss(t, T_MEET - 0.6, T_MEET + 0.1) * (1 - ss(t, T_OVER - 0.6, T_OVER - 0.1));
        // the king's men look after her as she goes, until the night hides her, and towards her again when she comes in out of the dark
        const watch = ss(t, T_PART + 0.8, T_PART + 1.6) - ss(t, T_TURN - 0.6, T_TURN) + ss(t, T_BACK + 0.2, T_BACK + 0.9);
        const sword = lerp(LOW, 0, ss(t, T_MEET - 0.7, T_MEET) * (1 - ss(t, T_OVER - 0.6, T_OVER - 0.1)));    // the sword arm: raised on the way to the fight, let down when it is over
        S.aboard(PLANK, 0.10, 0, deck); gangway(g, PLANK, LANDING, p); S.lies(g.userData.km, berth);
        homeward.forEach(way => way.measure());
        // the barrow hangs on the moment each man with a spade reaches his place: he starts to dig as soon as he is there
        const since = ways.map((way, k) => T_OUT[k] + (way.length - way.s[0]) / DIG), from = since.map(v => v + 0.6);
        const up = from.reduce((sum, f) => sum + heaped(t, f, STROKES), 0) / from.length;
        // and the crew's going back aboard hangs on the barrow: they stand at it a while when the last earth is on it
        const tHome = Math.max(...from) + STROKES * SPADE.every + MOURN;
        inTurn(homeward, DIG, tHome, HOME);
        this.rest = tHome - TURN - 0.2;                                       // the picture for those who ask for less motion: all of them at the barrow
        // she puts out along her road, the night and the storm come down on her, and she is driven back stern first, her sail taken in
        fx.out = OUT * away * p * (1 - ss(Math.abs(local), 0.1, 0.2));        // (only while the story is at this stop: if the reader scrolls away she is back in her berth before the scroll moves her)
        fx.furl = Math.max(fx.furl, (ss(t, T_TURN - 1.6, T_TURN - 0.4) - ss(t, T_OVER + 0.6, T_OVER + 2.6)) * p);
        fx.night = Math.max(fx.night, 0.6 * dark * p); fx.rough = Math.max(fx.rough, storm * (1 - 0.6 * ss(t, T_BACK - 0.6, T_BACK + 0.4)) * p);
        let flash = 0, lit = -1;
        strikes.forEach((at, k) => { if (t >= at) { flash = Math.max(flash, Math.exp(-(t - at) * 7)); if (t - at < 0.22) lit = k; } });
        fx.flash = Math.max(fx.flash, flash * p);
        if (lit < 0) bolt.hide(0); else bolt.put(0, sky.x + (lit % 3 - 1) * 30 * U, 0, sky.z + (lit % 2) * 12 * U - 30 * U, lit * 1.7, 34 * U * p);
        // the storm clouds come up out of the north-east and are blown away again in the morning, thinning as they go: there are none in a clear sky
        for (let k = 0; k < 7; k++) {
          const back = (1 - ss(t, T_SAIL + 0.15 * k, T_TURN - 0.2)) * 130 * U + ss(t, T_OVER, T_OVER + 2.9) * 150 * U;
          const clear = 1 - ss(t, T_SAIL + 0.15 * k, T_SAIL + 0.15 * k + 1.2) + ss(t, T_OVER + 1.5, T_OVER + 2.9);
          if (clear >= 1) { clouds.hide(k); continue; }
          clouds.put(k, sky.x + (k - 3) * 15 * U + back * 0.8, 31 * U + 3 * U * Math.sin(k * 2.2), sky.z - 26 * U + (k % 3) * 11 * U - back * 0.5, k * 0.9, (13 + 4 * rnd(k, 3)) * U * p, 0, 0, 0.55);
          clouds.thin(k, clear);
        }
        for (let k = 0; k < 80; k++) {
          const f = (time * 1.7 + rnd(k, 1)) % 1;
          rain.put(k, FC.x + (rnd(k, 2) - 0.5) * 100 * U + 3 * U * f, 30 * U * (1 - f), FC.z - 8 * U + (rnd(k, 3) - 0.5) * 66 * U, 0, 4.2 * U * storm * p, -1.35);
        }
        // the feast on the shore: they stand round the fire, swords down; it burns low when the guests have gone, and the rain puts it out
        logs.put(0, FC.x, gy(FC.x, FC.z), FC.z, 0.2, 2.8 * U * p * (1 - ss(t, T_OVER + 0.4, T_OVER + 2.4)));
        fire(flame, 0, FC.x, gy(FC.x, FC.z) + 0.3 * U, FC.z, 5.5 * U * p * (1 - 0.75 * ss(t, T_PART + 1.4, T_SAIL + 0.8)) * (1 - ss(t, T_TURN - 1.2, T_TURN - 0.6)), time);
        // the king's men: at the feast; they run at the landing in the dark and fight; in the morning they stand at their king's barrow
        dolAt.forEach((q, k) => {
          const mine = beat(t - T_MEET, EVERY, 0.5 + 0.37 * k), tGo = T_OVER + 0.4 + 0.3 * k, there = ss(t, tGo + 1.6, tGo + 2.2);
          if (t >= T_MEET && t < T_OVER) { fight(dol, k, dolFight[k], E, s, mine, (mine + 0.5) % 1, guard); return; }
          along([[T_RUSH + 0.1 * k, q], [T_MEET, dolFight[k]], [tGo, dolFight[k]], [tGo + 1.6, dolMourn[k]]], t, w);
          walk(dol, k, w, s, t + k, { arms: [sword, 0], pitch: -0.26 * there,
            yaw: t < T_RUSH ? turnTo(facing(q, FC), facing(q, S.shipAt), watch) : there > 0 ? facing(dolMourn[k], grave) : undefined, turn: t < T_RUSH ? 1 : there });
        });
        // the crew: down the plank to the feast, the furthest places first; aboard again, the nearest first; ashore again
        // in the dark, and in the fight; then two of them fetch spades, the others mourn, and all go back to the ship
        argAt.forEach((q, k) => {
          if (crosses(arg, k, q, q, k + 1, argAt.length - 1 - k, t, s)) return;
          const mine = beat(t - T_MEET, EVERY, 0.37 * k), j = k - argMourn.length;      // j: which of the two who fetch spades he is, if he is one
          if (t >= T_MEET && t < T_OVER) { fight(arg, k, argFight[k], Wd, s, mine, (mine + 0.5) % 1, guard); return; }
          const fetch = j < 0 ? 0 : seg(t, FETCH[j], FETCH[j] + ABOARD);
          if (fetch > 0) { leap(arg, k, argFight[k], deck, fetch, fetch < 1 ? s : 0, { to: SMALL, arms: [LOW, 0] }); return; }
          const leave = j < 0 ? wayArg[k].leave : Infinity;
          if (t >= leave) { homeBy(wayArg[k], t, DIG, s, w); walk(arg, k, w, w.size, t + k, { y: w.y, tall: w.tall, arms: [LOW, 0], yaw: facing(argMourn[k], grave), turn: 1 - ss(t, leave, leave + TURN) }); return; }
          const tGo = T_OVER + 0.2 + 0.25 * k, there = j < 0 ? ss(t, tGo + 1.6, tGo + 2.2) : 0, marks = [[T_RUSH + 0.1 * k, q], [T_MEET, argFight[k]]];
          if (j < 0) marks.push([tGo, argFight[k]], [tGo + 1.6, argMourn[k]]);
          along(marks, t, w);
          walk(arg, k, w, s, t + k, { arms: [sword, 0], pitch: -0.26 * there * (1 - ss(t, leave - TURN, leave)), yaw: t < T_RUSH ? facing(q, FC) : there > 0 ? facing(argMourn[k], grave) : undefined, turn: t < T_RUSH ? 1 : there });
        });
        // Jason, and the king: guest and host by day, and in the dark each the other's enemy. Jason is the first down the
        // plank and the last up it; the second time he comes down it straight to the place where the king meets him.
        const jBeat = beat(t - T_FALL, EVERY, 0.6), jLeave = wayJason.leave;                                      // his stroke lands as the king goes down
        if (crosses(jason, 0, jasonHome, jasonFight, 0, argAt.length, t, s)) { /* on the plank, or aboard */ }
        else if (t >= T_MEET && t < T_OVER) fight(jason, 0, jasonFight, Wd, s, jBeat, (jBeat + 0.5) % 1, guard * (1 - ss(t, T_FALL + 0.1, T_FALL + 0.6)));
        else if (t >= jLeave) { homeBy(wayJason, t, DIG, s, w); walk(jason, 0, w, w.size, t, { y: w.y, tall: w.tall, arms: [LOW, 0], yaw: facing(jasonMourn, grave), turn: 1 - ss(t, jLeave, jLeave + TURN) }); }
        else {
          const feast = t < T_SAIL, tGo = T_OVER + 0.3, there = ss(t, tGo + 1.4, tGo + 2.0);
          along(feast ? [[0, jasonHome], [1, jasonHome]] : [[tGo, jasonFight], [tGo + 1.4, jasonMourn]], t, w);
          walk(jason, 0, w, s, t, { arms: [sword, 0], pitch: -0.3 * there * (1 - ss(t, jLeave - TURN, jLeave)), turn: feast || t < tGo ? 1 : there,
            yaw: feast ? facing(jasonHome, FC) : t < tGo ? turnTo(facing(G.foot, jasonFight), Wd, ss(t, T_SHORE + CROSS, T_SHORE + CROSS + 0.5)) : there > 0 ? facing(jasonMourn, grave) : undefined });
        }
        // the king greets his guests as they come up from the ship; he falls along the bed of his barrow, and lies there until the earth has covered him
        const kingDown = seg(t, T_FALL, T_FALL + 0.7), T_KING = T_RUSH - 0.5;                                    // (he has the furthest to run)
        if (kingDown > 0) fallen(king, 0, kingFight, E, up < BARROW.covers ? s * KING : 0, kingDown, { arm: LOW, lie: kingLie });
        else if (t >= T_MEET) fight(king, 0, kingFight, E, s * KING, (jBeat + 0.5) % 1, jBeat, guard);
        else {
          along([[T_KING, kingHome], [T_MEET, kingFight]], t, w);
          walk(king, 0, w, s * KING, t, { arms: [lerp(LOW, 0, ss(t, T_MEET - 0.7, T_MEET)), 1.2 * (ss(t, T_LAND + 0.4, T_LAND + 1.2) - ss(t, T_LAND + CROSS + 1.2, T_LAND + CROSS + 2.0))],
            yaw: t < T_KING ? turnTo(facing(kingHome, FC), facing(kingHome, S.shipAt), watch) : undefined, turn: 1 });
        }
        // the two with spades come down the plank again, each goes to his end of the barrow, and the earth rises over the king; then they carry the spades back aboard
        posts.forEach((post, k) => {
          const way = ways[k];
          if (t >= way.leave) { homeBy(way, t, DIG, s, w); digWalk(party, k, w, w.size, t, { y: w.y, tall: w.tall }); return; }
          gone(way, t, T_OUT[k], DIG, way.s[0], way.length, w);
          if (t < since[k]) digWalk(party, k, w, t >= T_OUT[k] ? seen(way, w, s) : 0, t, { y: w.y, tall: w.tall });
          else digs(party, k, post, s, t, { since: since[k], came: w.yaw, from: from[k], n: STROKES, until: way.leave });
        });
        raise(heap, 0, bed, p, up);
        above(kingAt, kingHome, s * 1.1); above(shipAt, berth, 14 * U); above(fightAt, duel, s); above(graveAt, bed.round(125 * DEG, 0, graveAt), 0.5 * U);
        this.focus.copy(FC).lerp(S.shipAt, 0.6 * (ss(t, T_PART + 1.2, T_SAIL) - ss(t, T_BACK, T_SHORE + 0.8))).lerp(grave, ss(t, T_RUSH, T_MEET));      // from the fire to the ship in the storm, then to where the king meets Jason and is buried
        tell(this, t, local, [[0, kingAt, 'sw'], [T_SAIL - 0.3, shipAt, 'ne'], [T_SHORE, fightAt, 's', 60], [T_OVER, graveAt, 'sw']]);
      } });
  }

  // ---- IV. Cius: Hylas at the spring, and Heracles left behind
  {
    const g = S.group(), size = F;
    const shore = P(29.135, 40.435), mid = P(29.27, 40.44), edge = P(29.365, 40.452), pool = P(29.415, 40.456);
    const hylas = crowd(g, S.fig('hylas')), nymph = crowd(g, S.fig('nymph'));
    const heracles = crowd(g, geo.heracles), jar = crowd(g, K.jar()), oaks = crowd(g, S.fig('oak'), 5), drops = crowd(g, geo.spray, 10, { cast: false });
    const water = S.decal({ colour: [0.60, 0.74, 0.90], power: 0.95, inner: 0.35, ripple: 1 });
    water.position.set(pool.x, pool.y + 0.25 * U, pool.z); water.scale.setScalar(19 * U); g.add(water);
    const oakAt = [[29.50, 40.495], [29.53, 40.425], [29.33, 40.505], [29.60, 40.462], [29.44, 40.40]].map(q => P(...q));
    const search = new K.Path([edge, P(29.47, 40.47), P(29.56, 40.445), P(29.50, 40.405), P(29.39, 40.41), P(29.31, 40.475), edge]);
    const bow = new V(), hylasAt = new V(), poolAt = new V(), herAt = new V(), shipAt = new V(), w = {};
    add({ key: keyOf('Cius'), centre: P(29.36, 40.45), radius: 0.05, group: g, head: P(29.02, 40.74), rest: 60, focus: new V(),
      update({ t, local, p, fx, time }) {
        const s = size * p;
        S.aboard(0.40, 0.10, 0, bow); gangway(g, 0.30, shore, p);
        oakAt.forEach((q, k) => stand(oaks, k, q, k * 1.3, (9 + 2 * rnd(k, 2)) * U * p));
        water.material.uniforms.uRipple.value = 0.25 + 1.0 * bump(t, 5.4, 9);
        water.material.uniforms.uPower.value = 0.95 * p;
        // the boy with his jar; the nymph in the pool; down he goes
        const f0 = seg(t, 0.3, 1.7), pull = ss(t, 5.8, 7.0);
        if (f0 < 1) leap(hylas, 0, bow, shore, f0, f0 > 0 ? s * 0.86 : 0, { from: SMALL });
        else {
          along([[1.7, shore], [2.8, mid], [4.0, edge], [5.8, edge], [6.6, pool]], t, w);
          walk(hylas, 0, w, s * 0.86 * (1 - ss(t, 6.9, 7.3)), t, { pitch: -0.5 * ss(t, 4.0, 4.6) * (1 - pull), lift: -1.1 * pull });
        }
        above(hylasAt, f0 < 1 ? shore : w, s * 0.8);
        stand(nymph, 0, pool, facing(pool, edge), s * 0.95 * ss(t, 4.5, 4.8), { lift: lerp(-1.05, -0.42, ss(t, 4.6, 5.6)) - 0.75 * ss(t, 6.2, 7.3), arms: [1.5 * ss(t, 5.0, 5.8), 1.5 * ss(t, 5.0, 5.8)] });   // she rises, and reaches for him
        jar.put(0, edge.x - 1.5 * U, edge.y + 0.9 * U, edge.z + 2 * U, 0.6, 3.2 * U * p * ss(t, 6.4, 6.8), 0, 1.35);
        for (let k = 0; k < 10; k++) {
          const f = seg(t, 6.5 + 0.03 * k, 7.5 + 0.03 * k), an = k * 0.63;
          drops.put(k, pool.x + Math.cos(an) * 7 * U * f, pool.y + (9 + 5 * rnd(k, 1)) * U * 4 * f * (1 - f), pool.z + Math.sin(an) * 7 * U * f, an, 1.5 * U * p * (f > 0 && f < 1 ? 1 - f : 0));
        }
        above(poolAt, pool, 5 * U);
        // Heracles comes after him, and will not give up the search
        const h0 = seg(t, 8.5, 9.9);
        if (h0 < 1) leap(heracles, 0, bow, shore, h0, h0 > 0 ? s * 1.2 : 0, { from: SMALL });
        else if (t < 11.6) { along([[9.9, shore], [10.7, mid], [11.6, edge]], t, w); walk(heracles, 0, w, s * 1.2, t); }
        else {
          // he strides on, stops, looks slowly to one side and back, and strides on again
          const c = (t - 11.6) % 4.2, laps = Math.floor((t - 11.6) / 4.2), look = c > 2.8 ? Math.sin(Math.PI * (c - 2.8) / 1.4) : 0;
          search.at((laps * 2.8 + Math.min(c, 2.8)) * 11 * U % search.length, w);
          w.go = c < 2.8; w.v = 11 * U; w.near = Math.min(c, 2.8 - c) * 11 * U;
          walk(heracles, 0, w, s * 1.2, t, { yaw: w.yaw + 0.9 * look * (laps % 2 ? 1 : -1) });
        }
        above(herAt, h0 < 1 ? shore : w, s * 1.2); above(shipAt, S.shipAt, 13 * U);
        this.focus.copy(pool).lerp(S.shipAt, 0.55 * ss(t, 15, 17));
        tell(this, t, local, [[0, hylasAt, 'n'], [4.7, poolAt, 'ne'], [8.6, herAt, 'se'], [15.2, shipAt, 'n']]);
      } });
  }

  // ---- V. The Clashing Rocks: this one is played by the ship herself, as the scroll rows her through
  {
    const g = S.group(), RS = 20 * U, SUNK = 1.2 * U, road = S.road, stop = S.stops[keyOf('Clashing Rocks') - 1];
    const OPEN = 25 * U, SHUT = 11.5 * U, REST = 21.5 * U;                     // how far each rock's middle is from the gate: open, clashed together, and where they stay
    const bodies = [S.fig('rock_a'), S.fig('rock_b')], rocks = bodies.map(body => crowd(g, body));
    // The rocks stand in the mouth of the strait, each with its foot on its own shore, so that there is no way out to
    // the sea but between them. Their places are found from the ground:
    //   the mouth is where her road passes the stop's own place (in the map's data);
    //   the gate, where the two meet, is the first point of her road beyond the mouth that is a rock's hold off the land;
    //   each rock runs out from the gate along its own shore, towards the point OPEN from the gate that is as far off the land.
    // HOLD: how far off the land a rock's middle is held, of the least reach of its waterline; the rest of its foot lies over the shore.
    const HOLD = 0.7, SOUND = { step: 0.5 * U, far: 60 * U, rays: 24 };
    /** The least distance from a rock's middle to its waterline, as it stands on this map. */
    const reachOf = body => {
      const pos = body.attributes.position, far = new Float32Array(36);
      for (let i = 0; i < pos.count; i++) {
        if (pos.getY(i) * RS < SUNK) continue;                                // (under water)
        const x = pos.getX(i), z = pos.getZ(i), k = Math.floor((Math.atan2(z, x) / TAU + 0.5) * far.length) % far.length;
        far[k] = Math.max(far[k], Math.hypot(x, z) * RS);
      }
      return Math.min(...far);
    };
    /** How far a point of the sea is from the nearest land. */
    const offLand = (x, z) => {
      for (let r = 0; r <= SOUND.far; r += SOUND.step) for (let k = 0; k < SOUND.rays; k++) { const a = k / SOUND.rays * TAU; if (gy(x + r * Math.cos(a), z + r * Math.sin(a)) >= LAND) return r; }
      return SOUND.far;
    };
    const hold = HOLD * Math.min(...bodies.map(reachOf)), place = P(...stop.place);
    let kmR = 0, best = 1e9;
    for (let i = 0; i < road.km.length; i++) { const d = Math.hypot(road.x[i] - place.x, -road.y[i] - place.z); if (d < best) { best = d; kmR = road.km[i]; } }
    const mid = S.onRoad(kmR, new V());
    while (offLand(mid.x, mid.z) < hold) {
      if (kmR >= stop.km) throw new Error('The Clashing Rocks: her road never comes clear of the land between the mouth of the strait and the stop');
      S.onRoad(kmR += SOUND.step / U, mid);
    }
    const a0 = S.onRoad(kmR - 6, new V()), b0 = S.onRoad(kmR + 6, new V());
    const dir = new V(b0.x - a0.x, 0, b0.z - a0.z).normalize(), nor = new V(-dir.z, 0, dir.x), yaw = Math.atan2(-dir.z, dir.x);
    /** The way one rock runs out from the gate, on the left of her road (side -1) or the right (1): found by turning
        from dead ahead, which is open sea, towards dead astern, which is the strait, until the point OPEN off is held by the land. */
    const runOf = side => {
      const at = turn => { const c = Math.cos(turn), sn = Math.sin(turn) * side; return new V(dir.x * c + nor.x * sn, 0, dir.z * c + nor.z * sn); };
      let lo = 0, hi = Math.PI;
      for (let i = 0; i < 24; i++) { const turn = (lo + hi) / 2, v = at(turn); if (offLand(mid.x + v.x * OPEN, mid.z + v.z * OPEN) > hold) lo = turn; else hi = turn; }
      return at(lo);
    };
    const runs = [runOf(-1), runOf(1)];
    const dEnd = stop.km - kmR;
    const dove = crowd(g, K.bird({ colour: C.white, wing: [0.86, 0.85, 0.82], beak: [0.9, 0.6, 0.3] }), 1, { wings: true }), feather = crowd(g, K.sliver(C.white), 1, { cast: false });
    const spray = crowd(g, geo.spray, 16, { cast: false }), chips = crowd(g, K.sliver(C.wood), 3, { cast: false });
    const foam = S.decal({ colour: [1.4, 1.4, 1.4], power: 0.5, inner: 0.1, ripple: 0.35 });
    foam.position.set(mid.x, 0.3 * U, mid.z); foam.scale.setScalar(52 * U); g.add(foam);
    const rockAt = new V(), doveAt = new V(), shipAt = new V(), q = new V(), bow = new V();
    const state = { d: null, burst: -99, stern: -99 };
    add({ key: keyOf('Clashing Rocks'), centre: mid, radius: 0.05, group: g, head: P(29.62, 42.05), headSpan: [-0.72, 0.30], span: [-0.92, 0.56], rest: 60, focus: mid,
      leave() { state.d = null; state.burst = state.stern = -99; },
      update({ local, p, fx, time }) {
        const d = S.sail.km - kmR, beat = 1 - ss(d, -68, -60), clap = Math.abs(Math.sin(time * 1.25));
        // how far apart they stand: beating while the sea is empty, open for the dove, shut behind it, open for the ship, shut on her stern, then still
        let gap = lerp(OPEN, lerp(SHUT, OPEN, Math.pow(clap, 0.55)), beat);
        gap = lerp(gap, SHUT, ss(d, -45, -42.5)); gap = lerp(gap, OPEN, ss(d, -42.5, -33));
        gap = lerp(gap, SHUT, ss(d, 29, 33.5)); gap = lerp(gap, REST, ss(d, 33.5, 41));
        if (state.d !== null) { if ((state.d < -42.5 && d >= -42.5) || (state.d < 33.5 && d >= 33.5)) state.burst = time; if (state.d < 33.5 && d >= 33.5) state.stern = time; }
        state.d = d;
        const since = Math.min(time - state.burst, beat > 0.5 ? (time * 1.25 % Math.PI) / 1.25 : 99), hit = clamp01(1 - since / 0.5);
        fx.shake = Math.max(fx.shake, hit * p * (beat > 0.5 ? 0.35 : 1));
        const jolt = 0.4 * U * hit * Math.sin(time * 40);
        rocks.forEach((r, k) => r.put(0, mid.x + runs[k].x * gap, -SUNK + jolt, mid.z + runs[k].z * gap, yaw + (k ? 2.4 : 0.3), RS * p));
        foam.material.uniforms.uPower.value = (0.12 + 0.5 * hit) * p;
        for (let k = 0; k < 16; k++) {
          const f = since / (0.9 + 0.5 * rnd(k, 1)), on = f < 1 ? 1 - f : 0, along0 = (rnd(k, 2) - 0.5) * 26 * U, across = (rnd(k, 3) - 0.5) * 7 * U;
          spray.put(k, mid.x + dir.x * along0 + nor.x * across, (16 + 16 * rnd(k, 4)) * U * 4 * f * (1 - f) * 0.5 + U, mid.z + dir.z * along0 + nor.z * across, k, (1.8 + 1.6 * rnd(k, 5)) * U * on * p);
        }
        // the dove: on the bow, then through the gap ahead of her, a tail feather the poorer
        S.aboard(0.47, 0.21, 0, bow);
        const fly = ss(d, -64, -40), rel = lerp(-42, 34, fly) + (dEnd - 22) * ss(d, -40, 12), ring = ss(d, -40, -24);
        S.onRoad(kmR + rel, q);
        const perch = 1 - ss(d, -66, -62), dx = q.x + Math.cos(time * 1.3) * 9 * U * ring, dz = q.z + Math.sin(time * 1.3) * 9 * U * ring, dy = (6 + 5 * Math.sin(Math.PI * fly) + 6 * ring) * U;
        doveAt.set(lerp(dx, bow.x, perch), lerp(dy, bow.y, perch), lerp(dz, bow.z, perch));
        dove.put(0, doveAt.x, doveAt.y, doveAt.z, lerp(yaw, time * 1.3 + Math.PI / 2 + Math.PI, 0) - ring * (time * 1.3 % TAU) + ring * Math.PI * 0.5, 5.2 * U * p * (0.55 + 0.45 * (1 - perch)), 0, -0.3 * ring);
        dove.wing(0, 0.1, 1.5 * (1 - perch));
        const drop = seg(d, -43, -27);
        feather.put(0, mid.x + dir.x * 13 * U + 3 * U * Math.sin(time * 2.2), 8 * U * (1 - drop), mid.z + dir.z * 13 * U + 2 * U * Math.cos(time * 1.7), time * 2, 2.4 * U * p * (drop > 0 && drop < 1 ? 1 : 0), 0.5 * Math.sin(time * 3));
        // the tip of her stern
        const lost = (time - state.stern) / 1.1;
        for (let k = 0; k < 3; k++) chips.put(k, mid.x + dir.x * (12 + 5 * k) * U * lost + nor.x * (k - 1) * 5 * U * lost, (10 + 4 * k) * U * 4 * lost * (1 - lost) + U, mid.z + dir.z * (12 + 5 * k) * U * lost + nor.z * (k - 1) * 5 * U * lost, k + time * 9, 2.2 * U * p * (lost > 0 && lost < 1 ? 1 : 0), time * 7);
        above(rockAt, mid, 20 * U); above(shipAt, S.shipAt, 13 * U); doveAt.y += 3 * U;
        tell(this, d, local, [[-Infinity, rockAt, 'ne'], [-64, doveAt, 'ne'], [-37, shipAt, 'se'], [37, rockAt, 'nw']], -0.86);    // its lines go by where she is, not by the clock
      } });
  }

  // ---- VI. Heraclea: the boar, and two graves
  {
    const g = S.group(), size = F;
    const O = P(31.50, 41.277), L0 = P(31.455, 41.315);                       // L0: the shore she is berthed towards. Her plank comes down some 4 km east and 10 km north of O.
    const km = (e, s) => near(O, e, s);                                       // a place so many km east and south of O
    // The burial ground, on the level land south of the landing. The two barrows lie side by side, heads to the west:
    // the seer's where he falls, the helmsman's on its south. Places about them are given along and across a barrow.
    const LIE = -0.2, bed1 = bedOf(km(6.5, 4.5), LIE), bed2 = bedOf(bed1.at(0, 2 * bed1.flank + 1.2 * U), LIE), beds = [bed1, bed2], east = LIE;
    const I0 = km(3.5, -5.5), M0 = bed1.at(-0.5 * size, 0), M1 = bed1.at(0.5 * size, 0), M2 = bed1.at(0.5 * size + 5.6 * U, 0);   // the seer: where he steps ashore; where his head and his feet will lie; where he stands when the boar takes him
    const RD = km(25, 0.5), K1 = near(M2, 1.5, 3.5), K2 = km(25.5, 6.5);                // the reeds; where the boar wheels; where it is brought to bay
    const reedAt = [[-2.9, -1.1], [-0.8, 1.3], [1.3, -1.5], [2.5, 1.1], [-3.8, 1.7], [3.8, -0.7], [-0.4, -2.6]].map(q => near(RD, ...q));
    // the spearmen: where they wait by the landing, their way past the fallen man, where they meet the boar, and where they stand by his grave
    const homes = [km(0.5, -6.2), km(6.2, -6.6)], round = km(12, 0.8), spearAt = [near(K2, -2.6, -1.5), near(K2, -3.0, 1.5)], mournAt = [7.5, 3.0].map(u => bed1.at(u * U, -(bed1.flank + 3.65 * U)));
    // The helmsman is carried from the ship on a bier, feet first, and set down where his barrow will be. STOOP: how
    // the bearers set it down: how far the legs part, the back bends and the knees give. RISE: how low they crouch
    // among the benches before they lift it.
    const bearer = S.fig('bearer'), hand = bearer.userData.hands.right, hip = bearer.userData.limbs.find(l => l[2] === 0)[1];
    const GRIP = K.BIER.grip * size, PACE = 9 * U, STOOP = { legs: 1.05, bow: 0.25, squat: 0.2 }, RISE = 0.6, T_LIFT = 7.4, T_BIER = 8.0;
    const west = bed1.at(-(bed1.half + 3.2 * U), 0), lead = new V(), wayBier = wayFrom([west, bed2.at(-GRIP - 2.5 * U, 0), bed2.at(GRIP, 0)], lead);   // they go round the west end of the seer's place
    // where each bearer stands afterwards, off the ends of the grave: the first goes round by the south to its foot, behind the place of the man who digs there
    const aside = [bed2.at(bed2.half + SPADE.reach * size + 4.5 * U, 1.5 * U), bed2.at(-(bed2.half + 2.2 * U), 2.6 * U)], south = bed2.at(bed2.half + 1.5 * U, bed2.flank + 1.2 * U);
    // His oar is planted at his head by the man who carried it. OAR, in that man's heights: its length, where he holds it, how deep it is driven.
    const OAR = { long: 1.25, grip: 0.36, deep: 0.11 }, T_OAR = 10.0, oarAt = bed2.at(-(bed2.half - 0.35 * U), 0), oarPost = bed2.at(-(bed2.half - 0.35 * U) - hand[0] * size, -hand[2] * size);
    const wayOar = wayFrom([west, oarPost]);
    // Two men with spades, one to each barrow, at its foot end. They go round by the north; the second passes behind the first one's place.
    const posts = beds.map(bed => postOf(bed, 0, size)), north = [bed1.at(0, -(bed1.flank + 1.6 * U)), bed1.at(bed1.half + 2 * U, -(bed1.flank + U))];
    const behind = bed1.at(bed1.half + SPADE.reach * size + 1.4 * U, 0.4 * U), wayDig = [wayFrom([...north, posts[0]]), wayFrom([...north, behind, posts[1]])];
    const T_DIG = [11.4, 10.7];                                               // when each digger leaves the ship
    // When both barrows are heaped the new helmsman goes aboard, and the rest after him: the two with spades and the
    // man with the oar as they came, the bearers round the same two ends of the graves, the spearman from where he stood.
    const wayBack = [wayFrom([...north, behind, aside[0]]), wayFrom([west, aside[1]])], waySpear = wayFrom([mournAt[0]]);
    const homeward = [wayOar, ...wayDig, ...wayBack, waySpear], everyWay = [wayBier, ...homeward], HOME = 0.75;   // how long after one another they reach the plank
    const idmon = crowd(g, S.fig('idmon')), tiphys = crowd(g, S.fig('tiphys')), heroes = crowd(g, geo.hero, 2, { tints: TINTS.slice(1) }), boar = crowd(g, S.fig('boar')), reeds = crowd(g, K.reed(), 7);
    const bearers = crowd(g, bearer, 3, { tints: TINTS.slice(2) }), bier = crowd(g, K.bier(hand[2])), oar = crowd(g, K.oar()), heaps = barrows(g, 2), party = digParty(g, 2, TINTS.slice(5));
    const dust = crowd(g, K.puff([0.62, 0.56, 0.46], 2), 5, { cast: false });
    const back = -S.fig('tiphys').boundingBox.min.x, lie = lyingAt(M1, east, size);   // how far a lying man's back is under the middle of him; how the seer lies on the ground where he falls
    const deck = new V(), stern = new V(), shipAt = new V(), boarAt = new V(), tipAt = new V(), ancAt = new V(), front = new V(), rear = new V(), h = new V();
    const w = {}, v = {}, carried = [{ w: {}, at: {}, hands: front }, { w: {}, at: {}, hands: rear }], atOar = {};
    add({ key: keyOf('Heraclea'), centre: P(31.55, 41.24), radius: 0.05, group: g, berth: { to: L0, gap: 4 }, head: P(31.42, 41.80), rest: 60, focus: new V(),
      update({ t, local, p, fx, time }) {
        const s = size * p;
        S.aboard(0.12, 0.10, 0, deck); S.aboard(-0.40, 0.11, 0, stern); gangway(g, 0.12, L0, p);
        S.aboard(G.rx - (2 * GRIP + 0.5 * U) / S.len, S.rail(G.rx) * SEAT.high, G.side * S.beam(G.rx) * SEAT.out, lead);    // where the second bearer stands among the benches
        everyWay.forEach(way => way.measure());
        // when things happen: the burial hangs on the moment the bier reaches the grave, and the going aboard on the burial
        const tDown = T_BIER + (wayBier.length - wayBier.s[1]) / PACE, tFree = tDown + 0.9, tDig = tDown + 2.6, tDone = tDig + (STROKES + 0.5) * SPADE.every + 0.6, tHelm = tDone + 0.8;
        inTurn(homeward, DIG, tHelm + 0.9, HOME);                              // (the helmsman is at the plank by then)
        this.rest = tHelm - 0.5;                                              // the picture for those who ask for less motion: all of them at the graves
        const dug = beds.map((bed, k) => { const from = tDig + 0.5 * k * SPADE.every; return { from, up: heaped(t, from, STROKES) }; });
        reedAt.forEach((q, k) => stand(reeds, k, q, k * 1.1, (7 + 2 * rnd(k, 1)) * U * p, { roll: 0.04 * Math.sin(time * 1.2 + k) + 0.15 * bump(t, 3.5, 4.6) * Math.sin(t * 7 + k) }));    // they stir in the wind, and shake as the boar breaks out of them

        // ---- the seer walks the meadow; the boar out of the reeds
        const i0 = seg(t, 0.2, 1.6), down = seg(t, 4.8, 5.4) ** 2;
        if (i0 < 1) leap(idmon, 0, deck, I0, i0, i0 > 0 ? s : 0, { from: SMALL });
        else {
          along([[1.6, I0], [2.6, M0], [3.9, M2], [4.8, M2], [5.3, M1]], t, w);
          if (t > 4.8) { w.go = false; w.yaw = east; }
          walk(idmon, 0, w, dug[0].up < BARROW.covers ? s : 0, t, { pitch: lie * down, lift: 0.13 * down });      // he lies where he fell until the earth has covered him
        }
        along([[3.9, RD], [4.8, M2], [5.5, K1], [6.4, K2]], t, v);
        const dead = ss(t, 6.9, 7.4);
        boar.gait(0, (v.d || 0) / (6.5 * U) * TAU, v.go ? 0.6 : 0);                    // it runs on its own legs, turns on the spears, and falls on its side
        boar.put(0, v.x, gy(v.x, v.z) + 7 * U * p * 0.2 * dead, v.z, turnTo(v.yaw, facing(K2, spearAt[0]), ss(t, 6.4, 6.8)), 7 * U * p * ss(t, 3.8, 4.1), 0, 1.5 * dead);
        for (let k = 0; k < 5; k++) { const f = ((t - 3.9) * 2.2 + k / 5) % 1; dust.put(k, v.x - Math.cos(v.yaw) * (4 + 6 * f) * U, gy(v.x, v.z) + (1 + 3 * f) * U, v.z + Math.sin(v.yaw) * (4 + 6 * f) * U, k, 2 * U * p * (t > 3.9 && t < 5.9 ? 1 - f : 0)); }
        above(boarAt, t < 4.8 ? v : M1, s);
        // two of the crew run in with their spears; then they stand by his grave, and at the end one goes back to take the helm
        homes.forEach((home, k) => {
          const f0 = seg(t, 0.9 + 0.5 * k, 2.3 + 0.5 * k), tStand = 10.2 + 0.3 * k;
          if (f0 < 1) { leap(heroes, k, deck, home, f0, f0 > 0 ? s : 0, { from: SMALL }); return; }
          const marks = [[5.0, home], [5.9, round], [6.7, spearAt[k]], [8.0 + 0.3 * k, spearAt[k]], [tStand, mournAt[k]]];
          if (k) marks.push([tHelm, mournAt[k]], [tHelm + 0.9, I0]);
          along(marks, t, w);
          const off = k ? tHelm : waySpear.leave, f1 = k ? seg(t, tHelm + 0.9, tHelm + 2.3) : 0, mourns = t > tStand && t < off;      // off: when he leaves the grave
          if (f1 > 0) leap(heroes, k, I0, stern, f1, f1 < 1 ? s : 0, { to: SMALL });
          else if (!k && t >= off) { homeBy(waySpear, t, DIG, s, w); walk(heroes, k, w, w.size, t, { y: w.y, tall: w.tall, yaw: facing(mournAt[k], bed1), turn: 1 - ss(t, off, off + TURN) }); }
          else walk(heroes, k, w, s, t + k, { pitch: -0.22 * ss(t, tStand + 0.2, tStand + 1.0) * (1 - ss(t, off - 0.4, off)), yaw: mourns ? facing(mournAt[k], bed1) : undefined, turn: ss(t, tStand, tStand + 0.6),
            arms: [-1.3 * bump(t, 6.2, 7.6), 0] });                           // spears levelled at the boar
          if (k) above(ancAt, f1 > 0 ? S.shipAt : w, s);
        });

        // ---- the helmsman is carried ashore: two bearers with the bier between their hands
        const stoop = ss(t, tDown + 0.1, tDown + 0.8) - ss(t, tFree + 0.15, tFree + 0.75), held = t < tFree;
        carried.forEach((c, k) => gone(wayBier, t, T_BIER, PACE, wayBier.s[1] - 2 * GRIP * k, wayBier.length - 2 * GRIP * k, c.w));
        const heading = facing(carried[1].w, carried[0].w), show = t >= T_LIFT ? seen(wayBier, carried[1].w, s) : 0;
        /** A bearer bent by k (0..1) over the bier where he stands: how he is put. */
        const bent = (q, k, at) => {
          const tall = q.tall * (1 - STOOP.squat * k);
          at.x = q.x; at.y = q.y - hip * show * tall * (1 - Math.cos(STOOP.legs * k)); at.z = q.z; at.yaw = heading; at.size = show; at.pitch = -STOOP.bow * k; at.tall = tall;
          return at;
        };
        carried.forEach(({ w: q, at, hands }, k) => {
          if (t < tDown) walk(bearers, k, q, show, t, { y: q.y, tall: q.tall * lerp(RISE, 1, ss(t, T_LIFT, T_BIER)), yaw: heading, at });      // they lift him, and walk
          else if (t < tFree + 0.75) {                                        // they set him down: knees and back bend till the cloth is on the ground, and they let go
            bent(q, stoop, at);
            bearers.gait(k, Math.PI / 2, STOOP.legs * stoop); bearers.arms(k, 0, 0); bearers.put(k, at.x, at.y, at.z, at.yaw, at.size, at.pitch, 0, at.tall);
          } else if (t < wayBack[k].leave) {                                  // then each steps back from the grave and stands at its side
            along(k ? [[tFree + 0.8, q], [tFree + 2.0, aside[k]]] : [[tFree + 0.8, q], [tFree + 1.5, south], [tFree + 2.4, aside[k]]], t, w);
            walk(bearers, k, w, s, t + k, { yaw: turnTo(turnTo(heading, w.yaw, ss(t, tFree + 0.8, tFree + 1.2)), facing(aside[k], bed2), ss(t, tFree + 2.4, tFree + 3.0)),
              pitch: -0.22 * ss(t, tFree + 2.8, tFree + 3.6) * (1 - ss(t, wayBack[k].leave - 0.4, wayBack[k].leave)) });
          } else {                                                            // and at the end goes back to the ship
            const leave = wayBack[k].leave;
            homeBy(wayBack[k], t, DIG, s, w);
            walk(bearers, k, w, w.size, t + k, { y: w.y, tall: w.tall, yaw: facing(aside[k], bed2), turn: 1 - ss(t, leave, leave + TURN) });
          }
          if (!held) bent(q, 1, at);                                          // the bier stays where their hands last had it
          hands.copy(handOf(bearer, at, 'right', 0, h)).add(handOf(bearer, at, 'left', 0, h)).multiplyScalar(0.5);
        });
        // the bier: between their hands; once they let go, its poles come down beside him and the cloth lies slack
        const drop = ss(t, tFree, tFree + 0.45), bx = (front.x + rear.x) / 2, bz = (front.z + rear.z) / 2, flat = Math.hypot(front.x - rear.x, front.z - rear.z), covered = dug[1].up >= BARROW.covers;
        const gf = gy(front.x, front.z), gr = gy(rear.x, rear.z), ground = (gf + gr) / 2 + 0.02 * s;
        const slope = lerp(Math.atan2(front.y - rear.y, flat), Math.atan2(gf - gr, flat), drop), by = lerp((front.y + rear.y) / 2, ground + 0.03 * s, drop);
        const slack = Math.min(1, Math.max(0.12, (by - ground) / Math.max(K.BIER.sag * s, 1e-9)));
        bier.put(0, bx, by, bz, heading, covered ? 0 : show, slope, 0, slack);
        // he lies in it on his back, feet to the front, until the earth has covered him
        const under = (back - K.BIER.sag * slack) * s, ahead = 0.5 * s, cs = Math.cos(slope), sn = Math.sin(slope), fwd = ahead * cs - under * sn;
        tiphys.gait(0, 0, 0); tiphys.arms(0, 0, 0);
        tiphys.put(0, bx + Math.cos(heading) * fwd, by + ahead * sn + under * cs, bz - Math.sin(heading) * fwd, heading, covered ? 0 : show, Math.PI / 2 + slope);
        tipAt.set(rear.x, rear.y + 0.45 * s, rear.z).lerp(above(h, oarAt, 0.9 * s), ss(t, tDown, tDown + 1.2));      // the words go with the bier, by the man at its head, and then stand at the head of the grave

        // ---- a third man walks behind them with the helmsman's oar, stands at the head of the grave, and drives it into the
        // ground there; it stays when he goes back to the ship
        const tCame = T_OAR + (wayOar.length - wayOar.s[0]) / PACE, tPlant = Math.max(tFree + 1.0, tCame + 1.0), len = OAR.long * s, planted = t >= tPlant, oarOff = wayOar.leave;
        if (t >= oarOff) { homeBy(wayOar, t, DIG, s, w); walk(bearers, 2, w, w.size, t, { y: w.y, tall: w.tall, yaw: east, turn: 1 - ss(t, oarOff, oarOff + TURN) }); }
        else {
          gone(wayOar, t, T_OAR, PACE, wayOar.s[0], wayOar.length, w);
          walk(bearers, 2, w, t >= T_OAR ? seen(wayOar, w, s) : 0, t, { y: w.y, tall: w.tall, at: atOar, yaw: east, turn: ss(t, tCame, tCame + 0.5), pitch: -0.22 * ss(t, tPlant + 1.2, tPlant + 2.0) * (1 - ss(t, oarOff - 0.4, oarOff)) });
        }
        if (planted) h.set(oarAt.x, oarPost.y + hand[1] * s, oarAt.z); else handOf(bearer, atOar, 'right', 0, h);       // in his hand; from the stroke on, where he stood it
        const sunk = seg(t, tPlant, tPlant + 0.5) ** 2, lifted = 0.06 * s * (ss(t, tPlant - 0.4, tPlant - 0.05) - ss(t, tPlant, tPlant + 0.2));
        oar.put(0, h.x, lerp(h.y - OAR.grip * len + lifted, gy(h.x, h.z) - OAR.deep * s, sunk), h.z, east, planted ? len : OAR.long * atOar.size);

        // ---- the barrows: a man with a spade to each, and the earth rises over the dead; then they carry the spades back aboard
        posts.forEach((post, k) => {
          const way = wayDig[k], since = T_DIG[k] + (way.length - way.s[0]) / DIG;
          if (t >= way.leave) { homeBy(way, t, DIG, s, w); digWalk(party, k, w, w.size, t, { y: w.y, tall: w.tall }); }
          else {
            gone(way, t, T_DIG[k], DIG, way.s[0], way.length, w);
            if (t < since) digWalk(party, k, w, t >= T_DIG[k] ? seen(way, w, s) : 0, t, { y: w.y, tall: w.tall });
            else digs(party, k, post, s, t, { since, came: w.yaw, from: dug[k].from, n: STROKES, until: way.leave });
          }
          raise(heaps, k, beds[k], p, dug[k].up);
        });
        above(shipAt, S.shipAt, 13 * U);
        this.focus.copy(S.shipAt).lerp(M1, ss(t, 1.5, 3.4)).lerp(tipAt, ss(t, T_LIFT, T_BIER + 0.6)).lerp(bed1.at(0, bed1.flank, h), ss(t, tDown, tDown + 1.5)).lerp(S.shipAt, 0.5 * ss(t, tHelm + 1.2, tHelm + 2.8));
        tell(this, t, local, [[0, shipAt, 'ne'], [3.6, boarAt, 'ne'], [T_BIER, tipAt, 'w'], [tHelm - 0.2, ancAt, 'e']]);
      } });
  }

  // ---- VII. Thermodon: the Amazons ride out, the Chalybes work their iron, and the wind takes her by
  {
    const g = S.group();
    const R0 = P(36.34, 41.20), R1 = P(36.60, 41.265), spots = [0, 1, 2, 3, 4].map(k => P(36.665 + 0.066 * k, 41.322 - 0.006 * k));
    const plain = P(36.80, 41.29), works = P(37.45, 41.03);
    // The forges. Each stands in a levelled yard let into the rough land, so that furnace, bellows, anvil and men share
    // one floor. The furnace's mouth looks south; the bellows and the man at them are on its west, the anvil and the smith
    // on its east. Distances are in furnace heights from the furnace, as tools/build_figures.py lays the yard out (YARD).
    const HF = 8.5 * U, YARD = { radius: 1.6, deep: 0.72, cx: 0.05, cz: 0.05 }, STRIKE = [0.43, 0.153, 0.365];   // where the hammer's head comes down, in the smith's own heights: ahead, to his right, up
    const forges = [[37.28, 41.052], [37.62, 41.0]].map(([lon, lat]) => {
      const c = P(lon, lat), R = YARD.radius * HF;
      let floor = 0;                                                             // the yard's level: just over the highest ground it covers
      for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) { const x = i / 8, z = j / 8; if (x * x + z * z <= 1) floor = Math.max(floor, gy(c.x + x * 0.82 * R, c.z + z * 0.82 * R * YARD.deep)); }
      floor += 0.25 * U;
      const at = (dx, dz) => new V(c.x + (dx - YARD.cx) * HF, floor, c.z + (dz - YARD.cz) * HF);
      const anvil = at(1.1, 0.35), smith = new V(anvil.x - STRIKE[0] * F, floor, anvil.z - STRIKE[1] * F);
      return { c, floor, R, furnace: at(0, 0), anvil, smith, stoker: new V(at(0, 0).x - 0.80 * HF - 0.155 * F, floor, at(0, 0).z), glow: at(0, 0.78) };
    });
    const riders = crowd(g, S.fig('amazon'), 5), arrows = crowd(g, K.dart([0.30, 0.24, 0.18], 0), 5, { cast: false }), splash = crowd(g, geo.spray, 5, { cast: false });
    const yards = crowd(g, S.fig('yard'), 2), furnaces = crowd(g, S.fig('furnace'), 2), anvils = crowd(g, S.fig('anvil'), 2), smiths = crowd(g, S.fig('smith'), 2), stokers = crowd(g, S.fig('stoker'), 2);
    const sparks = crowd(g, K.glint(C.flame, 1), 12, { cast: false }), puffs = crowd(g, K.puff([0.50, 0.48, 0.46], 5), 28, { cast: false }), gusts = crowd(g, K.sliver([0.97, 0.97, 0.95]), 8, { cast: false });
    const glows = forges.map(() => { const d = S.decal({ colour: [1.75, 1.30, 0.80], power: 0.4, inner: 0 }); g.add(d); return d; });
    const paths = spots.map(q => new K.Path([R0, R1, q])), w = {}, from = new V(), to = new V(), ridersAt = new V(), forgeAt = new V(), shipAt = new V();
    add({ key: keyOf('Thermodon'), centre: P(37.0, 41.2), radius: 0.075, group: g, head: P(37.08, 41.76), rest: 60, focus: new V(),
      update({ t, local, p, fx, time }) {
        const s = 8 * U * p, pace = 30 * U;
        // the riders come down the plain in file and line the shore; volley after volley falls short of her
        riders.count; spots.forEach((q, k) => {
          const path = paths[4 - k], d = pace * (t - 0.2 - 0.32 * k), there = d >= path.length, n = Math.floor((t - 3.4 - 0.12 * k) / 1.6), f = (t - 3.4 - 0.12 * k) / 1.6 - n;
          path.at(Math.max(d, 0), w);
          const home = spots[4 - k];
          riders.gait(k, Math.max(d, 0) / (2.2 * 8 * U) * TAU + k, there ? 0 : 0.7);          // the horses gallop on their own legs
          riders.put(k, w.x, gy(w.x, w.z), w.z, turnTo(w.yaw, facing(home, S.shipAt), ss(d - path.length, 0, 14 * U)), s * (d > 0 ? 1 : 0));      // they rein in facing the sea
          if (k === 2) above(ridersAt, w, s * 1.3);
          // its arrow
          from.set(home.x, gy(home.x, home.z) + s * 1.1, home.z); to.copy(home).lerp(S.shipAt, 0.52 + 0.08 * rnd(k, n + 2)); to.y = 0;
          const fl = clamp01((f - 0.18) / 0.5), on = there && n >= 0 && f > 0.18 && fl < 1;
          const ax = lerp(from.x, to.x, fl), az = lerp(from.z, to.z, fl), ay = lerp(from.y, to.y, fl) + 9 * U * 4 * fl * (1 - fl), climb = (to.y - from.y) / from.distanceTo(to) + 36 * U * (1 - 2 * fl) / from.distanceTo(to);
          arrows.put(k, ax, ay, az, facing(from, to), on ? 5.5 * U * p : 0, Math.atan(climb));
          const sp = clamp01((f - 0.68) / 0.25);
          splash.put(k, to.x, 1.2 * U * sp, to.z, k, there && n >= 0 && sp > 0 && sp < 1 ? 2.2 * U * p * (1 - sp) : 0);
        });
        // the forges: one man works the bellows, the other beats the bloom on the anvil stone; smoke goes off on the wind
        const fair = ss(t, 11.5, 13.5);
        forges.forEach((q, k) => {
          const cyc = beat(t, 1.5, k * 0.43), hit = blow(cyc), pump = beat(t, 1.9, k * 0.3), f = q.furnace;
          yards.put(k, q.c.x, q.floor, q.c.z, 0, q.R * p);
          furnaces.put(k, f.x, q.floor, f.z, -Math.PI / 2, HF * p);
          anvils.put(k, q.anvil.x, q.floor, q.anvil.z, 0.6 + k, (STRIKE[2] * F) * p);
          smiths.gait(k, 0, 0); smiths.arms(k, -2.3 * hit, 0);                       // the hammer comes down on the bloom
          smiths.put(k, q.smith.x, q.floor, q.smith.z, 0, F * p, -0.2 * hit);
          stokers.gait(k, 0, 0); stokers.arms(k, -0.72 - 0.14 * Math.cos(pump * TAU), -0.72 + 0.14 * Math.cos(pump * TAU));   // one head down as the other comes up
          stokers.put(k, q.stoker.x, q.floor, q.stoker.z, 0, F * p);
          // sparks fly from the bloom as the hammer lands
          for (let j = 0; j < 6; j++) {
            const fl = ((cyc - 0.6 + 1) % 1) * 3.4 + j * 0.05, an = j * 1.9 + k;
            sparks.put(k * 6 + j, q.anvil.x + Math.cos(an) * 3.2 * fl * U, q.floor + (STRIKE[2] * F) + (4.5 * fl * (1 - fl * 0.75)) * U, q.anvil.z + Math.sin(an) * 2.6 * fl * U, 0, fl < 1 ? 0.55 * U * p * (1 - fl) : 0);
          }
          plume(puffs, k * 14, 14, f.x, q.floor + HF * 0.98, f.z, time, { on: p, rise: 30 * U, size: 1.5 * U, wx: 0.45 + 0.9 * fair, seed: k * 0.31 });
          const m = glows[k];                                                        // the light of the mouth on the yard before it
          m.visible = p > 0.02;
          m.position.set(q.glow.x, q.floor + 0.12 * U, q.glow.z); m.scale.set(1.5 * HF, 1, 1.1 * HF);
          m.material.uniforms.uPower.value = p * (0.36 + 0.05 * Math.sin(time * 5.3 + k * 2.1) * Math.sin(time * 3.1 + k));
        });
        fx.near = lerp(1, 0.56, ss(t, 5.8, 7.4) * (1 - ss(t, 11.4, 13.0)));           // the camera comes close for the forges, and draws back for the wind
        // a fair wind
        fx.wind = Math.max(fx.wind, 0.95 * fair * p);
        for (let k = 0; k < 8; k++) {
          const f = (time * 0.55 + rnd(k, 1)) % 1;
          gusts.put(k, S.shipAt.x + (f - 0.5) * 130 * U, (1.5 + 9 * rnd(k, 2)) * U, S.shipAt.z + (rnd(k, 3) - 0.45) * 60 * U, 0, 7 * U * p * fair * Math.sin(Math.PI * f), 0, 0, 0.35);
        }
        forgeAt.set((forges[0].furnace.x + forges[1].furnace.x) / 2, forges[0].floor + 1.25 * HF, (forges[0].furnace.z + forges[1].furnace.z) / 2 - 0.6 * HF); above(shipAt, S.shipAt, 13 * U);
        this.focus.copy(plain).lerp(works, ss(t, 5.8, 7.6)).lerp(S.shipAt, ss(t, 11.8, 13.6));
        if (Math.abs(local) < 0.34) fx.aim = this.focus;
        tell(this, t, local, [[0, ridersAt, 'sw'], [6, forgeAt, 'n', 30], [12, shipAt, 'n']]);
      } });
  }

  // ---- VIII. The Isle of Ares: bronze feathers, a roof of shields, four men on a rock
  {
    const g = S.group(), IS = P(38.53, 40.99), isle = 4.4 * U;
    const rock = crowd(g, S.fig('islet')), men = crowd(g, S.fig('castaway'), 4, { tints: TINTS.slice(2) });
    const birds = crowd(g, K.bird({ colour: [0.20, 0.19, 0.2], wing: [0.5, 0.36, 0.17], tip: C.bronze, beak: C.bronze, wingRough: 0.35 }), 7, { wings: true }), darts = crowd(g, K.dart(C.bronze, 0.3), 14, { cast: false });
    const shields = S.crowd(K.shield(), 14, { parent: S.ship });
    const menAt = [[-2.6, 1.4], [0.6, 2.4], [2.9, -0.6], [-0.4, -2.2]], birdAt = [...Array(7)].map(() => new V()), q = new V(), hit = new V(), top = new V(), shipAt = new V(), isleAt = new V(), deck = new V();
    for (let k = 0; k < 7; k++) birds.wing(k, k * 0.37, 1);
    add({ key: keyOf('Isle of Ares'), centre: P(38.47, 41.05), radius: 0.05, group: g, berth: { to: IS, gap: 2.5, rock: 6.5 }, also: [shields.mesh], crowds: [shields], head: P(38.46, 41.44), rest: 60, focus: new V(),
      update({ t, local, p, fx, time }) {
        const s = 0.86 * F * p, away = ss(t, 9.2, 12), roofUp = k => ss(t, 4.6 + 0.12 * k, 5.3 + 0.12 * k) * (1 - ss(t, 11.3 + 0.1 * k, 12.2 + 0.1 * k));
        rock.put(0, IS.x, -0.3 * U, IS.z, 0.7, isle * p);
        // the birds wheel over her, stoop one after another, and let fly
        for (let k = 0; k < 7; k++) {
          const an = time * 0.85 + k * TAU / 7, dive = Math.max(bump(t, 0.8 + 0.5 * k, 2.6 + 0.5 * k), t < 8.6 ? bump(t, 5.0 + 0.5 * k, 6.8 + 0.5 * k) : 0);
          const r = (18 + 3 * Math.sin(k * 2.3)) * U * (1 - 0.72 * dive) + away * 90 * U, h = lerp((18 + 3.5 * Math.sin(k * 1.7 + time * 0.6)) * U, 8.5 * U, dive) + away * 22 * U;
          birdAt[k].set(S.shipAt.x + Math.cos(an) * r + away * 60 * U, h, S.shipAt.z + Math.sin(an) * r - away * 50 * U);
          birds.put(k, birdAt[k].x, birdAt[k].y, birdAt[k].z, Math.atan2(-Math.cos(an), -Math.sin(an)), 7.5 * U * p * (1 - ss(t, 11.2, 12.4)), -0.5 * dive * Math.cos(Math.PI * seg(t % 4.2, 0.8, 2.6)), -0.35);
        }
        for (let j = 0; j < 14; j++) {
          const k = j % 7, round = j < 7 ? 0 : 1, at = 0.8 + 0.5 * k + 4.2 * round + 0.9, f = (t - at) / 0.42, roofed = roofUp(Math.floor((0.5 + 0.45 * (rnd(j, 1) - 0.5)) * 7)) > 0.6;
          S.aboard(-0.30 + 0.6 * rnd(j, 1), roofed ? 0.165 : 0.02, (rnd(j, 2) - 0.5) * (roofed ? 0.08 : 0.5), hit);
          if (f < 0 || t > 9.6) { darts.hide(j); continue; }
          if (f < 1) { q.copy(birdAt[k]).lerp(hit, f); darts.put(j, q.x, q.y, q.z, facing(birdAt[k], hit), 4.6 * U * p, Math.atan2(hit.y - birdAt[k].y, Math.hypot(hit.x - birdAt[k].x, hit.z - birdAt[k].z))); }
          else if (roofed) { const b = (f - 1) / 1.3, side = rnd(j, 3) > 0.5 ? 1 : -1; darts.put(j, hit.x + side * 9 * U * b, hit.y + 6 * U * 4 * b * (1 - b) * 0.6 - hit.y * b, hit.z + 5 * U * b, j + time * 14, b < 1 ? 4.6 * U * p : 0, time * 11); }
          else darts.put(j, hit.x, hit.y + 1.2 * U, hit.z, j, 4.6 * U * p * (1 - seg(f, 4, 6)), -1.2);     // it stands in the sea, or the deck
        }
        // the roof of shields: when they shout, the whole roof is thrust up together, again and again
        const noise = ss(t, 7.3, 7.9) - ss(t, 10, 10.8), thrust = 0.5 - 0.5 * Math.cos((t - 7.3) * 4.2);
        for (let i = 0; i < 14; i++) {
          const col = i >> 1, side = i & 1 ? 1 : -1, up = roofUp(col);
          shields.put(i, -0.33 + 0.105 * col, lerp(0.075, 0.152, up) + 0.014 * noise * thrust, side * 0.036, 0, 0.055 * up * p, 0, side * 0.5);
        }
        // the castaways: they wave from the first, and are taken off when the sky is clear
        S.aboard(-0.05, 0.10, 0, deck); gangway(g, -0.05, IS, p * ss(t, 11.2, 12.2), { r: 3.8 * U, y: isle * 0.80 });
        menAt.forEach(([dx, dz], k) => {
          q.set(IS.x + dx * U, isle * 0.86, IS.z + dz * U);
          const f = seg(t, 12.2 + 0.7 * k, 13.8 + 0.7 * k);
          if (f > 0) leap(men, k, q, deck, f, f < 1 ? s : 0, { to: SMALL });
          else { men.gait(k, 0, 0); men.arms(k, HAIL + wave(time, k), k % 2 ? HAIL + wave(time, k + 2) : 0); men.put(k, q.x, q.y, q.z, facing(q, S.shipAt), s); }
        });
        above(top, S.shipAt, 24 * U); above(shipAt, S.shipAt, 9 * U); isleAt.set(IS.x, isle + s, IS.z);
        this.focus.copy(S.shipAt).lerp(IS, 0.6 * ss(t, 10.4, 12));
        tell(this, t, local, [[0, top, 'ne'], [4.6, shipAt, 'nw'], [10.6, isleAt, 'se']]);
      } });
  }

  // ---- IX. Phasis: Prometheus on his crag, the reeds at the river's mouth, and the land of gold
  {
    const g = S.group(), CR = P(42.30, 42.74), crag = 24 * U, tall = 13 * U, base = CR.y + 2 * U, plain = P(42.18, 42.27), mouth = P(41.69, 42.165);
    // the crag's sheer face: which way it looks, how far out from the middle it stands, how far it leans back
    // (CRAG_WALL in tools/build_figures.py). He hangs against it, leaning as it leans.
    const out = new V(-0.34, 0, 0.94), FAR = 0.07, lean = 0.24, feet = 0.12;
    const rock = crowd(g, S.fig('crag'));
    const links = K.chain([-0.015, 1.0, 0.38], [-0.10, 1.32, 0.29], 0.02).merge(K.chain([-0.015, 1.0, -0.38], [-0.10, 1.32, -0.29], 0.02), K.at()).done({ shade: 0 });
    const titan = crowd(g, S.fig('prometheus')), chains = crowd(g, links), eagle = crowd(g, K.bird({ colour: [0.36, 0.26, 0.18], wing: [0.30, 0.22, 0.15], head: [0.88, 0.86, 0.80], tail: [0.88, 0.86, 0.80], beak: C.gold }), 1, { wings: true });
    const reeds = crowd(g, K.reed(), 20), glints = crowd(g, K.glint(C.gold, 1), 36, { cast: false });
    const reedAt = [...Array(20)].map((_, k) => k < 9 ? P(41.655 + 0.07 * (rnd(k, 1) - 0.5) + 0.02 * (k % 3), 42.03 + 0.036 * k) : P(41.50 + 0.36 * rnd(k, 2), 42.17 + (k % 2 ? 1 : -1) * (0.06 + 0.05 * rnd(k, 3))));
    const goldAt = [...Array(36)].map((_, k) => P(41.74 + 1.15 * rnd(k, 4), 42.04 + 0.47 * rnd(k, 5)));
    const off = crag * (FAR - feet * Math.tan(lean)) + tall * 0.10;
    const hang = new V(CR.x + out.x * off, base + crag * feet, CR.z + out.z * off), faceOut = Math.atan2(-out.z, out.x);
    const titanAt = new V(), shipAt = new V(), plainAt = new V(), e = new V();
    eagle.wing(0, 0.2, 0.55);
    add({ key: keyOf('Phasis'), centre: P(41.85, 42.45), radius: 0.085, group: g, head: P(41.33, 42.70), rest: 60, focus: new V(),
      update({ t, local, p, fx, time }) {
        rock.put(0, CR.x, base, CR.z, 0, crag * p);
        // the eagle comes for him, again and again
        const cyc = (t % 6.5) / 6.5, stoop = Math.pow(bump(cyc, 0.42, 0.95), 0.8), an = time * 0.75;
        e.set(hang.x + out.x * 20 * U + Math.cos(an) * 19 * U, hang.y + 22 * U, hang.z + out.z * 20 * U + Math.sin(an) * 19 * U).lerp(titanAt.set(hang.x + out.x * 5 * U, hang.y + 9 * U, hang.z + out.z * 5 * U), stoop);
        eagle.put(0, e.x, e.y, e.z, turnTo(Math.atan2(-Math.cos(an), -Math.sin(an)), faceOut + Math.PI, stoop), 12 * U * p, -0.3 * stoop, -0.3 * (1 - stoop));
        titan.gait(0, 0, 0); titan.arms(0, 0, 0);
        titan.put(0, hang.x, hang.y, hang.z, faceOut, tall * p, lean);
        chains.put(0, hang.x, hang.y, hang.z, faceOut, tall * p, lean);
        above(titanAt, hang, 16 * U);
        // dusk; the sail comes down; she lies among the reeds
        const dusk = ss(t, 4.6, 7.6);
        fx.night = Math.max(fx.night, 0.22 * dusk * p); fx.furl = Math.max(fx.furl, ss(t, 5, 7) * p);
        reedAt.forEach((q, k) => stand(reeds, k, q, k * 1.9, (6.5 + 3 * rnd(k, 6)) * U * p * ss(t, 4.8 + 2.4 * rnd(k, 7), 6.2 + 2.4 * rnd(k, 7)), { roll: 0.13 * Math.sin(time * 1.4 + k) }));
        // this is Colchis: the gold of it catches the last light
        const shine = ss(t, 9.6, 11.5);
        goldAt.forEach((q, k) => glints.put(k, q.x, q.y + 1.2 * U, q.z, k * 1.9, 1.5 * U * p * shine * Math.pow(Math.max(0, Math.sin(time * (1.6 + rnd(k, 8)) + k * 1.7)), 6)));
        above(shipAt, S.shipAt, 13 * U); above(plainAt, plain, 3 * U);
        this.focus.copy(hang).lerp(mouth, ss(t, 4.4, 6)).lerp(plain, ss(t, 10.2, 12));
        tell(this, t, local, [[0, titanAt, 'e'], [4.6, shipAt, 'n'], [10.5, plainAt, 'se', 30]]);
      } });
  }

  // ---- X. Aia: the bulls, the dragon's teeth, the dragon, the Fleece
  let aiaDone = false;
  {
    const g = S.group(), size = F, bs = 8.5 * U, tree = 15 * U;
    const KD = P(42.25, 42.44), M0 = P(42.33, 42.428), MJ = P(42.285, 42.375), J0 = P(41.80, 42.185), JK = P(42.235, 42.385), JF = P(42.475, 42.30), FLD = P(42.31, 42.30), JW = P(42.065, 42.28), MF = P(42.19, 42.375);
    const OKP = P(42.665, 42.375), OM = P(42.575, 42.365), OJ = P(42.60, 42.335), run1 = P(42.30, 42.225), run2 = P(41.83, 42.19);
    const lats = [42.345, 42.30, 42.255], lonW = 42.12, lonE = 42.50, rows = lats.map((la, k) => k % 2 ? [P(lonW, la), P(lonE, la)] : [P(lonE, la), P(lonW, la)]);
    const path = new K.Path(rows.flat()), rowAt = rows.map((_, k) => [path.s[k * 2], path.s[k * 2 + 1]]);
    const dais = crowd(g, K.dais()), king = crowd(g, S.fig('aeetes'));
    const medea = crowd(g, S.fig('medea'));
    const jason = crowd(g, S.fig('jason_plain'));
    const bulls = crowd(g, S.fig('bull'), 2), breath = crowd(g, K.flame(), 2, { cast: false }), plough = crowd(g, K.plough()), teeth = crowd(g, K.sliver(C.white), 6, { cast: false });
    const men = crowd(g, S.fig('earthborn'), 9), stone = crowd(g, S.fig('stone'));
    const oak = crowd(g, S.fig('oak')), body = crowd(g, S.fig('dragon_coil'), 22), headC = crowd(g, S.fig('dragon_head')), fleece = crowd(g, K.fleece(), 1, { cast: false }), charm = crowd(g, K.glint([0.9, 0.6, 1.0], 1), 14, { cast: false });
    const furrows = lats.map(() => { const d = S.decal({ colour: [0.46, 0.37, 0.28], power: 0.95, inner: 0.5, square: true, drape: [56, 3] }); g.add(d); return d; });
    const menAt = lats.flatMap((la, r) => [42.20, 42.31, 42.42].map(lo => P(lo + 0.012 * r, la)));
    const kingAt = new V(), medeaAt = new V(), teamAt = new V(), menMid = new V(), dragonAt = new V(), jasonAt = new V(), deck = new V(), bough = new V(), nose = new V(), q = new V(), tip = new V(), w = {}, v = {}, T = {}, T2 = {};
    const treeYaw = 2.3;                                                       // the bough the Fleece hangs on reaches west, towards whoever comes for it
    bough.set(OKP.x + Math.cos(treeYaw) * 0.52 * tree + Math.sin(treeYaw) * 0.14 * tree, OKP.y + 0.86 * tree, OKP.z - Math.sin(treeYaw) * 0.52 * tree + Math.cos(treeYaw) * 0.14 * tree);
    add({ key: keyOf('Aia'), centre: P(42.36, 42.32), radius: 0.075, group: g, head: P(42.22, 42.80), rest: 80, focus: new V(),
      leave() { aiaDone = false; },
      update({ t, local, p, fx, time }) {
        const s = size * p, south = facing(KD, FLD);
        S.aboard(0.34, 0.10, 0, deck); gangway(g, 0.28, run2, p);
        // the king and his terms
        dais.put(0, KD.x, KD.y, KD.z, south, 6 * U * p);
        const rage = ss(t, 34, 35);
        king.arms(0, 0, 1.3 * (ss(t, 3.6, 4.4) - ss(t, 5.4, 6.2)));            // he stretches his arm towards the field as he names the task
        king.put(0, KD.x, KD.y + 6 * U * p * 0.44, KD.z, turnTo(turnTo(south, facing(KD, JK), ss(t, 2.6, 3.4) - ss(t, 4.8, 5.6)), facing(KD, run2), rage), s * 1.08);
        above(kingAt, KD, 6 * U * 0.44 + s);
        // Medea: to his side with her charm, then to the dragon
        along([[7.2, M0], [8.4, MJ], [11.5, MJ], [13, MF], [27, MF], [30, OM], [33.8, OM], [36.0, run1], [37.7, run2]], t, w);
        const mOn = seg(t, 37.7, 39.1), give = ss(t, 8.6, 9.3) - ss(t, 10.9, 11.4), sing = ss(t, 30.4, 31.2) - ss(t, 32.4, 33.2);
        if (mOn > 0) leap(medea, 0, run2, deck, mOn, mOn < 1 ? s : 0, { to: SMALL });
        else walk(medea, 0, w, s * 0.97, t + 2, { yaw: t < 7.2 ? south : t > 8.4 && t < 11.5 ? facing(MJ, JK) : t > 13 && t < 27 ? facing(MF, FLD) : t > 30 && t < 33.8 ? facing(OM, OKP) : undefined,
          turn: t < 7.2 ? 1 : t < 11.5 ? ss(t, 8.4, 9.0) : t < 27 ? ss(t, 13, 13.6) : ss(t, 30, 30.6),
          arms: [1.25 * give + 2.2 * sing, 1.25 * give + 2.2 * sing] });       // she holds the ointment out to him; later she lifts her arms to the dragon and sings
        above(medeaAt, w, s);
        for (let k = 0; k < 14; k++) {                                         // her charm: first round Jason, then drifting to the dragon's eyes
          const a1 = ss(t, 8.6, 9.2) - ss(t, 10.9, 11.4), a2 = ss(t, 30.4, 31) - ss(t, 32.2, 32.8), an = time * 3 + k * TAU / 14, f = (time * 0.6 + k / 14) % 1;
          if (a1 > 0) charm.put(k, JK.x + Math.cos(an) * 5 * U, JK.y + (2 + 11 * ((k / 14 + time * 0.4) % 1)) * U, JK.z + Math.sin(an) * 5 * U, 0, 0.8 * U * p * a1);
          else if (a2 > 0) charm.put(k, lerp(OM.x, nose.x, f) + Math.sin(an) * 2 * U, lerp(OM.y + s, nose.y, f) + 3 * U * Math.sin(Math.PI * f), lerp(OM.z, nose.z, f) + Math.cos(an) * 2 * U, 0, 0.8 * U * p * a2 * Math.sin(Math.PI * f));
          else charm.hide(k);
        }
        // the bulls: they wait snorting fire, charge him, and are put to the plough
        const d = path.length * seg(t, 14.6, 19), yoked = ss(t, 14, 14.6), loose = ss(t, 19, 19.6);
        path.at(d, T); path.at(Math.max(0, d - 5 * U), v); path.at(Math.min(path.length, d + 5 * U), T2);
        const teamYaw = d > 0 && d < path.length ? facing(v, T2) : T.yaw, fwdX = Math.cos(teamYaw), fwdZ = -Math.sin(teamYaw);
        above(teamAt, T, s);
        for (let k = 0; k < 2; k++) {
          const side = k ? 1 : -1, wait = P(42.60, 42.30 + side * 0.028), meet = P(42.515, 42.30 + side * 0.022), after = P(42.575, 42.255 + side * 0.03);
          let x, z, yaw, pitch = 0, run = 0;
          if (t < 14) { const c = ss(t, 12.6, 13.9); x = lerp(wait.x, meet.x, c); z = lerp(wait.z, meet.z, c); yaw = facing(wait, meet); run = c > 0 && c < 1 ? 1 : 0; }
          else if (t < 19) { const tx = T.x + fwdX * 6 * U - fwdZ * side * 3.3 * U, tz = T.z + fwdZ * 6 * U + fwdX * side * 3.3 * U; x = lerp(meet.x, tx, yoked); z = lerp(meet.z, tz, yoked); yaw = turnTo(facing(wait, meet), teamYaw, yoked); run = d > 0 ? 0.6 : 0; }
          else { const tx = T.x + fwdX * 6 * U - fwdZ * side * 3.3 * U, tz = T.z + fwdZ * 6 * U + fwdX * side * 3.3 * U, c = ss(t, 19.4, 22); x = lerp(tx, after.x, c); z = lerp(tz, after.z, c); yaw = c > 0 && c < 1 ? facing({ x: tx, z: tz }, after) : c < 1 ? teamYaw : Math.PI; run = c > 0 && c < 1 ? 0.6 : 0; }
          bulls.gait(k, time * 9 + k * 2, 0.55 * Math.min(1, run));                // they go on their own legs
          bulls.put(k, x, gy(x, z), z, yaw, bs * p, pitch);
          const hot = (1 - ss(t, 14.0, 14.5)) * (0.75 + 0.25 * Math.sin(time * 9 + k * 2) + 0.9 * (ss(t, 12.6, 13) - ss(t, 13.9, 14.3)));
          breath.put(k, x + Math.cos(yaw) * bs * 0.98, gy(x, z) + bs * 0.50, z - Math.sin(yaw) * bs * 0.98, yaw, 5.5 * U * p * hot, -Math.PI / 2 - 0.1, 0, 1.2 + 0.4 * Math.sin(time * 21 + k));
        }
        plough.put(0, T.x - fwdX * 3 * U, gy(T.x, T.z), T.z - fwdZ * 3 * U, teamYaw, 9 * U * p * yoked);
        rows.forEach(([from, to], k) => {
          const f = clamp01((d - rowAt[k][0]) / (rowAt[k][1] - rowAt[k][0])), m = furrows[k], len = Math.abs(to.x - from.x) * f, cx = from.x + (to.x - from.x) * f / 2;
          m.visible = f > 0.01;
          m.position.set(cx, gy(cx, from.z), from.z); m.scale.set(len + 2 * U, 1, 3.2 * U);
          if (m.visible) m.lay(0.3 * U);
          m.material.uniforms.uPower.value = 0.95 * p * (1 - 0.5 * ss(t, 27, 30));
        });
        // Jason: before the king, against the bulls, behind the plough, among the earthborn, and at the oak
        const j0 = seg(t, 0.2, 1.6), took = ss(t, 33.2, 34), jOn = seg(t, 37.3, 38.7);
        const jm = [[1.6, J0], [3.6, JK], [11.6, JK], [13.0, JF], [14.6, JF]];
        if (t < 14.6) along(jm, t, w);
        else if (t < 19) { w.x = T.x - fwdX * 12 * U; w.z = T.z - fwdZ * 12 * U; w.yaw = teamYaw; w.go = d > 0 && d < path.length; w.d = d; w.v = path.length / 4.4; w.near = undefined; }
        else along([[19, rows[2][1]], [19.9, JW], [27, JW], [30.3, OJ], [32.6, OJ], [33.3, P(42.628, 42.352)], [34.0, P(42.628, 42.352)], [36.0, run1], [37.3, run2]], t, w);
        // his arms: out to the bulls' horns and then on the plough; back and over to throw the stone; up to the bough, and holding the Fleece high
        const grip = ss(t, 13.5, 14.1) - ss(t, 19.0, 19.5), cast = 2.7 * ss(t, 21.3, 22.0) - 2.1 * ss(t, 22.0, 22.25) - 0.6 * ss(t, 22.7, 23.5), hold = 2.75 * took;
        const arms = [1.05 * grip + cast + hold, 1.05 * grip + hold];
        if (j0 < 1) leap(jason, 0, deck, J0, j0, j0 > 0 ? s : 0, { from: SMALL });
        else if (jOn > 0) leap(jason, 0, run2, deck, jOn, jOn < 1 ? s : 0, { to: SMALL, arms });
        else walk(jason, 0, w, s, t, { yaw: t > 3.6 && t < 11.6 ? facing(JK, KD) : t > 13 && t < 14.6 ? 0 : t > 19.9 && t < 27 ? 0 : undefined, turn: t < 11.6 ? ss(t, 3.6, 4.2) : t < 14.6 ? ss(t, 13, 13.5) : ss(t, 19.9, 20.5), arms });
        above(jasonAt, j0 < 1 ? J0 : w, s * 1.2);
        for (let k = 0; k < 6; k++) { const f = (t * 2.2 + k / 6) % 1; teeth.put(k, w.x - fwdX * 5 * U * f + fwdZ * (k % 2 ? 2 : -2) * U * f, gy(w.x, w.z) + (7 + 3 * 4 * f * (1 - f) - 7 * f) * U, w.z - fwdZ * 5 * U * f - fwdX * (k % 2 ? 2 : -2) * U * f, k, t > 14.7 && t < 19 ? 0.9 * U * p : 0); }
        // the earthborn: up out of the furrows, and at each other's throats when the stone lands among them
        let mx = 0, mz = 0;
        menAt.forEach((at, k) => {
          const up = ss(t, 19.4 + 0.18 * k, 20.6 + 0.18 * k), foe = k === 8 ? menAt[7] : menAt[k % 2 ? k - 1 : k + 1], brawl = ss(t, 22.9, 23.6), down = seg(t, 24 + 0.28 * k, 24.65 + 0.28 * k), gone = ss(t, 26.4, 27.4);
          const march = 3 * U * ss(t, 21.2, 22) * (1 - brawl), x = at.x - march + (foe.x - at.x) * 0.12 * brawl, z = at.z + (foe.z - at.z) * 0.12 * brawl, yaw = turnTo(Math.PI, facing(at, foe), brawl);
          const tall = s * 0.95 * (up > 0 ? 1 : 0) * (1 - gone), mine = beat(t - 23.4, 1.3, 0.31 * k + (k % 2 ? 0.5 : 0));
          q.set(x, 0, z);
          if (down > 0) fallen(men, k, q, yaw, tall, down, { arm: -1.25 * (1 - down) });                      // one by one they go down, and the earth takes them back
          else if (brawl > 0) fight(men, k, q, yaw, tall, mine, (mine + 0.5) % 1, brawl, { thrust: true });   // spears levelled at each other
          else { men.gait(k, march / Math.max(0.8 * s, 1e-9) * TAU + k, march > 0.05 * U && march < 2.95 * U ? 0.4 : 0); men.arms(k, 0, 0); men.put(k, x, gy(x, z), z, Math.PI, tall, 0, 0, Math.max(up, 0.02)); }
          mx += x / 9; mz += z / 9;
        });
        above(menMid, q.set(mx, 0, mz), s);
        const th = seg(t, 22, 22.9);
        stone.put(0, lerp(JW.x, FLD.x, th), lerp(JW.y, FLD.y, th) + s + 16 * U * 4 * th * (1 - th), lerp(JW.z, FLD.z, th), th * 7, 2.4 * U * p * (th > 0 && t < 26.4 ? 1 : 0), th * 5);
        // the oak, the dragon wound about it, and the Fleece on its bough
        const dusk = ss(t, 27, 29.6), asleep = ss(t, 31, 32.4), wake = 1 - asleep;
        fx.night = Math.max(fx.night, 0.25 * dusk * p);
        oak.put(0, OKP.x, OKP.y - 0.5 * U, OKP.z, treeYaw, tree * p);
        const west = facing(OKP, OM), hx = OKP.x + Math.cos(west) * tree * 0.52 + Math.sin(time * 1.1) * 3 * U * wake, hz = OKP.z - Math.sin(west) * tree * 0.52 + Math.cos(time * 0.9) * 2.5 * U * wake - 5 * U;
        nose.set(hx, lerp(gy(hx, hz) + 1.8 * U, OKP.y + tree * (0.50 + 0.05 * Math.sin(time * 1.6)), wake), hz);
        for (let k = 0; k < 22; k++) {
          const f = k / 21, coil = Math.min(f / 0.76, 1), an = coil * 2.7 * TAU + 0.6, r = tree * (0.20 - 0.07 * coil);
          q.set(OKP.x + Math.cos(an) * r, OKP.y + tree * (0.02 + 0.60 * coil * coil), OKP.z + Math.sin(an) * r);
          if (k === 0) tip.copy(q);
          if (f > 0.76) { const n = (f - 0.76) / 0.24; q.lerp(nose, n); q.y += Math.sin(Math.PI * n) * 2.5 * U * wake; }
          body.put(k, q.x, q.y, q.z, an, (1.25 + 0.95 * Math.sin(Math.PI * Math.min(1, 0.25 + f))) * U * p);
        }
        headC.put(0, nose.x, nose.y, nose.z, west + 0.35 * Math.sin(time * 0.8) * wake, 8.5 * U * p, -0.25 * asleep - 0.1, 0.5 * asleep);
        above(dragonAt, nose, 6 * U);
        // he lifts it down, and they run for the ship
        const fx0 = lerp(bough.x, w.x, took), fz0 = lerp(bough.z, w.z, took), fy0 = lerp(bough.y, gy(w.x, w.z) + s * 1.5, took);
        fleece.put(0, fx0, fy0, fz0, lerp(treeYaw, w.yaw + Math.PI / 2, took), 9 * U * p * (jOn > 0.6 ? 0 : 1), 0, 0.03 * Math.sin(time * 1.3));
        if (!arguments[0].dry) aiaDone = t > 39.2;
        this.focus.copy(KD).lerp(FLD, ss(t, 11.5, 13)).lerp(OKP, ss(t, 27.5, 30)).lerp(S.shipAt, 0.8 * ss(t, 34.5, 37.5));
        if (Math.abs(local) < 0.34) fx.aim = this.focus;
        tell(this, t, local, [[0, kingAt, 'ne'], [7, medeaAt, 'ne'], [11.6, teamAt, 's', 60], [19.2, menMid, 's', 60], [27.2, dragonAt, 'nw'], [32.6, jasonAt, 'sw']]);
      } });
  }

  // ---- Afterword: what lies behind the tale
  {
    const g = S.group(), rivers = Object.values(S.rivers).map(r => r.map(([x, y]) => new V(x, gy(x, -y), -y)));
    const glints = crowd(g, K.glint(C.gold, 1), 66, { cast: false }), skins = crowd(g, K.skin(), 4, { tints: [[0.95, 0.93, 0.86]], cast: false });
    const washers = crowd(g, S.fig('washer'), 4);
    const traders = [[P(40.42, 41.74), P(41.38, 41.93)], [P(40.02, 42.52), P(40.86, 42.93)]].map(([from, to]) => ({ from, to, ship: S.vessel(0.5) }));
    const skinAt = [[0, 0.13], [0, 0.34], [1, 0.16], [2, 0.2]].map(([r, f]) => { const line = rivers[r], i = Math.floor(f * (line.length - 2)); return { at: line[i], yaw: facing(line[i], line[i + 1]) }; });
    const svaneti = skinAt[0].at, coast = new V(), argoAt = new V(), skinsAt = new V(), q = new V();
    add({ key: last + 1, centre: P(42.3, 42.5), radius: 0, group: g, also: traders.map(v => v.ship), head: P(43.25, 43.95), rest: 60, focus: new V(), dim: 0.08,
      update({ t, local, p, fx, time }) {
        // gold comes down the rivers of Svaneti
        for (let k = 0; k < 66; k++) {
          const line = rivers[k % rivers.length], f = (time * 0.045 + rnd(k, 1)) % 1 * (line.length - 1.001), i = Math.floor(f);
          q.copy(line[i]).lerp(line[i + 1], f - i);
          glints.put(k, q.x, q.y + 1.5 * U, q.z, k * 1.9, 1.7 * U * p * (0.3 + 0.7 * Math.pow(Math.abs(Math.sin(time * 1.5 + k * 1.3)), 3)));
        }
        // the Greek traders come in to Phasis and to Dioscurias
        traders.forEach((v, k) => {
          const f = ss(t, 0.5 + k, 11 + k), x = lerp(v.from.x, v.to.x, f), z = lerp(v.from.z, v.to.z, f);
          v.ship.visible = true;
          v.ship.position.set(x, -S.len * 0.5 * 0.010 + S.len * 0.0015 * Math.sin(time * 1.3 + k * 2), z);
          v.ship.rotation.set(0.03 * Math.sin(time * 0.9 + k), facing(v.from, v.to), 0.012 * Math.sin(time * 1.2 + k * 3));
          v.ship.scale.setScalar(S.len * 0.5 * p);
        });
        coast.set(traders[1].ship.position.x, 9 * U, traders[1].ship.position.z);
        // sheepskins in the streams: wool, then gold
        skinAt.forEach((sk, k) => {
          const gold = ss(t, 12.4 + 0.8 * k, 16.5 + 0.8 * k), size = 19 * U * p;
          skins.put(k, sk.at.x, sk.at.y + 1.2 * U, sk.at.z, sk.yaw, size);
          skins.tint(k, lerp(0.95, 1.0, gold), lerp(0.93, 0.76, gold), lerp(0.86, 0.20, gold));
          const wx = sk.at.x + Math.sin(sk.yaw) * 11 * U, wz = sk.at.z + Math.cos(sk.yaw) * 11 * U;
          const dip = 0.5 + 0.5 * Math.sin(time * 1.2 + k * 1.3);                   // bent over the stream, they lower the skin into it and draw it out
          washers.gait(k, 0, 0); washers.arms(k, -0.4 * dip, -0.4 * dip);
          washers.put(k, wx, gy(wx, wz), wz, facing({ x: wx, z: wz }, sk.at), 17 * U * p, -0.34 - 0.06 * dip);
        });
        above(argoAt, S.shipAt, 14 * U); above(skinsAt, svaneti, 12 * U);
        this.focus.copy(S.shipAt).lerp(coast, 0.6 * ss(t, 4.8, 6.6)).lerp(svaneti, ss(t, 11.8, 13.6));
        tell(this, t, local, [[0, argoAt, 'sw'], [5, coast, 'sw'], [12, skinsAt, 'ne']]);
      } });
  }

  // ---- from Aia on, the Fleece hangs at her masthead
  {
    const g = S.group(), prize = S.crowd(K.fleece(), 1, { parent: S.ship, cast: false });
    add({ key: keyOf('Aia'), centre: new V(), radius: 0, group: g, span: [-0.3, 2.7], also: [prize.mesh], crowds: [prize], dim: 0,
      update({ local, p, time }) {
        prize.put(0, 0.135, 0.405, 0, Math.PI / 2, aiaDone || local > 0.3 ? 0.17 * p : 0, 0, 0.06 * Math.sin(time * 1.5));
      } });
  }

  if (location.search.includes('lineup')) {
    // every piece of the kit, stood in rows on the sea beside the ship at Lemnos, to judge their shapes
    const g = S.group(), base = S.ll(24.86, 39.84), size = 10 * U;
    const pieces = [geo.hero, geo.jason, geo.heracles, geo.woman, S.fig('bull'), S.fig('boar'), S.fig('amazon'), S.fig('rock_a'), S.fig('crag'), S.fig('medea'), S.fig('jason_sword'), S.fig('dolion'), S.fig('aeetes'), S.fig('pelias'), S.fig('hypsipyle'), S.fig('prometheus'), S.fig('oak'), K.flame(), K.puff(), BARROW.piece, S.fig('furnace'), S.fig('anvil'), S.fig('stoker'), K.reed(),
      S.fig('dragon_head'), K.fleece(), K.dais(), K.plough(), K.shield(), K.dart(), K.jar(), K.bolt(), K.skin(), S.fig('dragon_coil'), K.glint(), K.logs(), K.oar(), K.spade(), K.bier(S.fig('bearer').userData.hands.right[2]), S.fig('bearer'), S.fig('digger')];
    const crowds = pieces.map(q => crowd(g, q));
    add({ key: 2, centre: base.clone().add(new V(0.03, 0, 0)), radius: 0.09, group: g, update({ p }) {
      crowds.forEach((c, i) => c.put(0, base.x - 0.055 + (i % 9) * 0.016, 0.0001, base.z + 0.028 + Math.floor(i / 9) * 0.02, -0.5, size * p));
    } });
  }
  return scenes;
}
