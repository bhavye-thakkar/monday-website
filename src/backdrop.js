// What lies behind the jelly, drawn on the same canvas: the page's colour, the floods that change it, and the giant words that melt into each other.
import { Scene, Mesh, ShaderMaterial, DataTexture, RedFormat, HalfFloatType, LinearFilter, Vector2, Vector3, Vector4, WebGLRenderTarget } from "three";

export const FLOODS = 1;
const pageGlsl = /* glsl */ `
precision highp float;
uniform vec2 uView; uniform vec3 uBg[${FLOODS + 1}], uHi[${FLOODS + 1}]; uniform vec4 uFlood[${FLOODS}]; uniform float uT;
varying vec2 vPx;
vec3 light(int i) {
  float l = clamp(1.0 - length((vPx - uView * vec2(0.5, 0.45)) / (uView * vec2(0.75, 0.7))), 0.0, 1.0);
  return mix(uBg[i], uHi[i], l);
}
void main() {
  vec3 col = light(0);
  for (int i = 0; i < ${FLOODS}; i++) {
    vec4 f = uFlood[i];                                      // where it started (px), how far it is (px), its own seed
    if (f.z <= 0.0) continue;
    vec2 q = vPx - f.xy;
    float a = atan(q.y, q.x), s = f.w;
    float edge = f.z / (1.0 + 0.10 * sin(a * 3.0 + s + uT * 0.6) + 0.05 * sin(a * 5.0 + s * 2.3 - uT * 0.8));
    float d = length(q) - edge;
    vec3 to = light(i + 1);
    col = mix(col, to, smoothstep(7.0, -7.0, d));
    col = mix(col, mix(to, vec3(1.0), 0.45), smoothstep(-45.0, 0.0, d) * smoothstep(7.0, -3.0, d));      // the wet, lighter rim
  }
  gl_FragColor = vec4(col, 1.0);
}`;
const pageVertex = /* glsl */ `
uniform vec2 uView; varying vec2 vPx;
void main() { vPx = vec2(position.x + 1.0, 1.0 - position.y) * 0.5 * uView; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const wordVertex = /* glsl */ `
uniform vec2 uView, uAt, uHalf; varying vec2 vP;
void main() { vP = position.xy * uHalf; vec2 px = uAt + vec2(vP.x, -vP.y); gl_Position = vec4(px.x / uView.x * 2.0 - 1.0, 1.0 - px.y / uView.y * 2.0, 0.0, 1.0); }`;
const wordGlsl = /* glsl */ `
precision highp float;
uniform sampler2D uA, uB; uniform vec4 uBoxA, uBoxB; uniform vec3 uCol; uniform float uMix, uMelt, uT, uAlpha;
varying vec2 vP;
float field(sampler2D s, vec4 b, vec2 p) { vec2 c = clamp(p, -b.xy, b.xy); return texture2D(s, c / b.xy * 0.5 + 0.5).r * b.z + length(p - c); }
void main() {
  float em = mix(uBoxA.z, uBoxB.z, uMix);
  vec2 q = vP / em * 6.0, w = vec2(sin(q.y * 1.9 + uT * 5.0) + sin(q.x * 1.3 + q.y * 2.7 - uT * 3.7), sin(q.x * 2.1 - uT * 4.3) + sin(q.y * 1.7 - q.x * 2.3 + uT * 6.1));
  vec2 p = vP + w * em * 0.035 * uMelt;
  float d = mix(field(uA, uBoxA, p), field(uB, uBoxB, p), uMix) + uMelt * em * 0.012;
  gl_FragColor = vec4(uCol, 1.0) * smoothstep(0.75, -0.75, d) * uAlpha;
}`;

const EM = 128, PAD = 0.42;                                   // a field's pixels per em, and the room round the letters in em
const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
/** Draw a word small; the worker turns it into distances. Returns what the worker needs. */
export function trace(text, font) {
  pen.font = `${EM}px ${font}`;
  const w = Math.ceil(pen.measureText(text).width + 2 * PAD * EM), h = Math.ceil((1.2 + 2 * PAD) * EM);
  pen.canvas.width = w; pen.canvas.height = h;
  pen.font = `${EM}px ${font}`; pen.textAlign = "center"; pen.fillStyle = "#fff";
  const m = pen.measureText(text), up = m.fontBoundingBoxAscent, down = m.fontBoundingBoxDescent;
  pen.fillText(text, w / 2, (h - up - down) / 2 + up);         // the middle of the line box, where CSS puts it with line-height 1
  const px = pen.getImageData(0, 0, w, h).data, alpha = new Uint8Array(w * h);
  for (let i = 0; i < alpha.length; i++) alpha[i] = px[i * 4 + 3];
  return { w, h, em: EM, alpha };
}
export function wordTexture({ w, h, field }) {
  const t = new DataTexture(field, w, h, RedFormat, HalfFloatType);
  t.minFilter = t.magFilter = LinearFilter; t.needsUpdate = true;
  t.userData = { w: w / EM / 2, h: h / EM / 2 };               // half its size, in em
  return t;
}

export class Backdrop {
  constructor(stage) {
    this.stage = stage;
    this.scene = new Scene();
    this.floods = [];
    this.u = { uView: { value: stage.view }, uT: { value: 0 }, uBg: { value: Array.from({ length: FLOODS + 1 }, () => new Vector3(1, 1, 1)) },
      uHi: { value: Array.from({ length: FLOODS + 1 }, () => new Vector3(1, 1, 1)) }, uFlood: { value: Array.from({ length: FLOODS }, () => new Vector4()) } };
    this.#mesh(this.u, pageVertex, pageGlsl, -9);
    this.target = new WebGLRenderTarget(8, 8, { depthBuffer: false, generateMipmaps: false });   // the same picture, smaller, for the jelly to bend
  }
  #mesh(uniforms, vertexShader, fragmentShader, order) {
    const m = new Mesh(this.stage.quad, new ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: order > -9, premultipliedAlpha: true, depthTest: false, depthWrite: false }));
    m.frustumCulled = false; m.renderOrder = order; this.scene.add(m);
    return m;
  }
  resize() { this.target.setSize(Math.ceil(this.stage.view.x * 0.75), Math.ceil(this.stage.view.y * 0.75)); }
  /** The page's colour, at once. */
  set(bg, hi) { this.floods.length = 0; this.u.uBg.value[0].set(...bg); this.u.uHi.value[0].set(...hi); }
  /** The page's colour, spreading from a point. */
  flood(bg, hi, x, y) {
    if (this.floods.length) this.#settle();                              // still one running: its colour is the page's now
    this.floods.push({ bg, hi, x, y: y + this.stage.top, t: -0.06, seed: Math.random() * 6 });
  }
  #settle() { const f = this.floods.shift(); this.u.uBg.value[0].set(...f.bg); this.u.uHi.value[0].set(...f.hi); }
  update(dt, time) {
    this.u.uT.value = time;
    const { x: W, y: H } = this.stage.view;
    for (const f of this.floods) {
      const y = f.y - this.stage.top, far = Math.hypot(Math.max(f.x, W - f.x), Math.max(y, H - y));
      f.t += dt; f.r = Math.max(2600, far * 1.5) * Math.max(f.t, 0) ** 2;                    // px, seconds: slow at first, then over the edge
      f.done = f.r * 0.85 > far;
    }
    if (this.floods[0]?.done) this.#settle();
    for (let i = 0; i < FLOODS; i++) {
      const f = this.floods[i];
      this.u.uFlood.value[i].set(f?.x || 0, f ? f.y - this.stage.top : 0, f?.r || 0, f?.seed || 0);
      if (f) { this.u.uBg.value[i + 1].set(...f.bg); this.u.uHi.value[i + 1].set(...f.hi); }
    }
  }
  word() {
    const u = { uView: { value: this.stage.view }, uAt: { value: new Vector2() }, uHalf: { value: new Vector2() }, uA: { value: null }, uB: { value: null }, uBoxA: { value: new Vector4() }, uBoxB: { value: new Vector4() },
      uCol: { value: new Vector3(1, 1, 1) }, uMix: { value: 0 }, uMelt: { value: 0 }, uT: this.u.uT, uAlpha: { value: 1 } };
    return { u, mesh: this.#mesh(u, wordVertex, wordGlsl, -5) };
  }
}

/** A giant word of the page. The element keeps its place in the page; this draws it, and melts it into the next. */
export class Word {
  constructor(stage, el, font) {
    Object.assign(this, { stage, el, font, text: el.dataset.word || el.textContent, was: "", t: 1, em: 0, emWas: 0, col: null });
    Object.assign(this, stage.back.word());
  }
  /** `em` is the size the element has just been given. */
  melt(text, em, still) {
    if (text === this.text) return;
    this.was = this.text; this.emWas = this.em || em; this.text = text; this.em = em; this.t = still ? 1 : 0;
  }
  update(dt, em, colour, b) {
    const { u, stage } = this;
    this.em = em; if (this.t < 1) this.t = Math.min(1, this.t + dt / 0.46);
    this.mesh.visible = b.width > 0 && u.uAlpha.value > 0.01 && b.bottom > -60 && b.top < stage.view.y + 60 && em > 0;
    const B = stage.letters(this.text, this.font), A = (this.t < 1 && this.was && stage.letters(this.was, this.font)) || B;
    if (!B) this.mesh.visible = false;
    if (!this.mesh.visible) return;
    const t = this.t, box = (v, tex, size) => v.set(tex.userData.w * size, tex.userData.h * size, size, 0);
    box(u.uBoxA.value, A, A === B ? em : this.emWas); box(u.uBoxB.value, B, em);
    u.uA.value = A; u.uB.value = B;
    u.uMix.value = t * t * (3 - 2 * t); u.uMelt.value = Math.sin(Math.PI * Math.pow(t, 0.7));
    u.uAt.value.set(b.left + b.width / 2, b.top + b.height / 2);
    u.uHalf.value.set(Math.max(u.uBoxA.value.x, u.uBoxB.value.x) + em * 0.1, Math.max(u.uBoxA.value.y, u.uBoxB.value.y) + em * 0.1);
    this.col ||= new Vector3(...colour); u.uCol.value.copy(this.col.lerp(new Vector3(...colour), 1 - Math.exp(-dt * 30)));
  }
}
