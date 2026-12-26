// One quad per character. The vertex shader puts it on the page in CSS pixels; the fragment shader walks a ray into the baked field.

export const H = 2.5; // half the quad, in the character's own units (1 unit = half its slot's width)
export const DROPS = 10;

export const vertex = /* glsl */ `
uniform vec2 uView, uAt; uniform float uR, uHalf;
varying vec2 vP;
void main() {
  vP = position.xy * uHalf;
  vec2 px = uAt + vec2(vP.x, -vP.y) * uR;
  gl_Position = vec4(px.x / uView.x * 2.0 - 1.0, 1.0 - px.y / uView.y * 2.0, 0.0, 1.0);
}`;

export const fragment = /* glsl */ `
precision highp float; precision highp sampler3D;
varying vec2 vP;
uniform sampler3D uA, uB;
uniform sampler2D uBack; uniform vec2 uView, uAt; uniform float uR;
uniform float uMix, uT, uWob, uPx, uEdge, uBlink, uJoy, uShadow, uAlpha, uMilk;
uniform mat3 uInv;
uniform vec3 uSquash, uStretch, uDeep, uMid, uLite, uShade, uPullA, uPullB;
uniform vec4 uDrop[${DROPS}], uPoke, uFace; uniform vec2 uTrail[${DROPS}];     // a droplet's half-stretch along its way
uniform vec2 uGaze, uMouth, uKnit;
uniform vec3 uPull; uniform float uSwell;     // the pulled arm's radius at its root, middle and tip
uniform int uDrops;

const float B = 1.28;

float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }

vec3 local(vec3 p) {
  float along = dot(p.xy, uStretch.xy), thin = sqrt(1.0 + uStretch.z);      // flying: longer that way, thinner across
  p = vec3(uStretch.xy * along / (1.0 + uStretch.z) + (p.xy - uStretch.xy * along) * thin, p.z * thin);
  p.xy += uWob * vec2(sin(p.y * 3.1 + uT * 7.0), sin(p.x * 2.7 + uT * 6.1 + 1.0));
  return uInv * (p / uSquash);
}
// x: distance to the body, y: below 0 where the scarf is
vec2 bodyAt(vec3 q) {
  vec3 c = clamp(q, -B, B), uv = c / B * 0.5 + 0.5;
  vec2 m = mix(textureLod(uA, uv, 0.0).rg, textureLod(uB, uv, 0.0).rg, uMix);
  m.x += length(q - c) - uMix * (1.0 - uMix) * uSwell;    // half-way between two shapes it swells into a blob
  return m;
}
float drop(vec3 p, int i) {
  vec3 k = p - uDrop[i].xyz; vec2 v = uTrail[i];
  k.xy -= v * clamp(dot(k.xy, v) / max(dot(v, v), 1e-6), -1.0, 1.0);
  return length(k) - uDrop[i].w;
}
float dropAt(vec3 p) {
  float d = 1e3;
  for (int i = 0; i < ${DROPS}; i++) if (i < uDrops && uDrop[i].w > 0.0) d = min(d, drop(p, i));
  return d;
}
float map(vec3 p) {
  float d = bodyAt(local(p)).x * min(min(uSquash.x, uSquash.y), 1.0) / sqrt(1.0 + uStretch.z);
  vec3 k = p - uPoke.xyz;
  d += uPoke.w * exp(-dot(k, k) * 5.0);
  if (uPull.z > 0.0) {
    vec3 a = p - uPullA, ab = uPullB - uPullA;
    float h = clamp(dot(a, ab) / dot(ab, ab), 0.0, 1.0);
    d = smin(d, length(a - ab * h) - mix(uPull.x, uPull.z, h) - 4.0 * h * (1.0 - h) * (uPull.y - 0.5 * (uPull.x + uPull.z)), 0.2);
  }
  for (int i = 0; i < ${DROPS}; i++) {
    if (i >= uDrops) break;
    if (uDrop[i].w > 0.0) d = smin(d, drop(p, i), 0.2);
  }
  return d;
}
vec3 normal(vec3 p) {
  vec2 e = vec2(1.0, -1.0) * max(0.022, uPx * 1.1);       // small on screen: a smoother normal, so its shine doesn't crumble
  return normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx));
}
// a window seen in the shine: four panes, like the ones Monday lives on
float window4(vec3 r, vec3 dir, vec2 half_, float bar) {
  vec3 l = normalize(dir), u = normalize(cross(vec3(0.0, 1.0, 0.0), l)), v = cross(l, u);
  float g = dot(r, l);
  if (g <= 0.0) return 0.0;
  vec2 w = abs(vec2(dot(r, u), dot(r, v)) / g), s = smoothstep(half_ + 0.02, half_ - 0.02, w), m = smoothstep(bar - 0.012, bar + 0.012, w);
  return s.x * s.y * (bar > 0.0 ? m.x * m.y : 1.0);
}
// the page behind it: its colour, the flood that is changing it, the giant word
vec3 behind(vec2 p) { vec2 px = uAt + vec2(p.x, -p.y) * uR; return textureLod(uBack, vec2(px.x, uView.y - px.y) / uView, 0.0).rgb; }

vec3 shade(vec3 p, vec3 rd) {
  vec3 n = normal(p), r = reflect(rd, n);
  float ndv = max(dot(n, -rd), 0.0);
  vec3 q = local(p), nq = normalize(uInv * n);
  vec2 f = bodyAt(q);
  // a poke or a pull lifts the skin off the baked shape: the face and the scarf stretch with it, but a droplet or a pulled arm has neither
  float skin = smoothstep(0.42, 0.2, f.x) * smoothstep(0.0, 0.05, dropAt(p));
  bool onBody = skin > 0.5;

  vec3 col;
  if (onBody && f.y < 0.0) {                                // the scarf: knitted, so matte
    float soft = max(0.03, uPx * 2.0 * length(uKnit)), stripe = smoothstep(0.34 - soft, 0.34 + soft, abs(fract(dot(q.xy, uKnit) + 0.18) - 0.5));
    float knit = 0.5 + 0.5 * sin(q.y * 95.0) * sin((q.x + q.z) * 70.0);
    float lit = 0.62 + 0.42 * max(dot(n, normalize(vec3(-0.4, 0.8, 0.55))), 0.0);
    col = mix(vec3(0.91, 0.23, 0.25), vec3(1.0, 0.965, 0.945), stripe) * lit * (0.94 + 0.07 * knit);
    col += vec3(1.0, 0.75, 0.72) * pow(1.0 - ndv, 3.0) * 0.18;
    return col;
  }

  vec3 T = refract(rd, n, 0.76);
  float thick = 0.0, s = 0.05;
  for (int i = 0; i < 8; i++) { s += 0.19; thick += 0.19 * smoothstep(0.03, -0.06, map(p + T * s)); }

  thick += 0.4 * (1.0 - skin);                              // a droplet is thin, but it should look as deep as the body
  float dens = 1.0 - exp(-thick * 2.1);
  col = mix(uLite, uMid, smoothstep(0.0, 0.62, dens));
  col = mix(col, uDeep, smoothstep(0.5, 0.97, dens));
  col *= 0.93 + 0.11 * n.y;
  // light goes in at the top left and gathers at the bottom right
  float pool = pow(max(dot(n, normalize(vec3(0.6, -0.62, 0.42))), 0.0), 3.5);
  col = mix(col, uLite, pool * 0.62);

  // what stands behind it, bent, each colour a little differently
  vec2 out_ = p.xy + T.xy * (thick + 0.55);
  vec3 back = vec3(behind(out_ + T.xy * 0.05).r, behind(out_).g, behind(out_ - T.xy * 0.05).b);
  col = mix(col, back * mix(vec3(1.0), uLite, 0.75), (0.05 + 0.42 * exp(-thick * 1.5)) * (1.0 - uMilk * 0.72));

  float rim = pow(1.0 - ndv, 2.6);
  col = mix(col, mix(uLite, vec3(1.0), 0.45), rim * 0.62);
  if (onBody) col *= mix(0.72, 1.0, smoothstep(0.0, 0.16, f.y));   // the scarf's own shade on it

  // the face
  float eyes = 0.0;                                         // no window light over them
  if (onBody && nq.z > 0.05) {
    vec2 e = q.xy - uFace.xy - uGaze * uFace.w * 0.35;
    float side = e.x < 0.0 ? -1.0 : 1.0;
    vec2 o = (e - vec2(side * uFace.z, 0.0)) / uFace.w;
    vec2 ch = (o - vec2(side * 0.75, -1.35)) / vec2(0.85, 0.48);
    col = mix(col, vec3(1.0, 0.42, 0.52), 0.68 * smoothstep(1.0, 0.55, length(ch)) * uMouth.x * skin);
    vec2 w = vec2(o.x / 0.72, o.y / max(uBlink, 0.08));
    float eye = smoothstep(1.0, 0.86, length(w));
    eyes = smoothstep(1.6, 1.1, length(vec2(w.x, o.y)));
    float smile = smoothstep(0.2, 0.09, abs(length(o - vec2(0.0, -0.42)) - 0.72)) * smoothstep(-0.12, 0.06, o.y + 0.32);
    eye = mix(eye, smile, uJoy);
    vec3 ink = vec3(0.075, 0.06, 0.12) + 0.10 * max(-o.y, 0.0);
    ink = mix(ink, vec3(1.0), (1.0 - uJoy) * step(0.5, uBlink) * smoothstep(0.32, 0.26, length((o - vec2(-0.2, 0.4)) / vec2(0.85, 1.0))));
    ink = mix(ink, vec3(0.62), (1.0 - uJoy) * step(0.5, uBlink) * smoothstep(0.14, 0.10, length(o - vec2(0.24, -0.42))));
    col = mix(col, ink, eye * skin);
    vec2 m = (q.xy - uFace.xy) / uFace.w - vec2(0.0, -0.94);
    float arc = abs(length(m - vec2(0.0, 0.36 * uMouth.y)) - 0.6) - 0.1;
    float lip = smoothstep(0.03, -0.03, arc) * smoothstep(0.02, -0.08, (m.y - 0.02) * uMouth.y);
    col = mix(col, vec3(0.075, 0.06, 0.12), lip * uMouth.x * skin);
  }

  float quiet = onBody ? smoothstep(0.0, 0.05, f.y) * (1.0 - eyes) : 1.0;
  float lamp = window4(r, vec3(-0.62, 0.74, 0.62), vec2(0.36, 0.30), 0.028);
  float strip = window4(r, vec3(-1.0, -0.05, 0.12), vec2(0.075, 0.62), 0.0);
  float low = window4(r, vec3(0.72, -0.62, 0.42), vec2(0.16, 0.5), 0.0);
  col = mix(col, vec3(1.0), lamp * 0.96 * quiet);
  col = mix(col, vec3(1.0), strip * 0.55 * quiet);
  return mix(col, mix(uLite, vec3(1.0), 0.3), low * 0.5);
}

void main() {
  vec3 ro = vec3(0.0, 0.0, 6.0), rd = normalize(vec3(vP, 0.0) - ro);
  float t = 4.3 / -rd.z, far = 7.6 / -rd.z, near = 1e9, at = t, d;
  bool hit = false;
  for (int i = 0; i < 64; i++) {
    d = map(ro + rd * t);
    if (d < 0.0016) { hit = true; break; }
    if (d < near) { near = d; at = t; }
    t += d * 0.88;
    if (t > far) break;
  }
  float a = hit ? 1.0 : 1.0 - smoothstep(0.0, 1.4 * uPx, near);
  vec4 c = vec4(0.0);
  if (a > 0.004) c = vec4(shade(ro + rd * (hit ? t : at), rd), 1.0) * a;
  if (a < 1.0 && uShadow > 0.0) {
    float g = bodyAt(local(vec3(vP.x - 0.05, vP.y + 0.5, 0.0))).x;
    float sh = uShadow * pow(smoothstep(1.15, -0.55, g), 1.7) * smoothstep(uEdge, uEdge * 0.5, length(vP));
    sh += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 190.0 * step(0.004, sh);   // no rings in the soft part
    c += vec4(uShade, 1.0) * sh * (1.0 - c.a);
  }
  gl_FragColor = c * uAlpha;
}`;
