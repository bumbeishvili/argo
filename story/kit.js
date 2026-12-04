// The playing pieces of the story: small painted figures that stand on the map beside the ship.
//
// Everything here is built from numbers, like the ship. A piece is one mesh; it faces +x, stands on
// y = 0 and a person is 1 unit tall. Each vertex carries
//   aColour   sRGB 0..1
//   aSurface  roughness, and how much sky it sees (front, back)
//   aFx       glow (1 = lit from within, like fire), tint (1 = takes the colour given to each copy),
//             flap (how far along a wing the vertex is; 0 = does not flap)
import * as THREE from 'three';

const V3 = THREE.Vector3;

export const C = {      // the same thin washes as the sculpted figures (tools/build_figures.py): nothing purer than the sheet's own inks
  white: [0.88, 0.85, 0.78], linen: [0.82, 0.78, 0.68], skin: [0.72, 0.60, 0.50], hair: [0.25, 0.20, 0.16], grey: [0.66, 0.64, 0.60],
  bronze: [0.66, 0.54, 0.34], gold: [0.94, 0.75, 0.30], red: [0.58, 0.25, 0.19], purple: [0.45, 0.29, 0.33], blue: [0.42, 0.46, 0.50],
  green: [0.42, 0.47, 0.32], dark: [0.22, 0.20, 0.18], wood: [0.48, 0.38, 0.28], stone: [0.58, 0.55, 0.50], clay: [0.70, 0.52, 0.38],
  lion: [0.70, 0.57, 0.37], leaf: [0.40, 0.45, 0.28], earth: [0.48, 0.42, 0.33], horn: [0.84, 0.79, 0.68], fire: [1.0, 0.52, 0.12], flame: [1.0, 0.86, 0.38],
  iron: [0.36, 0.36, 0.36],
};
export const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
export const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** A placement: where, turned how (x, then z, then y: roll, pitch, heading), and how large. */
export function at(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YZX')), new V3(sx, sy, sz));
}
const I = () => new THREE.Matrix4();

// ---- a little noise, for rocks and leaves
const hash3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), f = t => t * t * (3 - 2 * t);
  const u = f(x - xi), v = f(y - yi), w = f(z - zi), L = (a, b, t) => a + (b - a) * t;
  return L(L(L(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), u), L(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), u), v),
           L(L(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), u), L(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), u), v), w);
}
export const rnd = (i, k = 0) => hash3(i * 1.37 + 0.21, k * 2.71 + 0.63, i * 0.59 + k);

/** Collects shapes into one mesh. */
export class Build {
  constructor() { this.p = []; this.n = []; this.c = []; this.s = []; this.f = []; this.i = []; this.count = 0; }

