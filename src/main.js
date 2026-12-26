import { Stage, Jelly, palette, rgb, CHANGE } from "./stage.js";
import { Word } from "./backdrop.js";
import { Intro } from "./intro.js";
import { Pieces, MOST, after } from "./pieces.js";
import { rail } from "./rail.js";
import { JOBS, form, jobFor } from "./jobs.js";

const $ = (s, at = document) => at.querySelector(s), $$ = (s, at = document) => [...at.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const root = document.documentElement, N = JOBS.length;
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const FAT = '"Bagel Fat One"';

let stage;
try { stage = new Stage($("#stage")); } catch { root.classList.add("flat"); }   // no WebGL: the page still says everything

const win = { w: innerWidth, h: innerHeight, y: scrollY };                // read once per frame: asking again after a write makes the browser lay the page out again
const pointer = { x: 0, y: 0, on: false };
let paused = false, sounds = null;
const still = () => paused || calm.matches;

// ---- sounds: three small synth noises, off until asked for
function blip(from, to, s = 0.16, loud = 0.16) {
  if (!sounds) return;
  const t = sounds.currentTime, o = sounds.createOscillator(), g = sounds.createGain();
  o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + s);
  g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.001, t + s);
  o.connect(g).connect(sounds.destination); o.start(t); o.stop(t + s);
}

// ---- the big words behind the jelly fill their scene
const ruler = document.createElement("canvas").getContext("2d");
function fit(word) {
  const mark = word.classList.contains("mark"), wide = word.closest("#sheet") ? 0.8 : word.closest(".hero, .track, .get") ? 0.88 : word.closest(".side") ? 0.55 : 0.94;
  const most = mark ? 260 : word.closest(".hero") ? win.h * 0.42 : win.h * 0.36;
  ruler.font = `100px ${FAT}`;
  const em = ruler.measureText(word.textContent || "Monday").width / 100;
  if (!rooms.get(word)) rooms.set(word, word.closest(".side") && win.w > 860 ? win.w * 0.231 : word.parentElement.clientWidth * wide);
  const room = rooms.get(word);
  const size = Math.min(room / em, most, 340);
  sizes.set(word, size);
  if (size && (!words.has(word) || word.closest(".side"))) word.style.fontSize = `${size}px`;   // a word the canvas draws only lends it its centre, and that stays put
  return size;
}
const sizes = new Map(), rooms = new Map();                                               // how wide a word may be: asked once, and again after a resize
const words = new Map();                                               // element -> how the canvas draws it
function say(word, text) {
  if (word.textContent === text) return;
  word.textContent = text;
  words.get(word)?.melt(text, fit(word), still()) ?? fit(word);
}

// ---- letters that spring up one by one: a span per word, an i per letter
for (const h of $$("h1, h2:not(.job h2)")) {
  h.setAttribute("aria-label", h.innerText.replace(/\s+/g, " "));
  let n = 0;
  h.replaceChildren(...[...h.childNodes].flatMap((node) => node.nodeType !== 3 ? [node] : node.data.split(/(\s+)/).map((w) => {
    if (!w.trim()) return w;
    const span = document.createElement("span");
    span.setAttribute("aria-hidden", "true");
    span.append(...[...w].map((c) => { const i = Object.assign(document.createElement("i"), { textContent: c }); i.style.setProperty("--i", n++); return i; }));
    return span;
  })));
  h.classList.add("letters");
}
const arrive = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); arrive.unobserve(e.target); } }), { threshold: 0.3 });
$$("h2:not(.job h2), .rise").forEach((h) => arrive.observe(h));

// ---- the places the body can stand, in page order, and who it is there
const hero = { id: "monday", asked: false, next: 0, wait: 2.7, to: null };
const wish = { id: "monday" };                                          // what the last field was told
let aha = false;                                                       // it has just understood a question
let reply = "";                                                        // "yes" or "no" once you have answered its question
const jobs = { at: 0, to: 0, drag: null, shown: -1 };
let open = null;                                                       // the job whose full view is open
const places = $$("[data-slot]").map((el) => {
  const id = el.dataset.slot, who = id === "hero" ? () => hero.id : id === "jobs" ? () => JOBS[((Math.round(jobs.at) % N) + N) % N].id : id === "doorman" ? () => reply || id : id === "get" ? () => wish.id : id === "question" ? () => (aha ? "aha" : id) : id === "sheet" ? () => (open || JOBS[0]).id : () => id;
  return { el, id, who, scene: el.closest("[data-scene]"), word: $("[data-word]:not(.mark)", el.closest("[data-scene]")), hue: el.dataset.hue && +el.dataset.hue, k: 1 };
});

const sheetSlot = places.pop(), slots = places;                         // the last one is the open view's: it is over the page, not in it

