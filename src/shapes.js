// Every body Monday can take, as a signed distance field: f(x, y, z) -> distance to the surface (negative inside).
// y is up, z looks at you, everything fits in a cube of ±BOX. bake() turns one into a small 3D texture (RG, half floats):
//   R = distance to body + scarf,  G = scarf distance - body distance (below 0: this point is scarf)
// Runs in bake.worker.js, never on the page's own thread.

export const BOX = 1.28;

const { abs, min, max, sqrt, sin, cos, PI } = Math;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const len = (x, y, z = 0) => sqrt(x * x + y * y + z * z);
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);

const box = (x, y, z, a, b, c, r) => {
  const qx = abs(x) - a + r, qy = abs(y) - b + r, qz = abs(z) - c + r;
  return len(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r;
};
const ell = (x, y, z, a, b, c) => {
  const k0 = len(x / a, y / b, z / c), k1 = len(x / (a * a), y / (b * b), z / (c * c));
  return k1 < 1e-6 ? -min(a, b, c) : (k0 * (k0 - 1)) / k1;
};
// a capsule from A to B whose radius goes from r to s
const cap = (x, y, z, ax, ay, bx, by, r, s = r, az = 0, bz = 0) => {
  const px = x - ax, py = y - ay, pz = z - az, dx = bx - ax, dy = by - ay, dz = bz - az;
  const h = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz), 0, 1);
  return len(px - dx * h, py - dy * h, pz - dz * h) - (r + (s - r) * h);
};
// a drum: radius R, half height h, rounded by r; u is the distance from its axis, v the way along it
const drum = (u, v, R, h, r) => {
  const a = u - R + r, b = abs(v) - h + r;
  return min(max(a, b), 0) + len(max(a, 0), max(b, 0)) - r;
};
const ringZ = (x, y, z, R, r) => len(len(x, y) - R, z) - r;
const turn = (x, y, a) => [x * cos(a) + y * sin(a), y * cos(a) - x * sin(a)];

// The scarf: a band round a rounded a × c section at height y, with one end hanging down in front at tx.
const scarf = (x, y, z, { y: y0, a, c, r = min(a, c), t = 0.12, tx = a * 0.6, tail = 0.42, x: x0 = 0 }) => {
  const px = x - x0, py = y - y0;
  const qx = abs(px) - a + r, qz = abs(z) - c + r;
  const wall = len(max(qx, 0), max(qz, 0)) + min(max(qx, qz), 0) - r;
  const band = len(wall - t * 0.15, py * 0.72) - t;
  const end = box(px - tx, py + tail * 0.5, z - c - t * 0.45, t * 0.95, tail * 0.5 + t * 0.6, t * 0.5, t * 0.45);
  return min(band, end);
};

