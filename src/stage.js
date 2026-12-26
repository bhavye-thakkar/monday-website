// The canvas over the page and the characters on it. The page says where (CSS pixels) and what (a job); this draws and moves them.
import { WebGLRenderer, Scene, Camera, PlaneGeometry, Mesh, ShaderMaterial, Data3DTexture, RGFormat, HalfFloatType,
  LinearFilter, Matrix3, Matrix4, Euler, Vector2, Vector3, Vector4 } from "three";
import { vertex, fragment, H, DROPS } from "./jelly.glsl.js";
import { form } from "./jobs.js";
import { knit } from "./shapes.js";
import { Backdrop, trace, wordTexture } from "./backdrop.js";

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);

// any CSS colour -> [r, g, b] in 0..1, asked of the browser itself
const probe = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
const seen = new Map();
export function rgb(css) {
  if (!seen.has(css)) {
    probe.fillStyle = css; probe.fillRect(0, 0, 1, 1);
    seen.set(css, [...probe.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => v / 255));
  }
  return seen.get(css);
}

/** Yellows only look like themselves when they are light: 1 at yellow, 0 from orange and green on. */
const sun = (h) => Math.max(0, 1 - Math.abs(h - 92) / 42);
/** The page's colours for a hue. */
export const palette = (h) => ({
  bg: `oklch(${0.8 + 0.075 * sun(h)} ${0.115 + 0.03 * sun(h)} ${h})`, hi: `oklch(${0.86 + 0.05 * sun(h)} ${0.09 + 0.03 * sun(h)} ${h})`, word: `oklch(0.955 0.03 ${h})`, ink: `oklch(0.25 0.085 ${h})`,
  pill: `oklch(0.31 0.115 ${h})`, soft: `oklch(0.875 0.075 ${h})`, shade: `oklch(0.45 0.15 ${h})`,
});
/** A character's jelly. Monday itself is marshmallow, as on its icon. */
const skin = (id, h = form(id).hue) => id === "monday" || id === "ball"
  ? ["oklch(0.945 0.016 20)", "oklch(0.975 0.009 30)", "oklch(0.995 0.004 40)"]
  : [`oklch(${0.54 + 0.17 * sun(h)} ${0.235 - 0.06 * sun(h)} ${h})`, `oklch(${0.635 + 0.15 * sun(h)} ${0.22 - 0.04 * sun(h)} ${h})`, `oklch(${0.82 + 0.09 * sun(h)} 0.145 ${h})`];

export class Stage {
  constructor(canvas) {
    this.gl = new WebGLRenderer({ canvas, alpha: false, antialias: false, powerPreference: "high-performance" });
    this.gl.autoClear = false;
    this.scene = new Scene();
    this.camera = new Camera();
    this.quad = new PlaneGeometry(2, 2);
    this.view = new Vector2(); this.top = scrollY;                       // the window's size, and how far the page is scrolled
    this.fields = new Map();
    this.waiting = new Map();
    this.size = matchMedia("(max-width: 700px)").matches ? 48 : 64;
    this.worker = new Worker(new URL("./bake.worker.js", import.meta.url), { type: "module" });
    this.worker.onmessage = ({ data }) => this.#baked(data);
    this.back = new Backdrop(this);
    this.ratio = clamp(devicePixelRatio || 1, 1.25, 1.75);  // at least 1.25: rays have no other smoothing inside a shape
    this.resize();
  }
  #baked({ name, n, w, h, field }) {
    if (w) { this.fields.set(name, wordTexture({ w, h, field })); return; }
    const t = new Data3DTexture(field, n, n, n);
    t.format = RGFormat; t.type = HalfFloatType; t.minFilter = t.magFilter = LinearFilter; t.needsUpdate = true;
    this.fields.set(name, t);
    this.waiting.get(name)?.(t);
  }
  /** The shape's texture, or null while the worker is still making it. */
  field(name) {
    if (!this.fields.has(name) && !this.waiting.has(name)) {
      this.waiting.set(name, () => {});
      this.worker.postMessage({ name, n: this.size });
    }
    return this.fields.get(name) || null;
  }
  /** A word's distance field, or null while the worker is still making it. */
  letters(text, font) {
    const name = `"${text}"`;
    if (!this.fields.has(name) && !this.waiting.has(name)) {
      const data = trace(text, font);
      this.waiting.set(name, null);
      this.worker.postMessage({ name, ...data }, [data.alpha.buffer]);
    }
    return this.fields.get(name) || null;
  }
  ready(name) { return this.field(name) ? Promise.resolve() : new Promise((go) => this.waiting.set(name, go)); }
  resize() {
    this.view.set(innerWidth, innerHeight);
    this.gl.setPixelRatio(this.ratio);
    this.gl.setSize(innerWidth, innerHeight, false);
    this.back.resize();
  }
  /** Frames took too long: draw fewer pixels. */
  lighter() { if (this.ratio > 0.8) { this.ratio = Math.max(0.75, this.ratio - 0.25); this.resize(); } }
  /** Builds the shaders without holding the page up. */
  warm() { return Promise.all([this.gl.compileAsync(this.back.scene, this.camera), this.gl.compileAsync(this.scene, this.camera)]); }
  render() {
    const { gl, back, camera } = this;
    gl.setRenderTarget(back.target); gl.render(back.scene, camera);      // for the jelly to bend
    gl.setRenderTarget(null); gl.render(back.scene, camera);
    gl.render(this.scene, camera);
  }
}