let theme, colours;
// Every part of the page keeps its own copy of the colours, and only the copies near the window are changed (4 ms): set on <html>,
// they would restyle all 750 elements in the middle of a movement (19 ms). The others get theirs just before they come into view
const dress = (el) => { for (const k in colours) el.style.setProperty(`--${k}`, colours[k]); }, near = new Set([$("#sheet")]);
const menu = $(".nav"), side = rail(document.body, [root], $$(".nav a[href^='#']").filter((a) => a.hash !== "#top"));
rail($("#sheet"), [$("#sheet"), $("#sheet .page")]);
const coming = new IntersectionObserver((es) => es.forEach(({ target, isIntersecting }) => { if (isIntersecting) { near.add(target); dress(target); } else near.delete(target); }), { rootMargin: "40% 0px" });
$$("main > section:not(.day), .day > *, footer").forEach((el) => coming.observe(el));
let late = [];                                                         // the menu and the scrollbar change when the wave of colour gets to them, so they match the screen behind them
function reach() {
  const f = stage.back.floods.at(-1);
  late = late.filter((el) => {
    const far = f && (el === menu ? Math.hypot(Math.abs(f.x - win.w / 2) + win.w * 0.15, f.y - stage.top - 48) : win.w - f.x);
    if (f && !(f.r * 0.92 > far)) return true;
    dress(el);
  });
}
function paint(hue) {
  if (hue === theme) return;
  const p = { ...palette(Math.abs(hue)) };
  if (hue < 0) Object.assign(p, { bg: `oklch(0.915 0.032 ${-hue})`, hi: `oklch(0.995 0.004 ${-hue})` });      // a minus: the pale page
  theme = hue;
  if (stage) { if (still()) stage.back.set(rgb(p.bg), rgb(p.hi)); else stage.back.flood(rgb(p.bg), rgb(p.hi), jelly.x, jelly.y); }
  const { bg, hi, word, ink, pill, soft } = p;
  if (colours) late.forEach(dress);                                     // still on their way to the last colour: that one is the screen's now
  colours = { bg, hi, word, ink, pill, soft }; near.forEach(dress); late = [menu, side];
  if (!stage || still()) { late.forEach(dress); late = []; }
  if (!stage) dress(root);                                              // no canvas: the page itself wears the colour
  root.style.backgroundColor = bg;
  $("meta[name=theme-color]").content = p.bg;
}

// ---- hero: it changes by itself until you give it a job
function become(id, text = form(id).name) {
  say(slots[0].word, text);
  if (hero.id === id) { jelly?.bump(jelly.x, jelly.y, 0.7); return; }
  hero.id = id;
  const i = JOBS.findIndex((j) => j.id === id);
  if (i >= 0) jobs.at = jobs.to += turnTo(i);                          // the line-up below has already turned to the same job
  bar();
  blip(240, 620);
}
/** The bar talks to the big one, or to the piece you picked. */
function bar() {
  const n = pieces?.list.length || 0, one = pieces?.picked || null;
  if (hero.out && !n) hero.wait = 2;                                   // all back: soon it changes by itself again
  hero.out = n;
  if (one !== hero.to) { hero.to = one; $("#job").value = ""; }          // somebody else is listening now
  $("label[for=job]").textContent = one ? "You there," : "Okay Monday,";
  $("#job").placeholder = form(one ? one.id : hero.id).say || JOBS[0].say;
  $("#merge").hidden = !n;
  $("#hint").textContent = one ? "Tell this one what to do, or drag it home."
    : !n ? "Squish it. Tug hard enough and a helper splits off." : n < MOST ? `${n} out, ${MOST - n} to go. Keep tugging.` : "None left. Drag one home to make room.";
}
$("#merge").addEventListener("click", () => { pieces.merge(); blip(620, 240); });
/** Runs `then` once nobody has typed for 0.28 s, or `none` at once when the field is empty again. */
function typed(field, then, none) {
  let t;
  field.addEventListener("input", () => { clearTimeout(t); if (field.value.trim()) t = setTimeout(then, 280); else none(); });
}
function hear() {
  const text = $("#job").value.trim(), one = pieces?.picked, job = text ? jobFor(text) : form(after(one ? one.id : hero.id));
  hero.asked = true;
  if (one) pieces.give(one, job ? job.id : "monday"); else become(job ? job.id : "monday", text && text[0].toUpperCase() + text.slice(1) || undefined);
  $("#hint").replaceChildren(...(job
    ? ["That’s one for the ", Object.assign(document.createElement("b"), { textContent: job.name }), `. It ${job.line}`]
    : ["This page only knows twelve jobs. On your PC, an AI would read that one."]));
}
typed($("#job"), hear, () => { if (!pieces?.picked) Object.assign(hero, { asked: false, wait: 2.7 }); bar(); });
$("#try").addEventListener("submit", (e) => { e.preventDefault(); hear(); });
typed($("#start"), () => { wish.id = jobFor($("#start").value)?.id || "monday"; blip(240, 620); }, () => { wish.id = "monday"; });
$$('a[href="#job"]').forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); $("#job").focus({ preventScroll: true }); $("#top").scrollIntoView(); }));