const S = {
  ball: { body: (x, y, z) => len(x, y, z) - 1.0, scarf: { y: -0.52, a: 0.8, c: 0.8, t: 0.15, tx: 0.42, tail: 0.4 } },
  monday: {
    body: (x, y, z) => box(x, y - 0.05, z, 1.0, 0.87, 0.74, 0.7) * 0.6 + ell(x, y - 0.05, z, 1.02, 0.9, 0.8) * 0.4,   // a marshmallow: between a pillow and an egg
    scarf: { y: -0.46, a: 0.93, c: 0.64, r: 0.6, t: 0.125, tx: 0.55, tail: 0.44 },
  },
  operator: {
    body(x, y, z) {
      let d = box(x - 0.2, y + 0.3, z, 0.6, 0.5, 0.31, 0.29);
      d = smin(d, cap(x, y, z, -0.2, -0.2, -0.2, 0.86, 0.225), 0.12);
      d = smin(d, cap(x, y, z, 0.16, 0, 0.16, 0.26, 0.2, 0.2, 0.06, 0.1), 0.07);
      d = smin(d, cap(x, y, z, 0.44, 0, 0.44, 0.2, 0.18, 0.18, 0.06, 0.1), 0.07);
      d = smin(d, cap(x, y, z, 0.69, -0.05, 0.69, 0.1, 0.16, 0.16, 0.04, 0.08), 0.07);
      return smin(d, cap(x, y, z, -0.16, -0.5, -0.56, -0.02, 0.21, 0.17), 0.12);
    },
    scarf: { y: -0.86, a: 0.5, c: 0.27, x: 0.2, t: 0.13, tx: 0.24, tail: 0.24 },
  },
  researcher: {
    body(x, y, z) {
      const u = x + 0.2, v = y - 0.24;
      let d = min(ringZ(u, v, z, 0.68, 0.16), ell(u, v, z, 0.66, 0.66, 0.2));
      return smin(d, cap(x, y, z, 0.32, -0.28, 0.9, -0.9, 0.15, 0.19), 0.08);
    },
    frame: (x, y, z) => { const [u, v] = turn(x - 0.55, y + 0.53, PI / 4); return [u, v, z]; },
    scarf: { y: 0.02, a: 0.18, c: 0.18, t: 0.1, tx: 0.02, tail: 0.34 },
  },
  reader: {
    body(x, y, z) {
      let d = box(x, y, z, 0.72, 0.98, 0.2, 0.16);
      d = smax(d, (x + y - 1.28) * 0.7071, 0.08);
      d = min(d, box(x - 0.42, y - 0.68, z - 0.13, 0.15, 0.15, 0.12, 0.07));
      for (const [ly, w] of [[-0.28, 0.42], [-0.47, 0.42]]) d = smax(d, -cap(x, y, z, -0.42, ly, w - 0.02, ly, 0.05, 0.05, 0.2, 0.2), 0.03);
      return d;
    },
    scarf: { y: -0.74, a: 0.74, c: 0.22, r: 0.16, t: 0.115, tx: 0.42, tail: 0.3 },
  },
  notetaker: {
    body(x, y, z) {
      let d = cap(x, y, z, 0, 0.2, 0, 0.62, 0.46);
      for (const ry of [0.74, 0.88]) d = smax(d, -(len(len(x, z) - (ry > 0.8 ? 0.4 : 0.46), y - ry) - 0.035), 0.03);
      const u = y - 0.24, arc = u > 0 ? len(abs(x) - 0.68, u, z) : abs(len(x, u) - 0.68);
      d = min(d, (u > 0 ? arc : len(arc, z)) - 0.085);
      d = smin(d, cap(x, y, z, 0, -0.45, 0, -0.95, 0.1), 0.08);
      return smin(d, drum(len(x, z), y + 1.0, 0.5, 0.1, 0.09), 0.12);
    },
    scarf: { y: -0.68, a: 0.13, c: 0.13, t: 0.125, tx: 0.08, tail: 0.24 },
  },
  writer: {
    frame: (x, y, z) => { const [u, v] = turn(x, y, 0.55); return [u, v, z]; },
    body(x, y, z) {
      const [u, v] = turn(x, y, 0.55), R = len(u, z);
      let d = drum(R, v - 0.2, 0.42, 0.78, 0.13);
      const k = clamp((-v - 0.5) / 0.62, 0, 1);
      d = smin(d, smax((R - (0.4 - 0.36 * k)) * 0.86, max(-v - 1.12, v + 0.45), 0.08), 0.05);
      return smax(d, -(len(R - 0.43, v - 0.66) - 0.045), 0.03);
    },
    scarf: { y: -0.26, a: 0.42, c: 0.42, t: 0.12, tx: 0.16, tail: 0.32 },
  },
  foreman: {
    body(x, y, z) {
      let d = smax(ell(x, y + 0.12, z, 0.84, 0.86, 0.86), -y - 0.16, 0.06);
      d = smin(d, smax(abs(len(y + 0.12, z) - 0.84) - 0.09, max(abs(x) - 0.14, -y - 0.1), 0.07), 0.06);
      return smin(d, ell(x, y + 0.24, z - 0.1, 1.12, 0.11, 1.1), 0.09);
    },
    scarf: { y: -0.5, a: 0.62, c: 0.6, t: 0.15, tx: 0.32, tail: 0.36 },
  },
  doorman: {
    body(x, y, z) {
      const u = y - 0.3, bar = u > 0 ? len(len(x, u) - 0.42, z) : len(abs(x) - 0.42, z);
      return smin(box(x, y + 0.36, z, 0.78, 0.62, 0.42, 0.24), max(bar - 0.14, -y - 0.2), 0.06);
    },
    scarf: { y: -0.74, a: 0.78, c: 0.42, r: 0.26, t: 0.125, tx: 0.46, tail: 0.3 },
  },
  timekeeper: {
    body(x, y, z) {
      const v = y + 0.02;
      let d = drum(len(x, v), z, 0.8, 0.3, 0.16);
      d = smin(d, ringZ(x, v, z - 0.26, 0.7, 0.08), 0.05);
      for (const s of [-1, 1]) {
        d = min(d, smax(ell(x - s * 0.52, y - 0.78, z, 0.3, 0.27, 0.27), 0.5 - (s * x * 0.55 + y * 0.83), 0.04));
        d = smin(d, cap(x, y, z, s * 0.48, -0.66, s * 0.7, -1.06, 0.12, 0.1), 0.08);
      }
      return smin(d, cap(x, y, z, 0, 0.7, 0, 1.02, 0.07, 0.1), 0.05);
    },
    scarf: { y: -0.6, a: 0.58, c: 0.3, r: 0.22, t: 0.125, tx: 0.26, tail: 0.34 },
  },
  dj: {
    body(x, y, z) {
      let d = smin(ell(x + 0.5, y + 0.58, z, 0.42, 0.34, 0.34), ell(x - 0.46, y + 0.58, z, 0.42, 0.34, 0.34), 0.02);
      d = smin(d, min(cap(x, y, z, -0.2, -0.5, -0.2, 0.72, 0.11), cap(x, y, z, 0.76, -0.5, 0.76, 0.86, 0.11)), 0.06);
      const by = y - 0.74 - (x - 0.28) * 0.15;
      return smin(d, box(x - 0.28, by, z, 0.58, 0.2, 0.13, 0.11), 0.05);
    },
    scarf: { y: 0.12, a: 0.13, c: 0.13, x: 0.76, t: 0.115, tx: 0.02, tail: 0.34 },
  },
  courier: {
    body(x, y, z) {
      let d = box(x, y, z, 0.6, 1.06, 0.17, 0.16);
      d = smax(d, -box(x, y, z - 0.24, 0.49, 0.94, 0.11, 0.08), 0.03);
      return min(d, cap(x, y, z, -0.12, 0.76, 0.12, 0.76, 0.055, 0.055, 0.13, 0.13));
    },
    scarf: { y: -0.7, a: 0.61, c: 0.18, r: 0.15, t: 0.115, tx: 0.34, tail: 0.32 },
  },
  tutor: {
    body(x, y, z) {
      let d = smin(len(x, y - 0.32, z) - 0.78, drum(len(x, z), y + 0.5, 0.42, 0.24, 0.08), 0.22);
      d = min(d, drum(len(x, z), y + 0.84, 0.35, 0.2, 0.08));
      for (const ry of [-0.8, -0.93]) d = smax(d, -(len(len(x, z) - 0.37, y - ry) - 0.04), 0.03);
      return smin(d, len(x, y + 1.02, z) - 0.17, 0.06);
    },
    scarf: { y: -0.54, a: 0.44, c: 0.44, t: 0.13, tx: 0.2, tail: 0.32 },
  },
  listkeeper: {
    body: (x, y, z) => smin(cap(x, y, z * 0.95, -0.82, 0.06, -0.26, -0.56, 0.3), cap(x, y, z * 0.95, -0.26, -0.56, 0.84, 0.76, 0.32, 0.3), 0.04),
    frame: (x, y, z) => { const [u, v] = turn(x - 0.5, y - 0.36, -0.69); return [u, v, z]; },
    scarf: { y: 0.02, a: 0.31, c: 0.31, t: 0.11, tx: 0.1, tail: 0.34 },
  },
  question: {
    body(x, y, z) {
      const u = x, v = y - 0.5;
      const arc = u < 0 && v < 0 ? min(len(u + 0.46, v, z), len(u, v + 0.46, z)) : len(len(u, v) - 0.46, z);
      const d = smin(arc - 0.25, cap(x, y, z, 0, 0.04, 0, -0.36, 0.25, 0.22), 0.1);
      return min(d, len(x, y + 0.93, z) - 0.27);
    },
    scarf: { y: -0.2, a: 0.24, c: 0.24, t: 0.115, tx: 0.08, tail: 0.3 },
  },
};

