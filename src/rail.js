// The page's own scrollbar: a drop of jelly on the right edge, in the colour of the screen. It only shows and moves the
// real scrolling, so the wheel, the keys and a finger work as ever. Without this script the browser's own bar stays.
const make = (tag, className) => Object.assign(document.createElement(tag), { className });

/** Puts a bar in `host` for whichever of `boxes` can scroll. `links` become stops on the way: a dot at the place each one leads to. */
export function rail(host, boxes, links = []) {
  const bar = make("div", "rail"), drop = make("i", "");
  bar.ariaHidden = "true";                                             // for the mouse only: the menu says the same to everybody
  let box, far = 1, room = 1, size = 0, y = -1, grip = null;
  const stops = links.map((a) => {
    const dot = make("a", "stop");
    dot.href = a.hash; dot.tabIndex = -1; dot.append(Object.assign(make("span", ""), { textContent: a.textContent }));
    return [dot, document.getElementById(a.hash.slice(1))];
  });
  bar.append(...stops.map(([dot]) => dot), drop); host.append(bar);

  const show = () => { const to = Math.min(1, box.scrollTop / far) * room; if (to !== y) drop.style.transform = `translateY(${y = to}px)`; };
  const measure = () => {
    box = boxes.find((b) => b.scrollHeight - b.clientHeight > 1);
    bar.hidden = !box; if (!box) return;
    const long = bar.clientHeight;
    far = box.scrollHeight - box.clientHeight; size = Math.max(56, long * box.clientHeight / box.scrollHeight); room = long - size;
    drop.style.height = `${size}px`;
    for (const [dot, el] of stops) dot.style.top = `${Math.min(1, (el.getBoundingClientRect().top + box.scrollTop) / far) * room + size / 2}px`;
    show();
  };
  const sizes = new ResizeObserver(measure);
  for (const b of boxes) for (const el of [b, ...b.children]) sizes.observe(el);
  addEventListener("scroll", (e) => { if (box && (e.target === box || e.target === document)) show(); }, { capture: true, passive: true });

  const to = (e, behavior) => box.scrollTo({ top: (e.clientY - bar.getBoundingClientRect().top - grip) / room * far, behavior });
  bar.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    if (e.button || e.target.closest("a")) return;
    e.preventDefault(); bar.setPointerCapture(e.pointerId); bar.classList.add("held");
    const at = e.clientY - bar.getBoundingClientRect().top - y, on = at >= 0 && at <= size;
    grip = on ? at : size / 2;                                         // beside the drop: it comes to the mouse
    if (!on) to(e, "smooth");
  });
  bar.addEventListener("pointermove", (e) => { if (grip !== null) to(e, "instant"); });
  for (const end of ["pointerup", "pointercancel"]) bar.addEventListener(end, () => { grip = null; bar.classList.remove("held"); });
  bar.addEventListener("click", (e) => { if (!e.target.closest("a")) e.stopPropagation(); });
  document.documentElement.classList.add("railed");
  return bar;
}