// ---- the line-up
const track = $("#track");
// all twelve versions of a text lie in one spot and one is seen: the longest sets the size, so nothing around them moves when you click on
const pile = (el, html) => { el.classList.add("pile"); el.replaceChildren(...JOBS.map((j) => Object.assign(document.createElement("span"), { innerHTML: html(j) }))); };
const turn = (el, i) => [...el.children].forEach((s, k) => s.classList.toggle("on", k === i));
pile($("#line"), (j) => `As ${/^[aeiou]/i.test(j.name) ? "an" : "a"} <b>${j.name.toLowerCase().replace("dj", "DJ")}</b>, Monday ${j.line}`);
pile($("#more"), (j) => `Open the ${j.name}`);
const tags = JOBS.map((j, i) => {
  const b = Object.assign(document.createElement("button"), { type: "button", textContent: j.name });
  b.addEventListener("click", () => openJob(i));
  track.append(b);
  return b;
});
const turnTo = (i) => { const d = ((i - jobs.to) % N + N) % N; return d > N / 2 ? d - N : d; };   // the short way round to job i
function go(i) {
  jobs.to += turnTo(i);
  if (still()) jobs.at = jobs.to;
  blip(300, 420, 0.1, 0.1);
}
$("#prev").addEventListener("click", () => go(jobs.to - 1));
$("#next").addEventListener("click", () => go(jobs.to + 1));

// ---- a character in full: a dialog over the page. The one you clicked flies into it, the rest of the page steps back.
// Its address is #note-taker and so on: it can be linked to, and "back" closes it
const sheet = $("#sheet"), sheetWord = $("[data-word]", sheet), slug = (j) => j.name.toLowerCase().replace(/\W+/g, "-");
function openJob(i) {
  history[open ? "replaceState" : "pushState"]({ sheet: open ? history.state?.sheet : true }, "", "#" + slug(JOBS[i]));
  look();
}
/** Opens, turns or closes the view, whatever the address says. */
function look() {
  const i = JOBS.findIndex((j) => "#" + slug(j) === location.hash), job = JOBS[i], fresh = !open;
  if (!job) { if (open) sheet.close(); return; }
  if (job === open) return;
  const body = fresh && row.find((j) => j.mesh.visible && j.alpha && j.a === job.id);
  if (body) { Object.assign(me, { x: body.x, y: body.y, r: body.r * body.scale, id: job.id, was: job.id, t: CHANGE }); if (me.slot === jobsSlot) me.slot = null; }   // it leaves from where it stands
  open = job;
  for (const a of $$(".job", sheet)) a.hidden = a.dataset.job !== job.id;
  if (fresh) { root.classList.add("reading"); sheet.showModal(); }
  sheet.scrollTop = 0; $(".page", sheet).scrollTop = 0;
  if (fresh) { sheetWord.textContent = job.name; words.get(sheetWord)?.melt(job.name, fit(sheetWord), true); } else say(sheetWord, job.name);
  go(i);
}
function closeJob() { if (history.state?.sheet) history.back(); else { history.replaceState(null, "", location.pathname + location.search); look(); } }
sheet.addEventListener("cancel", (e) => { e.preventDefault(); closeJob(); });
sheet.addEventListener("close", () => {
  root.classList.remove("reading"); open = null;
  if (JOBS.some((j) => "#" + slug(j) === location.hash)) history.replaceState(null, "", location.pathname + location.search);
  if ([document.body, track, sheet].some((e) => e === document.activeElement || (e !== document.body && e.contains(document.activeElement)))) $("#more").focus({ preventScroll: true, focusVisible: false });
});
const beside = (d) => openJob((JOBS.indexOf(open) + d + N) % N);
$("#before").addEventListener("click", () => beside(-1));
$("#after").addEventListener("click", () => beside(1));
sheet.addEventListener("keydown", (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) beside(d); });
$("#shut").addEventListener("click", closeJob);
sheet.addEventListener("click", (e) => {
  if (e.target.closest('a[href="#get"]')) { e.preventDefault(); closeJob(); setTimeout(() => $("#get").scrollIntoView(), 60); }
  else if (!e.target.closest(".page, button") && !jelly?.hit(e.clientX, e.clientY)) closeJob();
});
addEventListener("popstate", look);
$("#more").addEventListener("click", () => openJob(((jobs.to % N) + N) % N));
const step = () => Math.min(win.w * (win.w < 700 ? 0.35 : 0.214), 340);