  /** Add a three.js geometry, placed by `m`, painted `colour` (an sRGB triple, or a function of the vertex). */
  add(geo, m, colour, o = {}) {
    const pos = geo.attributes.position, nor = geo.attributes.normal, nm = new THREE.Matrix3().getNormalMatrix(m);
    const rough = o.rough ?? 0.8, glow = o.glow ?? 0, tint = o.tint ?? 0, base = this.count, v = new V3(), nn = new V3();
    for (let k = 0; k < pos.count; k++) {
      v.fromBufferAttribute(pos, k);
      const col = typeof colour === 'function' ? colour(v) : colour, flap = typeof o.flap === 'function' ? o.flap(v) : 0;
      v.applyMatrix4(m);
      nn.fromBufferAttribute(nor, k).applyMatrix3(nm).normalize();
      this.p.push(v.x, v.y, v.z); this.n.push(nn.x, nn.y, nn.z); this.c.push(col[0], col[1], col[2]);
      this.s.push(rough); this.f.push(glow, tint, flap);
    }
    if (geo.index) for (let k = 0; k < geo.index.count; k++) this.i.push(base + geo.index.getX(k));
    else for (let k = 0; k < pos.count; k++) this.i.push(base + k);
    this.count += pos.count;
    geo.dispose();
    return this;
  }
  box(w, h, d, m, c, o) { return this.add(new THREE.BoxGeometry(w, h, d), m, c, o); }
  /** A cylinder standing on its middle: radius at the top, at the bottom, height. */
  cyl(top, bottom, h, m, c, o, seg = 9) { return this.add(new THREE.CylinderGeometry(top, bottom, h, seg, 1), m, c, o); }
  cone(r, h, m, c, o, seg = 7) { return this.add(new THREE.ConeGeometry(r, h, seg, 1), m, c, o); }
  ball(r, m, c, o, ws = 10, hs = 7) { return this.add(new THREE.SphereGeometry(r, ws, hs), m, c, o); }
  /** Turned on a lathe: [radius, height] pairs from the foot up; optionally only part of the way round. */
  lathe(pts, m, c, o, seg = 12, from = 0, sweep = Math.PI * 2) {
    return this.add(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), seg, from, sweep), m, c, o);
  }
  /** A round rod through points, with a radius at each. */
  tube(pts, radii, c, o, seg = 6) {
    const P = pts.map(q => new V3(...q)), n = P.length, pos = [], idx = [], t = new V3(), a = new V3(), b = new V3();
    for (let k = 0; k < n; k++) {
      t.copy(P[Math.min(k + 1, n - 1)]).sub(P[Math.max(k - 1, 0)]).normalize();
      a.set(0, 1, 0); if (Math.abs(t.y) > 0.9) a.set(1, 0, 0);
      a.cross(t).normalize(); b.crossVectors(t, a);
      const r = Array.isArray(radii) ? radii[k] : radii;
      for (let j = 0; j < seg; j++) {
        const th = j / seg * Math.PI * 2, cs = Math.cos(th) * r, sn = Math.sin(th) * r;
        pos.push(P[k].x + a.x * cs + b.x * sn, P[k].y + a.y * cs + b.y * sn, P[k].z + a.z * cs + b.z * sn);
      }
    }
    for (let k = 0; k < n - 1; k++) for (let j = 0; j < seg; j++) {
      const p0 = k * seg + j, p1 = k * seg + (j + 1) % seg, q0 = p0 + seg, q1 = p1 + seg;
      idx.push(p0, q0, p1, p1, q0, q1);
    }
    for (const [k, flip] of [[0, false], [n - 1, true]]) {       // closed ends
      const c0 = pos.length / 3; pos.push(P[k].x, P[k].y, P[k].z);
      for (let j = 0; j < seg; j++) { const p0 = k * seg + j, p1 = k * seg + (j + 1) % seg; if (flip) idx.push(c0, p0, p1); else idx.push(c0, p1, p0); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return this.add(g, I(), c, o);
  }
  /** Everything another builder holds, placed by `m`. */
  merge(other, m) {
    const nm = new THREE.Matrix3().getNormalMatrix(m), v = new V3(), base = this.count;
    for (let k = 0; k < other.count; k++) {
      v.set(other.p[k * 3], other.p[k * 3 + 1], other.p[k * 3 + 2]).applyMatrix4(m); this.p.push(v.x, v.y, v.z);
      v.set(other.n[k * 3], other.n[k * 3 + 1], other.n[k * 3 + 2]).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
    }
    this.c.push(...other.c); this.s.push(...other.s); this.f.push(...other.f);
    for (const k of other.i) this.i.push(base + k);
    this.count += other.count;
    return this;
  }
  /** The finished mesh data. Low parts of a piece see less sky, so they come out a little darker. */
  done(o = {}) {
    const g = new THREE.BufferGeometry(), n = this.count, surf = new Float32Array(n * 3);
    let lo = Infinity, hi = -Infinity;
    for (let k = 0; k < n; k++) { lo = Math.min(lo, this.p[k * 3 + 1]); hi = Math.max(hi, this.p[k * 3 + 1]); }
    const span = Math.max(hi - lo, 1e-6) * (o.shade ?? 0.4);
    for (let k = 0; k < n; k++) {
      const t = Math.min(1, (this.p[k * 3 + 1] - lo) / span), seen = o.shade === 0 ? 1 : 0.5 + 0.5 * t * t * (3 - 2 * t);
      surf[k * 3] = this.s[k]; surf[k * 3 + 1] = seen; surf[k * 3 + 2] = seen;
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('aColour', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aSurface', new THREE.BufferAttribute(surf, 3));
    g.setAttribute('aFx', new THREE.Float32BufferAttribute(this.f, 3));
    g.setIndex(this.i);
    return g;
  }
}

// ---------------------------------------------------------------- people

const ARMS = {
  down: s => [[0.0, 0.59, s * 0.205], [0.035, 0.45, s * 0.19]],
  up: s => [[0.03, 0.87, s * 0.235], [0.05, 1.06, s * 0.19]],
  fwd: s => [[0.13, 0.66, s * 0.175], [0.28, 0.72, s * 0.12]],
  out: s => [[0.0, 0.76, s * 0.28], [0.0, 0.79, s * 0.42]],
  hold: s => [[0.06, 0.60, s * 0.215], [0.15, 0.63, s * 0.225]],
  high: s => [[0.10, 0.84, s * 0.20], [0.24, 0.98, s * 0.16]],
};

/**
 * A figure, 1 tall, facing +x. Options (all optional):
 *   robe, skin, hair   colours            long    a robe to the ground (else a short tunic and legs)
 *   tint    the robe takes each copy's own colour       right, left   arm poses: down up fwd out hold high
 *   helmet, crest (colour), crown, beard, cloak (colour), lion, belt (colour), veil
 *   spear, shield (colour), club, staff, jar, lyre, bow, torch, sword
 */
export function personParts(o = {}) {
  const b = new Build(), robe = o.robe || C.white, skin = o.skin || C.skin, hair = o.hair || C.hair, cloth = { tint: o.tint ? 1 : 0, rough: 0.9 };
  if (o.long) b.lathe([[0.215, 0.0], [0.20, 0.10], [0.155, 0.40], [0.125, 0.57], [0.16, 0.70], [0.14, 0.775], [0.062, 0.815], [0.0, 0.82]], I(), robe, cloth);
  else {
    for (const z of [-0.075, 0.075]) b.cyl(0.052, 0.042, 0.40, at(0, 0.20, z), skin, {}, 7);
    b.lathe([[0.0, 0.33], [0.20, 0.335], [0.17, 0.46], [0.13, 0.58], [0.165, 0.70], [0.14, 0.775], [0.062, 0.815], [0.0, 0.82]], I(), robe, cloth);
  }
  if (o.belt) b.cyl(0.137, 0.137, 0.04, at(0, 0.575, 0), o.belt, { rough: 0.5 }, 10);
  if (o.cloak || o.lion) b.lathe([[0.245, 0.14], [0.215, 0.45], [0.20, 0.72], [0.11, 0.83]], I(), o.lion ? C.lion : o.cloak, { rough: 0.9 }, 8, Math.PI, Math.PI);
  // head
  b.ball(0.105, at(0, 0.915, 0), skin, {}, 10, 8);
  if (o.helmet) {
    b.add(new THREE.SphereGeometry(0.119, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.56), at(-0.004, 0.928, 0), C.bronze, { rough: 0.32 });
    if (o.crest) b.add(new THREE.CylinderGeometry(0.155, 0.155, 0.032, 12, 1, false, 0, Math.PI), at(-0.02, 0.975, 0, 0, 0, Math.PI / 2), o.crest, { rough: 0.8 });
  } else if (o.lion) {
    b.add(new THREE.SphereGeometry(0.128, 9, 6, 0, Math.PI * 2, 0, Math.PI * 0.6), at(-0.015, 0.93, 0, 0, 0, 0.3), C.lion, { rough: 0.9 });
    for (const z of [-0.07, 0.07]) b.cone(0.03, 0.05, at(-0.03, 1.055, z), C.lion, {}, 5);
  } else {
    b.add(new THREE.SphereGeometry(0.113, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.52), at(-0.012, 0.925, 0, 0, 0, 0.28), hair, { rough: 0.9 });
    if (o.long || o.veil) b.ball(0.085, at(-0.075, 0.855, 0, 0, 0, 0, 1, 1.5, 1.15), o.veil || hair, { rough: 0.9 }, 8, 6);
  }
  if (o.beard) b.ball(0.058, at(0.062, 0.862, 0, 0, 0, 0, 1, 1.25, 1.15), hair, { rough: 0.9 }, 7, 5);
  if (o.crown) {
    b.cyl(0.098, 0.092, 0.045, at(0, 1.015, 0), C.gold, { rough: 0.3, glow: 0.12 }, 10);
    for (let k = 0; k < 6; k++) b.cone(0.02, 0.06, at(0.093 * Math.cos(k * 1.047), 1.06, 0.093 * Math.sin(k * 1.047)), C.gold, { rough: 0.3, glow: 0.12 }, 4);
  }
  // arms
  const hands = {};
  for (const [side, s] of [['right', 1], ['left', -1]]) {
    const pose = o[side] || (side === 'right' && (o.spear || o.staff) ? 'hold' : side === 'right' && (o.club || o.torch || o.sword) ? 'up' : side === 'left' && (o.bow || o.lyre) ? 'fwd' : 'down');
    const [elbow, hand] = ARMS[pose](s);
    b.tube([[0.0, 0.745, s * 0.155], elbow, hand], [0.047, 0.04, 0.034], skin, {}, 6);
    b.ball(0.042, at(...hand), skin, {}, 6, 5);
    hands[side] = hand;
  }
  const R = hands.right, L = hands.left;
  if (o.spear) {
    b.cyl(0.013, 0.013, 1.5, at(R[0], 0.75, R[2] + 0.02), C.wood, {}, 5);
    b.cone(0.032, 0.13, at(R[0], 1.565, R[2] + 0.02), C.bronze, { rough: 0.3 }, 5);
  }
  if (o.staff) { b.cyl(0.016, 0.02, 1.2, at(R[0], 0.60, R[2] + 0.02), C.wood, {}, 5); b.ball(0.04, at(R[0], 1.22, R[2] + 0.02), C.wood, {}, 6, 5); }
  if (o.club) b.tube([R, [R[0] - 0.10, R[1] + 0.22, R[2] - 0.01], [R[0] - 0.22, R[1] + 0.42, R[2] - 0.03]], [0.03, 0.055, 0.09], C.wood, {}, 7);
  if (o.sword) { b.box(0.03, 0.42, 0.012, at(R[0], R[1] + 0.22, R[2]), C.grey, { rough: 0.25 }); b.box(0.02, 0.03, 0.10, at(R[0], R[1] + 0.02, R[2]), C.bronze, { rough: 0.3 }); }
  if (o.torch) {
    b.cyl(0.016, 0.016, 0.34, at(R[0], R[1] + 0.12, R[2]), C.wood, {}, 5);
    b.cone(0.07, 0.22, at(R[0], R[1] + 0.40, R[2]), C.fire, { glow: 1 }, 6);
    b.cone(0.04, 0.14, at(R[0], R[1] + 0.37, R[2]), C.flame, { glow: 1 }, 5);
  }
  if (o.shield) {
    b.cyl(0.215, 0.215, 0.035, at(0.07, 0.60, -0.255, Math.PI / 2, 0, 0), o.shield, { rough: 0.38 }, 14);
    b.ball(0.055, at(0.07, 0.60, -0.275, 0, 0, 0, 1, 1, 0.6), C.bronze, { rough: 0.3 }, 7, 5);
  }
  if (o.jar) b.lathe([[0.035, 0.0], [0.085, 0.07], [0.075, 0.15], [0.03, 0.19], [0.048, 0.235]], at(0.01, 0.80, -0.20), C.clay, { rough: 0.6 }, 8);
  if (o.lyre) b.add(new THREE.TorusGeometry(0.085, 0.015, 5, 10, Math.PI), at(L[0] + 0.02, L[1] + 0.02, L[2], 0, Math.PI / 2, Math.PI), C.gold, { rough: 0.35, glow: 0.1 });
  if (o.bow) b.add(new THREE.TorusGeometry(0.24, 0.013, 4, 10, Math.PI), at(L[0] + 0.01, L[1], L[2], 0, 0, -Math.PI / 2), C.wood, {});
  return b;
}
export const person = o => personParts(o).done();

// ---------------------------------------------------------------- beasts

/** A four-legged beast facing +x. Options: colour, dark, length, leg, bulk, neck, neckUp, head, horns, tusks, mane, bristle, hump, rough, tail */
export function beastParts(o = {}) {
  const b = new Build(), c = o.colour || [0.36, 0.25, 0.17], dark = o.dark || mul(c, 0.62), g = { rough: o.rough ?? 0.8 };
  const L = o.length ?? 1.0, leg = o.leg ?? 0.42, bulk = o.bulk ?? 0.23, top = leg + bulk * 1.75, mid = leg + bulk * 0.9;
  b.ball(1, at(0, mid, 0, 0, 0, 0, L * 0.5, bulk, bulk * 0.84), c, g, 12, 8);
  if (o.hump) b.ball(1, at(L * 0.24, mid + bulk * 0.5, 0, 0, 0, 0, L * 0.24, bulk * 0.8, bulk * 0.74), c, g, 10, 7);
  const lr = o.legR ?? 0.058;
  for (const [x, z] of [[L * 0.34, 1], [L * 0.34, -1], [-L * 0.34, 1], [-L * 0.34, -1]]) {
    b.cyl(lr * 1.15, lr * 0.75, leg + bulk * 0.5, at(x, (leg + bulk * 0.5) / 2, z * bulk * 0.56), c, g, 6);
    b.cyl(lr * 0.86, lr * 0.95, 0.07, at(x, 0.035, z * bulk * 0.56), dark, { rough: o.hoof ?? 0.6 }, 6);
  }
  const na = o.neckUp ?? 0.5, nl = o.neck ?? 0.22, nx = L * 0.40, ny = mid + bulk * 0.35, hx = nx + nl * Math.cos(na), hy = ny + nl * Math.sin(na), hs = o.head ?? 0.19;
  b.tube([[nx - 0.08, ny - 0.03, 0], [hx, hy, 0]], [bulk * 0.66, hs * 0.62], c, g, 8);
  const ht = o.headTilt ?? -0.45;                       // nose down
  b.ball(1, at(hx + hs * 0.42 * Math.cos(ht), hy + hs * 0.42 * Math.sin(ht), 0, 0, 0, ht, hs, hs * 0.60, hs * 0.58), c, g, 10, 7);
  const sx = hx + hs * 1.05 * Math.cos(ht), sy = hy + hs * 1.05 * Math.sin(ht);
  b.ball(1, at(sx, sy, 0, 0, 0, ht, hs * 0.42, hs * 0.36, hs * 0.38), o.snout || dark, g, 8, 6);
  for (const z of [-1, 1]) {
    b.cone(hs * 0.16, hs * 0.42, at(hx - hs * 0.05, hy + hs * 0.55, z * hs * 0.42, z * 0.5, 0, 0.3), dark, g, 5);          // ears
    if (o.horns) b.tube([[hx + hs * 0.08, hy + hs * 0.42, z * hs * 0.34], [hx + hs * 0.14, hy + hs * 0.95, z * hs * 0.92], [hx + hs * 0.62, hy + hs * 1.42, z * hs * 0.80]], [hs * 0.17, hs * 0.13, hs * 0.03], o.horns, { rough: 0.4 }, 6);
    if (o.tusks) b.cone(hs * 0.09, hs * 0.5, at(sx - hs * 0.08, sy + hs * 0.14, z * hs * 0.34, z * -0.35, 0, 0.5), C.horn, { rough: 0.4 }, 5);
  }
  if (o.mane) b.box(nl * 1.25, hs * 0.5, 0.035, at((nx + hx) / 2 - 0.05, (ny + hy) / 2 + bulk * 0.52, 0, 0, 0, na), o.mane, { rough: 0.95 });
  if (o.bristle) b.box(L * 0.8, 0.10, 0.03, at(-0.02, top - 0.01, 0), o.bristle, { rough: 0.95 });
  const tl = o.tail ?? 0.3;
  b.tube([[-L * 0.48, mid + bulk * 0.45, 0], [-L * 0.5 - tl * 0.5, mid + bulk * 0.2, 0], [-L * 0.5 - tl * 0.7, mid - tl * 0.6, 0]], [0.035, 0.03, o.tailTip ?? 0.045], o.tailColour || dark, g, 5);
  return b;
}
export const bull = () => beastParts({ colour: C.bronze, dark: mul(C.bronze, 0.55), rough: 0.34, hoof: 0.3, length: 1.3, leg: 0.34, bulk: 0.30, hump: true, neck: 0.16, neckUp: 0.15, head: 0.22, headTilt: -0.7,
  horns: C.horn, snout: mul(C.bronze, 0.6), tail: 0.34 }).done();
export const boar = () => beastParts({ colour: [0.27, 0.20, 0.15], length: 1.0, leg: 0.22, bulk: 0.25, hump: true, neck: 0.10, neckUp: -0.1, head: 0.24, headTilt: -0.5, tusks: true,
  bristle: [0.12, 0.10, 0.09], tail: 0.16, tailTip: 0.02 }).done();
export const ram = (fleece = C.gold) => {
  const b = beastParts({ colour: fleece, dark: mul(C.gold, 0.5), length: 0.9, leg: 0.26, bulk: 0.25, neck: 0.14, neckUp: 0.6, head: 0.15, horns: C.horn, tail: 0.1, rough: 0.5 });
  return b.done();
};
/** A horse with its rider. */
export function rider(o = {}) {
  const b = beastParts({ colour: o.horse || [0.42, 0.27, 0.16], length: 1.15, leg: 0.50, bulk: 0.20, neck: 0.36, neckUp: 0.95, head: 0.17, headTilt: -0.75,
    mane: mul(o.horse || [0.42, 0.27, 0.16], 0.45), tail: 0.42, tailTip: 0.07, tailColour: mul(o.horse || [0.42, 0.27, 0.16], 0.45) });
  b.merge(personParts(o), at(-0.06, 0.50, 0, 0, 0, 0, 0.86));
  return b.done();
}

// ---------------------------------------------------------------- birds

/** A bird, wings spread, 1.3 across. Its wings beat in the shader: each copy with its own moment and speed. */
export function bird(o = {}) {
  const b = new Build(), c = o.colour || [0.20, 0.18, 0.17], wing = o.wing || c;
  b.ball(1, at(0, 0, 0, 0, 0, 0, 0.27, 0.085, 0.095), c, {}, 8, 6);
  b.ball(0.072, at(0.255, 0.035, 0), o.head || c, {}, 7, 5);
  b.cone(0.03, 0.13, at(0.37, 0.025, 0, 0, 0, -Math.PI / 2), o.beak || [0.85, 0.62, 0.2], { rough: 0.4 }, 5);
  // the tail: a flat wedge
  const tail = new THREE.BufferGeometry();
  tail.setAttribute('position', new THREE.Float32BufferAttribute([-0.20, 0.01, 0.045, -0.20, 0.01, -0.045, -0.47, 0.0, -0.12, -0.47, 0.0, 0.12], 3));
  tail.setIndex([0, 1, 2, 0, 2, 3]); tail.computeVertexNormals();
  b.add(tail, I(), o.tail || c, {});
  for (const s of [1, -1]) {
    const pos = [], idx = [], n = 5;
    for (let k = 0; k <= n; k++) {
      const f = k / n, z = s * (0.07 + 0.58 * f), chord = 0.30 * (1 - 0.72 * f * f), lead = 0.13 - 0.16 * f * f;
      pos.push(lead, 0.02, z, lead - chord, 0.02, z);
    }
    for (let k = 0; k < n; k++) { const a = k * 2; if (s > 0) idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); else idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    b.add(g, I(), v => (Math.abs(v.z) > 0.42 && o.tip) ? o.tip : wing, { flap: v => Math.sign(v.z) * Math.max(Math.abs(v.z) - 0.07, 0), rough: o.wingRough ?? 0.8 });
  }
  return b.done({ shade: 0 });
}

// ---------------------------------------------------------------- rocks, trees, fire and the rest

/** A rough rock, about 1 high and `wide` across, standing on y = 0. Faceted, as cut stone is. */
export function rock(seed = 1, o = {}) {
  const g = new THREE.IcosahedronGeometry(1, o.detail ?? 3), pos = g.attributes.position, v = new V3(), wide = o.wide ?? 0.8, col = [];
  const lo = o.dark || [0.20, 0.185, 0.17], hi = o.light || [0.56, 0.52, 0.45];
  for (let k = 0; k < pos.count; k++) {
    v.fromBufferAttribute(pos, k).normalize();
    const r = 0.72 + 0.50 * noise3(v.x * 1.6 + seed, v.y * 1.6, v.z * 1.6 + seed * 0.37) + 0.20 * noise3(v.x * 4.1, v.y * 4.1 + seed, v.z * 4.1) + (o.crag ?? 0) * Math.max(0, v.y) * noise3(v.x * 3 + seed, 0, v.z * 3);
    const y = Math.max(v.y * r * 0.62 + 0.42, 0);
    pos.setXYZ(k, v.x * r * wide * (1 - 0.25 * y), y, v.z * r * wide * (1 - 0.25 * y));
    const t = Math.min(1, Math.max(0, 0.15 + 0.75 * y + 0.5 * (noise3(v.x * 5 + seed, v.y * 5, v.z * 5) - 0.5)));
    col.push(mixc(lo, hi, t));
  }
  g.computeVertexNormals();
  let k = 0;
  return new Build().add(g, I(), () => col[k++], { rough: 0.9 }).done({ shade: 0.3 });
}

/** An oak, about 1.5 high. */
export function oak() {
  const b = new Build();
  b.tube([[0, 0, 0], [0.02, 0.35, 0.02], [-0.03, 0.72, 0.0], [0.02, 0.98, -0.02]], [0.115, 0.085, 0.07, 0.05], C.wood, { rough: 0.9 }, 8);
  b.tube([[-0.02, 0.62, 0], [0.28, 0.82, 0.10], [0.52, 0.86, 0.14]], [0.05, 0.04, 0.025], C.wood, { rough: 0.9 }, 6);       // the bough the fleece hangs on
  b.tube([[0, 0.7, 0], [-0.26, 0.92, -0.14]], [0.05, 0.03], C.wood, { rough: 0.9 }, 6);
  const blobs = [[0.0, 1.22, 0.0, 0.40], [0.30, 1.06, 0.16, 0.27], [-0.32, 1.10, -0.14, 0.29], [0.06, 1.14, -0.32, 0.27], [-0.10, 1.12, 0.32, 0.27], [0.16, 1.44, -0.06, 0.25], [-0.18, 1.42, 0.10, 0.24]];
  blobs.forEach(([x, y, z, r], i) => {
    const g = new THREE.IcosahedronGeometry(r, 1), pos = g.attributes.position, v = new V3();
    for (let k = 0; k < pos.count; k++) { v.fromBufferAttribute(pos, k); const s = 0.82 + 0.36 * noise3(v.x * 6 + i, v.y * 6, v.z * 6); pos.setXYZ(k, v.x * s, v.y * s * 0.86, v.z * s); }
    g.computeVertexNormals();
    b.add(g, at(x, y, z), q => mixc(mul(C.leaf, 0.75), mul(C.leaf, 1.5), Math.min(1, Math.max(0, 0.5 + q.y / r * 0.5))), { rough: 0.95 });
  });
  return b.done({ shade: 0.25 });
}

/** The fleece: a ram's hide, hung up; bright gold. Hangs from y = 0 downwards. */
export function fleece() {
  const b = new Build(), gold = { rough: 0.4, glow: 0.55 };
  b.ball(1, at(0, -0.24, 0, 0, 0, 0, 0.06, 0.26, 0.17), C.gold, gold, 9, 7);
  for (const [y, z] of [[-0.10, 0.17], [-0.10, -0.17], [-0.40, 0.15], [-0.40, -0.15]]) b.ball(1, at(0, y, z, 0, 0, 0, 0.045, 0.07, 0.085), C.gold, gold, 6, 5);
  b.ball(1, at(0.015, -0.01, 0, 0, 0, 0, 0.05, 0.075, 0.065), C.gold, gold, 6, 5);                                    // the head
  for (const z of [-1, 1]) b.add(new THREE.TorusGeometry(0.045, 0.014, 4, 8, Math.PI * 1.5), at(0.03, 0.0, z * 0.075, 0, Math.PI / 2, 0), mul(C.gold, 0.8), gold);   // horns
  for (let k = 0; k < 16; k++) b.ball(0.045, at(0.05, -0.08 - 0.34 * rnd(k, 1), (rnd(k, 2) - 0.5) * 0.26), mul(C.gold, 0.9 + 0.2 * rnd(k, 3)), gold, 5, 4);        // curls
  return b.done({ shade: 0 });
}

/** A fire, 1 high: tongues of flame, pale at the root and red at the tip; the scene makes it flicker by stretching the piece. */
export function flame() {
  const b = new Build(), g = { glow: 1, rough: 1 };
  const heat = v => { const t = Math.min(1, Math.max(0, v.y)); return t < 0.35 ? mixc([1.0, 0.95, 0.70], [1.0, 0.72, 0.22], t / 0.35) : mixc([1.0, 0.72, 0.22], [0.86, 0.26, 0.06], (t - 0.35) / 0.65); };
  const tongue = [[0.02, 0.0], [0.17, 0.08], [0.24, 0.22], [0.20, 0.42], [0.11, 0.66], [0.04, 0.86], [0.0, 1.0]];
  b.lathe(tongue, I(), heat, g, 12);
  b.lathe(tongue, at(0.16, 0, -0.05, 0, 0, -0.30, 0.62), heat, g, 10);
  b.lathe(tongue, at(-0.15, 0, 0.07, 0.2, 0, 0.34, 0.55), heat, g, 10);
  b.lathe(tongue, at(-0.02, 0, -0.16, -0.32, 0, 0, 0.5), heat, g, 10);
  const geo = b.done({ shade: 0 });
  geo.userData.soft = true;
  return geo;
}
/** Firewood for under it. */
export function logs() {
  const b = new Build();
  for (let k = 0; k < 5; k++) b.cyl(0.07, 0.07, 0.8, at(0, 0.07, 0, Math.PI / 2, k * 1.25, 0), mul(C.wood, 0.7), {}, 5);
  return b.done({ shade: 0 });
}
/** A puff of smoke, cloud or spray: a soft lumpy ball of radius 1 (the page draws it thinning towards its outline). */
export function puff(colour = [0.80, 0.78, 0.74], seed = 0) {
  const g = new THREE.SphereGeometry(1, 16, 11), pos = g.attributes.position, v = new V3();
  for (let k = 0; k < pos.count; k++) {
    v.fromBufferAttribute(pos, k);
    const s = 0.74 + 0.50 * noise3(v.x * 1.7 + seed, v.y * 1.7, v.z * 1.7) + 0.12 * noise3(v.x * 4.3, v.y * 4.3 + seed, v.z * 4.3);
    pos.setXYZ(k, v.x * s, v.y * s * 0.9, v.z * s);
  }
  g.computeVertexNormals();
  const geo = new Build().add(g, I(), colour, { rough: 1 }).done({ shade: 0 });
  geo.userData.soft = true;
  return geo;
}
/** A gangplank, 1 long from its foot (at the origin) towards +x, with battens to tread on. */
export function plank() {
  const b = new Build();
  b.box(1, 0.012, 0.085, at(0.5, 0, 0), mul(C.wood, 1.15), { rough: 0.85 });
  for (let k = 1; k < 12; k++) b.box(0.012, 0.012, 0.085, at(k / 12, 0.012, 0), mul(C.wood, 0.85), { rough: 0.85 });
  return b.done({ shade: 0 });
}
// A bier, in the heights of those who carry it (a person is 1): two poles so long, with a cloth slung between them
// over the length of the bed, hanging `sag` below the poles in the middle, where the body lies. The bearers hold
// the poles `grip` from the middle.
export const BIER = { long: 1.56, bed: 1.04, grip: 0.72, sag: 0.20 };
/** A bier: its poles lie along x at y = 0, `half` to either side (as far apart as its bearers' hands). Made less
    tall, its cloth hangs less deep: laid on the ground it goes slack. */
export function bier(half) {
  const b = new Build(), L = BIER.long / 2, cloth = new THREE.PlaneGeometry(BIER.bed, 2 * half, 8, 14).rotateX(-Math.PI / 2), pos = cloth.attributes.position;
  for (let k = 0; k < pos.count; k++) pos.setY(k, -BIER.sag * (1 - (Math.abs(pos.getZ(k)) / half) ** 6));     // a trough, steep at the poles
  cloth.computeVertexNormals();
  b.add(cloth, I(), v => mul(C.linen, 0.97 + 0.22 * v.y / BIER.sag), { rough: 0.95 });                        // darker in the fold
  for (const side of [-1, 1]) b.tube([[-L, 0, side * half], [0, 0, side * half], [L, 0, side * half]], [0.011, 0.014, 0.011], C.wood, { rough: 0.85 }, 6);
  for (const end of [-1, 1]) b.tube([[end * BIER.bed / 2, 0, -half], [end * BIER.bed / 2, 0, half]], 0.009, mul(C.wood, 0.9), { rough: 0.85 }, 5);   // the stretchers that hold the poles apart
  return b.done({ shade: 0 });
}
/** A spade, 1 long: the hand that holds it is at the origin, its blade points along +x and lies flat. */
export function spade() {
  const b = new Build();
  b.tube([[-0.30, 0, 0], [0.20, 0, 0], [0.50, 0, 0]], [0.014, 0.016, 0.019], C.wood, { rough: 0.85 }, 6);
  b.lathe([[0.02, 0.46], [0.085, 0.53], [0.095, 0.62], [0.07, 0.68], [0.0, 0.70]], at(0, 0, 0, 0, 0, -Math.PI / 2, 0.16, 1, 1), v => v.y > 0.63 ? C.iron : mul(C.wood, 0.92), { rough: 0.7 }, 10);   // a wooden blade shod with iron
  return b.done({ shade: 0 });
}
/** An oar, 1 long, standing on the end of its loom with the blade uppermost: as it is set up on a helmsman's grave. */
export function oar() {
  const b = new Build();
  b.tube([[0, 0, 0], [0, 0.36, 0], [0, 0.68, 0]], [0.014, 0.017, 0.014], C.wood, { rough: 0.85 }, 6);
  b.lathe([[0.013, 0.64], [0.050, 0.73], [0.062, 0.86], [0.050, 0.96], [0.0, 1.0]], at(0, 0, 0, 0, 0, 0, 1, 1, 0.16), mul(C.wood, 1.12), { rough: 0.85 }, 10);
  return b.done({ shade: 0 });
}
/** A tuft of reeds, 1 high. */
export function reed() {
  const b = new Build();
  for (let k = 0; k < 5; k++) {
    const a = k * 1.3, r = 0.10 * (k ? 1 : 0), lean = 0.10 + 0.08 * rnd(k, 5), h = 0.72 + 0.28 * rnd(k, 4);
    b.cone(0.028, h, at(Math.cos(a) * r, h / 2, Math.sin(a) * r, Math.sin(a) * lean, 0, -Math.cos(a) * lean), mixc([0.36, 0.44, 0.20], [0.62, 0.58, 0.30], rnd(k, 6)), { rough: 0.9 }, 4);
    if (k % 2 === 0) b.ball(0.045, at(Math.cos(a) * (r + lean * h * 0.9), h * 0.98, Math.sin(a) * (r + lean * h * 0.9), 0, 0, 0, 0.8, 2.2, 0.8), [0.48, 0.34, 0.20], { rough: 1 }, 5, 4);
  }
  return b.done({ shade: 0 });
}
/** A round shield lying flat (its face up), radius 1. */
export function shield(colour = C.bronze) {
  const b = new Build();
  b.cyl(1, 1, 0.12, I(), colour, { rough: 0.33 }, 16);
  b.cyl(0.82, 0.82, 0.14, I(), mul(colour, 0.82), { rough: 0.4 }, 16);
  b.ball(0.26, at(0, 0.08, 0, 0, 0, 0, 1, 0.6, 1), colour, { rough: 0.28 }, 8, 5);
  return b.done({ shade: 0 });
}
/** A feather of bronze, or an arrow: a sliver 1 long, pointing +x. */
export function dart(colour = C.bronze, glow = 0.25) {
  const b = new Build();
  b.cone(0.06, 0.62, at(0.19, 0, 0, 0, 0, -Math.PI / 2, 1, 1, 0.35), colour, { rough: 0.3, glow }, 5);
  b.cone(0.085, 0.42, at(-0.29, 0, 0, 0, 0, Math.PI / 2, 1, 1, 0.3), mul(colour, 0.8), { rough: 0.4, glow }, 5);
  return b.done({ shade: 0 });
}
/** A white feather, or a splash of water: a small soft sliver. */
export const sliver = (colour = C.white, glow = 0) => new Build().ball(1, at(0, 0, 0, 0, 0, 0, 0.5, 0.16, 0.24), colour, { rough: 0.9, glow }, 6, 4).done({ shade: 0 });
/** A streak of falling rain: a fine line, 1 long. */
export const streak = (colour = C.white, glow = 0) => new Build().ball(1, at(0, 0, 0, 0, 0, 0, 0.5, 0.022, 0.022), colour, { rough: 0.9, glow }, 5, 3).done({ shade: 0 });
/** A glint: a small bright spark with six fine points, for embers and for gold in a stream. */
export function glint(colour = C.gold, glow = 0.9) {
  const b = new Build();
  for (const [ry, rz] of [[0, 0], [0, Math.PI / 2], [Math.PI / 2, 0]]) b.ball(1, at(0, 0, 0, 0, ry, rz, 1, 0.12, 0.12), colour, { rough: 0.7, glow }, 6, 4);
  return b.done({ shade: 0 });
}
/** A water jar, 1 high. */
export const jar = () => new Build().lathe([[0.16, 0.0], [0.36, 0.30], [0.33, 0.62], [0.13, 0.80], [0.21, 1.0]], I(), C.clay, { rough: 0.6 }, 9).done({ shade: 0 });
/** A stroke of lightning, 1 high, from y = 1 down to the ground. */
export function bolt() {
  const b = new Build(), pts = [[0, 1, 0], [0.07, 0.82, 0.02], [-0.05, 0.66, -0.03], [0.09, 0.47, 0.03], [-0.02, 0.30, 0], [0.06, 0.14, -0.02], [0.0, 0, 0]];
  b.tube(pts, [0.022, 0.02, 0.02, 0.018, 0.016, 0.014, 0.008], [0.93, 0.95, 1.0], { glow: 1 }, 4);
  b.tube([[-0.05, 0.66, -0.03], [-0.18, 0.52, -0.02], [-0.20, 0.38, 0.02]], [0.012, 0.01, 0.004], [0.93, 0.95, 1.0], { glow: 1 }, 4);
  return b.done({ shade: 0 });
}
/** A sheepskin laid flat, 1 long; it takes each copy's own colour, so it can turn from wool to gold. */
export function skin() {
  const b = new Build(), o = { rough: 0.9, tint: 1, glow: 0.45 };
  b.ball(1, at(0, 0.05, 0, 0, 0, 0, 0.42, 0.07, 0.30), [1, 1, 1], o, 9, 5);
  for (const [x, z] of [[0.30, 0.27], [0.30, -0.27], [-0.30, 0.27], [-0.30, -0.27]]) b.ball(1, at(x, 0.04, z, 0, 0, 0, 0.14, 0.05, 0.10), [1, 1, 1], o, 6, 4);
  b.ball(1, at(0.48, 0.05, 0, 0, 0, 0, 0.12, 0.06, 0.10), [1, 1, 1], o, 6, 4);
  return b.done({ shade: 0 });
}
/** One length of the dragon's body: a ball, green above and pale below. */
export const scale = (colour = [0.16, 0.34, 0.26]) => new Build().ball(1, I(), v => mixc([0.78, 0.66, 0.30], colour, Math.min(1, Math.max(0, v.y * 1.4 + 0.75))), { rough: 0.45 }, 9, 7).done({ shade: 0 });
/** A stone seat with steps, 1 high. */
export function dais() {
  const b = new Build(), marble = [0.80, 0.77, 0.70];
  b.box(1.6, 0.14, 1.6, at(0, 0.07, 0), mul(marble, 0.92), { rough: 0.7 });
  b.box(1.25, 0.14, 1.25, at(-0.06, 0.21, 0), mul(marble, 0.97), { rough: 0.7 });
  b.box(0.95, 0.16, 0.95, at(-0.12, 0.36, 0), marble, { rough: 0.7 });
  b.box(0.20, 0.72, 0.70, at(-0.50, 0.80, 0), mul(marble, 0.95), { rough: 0.7 });               // the back of the seat
  for (const z of [-0.39, 0.39]) b.box(0.42, 0.26, 0.08, at(-0.30, 0.57, z), mul(marble, 0.95), { rough: 0.7 });   // its arms
  return b.done({ shade: 0.25 });
}
/** A plough, 1 long, drawn towards +x. */
export function plough() {
  const b = new Build();
  b.tube([[0.5, 0.42, 0], [0.0, 0.34, 0], [-0.35, 0.16, 0], [-0.45, 0.0, 0]], [0.035, 0.04, 0.05, 0.03], C.wood, {}, 6);
  b.tube([[-0.30, 0.2, 0], [-0.52, 0.62, 0]], [0.03, 0.025], C.wood, {}, 5);
  b.box(0.05, 0.05, 0.9, at(0.5, 0.42, 0), C.wood, {});                                                               // the yoke
  b.cone(0.07, 0.2, at(-0.40, 0.03, 0, 0, 0, 2.2), C.bronze, { rough: 0.3 }, 4);
  return b.done({ shade: 0 });
}
/** A chain: dark links between two points. */
export function chain(a, b0, sag = 0.12) {
  const b = new Build(), n = 9, pts = [];
  for (let k = 0; k <= n; k++) { const t = k / n; pts.push([a[0] + (b0[0] - a[0]) * t, a[1] + (b0[1] - a[1]) * t - sag * Math.sin(Math.PI * t), a[2] + (b0[2] - a[2]) * t]); }
  b.tube(pts, 0.018, [0.22, 0.21, 0.20], { rough: 0.4 }, 4);
  return b;
}

/** The head of the dragon: 1 long, jaws towards +x, with eyes that glow. */
export function dragonHead(colour = [0.16, 0.34, 0.26]) {
  const b = new Build(), belly = [0.78, 0.66, 0.30];
  b.ball(1, at(0.18, 0.02, 0, 0, 0, 0, 0.50, 0.26, 0.30), colour, { rough: 0.45 }, 10, 7);
  b.ball(1, at(0.60, 0.06, 0, 0, 0, 0.08, 0.36, 0.13, 0.19), colour, { rough: 0.45 }, 9, 6);          // upper jaw
  b.ball(1, at(0.56, -0.12, 0, 0, 0, -0.22, 0.32, 0.075, 0.16), belly, { rough: 0.5 }, 8, 5);         // lower jaw
  for (const z of [-1, 1]) {
    b.ball(0.065, at(0.36, 0.20, z * 0.19), [1.0, 0.85, 0.2], { glow: 1 }, 6, 5);
    b.cone(0.05, 0.36, at(-0.16, 0.30, z * 0.15, z * 0.35, 0, 0.9), C.horn, { rough: 0.4 }, 5);       // horns swept back
    for (let k = 0; k < 4; k++) b.cone(0.022, 0.09, at(0.52 + k * 0.10, -0.035, z * (0.14 - k * 0.02), Math.PI, 0, 0), C.white, { rough: 0.3 }, 4);   // teeth
  }
  for (let k = 0; k < 5; k++) b.cone(0.05, 0.16, at(0.10 - k * 0.13, 0.29 - k * 0.012, 0, 0, 0, 0.4), [0.70, 0.22, 0.14], {}, 4);   // crest
  b.tube([[0.86, -0.04, 0], [1.02, -0.07, 0.0], [1.12, -0.03, 0.05]], [0.018, 0.014, 0.006], C.red, { glow: 0.3 }, 4);              // tongue
  b.tube([[1.02, -0.07, 0.0], [1.12, -0.05, -0.05]], [0.014, 0.006], C.red, { glow: 0.3 }, 4);
  return b.done({ shade: 0 });
}

/** A straight road for a piece to hop along. */
export class Path {
  constructor(points) { this.p = points; this.s = [0]; this.measure(); }
  /** Measure it again: its points may have been moved (the end of a gangplank, with the ship). */
  measure() {
    const p = this.p;
    for (let k = 1; k < p.length; k++) this.s[k] = this.s[k - 1] + Math.hypot(p[k].x - p[k - 1].x, p[k].z - p[k - 1].z);
    this.length = this.s.at(-1);
    return this;
  }
  /** Where a piece is after `d` along it: x, z and the heading it faces, which comes round gradually at each corner. */
  at(d, out = {}) {
    const s = this.s, n = s.length, r = 0.0018;
    d = Math.min(Math.max(d, 0), this.length);
    let k = 0; while (k < n - 2 && s[k + 1] < d) k++;
    const t = (d - s[k]) / Math.max(s[k + 1] - s[k], 1e-9), a = this.p[k], b = this.p[k + 1];
    const heading = j => Math.atan2(-(this.p[j + 1].z - this.p[j].z), this.p[j + 1].x - this.p[j].x), turn = (from, to, f) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * f;
    out.x = a.x + (b.x - a.x) * t; out.z = a.z + (b.z - a.z) * t; out.yaw = heading(k);
    if (k > 0 && d - s[k] < r) out.yaw = turn(heading(k - 1), out.yaw, 0.5 + 0.5 * (d - s[k]) / r);
    else if (k < n - 2 && s[k + 1] - d < r) out.yaw = turn(out.yaw, heading(k + 1), 0.5 * (1 - (s[k + 1] - d) / r));
    out.d = d;
    return out;
  }
}