const V = () => new Vector3();
const E = new Euler(), M = new Matrix4();

export const CHANGE = 0.75;                                            // seconds from one job to another
const TEAR = 1.416;                                                    // how far a pull goes before it comes off
export class Jelly {
  /** `drops`: how many little ones fly round it (0 for the small characters). */
  constructor(stage, { drops = 0, half = drops ? H : 1.75, order = 0 } = {}) {
    this.stage = stage; this.half = half;
    this.a = this.b = "monday"; this.mix = 0;
    this.x = this.y = 0; this.r = 100; this.alpha = 1; this.scale = 1;
    this.wob = 0; this.wobV = 0; this.squash = 0; this.squashV = 0;
    this.yaw = 0; this.pitch = 0; this.roll = 0; this.nod = 0; this.shake = 0; this.joy = 0; this.sad = 0; this.spin = 0; this.bank = 0; this.fly = [1, 0, 0]; this.tint = null;
    this.gx = 0; this.gy = 0; this.blinkAt = 1 + Math.random() * 3; this.phase = Math.random() * 9;
    this.poke = { x: 0, y: 0, z: 0, amp: 0, v: 0 };
    this.pull = null; this.lean = { x: 0, y: 0, vx: 0, vy: 0 }; this.shut = 0; this.skins = null;
    this.drops = Array.from({ length: drops ? DROPS : 0 }, (_, i) => ({
      x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: i < drops ? 0.055 + 0.075 * ((i * 0.618) % 1) : 0,
      turn: i * 2.4, speed: 0.16 + 0.1 * ((i * 0.37) % 1), far: 1.42 + 0.42 * ((i * 0.73) % 1), lift: 0.5 - ((i * 0.41) % 1), free: i < drops,
    }));
    this.u = {
      uView: { value: stage.view }, uAt: { value: new Vector2() }, uR: { value: 100 }, uHalf: { value: half }, uEdge: { value: half }, uTrail: { value: Array.from({ length: DROPS }, () => new Vector2()) }, uPx: { value: 0.01 },
      uA: { value: null }, uB: { value: null }, uBack: { value: stage.back.target.texture }, uMix: { value: 0 }, uT: { value: 0 }, uWob: { value: 0 },
      uBlink: { value: 1 }, uJoy: { value: 0 }, uShadow: { value: drops ? 0.34 : 0.26 }, uAlpha: { value: 1 }, uMilk: { value: 0 }, uKnit: { value: new Vector2() },
      uInv: { value: new Matrix3() }, uSquash: { value: new Vector3(1, 1, 1) }, uStretch: { value: new Vector3(1, 0, 0) },
      uDeep: { value: V() }, uMid: { value: V() }, uLite: { value: V() }, uShade: { value: V() },
      uPullA: { value: V() }, uPullB: { value: V() }, uPull: { value: V() }, uSwell: { value: 0.55 }, uPoke: { value: new Vector4() },
      uDrop: { value: Array.from({ length: DROPS }, () => new Vector4()) }, uDrops: { value: this.drops.length },
      uFace: { value: new Vector4() }, uGaze: { value: new Vector2() }, uMouth: { value: new Vector2(1, 1) },
    };
    this.mesh = new Mesh(stage.quad, new ShaderMaterial({
      vertexShader: vertex, fragmentShader: fragment, uniforms: this.u, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.visible = false;
    stage.scene.add(this.mesh);
  }

  /** Is this page point on it? `slack` widens it a little for fingers. */
  hit(px, py, slack = 1) { return this.mesh.visible && Math.hypot(px - this.x, py - this.y) < this.r * this.scale * 0.92 * slack; }
  toLocal(px, py) { const r = this.r * this.scale; return [(px - this.x) / r, (this.y - py) / r]; }

  bump(px, py, force = 1) {
    const [x, y] = this.toLocal(px, py), l = Math.min(Math.hypot(x, y), 0.95);
    Object.assign(this.poke, { x, y, z: Math.sqrt(1 - l * l) * 0.7, amp: 0.05, v: 4.2 * force });
    this.wobV += 1.1 * force; this.squashV += 1.6 * force; this.joy = Math.max(this.joy, 1);
  }
  /** A finger lands on it: it blinks, and dents a little where you touch. */
  press(px, py) { const [x, y] = this.toLocal(px, py), l = Math.min(Math.hypot(x, y), 0.95); this.shut = 0.22; Object.assign(this.poke, { x, y, z: Math.sqrt(1 - l * l) * 0.7, amp: 0.022, v: 0 }); }
  /** Take hold of it here: pulling makes an arm. `out` is how far the pointer has gone since, in the jelly's own units. */
  grab(px, py) { const [x, y] = this.toLocal(px, py); this.pull = { x, y, dx: 0, dy: 1, out: 0, v: 0, free: false }; }
  /** Follow the pointer; true once it has torn. `whole`: it may stretch but not tear. */
  stretch(px, py, whole) {
    const p = this.pull, [x, y] = this.toLocal(px, py), out = Math.hypot(x - p.x, y - p.y);
    p.out = out; if (out > 0.01) { p.dx = (x - p.x) / out; p.dy = (y - p.y) / out; }
    if (out < TEAR || whole) return false;
    Object.assign(p, { out: out * 0.88, free: true }); this.shut = 0.3;
    return true;
  }
  letGo() { if (this.pull) this.pull.free = true; this.shut = 0.22; }
  /** A piece comes back from this page point: the arm it left behind pulls it in. */
  absorb(px, py) {
    const [x, y] = this.toLocal(px, py), l = Math.hypot(x, y) || 1;
    this.pull = { x: x / l * 0.7, y: y / l * 0.7, dx: x / l, dy: y / l, out: clamp(l - 0.7, 0.2, 2.4), v: 0, free: true }; this.shut = 0.22;
  }
  #arm(dt) {
    const p = this.pull, l = this.lean;
    if (p?.free) {
      p.v += (-330 * p.out - 14 * p.v) * dt; p.out += p.v * dt;
      if (Math.abs(p.out) < 0.004 && Math.abs(p.v) < 0.1) this.pull = null;
    }
    const bend = p ? clamp(p.out * 0.25, -0.16, 0.16) : 0;             // the body goes along a little
    l.vx += (90 * ((p?.dx || 0) * bend - l.x) - 15 * l.vx) * dt; l.x += l.vx * dt;
    l.vy += (90 * ((p?.dy || 0) * bend - l.y) - 15 * l.vy) * dt; l.y += l.vy * dt;
  }
  /** `t` seconds into turning from one job into another: it melts to a ball, turns round once and comes out as the other. `way`: which way round. */
  change(from, to, t, way = 1) {
    if (t >= CHANGE) { Object.assign(this, { a: to, b: to, mix: 0, skins: null, spin: 0 }); return; }
    const on = (a, b) => ease(clamp((t - a) / (b - a), 0, 1));
    Object.assign(this, t < 0.36 ? { a: from, b: "ball", mix: on(0.06, 0.25) } : { a: "ball", b: to, mix: on(0.46, CHANGE) });
    this.skins = [from, to, on(0.1, 0.28)];
    this.spin = way * Math.PI * 2 * (1 - (1 - clamp((t - 0.05) / 0.57, 0, 1)) ** 2);
  }
  splash(force = 1) { for (const d of this.drops) { const l = Math.hypot(d.x, d.y) || 1; d.vx += d.x / l * 2.6 * force; d.vy += d.y / l * 2.6 * force; } }

  update(dt, time, { still, pointer, dx = 0, dy = 0, hue }) {
    const { u, stage } = this, A = form(this.a), Bf = form(this.b), k = this.mix;
    const round = this.skins ? (this.a === "ball" ? 1 - k : k) : 0;       // as a ball, on the way to another job, it is smaller
    const ta = stage.field(this.a), tb = stage.field(this.b), r = this.r * this.scale * (1 - 0.18 * round);
    this.mesh.visible = !!(ta && tb) && this.alpha > 0.01 && r > 2 && this.y > -r * 2.6 && this.y < stage.view.y + r * 2.6 && this.x > -r * 2 && this.x < stage.view.x + r * 2;
    // springs: they run even while it is off screen, so nothing is mid-wobble when it comes back
    const spring = (v, x, stiff, damp) => v + (-stiff * x - damp * v) * dt;
    this.wobV = spring(this.wobV, this.wob, 130, 5.5); this.wob += this.wobV * dt * 0.35;
    this.squashV = spring(this.squashV, this.squash, 170, 7.5); this.squash += this.squashV * dt;
    this.poke.v = spring(this.poke.v, this.poke.amp, 190, 14); this.shut = Math.max(0, this.shut - dt); this.#arm(dt); this.poke.amp += this.poke.v * dt;
    for (const f of ["joy", "nod", "shake", "sad"]) this[f] = Math.max(0, this[f] - dt * (f === "joy" ? 0.9 : 0.75));
    this.#drops(dt, time, still, dx / Math.max(r, 40), dy / Math.max(r, 40), k);
    if (!this.mesh.visible) return;

    const px = pointer.on ? clamp((pointer.x - this.x) / (r * 3), -1, 1) : 0, py = pointer.on ? clamp((this.y - pointer.y) / (r * 3), -1, 1) : 0;
    const soft = 1 - Math.exp(-dt * 7);
    this.gx += (px - this.gx) * soft; this.gy += (py - this.gy) * soft;

    const idle = still ? 0 : 1, s = time * 0.9 + this.phase;
    const tilt = [0, 1, 2].map((i) => mix(A.tilt[i], Bf.tilt[i], k));
    this.yaw = tilt[0] + this.gx * 0.42 + idle * Math.sin(s * 0.7) * 0.1 + this.spin + Math.sin(this.shake * 22) * this.shake * 0.55;
    this.pitch = tilt[1] - this.gy * 0.3 + idle * Math.sin(s * 0.53 + 1) * 0.05 + Math.sin(this.nod * 19) * this.nod * 0.38;
    this.roll = tilt[2] + this.bank + idle * Math.sin(s * 0.61 + 2) * 0.045;
    M.makeRotationFromEuler(E.set(this.pitch, this.yaw, this.roll, "ZXY"));
    u.uInv.value.setFromMatrix4(M).transpose();

    const q = clamp(this.squash, -0.28, 0.28) + idle * Math.sin(s * 1.7) * 0.008;
    u.uSquash.value.set(1 + q * 0.6, 1 - q, 1 + q * 0.6);
    u.uStretch.value.set(...this.fly);
    u.uWob.value = clamp(this.wob, -0.09, 0.09) + idle * 0.006;
    u.uPoke.value.set(this.poke.x, this.poke.y, this.poke.z, clamp(this.poke.amp, -0.1, 0.34));

    const p = this.pull;
    if (p && p.out) {
      const { x: lx, y: ly } = this.lean, o = Math.abs(p.out), tip = p.out > 0 ? p.out + 0.074 : o * 0.25, big = clamp(o / (p.out > 0 ? 0.4 : 0.1), 0, 1);
      u.uPullA.value.set(p.x * 0.55, p.y * 0.55, 0.1); u.uPullB.value.set(p.x + p.dx * tip - lx, p.y + p.dy * tip - ly, 0.2);
      if (p.out > 0) u.uPull.value.set(0.37, clamp(mix(0.244, 0.166, (o - 0.84) / 0.56), 0.06, 0.32), 0.314).multiplyScalar(big);
      else u.uPull.value.setScalar(0.18 * big);
    } else u.uPull.value.setScalar(0);
    this.drops.forEach((d, i) => { const v = Math.hypot(d.vx, d.vy) || 1, l = 0.4 * d.size * clamp(v / 7, 0, 1); u.uTrail.value[i].set(d.vx / v * l, d.vy / v * l); });
    this.drops.forEach((d, i) => u.uDrop.value[i].set(d.x, d.y, d.z, d.free ? d.size * (d.shown ?? 1) : 0));

    this.blinkAt -= still ? 0 : dt;
    if (this.blinkAt < -0.16) this.blinkAt = 1.6 + Math.random() * 3.4;
    u.uBlink.value = Math.min(this.blinkAt < 0 ? Math.abs(this.blinkAt + 0.08) / 0.08 : 1, clamp(1 - this.shut / 0.05, 0.06, 1));
    u.uJoy.value = ease(clamp(this.joy * 7, 0, 1)); u.uGaze.value.set(this.gx, this.gy);
    const face = A.face.map((v, i) => mix(v, Bf.face[i], k));
    u.uFace.value.set(face[0], face[1], face[2], face[3]);
    u.uMouth.value.set(face[4], this.sad > 0.1 ? -0.8 : 1);

    const [sa, sb, sk] = this.skins || [this.tint || this.a, this.b, k], from = skin(sa), to = skin(sb), page = palette(hue ?? form(this.a).hue), turn = this.lit ? 1 - Math.exp(-dt * 6) : 1;
    ["uDeep", "uMid", "uLite"].forEach((name, i) => {
      const a = rgb(from[i]), b = rgb(to[i]);
      u[name].value.set(mix(a[0], b[0], sk), mix(a[1], b[1], sk), mix(a[2], b[2], sk));
    });
    u.uShade.value.lerp(new Vector3(...rgb(page.shade)), turn);
    this.lit = true;
    const ka = knit(this.a), kb = knit(this.b);
    u.uKnit.value.set(mix(ka[0], kb[0], k), mix(ka[1], kb[1], k));
    u.uMilk.value = mix(form(sa).hue === 22, form(sb).hue === 22, sk);
    u.uA.value = ta; u.uB.value = tb; u.uMix.value = k; u.uSwell.value = this.a === "ball" || this.b === "ball" ? 0.12 : 0.55; u.uT.value = still ? 0 : time;
    u.uAt.value.set(this.x + this.lean.x * r, this.y - this.lean.y * r); u.uHalf.value = Math.min(6, Math.max(this.half, p ? Math.abs(p.out) + 1.6 : 0, ...this.drops.map((d) => d.free ? Math.hypot(d.x, d.y) + 0.4 : 0))); u.uR.value = r; u.uPx.value = 1 / (r * stage.ratio); u.uAlpha.value = this.alpha;
  }

  #drops(dt, time, still, dx, dy, k) {
    const calm = still ? 0 : 1;
    for (const d of this.drops) {
      if (!d.free) continue;
      const a = d.turn + time * d.speed * calm, tx = Math.cos(a) * d.far, tz = Math.sin(a) * d.far * 0.42, ty = d.lift * 1.9 + Math.sin(a * 1.7) * 0.28;
      const k = 26 + 14 * ((d.turn * 0.31) % 1), c = 8 + 2 * ((d.turn * 0.53) % 1);      // each at its own pace, so they string out behind a leap
      d.vx += ((tx - d.x) * k - d.vx * c) * dt; d.vy += ((ty - d.y) * k - d.vy * c) * dt; d.vz += ((tz - d.z) * k - d.vz * c) * dt;
      d.x += d.vx * dt - dx; d.y += d.vy * dt + dy; d.z += d.vz * dt;
    }
  }
}