// ---- pointer: poke, pull a piece off, drag, look
let held = false, from = null;                                          // from: where the pointer went down, to tell a click from a drag
addEventListener("pointermove", (e) => {
  Object.assign(pointer, { x: e.clientX, y: e.clientY, on: e.pointerType === "mouse", free: !e.target.closest?.("a, button, input, summary, label") });
  if (pieces?.held) pieces.move(e.clientX, e.clientY);
  if (held && jelly.stretch(e.clientX, e.clientY, pieces.full || me.slot !== slots[0])) {
    held = false; blip(160, 880, 0.2);
    pieces.tear(e.clientX, e.clientY, me.id);
  }
  if (jobs.drag) {
    jobs.at = jobs.drag.at - (e.clientX - jobs.drag.x) / jobs.step;
    jobs.drag.v = e.movementX;
    jobs.to = Math.round(jobs.at - jobs.drag.v * 0.02);
  }
});
addEventListener("pointerdown", (e) => {
  from = null;
  if (e.button || e.target.closest("a, button, input, summary, label") || !jelly) return;
  from = { x: e.clientX, y: e.clientY };
  const { clientX: x, clientY: y } = e, slack = e.pointerType === "touch" ? 1.05 : 1, one = pieces.hit(x, y, slack);
  if (one || jelly.hit(x, y, slack)) {
    if (e.pointerType === "mouse") e.preventDefault();
    if (one) pieces.down(one, x, y); else { held = true; jelly.press(x, y); jelly.grab(x, y); }
    blip(420, 180);
    return;
  }
  if (pieces.picked) pieces.pick(null);
  if (e.target.closest("#track")) jobs.drag = { x, at: jobs.at, v: 0 };
});
// a finger that holds jelly pulls it instead of scrolling the page
addEventListener("touchmove", (e) => { if (held || pieces?.held) e.preventDefault(); }, { passive: false });
const drop = (e) => {
  if (e.type === "pointerup" && from && me.slot === jobsSlot && !open && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 6) {
    const id = held ? me.id : row.find((j) => j.alpha && j.hit(e.clientX, e.clientY))?.a, i = JOBS.findIndex((j) => j.id === id);
    if (i >= 0) openJob(i);
  }
  from = null; if (held) { held = false; jelly.letGo(); } if (pieces?.held) pieces.up(); jobs.drag = null;
};
addEventListener("pointerup", drop); addEventListener("pointercancel", drop);
document.addEventListener("pointerleave", () => { pointer.on = false; });
let hand = "";
function cursor() {
  const reach = pointer.on && pointer.free && !open && !held && me.slot === jobsSlot && (jelly.hit(pointer.x, pointer.y) || row.some((j) => j.alpha && j.hit(pointer.x, pointer.y)));
  put(track, "cursor", reach && !jobs.drag ? "pointer" : "");
  const now = held || pieces.held ? "grabbing" : pointer.on && pointer.free && (jelly.hit(pointer.x, pointer.y) || pieces.hit(pointer.x, pointer.y)) ? "grab" : "";
  if (now !== hand) document.body.style.cursor = hand = now;
}

// ---- your say
const asks = [
  ["Move 14 old installers to the Recycle Bin?", "Done. They’re in the Recycle Bin if you miss them.", "Left alone. Nothing was touched."],
  ["Send this reply to Priya?", "Sent, and your yes is on record.", "Not sent."],
  ["Shut the PC down now?", "Shutting down. Other running tasks were stopped first.", "Staying on."],
];
let ask = 0, answered = false;
const card = { q: $("#question"), yes: $("#yes"), no: $("#no") };
function answer(ok) {
  if (answered) {                                                      // "Another one"
    ask = (ask + 1) % asks.length; answered = false; reply = "";
    card.q.textContent = asks[ask][0]; card.yes.textContent = "Approve"; card.no.hidden = false;
    return;
  }
  answered = true; reply = ok ? "yes" : "no";
  card.q.textContent = asks[ask][ok ? 1 : 2];
  card.yes.textContent = "Ask me another"; card.no.hidden = true;
  card.yes.focus({ preventScroll: true });
  blip(330, ok ? 660 : 200);
}
card.yes.addEventListener("click", () => answer(true));
card.no.addEventListener("click", () => answer(false));

