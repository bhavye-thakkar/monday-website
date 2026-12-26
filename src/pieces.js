// Pieces you pull off the big one. Each is a small character with a job and a name tag: drag it, tap it for its next job,
// give it one in the bar, or drop it back. They live in page coordinates, so they stay in the hero when you scroll away.
import { Jelly, CHANGE } from "./stage.js";
import { JOBS, form } from "./jobs.js";

export const MOST = 6;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (t) => t * t * (3 - 2 * t);
export const after = (id) => JOBS[(JOBS.findIndex((j) => j.id === id) + 1) % JOBS.length].id;

export class Pieces {
  /** `changed` runs whenever a piece comes, goes, is picked or gets another job. */
  constructor(stage, big, changed) { Object.assign(this, { stage, big, changed, list: [], spare: [], picked: null, held: null, S: 400 }); }
  get full() { return this.list.length >= MOST; }

  /** The ball that has just come off in your hand. */
  tear(px, py, id) {
    const body = this.spare.pop() || new Jelly(this.stage, { order: 3 }), tag = Object.assign(document.createElement("span"), { className: "tag", textContent: form(id).name });
    document.getElementById("top").append(tag);                         // in the first part of the page, so it wears that part's colours
    const p = { body, tag, id, was: id, age: 0, t: CHANGE, x: px, y: py + scrollY, vx: 0, vy: 0, size: 0.87, sizeV: 0.6, phase: Math.random() * 6 };
    body.shut = 0;
    this.list.push(p);
    this.held = { p, dx: 0, dy: 0, x: px, y: py, at: [px, py], moved: true };
    this.pick(p);
  }
  hit(px, py, slack) { return this.list.findLast((p) => p.body.hit(px, py, slack)); }
  pick(p) {
    if (p !== this.picked) { this.picked?.tag.classList.remove("on"); p?.tag.classList.add("on"); }
    this.picked = p || null; this.changed();
  }
  give(p, id) {
    if (id === p.id) return;
    Object.assign(p, { was: p.id, id, t: 0 }); p.tag.textContent = form(id).name;
    this.changed();
  }
  down(p, px, py) { this.held = { p, dx: p.x - px, dy: p.y - scrollY - py, x: px, y: py, at: [px, py], moved: false }; p.body.shut = 0.22; this.pick(p); }
  move(px, py) { const h = this.held; h.at = [px, py]; if (Math.hypot(px - h.x, py - h.y) > 6) h.moved = true; }
  up() {
    const { p, moved } = this.held;
    this.held = null; p.vx = p.vy = 0;
    if (!moved) this.give(p, after(p.id));
    else if (Math.hypot(p.x - this.big.x, p.y - scrollY - this.big.y) <= 0.39 * this.S) this.absorb(p);
  }
  absorb(p) {
    if (!this.list.includes(p)) return;
    this.list.splice(this.list.indexOf(p), 1);
    p.tag.remove(); p.body.alpha = 0; p.body.mesh.visible = false; this.spare.push(p.body);
    this.big.absorb(p.x, p.y - scrollY);
    this.pick(this.picked === p ? null : this.picked);
  }
  merge() { if (this.picked) this.absorb(this.picked); else [...this.list].forEach((p, i) => setTimeout(() => this.absorb(p), i * 140)); }

  /** `home`: the hero's place for the big one, `there`: is it standing in it? */
  update(dt, time, home, there, opts) {
    const S = this.S = home.r * 2, { x: W, y: H } = this.stage.view, top = this.stage.top, side = Math.min(103, 0.24 * S);
    for (const p of this.list) {
      const held = this.held?.p === p;
      p.age += dt; p.t = Math.min(CHANGE, p.t + dt);
      if (held) {
        const [mx, my] = this.held.at;
        p.vx += (275 * (mx + this.held.dx - p.x) - 25 * p.vx) * dt; p.vy += (275 * (my + this.held.dy + top - p.y) - 25 * p.vy) * dt;
      } else {
        const push = (x, y, room) => {                                 // out of somebody else's room
          let dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy);
          if (d >= room) return;
          if (d < 0.01) { dx = Math.cos(p.phase); dy = Math.sin(p.phase); d = 1; }
          p.vx += 16.8 * (room - d) * dx / d * dt; p.vy += 16.8 * (room - d) * dy / d * dt;
        };
        if (there) push(home.x, home.y + top, 0.639 * S);
        for (const q of this.list) if (q !== p) push(q.x, q.y, 0.4 * S);
        p.vx += 16.8 * (clamp(p.x, side, W - side) - p.x) * dt; p.vy += 16.8 * (clamp(p.y, 172, H - 151) - p.y) * dt;
        p.vx -= 2.7 * p.vx * dt; p.vy -= 2.7 * p.vy * dt;
      }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.sizeV += (120 * ((held ? 1.12 : 1) - p.size) - 12 * p.sizeV) * dt; p.size += p.sizeV * dt;
      const { body } = p, fast = Math.hypot(p.vx, p.vy), bob = held || opts.still ? 0 : 5 * Math.sin(1.11 * time + p.phase);
      if (p.age < CHANGE && p.t === CHANGE) {                                 // the ball takes its shape
        body.change("ball", p.id, 0); Object.assign(body, { mix: ease(clamp((p.age - 0.15) / 0.56)), b: p.id, tint: p.id, skins: null, spin: -Math.PI * 2 * ease(clamp(p.age / 0.45)) });
      } else body.change(p.was, p.id, p.t);
      Object.assign(body, { x: p.x, y: p.y - top + bob, r: 0.23 * S, scale: p.size, alpha: opts.away ? 0 : 1, fly: fast > 1 ? [p.vx / fast, -p.vy / fast, Math.min(0.25, fast / 5200)] : [1, 0, 0] });
      body.update(dt, time, opts);
      p.tag.style.transform = `translate(${body.x}px, ${body.y + 0.217 * S * p.size}px) translate(-50%, 0)`;
      p.tag.hidden = opts.away || body.y < -S;
    }
  }
}
