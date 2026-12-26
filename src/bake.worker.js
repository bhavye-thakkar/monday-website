import { bake, half } from "./shapes.js";

const FAR = 1e20;
// The distance code, down to distances(), is adapted from Mapbox's tiny-sdf: https://github.com/mapbox/tiny-sdf
// Copyright (c) 2016-2022 Mapbox, Inc., BSD-2-Clause. The full notice is in public/licences.txt.
/** Squared distances along one row or column (Felzenszwalb and Huttenlocher's parabolas). */
function line(g, at, step, n, f, v, z) {
  v[0] = 0; z[0] = -FAR; z[1] = FAR; f[0] = g[at];
  for (let q = 1, k = 0; q < n; q++) {
    f[q] = g[at + q * step];
    let s;
    do { const r = v[k]; s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1);
    v[++k] = q; z[k] = s; z[k + 1] = FAR;
  }
  for (let q = 0, k = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k]; g[at + q * step] = f[r] + (q - r) * (q - r); }
}
function spread(g, w, h) {
  const n = Math.max(w, h), f = new Float64Array(n), v = new Uint16Array(n), z = new Float64Array(n + 1);
  for (let x = 0; x < w; x++) line(g, x, w, h, f, v, z);
  for (let y = 0; y < h; y++) line(g, y * w, 1, w, f, v, z);
}
/** A word's pixels -> how far each one is from the letters' edge, in em: below 0 inside. The first row is the bottom one. */
function distances({ alpha, w, h, em }) {
  const out = new Float64Array(w * h), inn = new Float64Array(w * h), field = new Uint16Array(w * h);
  for (let i = 0; i < alpha.length; i++) {                              // the soft edge pixels say where inside the pixel the edge runs
    const a = alpha[i] / 255, d = 0.5 - a;
    out[i] = a === 1 ? 0 : a === 0 ? FAR : Math.max(0, d) ** 2;
    inn[i] = a === 1 ? FAR : a === 0 ? 0 : Math.max(0, -d) ** 2;
  }
  spread(out, w, h); spread(inn, w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    field[(h - 1 - y) * w + x] = half((Math.sqrt(out[i]) - Math.sqrt(inn[i])) / em);
  }
  return field;
}

onmessage = ({ data }) => {
  const field = data.alpha ? distances(data) : bake(data.name, data.n);
  postMessage({ name: data.name, n: data.n, w: data.w, h: data.h, field }, [field.buffer]);
};