// ---- the small buttons
$("#pause").addEventListener("click", (e) => {
  paused = !paused;
  e.currentTarget.setAttribute("aria-pressed", paused);
  e.currentTarget.setAttribute("aria-label", paused ? "Play the motion" : "Pause the motion");
});
$("#sound").addEventListener("click", (e) => {
  sounds = sounds ? (sounds.close(), null) : new AudioContext();
  e.currentTarget.setAttribute("aria-pressed", !!sounds);
  e.currentTarget.setAttribute("aria-label", sounds ? "Turn the sounds off" : "Turn the sounds on");
  blip(420, 640);
});
$$(".copy").forEach((b) => b.addEventListener("click", async () => {
  try { await navigator.clipboard.writeText($(".go").href); } catch { b.textContent = $(".go").href; return; }
  b.textContent = "Copied"; if (jelly) jelly.joy = 1.4;
  setTimeout(() => { b.textContent = "Copy"; }, 2500);
}));
// opening a question: it gets it. Then it wonders again
let hush;
$$("details").forEach((d) => $("summary", d).addEventListener("click", () => {
  if (d.open) return;                                                  // it is being closed
  const word = $(".side .word");
  clearTimeout(hush); aha = true; say(word, "Right!"); blip(330, 660);
  hush = setTimeout(() => { aha = false; say(word, "Huh?"); }, 2900);
}));
// the menu's marker is a drop of jelly: the front edge goes first, the back edge follows and wobbles
const links = new Map($$(".nav nav a").map((a) => [a.hash.slice(1), a])), pill = $("#marker"), edge = { at: null, l: { x: 0, v: 0 }, r: { x: 0, v: 0 }, right: true, now: undefined };
let over = null, inside;                                                 // the link under the pointer; the part of the page you are in
for (const a of links.values()) { a.addEventListener("pointerenter", () => { over = a; }); a.addEventListener("pointerleave", () => { if (over === a) over = null; }); }
function marker(id, dt) {
  if (id !== inside) { links.get(inside)?.removeAttribute("aria-current"); links.get(id)?.setAttribute("aria-current", "true"); inside = id; }
  const a = over || links.get(id);
  if (a !== edge.now) { pill.classList.toggle("on", !!a); edge.now = a; edge.at = null; }
  if (!a?.spot) return;
  if (!edge.at) { const to = a.spot; edge.w = to.w; edge.right = to.l >= edge.l.x; edge.at = to; if (!edge.r.x || still()) { edge.l = { x: to.l, v: 0 }; edge.r = { x: to.r, v: 0 }; } }
  for (const k of ["l", "r"]) { const e = edge[k], front = (k === "r") === edge.right; e.v += ((front ? 400 : 330) * (edge.at[k] - e.x) - (front ? 38 : 18) * e.v) * dt; e.x += e.v * dt; }
  put(pill, "clipPath", `inset(0 ${(edge.w - edge.r.x).toFixed(1)}px 0 ${edge.l.x.toFixed(1)}px round 99px)`);
}

// ---- the characters
const jelly = stage && new Jelly(stage, { drops: 7, order: 2 });
const pieces = stage && new Pieces(stage, jelly, bar);
const row = stage ? Array.from({ length: 8 }, () => new Jelly(stage, { order: 1 })) : [];
const mates = $$("[data-mate]").map((el, i) => ({ el, body: stage && new Jelly(stage, { order: 1 }), out: { x: 0, v: 0 }, wait: 0, age: 9, sx: i % 2 ? 1 : -1, sy: i < 2 ? -1 : 1 }));
const crew = $("#crew"), steps = $$("#steps li"), order = $("#order"), ORDER = order.firstElementChild.textContent;

/** Writes a style only when it is another one: the browser then has nothing to do for what stands still. */
const last$ = new WeakMap();
function put(el, key, value) { const l = last$.get(el) || (last$.set(el, {}), last$.get(el)); if (l[key] !== value) el.style[key] = l[key] = value; }
// where things are on the screen: read once, at the start of a frame, before anything is written
const rects = new Map(), rect = (el) => rects.get(el) || (rects.set(el, el.getBoundingClientRect()), rects.get(el));
const place = (el) => { const b = rect(el); return { x: b.left + b.width / 2, y: b.top + b.height / 2, r: b.width / 2 }; };
// ---- the line-up: a row that slides. Whoever is nearest the middle is played by the big one, the others by the row
const rings = [0.11, 0.14, 0.17].map((wait) => ({ wait, x: 0, v: 0 }));
let since = 0, named = 0;                                              // seconds in the line-up; how much of the names shows
const lane = (o, W) => { const far = Math.abs(o); return { x: Math.sign(o) * (Math.min(far, 1) * W + Math.max(far - 1, 0) * W * 0.69), y: 9 * smooth(0, 1, far) - 26 * clamp(far - 1, 0, 3), size: far < 1 ? mix(1, 0.39, smooth(0, 1, far)) : 0.39 - 0.02 * (far - 1) }; };
/** Moves the row; returns where the big one stands in it. */
function lineup(dt, time, here) {
  if (!jobs.drag) jobs.at += (jobs.to - jobs.at) * (1 - Math.exp(-dt * 9));
  if (Math.abs(jobs.to - jobs.at) < 0.001) jobs.at = jobs.to;
  const near = Math.round(jobs.at), now = ((near % N) + N) % N, job = JOBS[now], quiet = still();
  if (now !== jobs.shown) {
    jobs.shown = now;
    turn($("#line"), now); turn($("#more"), now);
    say($(".word", track), job.name);
    if (me.slot === jobsSlot && hero.id !== job.id) { hero.id = job.id; hero.asked = true; say(slots[0].word, job.name); bar(); }
  }
  since = here ? since + dt : 0;
  for (const g of rings) {
    if (quiet) g.x = here ? 1 : 0;
    else { g.v += (500 * ((since > g.wait ? 1 : 0) - g.x) - 36 * g.v) * dt; g.x = Math.max(0, g.x + g.v * dt); }
  }
  named = quiet ? rings[0].x : here ? named + (since > 0.1 ? (1 - named) * (1 - Math.exp(-6 * dt)) : 0) : Math.max(0, named - dt * 6);
  const box = rect(track), mid = place(jobsSlot.el), W = jobs.step = Math.max(step(), Math.min(mid.r + 70, win.w / 2 - 56)), shown = new Set(), seen = box.bottom > -200 && box.top < win.h + 200;
  row.forEach((j, i) => {
    const k = Math.ceil(jobs.at - 4) + i, o = k - jobs.at, far = Math.abs(o), id = ((k % N) + N) % N, at = lane(o, W), x = mid.x + at.x, y = mid.y + at.y;
    const grow = !seen ? 0 : far < 1 ? mix(here ? 1 : open ? rings[0].x : 0, rings[0].x, clamp(far * 2, 0, 1)) : rings[Math.min(2, Math.ceil(far) - 1)].x;
    j.change(JOBS[id].id, JOBS[id].id, CHANGE);
    j.near = (j.near || 0) + ((here && pointer.on && pointer.free && !jobs.drag && j.hit(pointer.x, pointer.y) ? 1 : 0) - (j.near || 0)) * (1 - Math.exp(-dt * 14));   // it leans in when you point at it
    Object.assign(j, { r: mid.r * at.size, scale: Math.max(grow, 0.001) * (1 + 0.1 * j.near), alpha: grow > 0.02 && k !== (open ? jobs.to : near) ? 1 : 0, x, y });
    if (seen || j.mesh.visible) j.update(dt, time, { still: quiet, pointer });
    const tag = tags[id], out = clamp(far * 2.2 - 1.1, 0, 1) * named * clamp((Math.min(x, win.w - x) - tag.half + 6) / 10, 0, 1);    // the one in the middle needs no name: it is behind it in big letters
    if (seen && out > 0.02 && far < (win.w < 700 ? 1.6 : 3.8)) {
      shown.add(id);
      put(tag, "transform", `translate(${(x - box.left).toFixed(2)}px, ${(y - box.top + mid.r * 0.6 + 49 * (1 - named)).toFixed(2)}px) translate(-50%, 0)`);
      put(tag, "opacity", out.toFixed(3)); put(tag, "visibility", "visible");
    }
  });
  tags.forEach((t, i) => { if (!shown.has(i)) put(t, "visibility", "hidden"); });
  return lane(near - jobs.at, W);
}

