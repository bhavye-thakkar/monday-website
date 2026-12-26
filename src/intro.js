// The opening: a ball grows on a pale page, throws out six of its jobs, takes them back, and the page opens from it.
// Phases run on real time, movement on springs. Scroll, Escape or Tab end it at once.
const SPLIT = 1000, BACK = 2450, OPEN = 2950;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), out = (t) => 1 - (1 - t) ** 3, ease = (t) => t * t * (3 - 2 * t);
const spring = (s, to, k, c, dt) => { s.v += (k * (to - s.x) - c * s.v) * dt; s.x += s.v * dt; return s.x; };

export class Intro {
  /** `ids`: the six jobs that jump out; `bodies`: six small characters to play them. */
  constructor(main, bodies, ids, open) {
    Object.assign(this, { main, bodies, ids, open, t0: 0, done: false, glance: [0, 0, 0] });
    this.size = { x: 0, v: 0 }; this.far = { x: 0, v: 0 }; this.grow = { x: 0, v: 0 };
    this.stop = (e) => { if (e.type === "scroll" ? scrollY > 60 : e.key === "Escape" || e.key === "Tab") this.end(); };
    addEventListener("scroll", this.stop, { passive: true }); addEventListener("keydown", this.stop);
  }
  end() {
    if (this.done) return;
    this.done = true;
    removeEventListener("scroll", this.stop); removeEventListener("keydown", this.stop);
    for (const b of this.bodies) Object.assign(b, { alpha: 0, spin: 0, fly: [1, 0, 0], tint: null, mix: 0 });
    this.open();
  }
  step(now, dt, clock, opts) {
    this.t0 ||= now;
    const t = now - this.t0, W = innerWidth, H = innerHeight, S = Math.min(W, H), { main } = this;
    if (t >= OPEN) { this.end(); return; }
    if (t >= SPLIT && !this.split) { this.split = true; main.wobV += 2.6; main.squashV += 1.5; }
    spring(this.size, t < SPLIT ? 0.202 : 0.118, ...(t < SPLIT ? [114, 10] : [127, 11.6]), dt);
    Object.assign(main, { a: "ball", b: "ball", mix: 0, x: W / 2, y: H / 2, r: Math.max(this.size.x, 0.001) * S, alpha: 1 });
    // nobody at the mouse yet: it looks round by itself
    if ((this.glance[2] -= dt) < 0) this.glance = [Math.random() * 1.6 - 0.8, Math.random() * 0.8 - 0.4, 1 + Math.random() * 0.8];
    const look = opts.pointer.on ? opts.pointer : { on: true, x: W / 2 + this.glance[0] * main.r * 3, y: H / 2 - this.glance[1] * main.r * 3 };
    main.drops.forEach((d) => { d.shown = clamp((t - SPLIT) / 80) * clamp((BACK + 80 - t) / 80); });
    main.update(dt, clock, { ...opts, pointer: look });
    const flying = t >= SPLIT, going = t >= BACK, before = this.far.x;
    if (flying) spring(this.far, going ? 0 : 1, 56, 9, dt);
    const speed = Math.abs(this.far.x - before) / Math.max(dt, 0.001) / 3.4;
    if (t > SPLIT + 90 && !going) spring(this.grow, 1, 130, 14, dt);
    const s = t - SPLIT, b = t - BACK;
    this.bodies.forEach((piece, i) => {
      const a = (-72 + 60 * i) * Math.PI / 180, dx = 0.32 * W * Math.cos(a), dy = 0.32 * H * Math.sin(a), l = Math.hypot(dx, dy);
      const shape = going ? 1 - clamp((b - 80) / 140) : ease(clamp((s - 380) / 370));
      Object.assign(piece, {
        a: "ball", b: this.ids[i], mix: shape, x: W / 2 + dx * this.far.x, y: H / 2 + dy * this.far.x, r: 0.09 * S,
        scale: Math.max(going ? 1.04 - 0.64 * ease(clamp((b - 40) / 140)) : this.grow.x, 0.001), alpha: flying && !(going && b > 300) ? 1 : 0,
        spin: Math.PI * (going ? clamp((b - 80) / 140) : 1 - out(clamp((s - 150) / 370))),
        fly: [dx / l, -dy / l, 0.4 * clamp(speed)], tint: (going ? b < 150 : s > 100) ? this.ids[i] : null,
      });
      piece.update(dt, clock, { ...opts, pointer: look });
    });
  }
}
