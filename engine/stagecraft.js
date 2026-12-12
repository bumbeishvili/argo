// What every story's scenes are made of: the shared ways of acting on the map. A story's scenes.js calls
// stagecraft(S) with the stage the engine hands it (see engine.js) and takes what it needs from what comes back.
//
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
//   fx     what it asks of the engine this frame: night, flash, shake, furl, wind, rough, calm, gold, aim;
//          out: how far along her road beyond where the story has her the ship is to be (km), for a scene that
//          sends her out and brings her back; gone: the ship is not drawn, for a scene that shows her another way
// It sets this.say = { i, beats } (see tell) to have the lines of the stop's text up to line i shown, each beside its own place.
//
// Places are longitude and latitude (P), sizes are kilometres of map (U). The pieces come from kit.js.
// add(scene) puts a scene on stage; `scenes` is the list the story hands back to the engine.
export function stagecraft(S) {
  const { K, THREE } = S, C = K.C, U = S.km, V = THREE.Vector3;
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

  return { K, THREE, C, U, V, TAU, clamp01, lerp, sm, seg, ss, bump, gy, P, near, facing, turnTo, rnd, scenes, crowd, add, along, place, walk, stand, ARM, handOf, HAIL, LOW, wave, blow, beat, fight, lyingAt, FALL, fallen, lies, LAND, REACH, G, railP, railM, SEAT, gangway, leap, SMALL, wayFrom, wayAt, gone, nearer, inTurn, TURN, homeBy, seen, smoke, plume, fire, tell, above };
}