// ---- the crew: at two marks of the pinned stretch it splits up and comes back, each time by its own clock
let part = -1, talk = { x: 1, v: 0 };
function crewmates(dt, time, slot) {
  const b = rect(crew), p = clamp(-b.top / (b.height - win.h), 0, 1), at = p < 0.3 ? 0 : p < 0.72 ? 1 : 2, scene = rect(slot.el.parentElement), mid = place(slot.el), quiet = still();
  if (at !== part) {
    steps.forEach((s, i) => s.classList.toggle("now", i === at));
    if (at === 2) order.firstElementChild.textContent = "All done. Four jobs, four checks."; else if (part === 2) order.firstElementChild.textContent = ORDER;
    order.classList.toggle("light", at === 2);
    if (at !== 1 && part === 1 && jelly) { jelly.wobV += 1.8; if (at === 2) jelly.joy = 1.5; }
    part = at; mates.forEach((m, i) => { m.wait = at === 1 ? i * 0.09 : 0; if (at === 1) m.age = 0; });
  }
  const to = at === 1 ? 1 : 0, spring = (s, goal, k, c) => { if (quiet) { s.x = goal; s.v = 0; } else { s.v += (k * (goal - s.x) - c * s.v) * dt; s.x += s.v * dt; } };
  spring(crewSize, to ? 0.68 : 1, 700, 46); slot.k = crewSize.x;
  spring(talk, to ? 0 : 1, 144, 12.4);
  put(order, "opacity", clamp(talk.x * 1.4, 0, 1).toFixed(3)); put(order, "scale", (0.5 + 0.5 * talk.x).toFixed(4));
  for (const m of mates) {
    if ((m.wait -= dt) <= 0) { m.age += dt; spring(m.out, to, to ? 110 : 330, to ? 14.5 : 30); }
    const out = m.out.x, r = Math.min(scene.width * 0.115, scene.height * 0.115, 88), dx = m.sx * Math.min(scene.width * 0.38, scene.width / 2 - 50);    // room for the names at the sides and below
    const dy = m.sy < 0 ? -0.355 * scene.height : Math.min(0.275 * scene.height, scene.bottom - mid.y - r * 1.22 - 40), x = mid.x + dx * out, y = mid.y + dy * out, l = Math.hypot(dx, dy) || 1;
    put(m.el, "transform", `translate(${(x - scene.left).toFixed(2)}px, ${(y - scene.top + r * 1.22).toFixed(2)}px) translate(-50%, 0)`);
    put(m.el, "opacity", (to ? smooth(0.75, 1, out) : smooth(0.8, 1, out)).toFixed(3));
    if (!m.body) continue;
    const id = m.el.dataset.mate, shape = quiet || !to ? 1 : smooth(0.35, 0.75, m.age);
    Object.assign(m.body, { x, y, r, a: "ball", b: id, mix: shape, skins: [slot.who(), id, to ? smooth(0.1, 0.4, m.age) : 1], spin: to ? Math.PI * 2 * (1 - smooth(0.1, 0.7, m.age)) : 0,
      fly: [dx / l, -dy / l, 0.4 * clamp(Math.abs(m.out.v) / 5, 0, 1)], scale: 0.45 + 0.55 * clamp(out, 0, 1.1), alpha: out > 0.06 && !open ? 1 : 0 });
    if (shape === 1) m.body.change(id, id, CHANGE);
    m.body.update(dt, time, { still: quiet, pointer });
  }
}
const crewSize = { x: 1, v: 0 };
const crewSlot = slots.find((s) => s.el.closest("#crew")), jobsSlot = slots.find((s) => s.id === "jobs");