S.aha = {                                                              // the question mark, once it knows
  body: (x, y, z) => min(cap(x, y, z, 0, 0.72, 0, -0.34, 0.4, 0.2), len(x, y + 0.93, z) - 0.27),
  scarf: { y: -0.2, a: 0.25, c: 0.25, t: 0.115, tx: 0.08, tail: 0.3 },
};
S.yes = S.listkeeper;                                                  // your yes is a tick, your no a cross
S.no = {
  body: (x, y, z) => smin(cap(x, y, z * 0.95, -0.68, -0.68, 0.68, 0.68, 0.31), cap(x, y, z * 0.95, -0.68, 0.68, 0.68, -0.68, 0.31), 0.1),
  frame: (x, y, z) => { const [u, v] = turn(x - 0.5, y + 0.5, PI / 4); return [u, v, z]; },
  scarf: { y: 0.02, a: 0.32, c: 0.32, t: 0.11, tx: 0.1, tail: 0.34 },
};

export const field = (name, x, y, z) => {
  const s = S[name], b = s.body(x, y, z);
  const [u, v, w] = s.frame ? s.frame(x, y, z) : [x, y, z];
  const k = scarf(u, v, w, s.scarf);
  return [min(b, k), k - b];
};
export const names = Object.keys(S);

/** How the stripes run across a shape's scarf: a direction and how many per unit. */
export function knit(name) {
  const { frame, scarf: { a } } = S[name], k = Math.max(2.3, 0.62 / a);
  if (!frame) return [k, 0];
  const o = frame(0, 0, 0)[0];
  return [(frame(1, 0, 0)[0] - o) * k, (frame(0, 1, 0)[0] - o) * k];
}

// 32-bit float -> 16-bit half (these values are small: no infinities, tiny ones become 0)
const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
export const half = (v) => {
  f32[0] = v;
  const b = u32[0], e = ((b >>> 23) & 255) - 112;
  return e <= 0 ? 0 : ((b >>> 16) & 0x8000) | (e << 10) | ((b >>> 13) & 1023);
};

export function bake(name, n) {
  const out = new Uint16Array(n * n * n * 2), at = (i) => ((i + 0.5) / n) * 2 * BOX - BOX;
  for (let k = 0, o = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++, o += 2) {
    const [d, m] = field(name, at(i), at(j), at(k));
    out[o] = half(d); out[o + 1] = half(m);
  }
  return out;
}