// ---- the body: glued to its place in the page. When another place takes over it leaps there by itself, on a spring,
// and turns into whoever is needed there. ox, oy, or: how far it still is from that place
const me = { slot: null, x: 0, y: 0, r: 0, ox: 0, oy: 0, or: 0, vx: 0, vy: 0, vr: 0, wait: 0, fast: 0, id: "ball", was: "ball", t: CHANGE, way: 1, step: 0 };
function live(slot, dt, lane) {
  const p = place(slot.el), id = slot.who(), quiet = still(), old = { ox: me.ox, oy: me.oy };
  if (lane) { p.x += lane.x; p.y += lane.y; }
  const goal = p.r * slot.k * (lane?.size || 1);
  let jump = 0;
  if (me.slot !== slot) {
    if (me.r) Object.assign(me, { ox: me.x - p.x, oy: me.y - p.y, or: me.r - goal, wait: 0.07 });
    else me.oy = -win.h;                                         // came in half-way down the page: it drops in from above
    Object.assign(old, { ox: me.ox, oy: me.oy }); me.slot = slot;
  } else if (lane && me.id !== id) jump = lane.x - me.step;             // in the line-up nobody melts: the big one goes on as the next in the row
  me.step = lane?.x || 0;
  if (quiet) Object.assign(me, { ox: 0, oy: 0, or: 0, vx: 0, vy: 0, vr: 0 });
  else if ((me.wait -= dt) <= 0) for (const [o, v] of [["ox", "vx"], ["oy", "vy"], ["or", "vr"]]) { me[v] += (-75 * me[o] - 12 * me[v]) * dt; me[o] += me[v] * dt; }
  if (me.id !== id) {
    const moved = Math.abs(me.ox) > 30;
    Object.assign(me, { was: me.t < 0.36 ? me.was : me.id, id, t: quiet || jump ? CHANGE : 0, way: moved ? -Math.sign(me.ox) : 1 });
  }
  me.t = Math.min(CHANGE, me.t + dt);
  const x = p.x + me.ox, y = p.y + me.oy, size = Math.max(goal + me.or, 4), v = Math.hypot(me.vx, me.vy);
  me.fast += (clamp(v / (size * 14), 0, 1) - me.fast) * (1 - Math.exp(-dt / 0.06));
  let lean = Math.atan2(me.vx, -me.vy); if (Math.abs(lean) > Math.PI / 2) lean -= Math.sign(lean) * Math.PI;   // the way it flies, from upright
  Object.assign(me, { x, y, r: size });
  jelly.change(me.was, id, me.t, me.way);
  Object.assign(jelly, { x, y, r: size, alpha: 1, bank: -clamp(lean, -0.61, 0.61) * me.fast, fly: v > 1 ? [me.vx / v, -me.vy / v, 0.34 * me.fast] : jelly.fly });
  return { dx: me.ox - old.ox + jump, dy: me.oy - old.oy };
}
let act = null, opened = 0;                                            // the opening while it runs; seconds since the page opened
function openPage() {
  root.classList.add("open"); $("h1").classList.add("in");
  Object.assign(me, { x: jelly.x, y: jelly.y, r: jelly.r });
  jelly.drops.forEach((d, i) => { const a = i * 2.4; if (d.free) Object.assign(d, { x: 0, y: 0, z: 0, vx: Math.cos(a) * 5, vy: Math.sin(a) * 5, vz: 0, shown: 1 }); });
  act = null; opened = 0.001;
}
const watched = [...[...slots, sheetSlot].flatMap((s) => [s.el, s.scene]), track, crew, crewSlot.el.parentElement, ...$$("[data-word]")];
let last = 0, clock = 0, slow = 0, frames = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const real = clamp((now - last) / 1000 || 0.016, 0.001, 0.1), n = Math.ceil(real * 58), dt = real / n;   // a late frame is made up for in small steps
  last = now;
  Object.assign(win, { w: innerWidth, h: innerHeight, y: scrollY }); if (stage) stage.top = win.y;

  rects.clear();
  for (const el of watched) rect(el);
  if (act) { clock += real; act.step(now, Math.min(real, 0.033), clock, { still: still(), pointer }); if (act) { stage.back.update(real, clock); stage.render(); return; } }
  if (opened) opened += real;

  // the hero's own changes
  const at = slots.map((s) => place(s.el));
  if (!hero.asked && !still() && !held && !pieces?.list.length && at[0].y > 0 && (hero.wait -= real) < 0) {
    hero.wait = 3;
    if (document.activeElement !== $("#job")) become(JOBS[hero.next++ % N].id);
  }

  // the scene is the last one whose top has passed the middle of the window
  let i = 0;
  slots.forEach((s, k) => { if (rect(s.scene).top <= 0.52 * win.h) i = k; });
  const on = open ? sheetSlot : slots[i], hue = on.hue || form(on.who()).hue;
  for (let k = 0; k < n; k++) {
    if (!paused) clock += dt;
    marker(open ? "jobs" : on.scene.id || on.scene.parentElement.id, dt);
    crewmates(dt, clock, crewSlot);
    const lane = lineup(dt, clock, on === jobsSlot);
    if (!stage) continue;
    const move = live(on, dt, on === jobsSlot && lane);
    if ((me.id === "yes" || me.id === "aha") && me.t > 0.3) jelly.joy = 1;
    jelly.update(dt, clock, { still: still(), pointer, ...move, hue: Math.abs(hue) });
    pieces.update(dt, clock, at[0], on === slots[0], { still: still(), pointer, away: !!open });
  }
  paint(hue);
  if (stage) {
    cursor();
    const letters = rgb(palette(Math.abs(theme)).word);
    for (const [el, w] of words) {
      const want = (el === sheetWord) === !!open ? 1 : 0;                // the open view has its own word, the page's step back
      w.show = still() ? want : (w.show ?? want) + (want - (w.show ?? want)) * (1 - Math.exp(-real * 14));
      w.u.uAlpha.value = clamp(opened / 0.5, 0, 1) * w.show;
      w.update(real, sizes.get(el), letters, rect(el));
    }
    stage.back.update(real, clock); if (late.length) reach();
    stage.render();
    // three slow seconds out of four: fewer pixels
    if (real > 1 / 40) slow++;
    if (++frames === 90) { if (slow > 60) stage.lighter(); slow = frames = 0; }
  }
}

function lay() { Object.assign(win, { w: innerWidth, h: innerHeight, y: scrollY }); rooms.clear(); for (const t of tags) t.half = t.offsetWidth / 2; for (const a of links.values()) a.spot = a.offsetParent && { l: a.offsetLeft, r: a.offsetLeft + a.offsetWidth, w: a.parentElement.offsetWidth }; $$("[data-word]").forEach(fit); stage?.resize(); edge.at = null; }
addEventListener("resize", lay);
document.fonts.load(`100px ${FAT}`).finally(async () => {
  lay();
  // the browser jumped to the link's place before the page had its final height: once more, but not after a reload, where it goes back to where you were
  if (location.hash && !open && performance.getEntriesByType("navigation")[0]?.type === "navigate") document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
  if (stage) for (const el of $$("[data-word]")) words.set(el, new Word(stage, el, FAT));
  if (!stage) { root.classList.add("open"); $("h1").classList.add("in"); requestAnimationFrame(frame); return; }
  const pale = ["oklch(0.925 0.022 22)", "oklch(0.998 0.002 22)"].map(rgb), ids = ["doorman", "timekeeper", "researcher", "writer", "notetaker", "reader"];
  stage.back.set(...pale); stage.back.update(0, 0); stage.render();
  for (const w of ["Monday", ...JOBS.map((j) => j.name)]) stage.letters(w, FAT);
  const quick = root.classList.contains("open") || scrollY > 65;
  await Promise.all([stage.warm(), ...["ball", "monday", ...(quick ? [] : ids)].map((n) => stage.ready(n))]);
  // one unseen frame with everybody in it, so building the shaders and loading the shapes does not eat the ball's first half second
  for (const [i, j] of [jelly, ...row].entries()) { Object.assign(j, { a: "ball", b: quick ? "monday" : ids[i % 6], mix: 0.5, x: -999, y: -999, r: 20, alpha: 1 }); j.update(0.016, 0, { still: true, pointer }); }
  stage.render(); row.forEach((j) => { j.alpha = 0; });
  if (document.hidden) await new Promise((go) => document.addEventListener("visibilitychange", go, { once: true }));
  if (quick) { root.classList.add("open"); $("h1").classList.add("in"); opened = 0.001; }
  else act = new Intro(jelly, row.slice(0, 6), ids, openPage);
  root.classList.add("ready");
  requestAnimationFrame(frame);
  for (const j of [...JOBS.map((j) => j.id), "question", "aha", "yes", "no"]) await stage.ready(j);    // the others, one after another
});
// a link to a question also opens it
const unfold = (id) => { const d = id && document.getElementById(id); if (d?.tagName === "DETAILS") d.open = true; };
addEventListener("click", (e) => { const a = e.target.closest("a"); if (a?.hash && a.pathname === location.pathname) unfold(a.hash.slice(1)); });
unfold(location.hash.slice(1));
if (JOBS.some((j) => "#" + slug(j) === location.hash)) document.fonts.ready.then(() => { $("#jobs").scrollIntoView({ behavior: "instant" }); look(); });    // came in by a link to one of them
