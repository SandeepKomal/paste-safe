// @ts-check
// Direct manipulation for the page's controls: switches follow the finger and a
// flick decides them, the phone action bar is a sheet you can pull up, and the
// header turns to a dark material over dark sections. Everything settles on a
// spring that starts from where it is on screen, so a new touch never jumps.
import { project, rubberband, spring, tracker } from "./spring.js";

/** A short tap on phones that support it, only for things that happened. */
export const buzz = () => navigator.vibrate?.(8);

/**
 * Swallows the click that ends a drag, so the drag doesn't also act as a click. The
 * click follows the release in the same task, so the guard is gone by the next one
 * and can never eat a later, real click.
 */
export function eatClick(/** @type {Element} */ el) {
  const eat = (/** @type {Event} */ e) => e.preventDefault();
  el.addEventListener("click", eat, true);
  setTimeout(() => el.removeEventListener("click", eat, true));
}

export function wireSwitches() {
  const THROW = 14;
  document.addEventListener("pointerdown", e => {
    const track = e.target instanceof Element ? e.target.closest(".switch__track, .toggle__track") : null;
    const input = track?.previousElementSibling;
    if (!(track instanceof HTMLElement) || !(input instanceof HTMLInputElement) || e.button !== 0) return;
    const from = input.checked ? 1 : 0;
    const path = tracker(e.timeStamp, e.clientX);
    let moved = false, t = from;
    // Moves are followed on the document and nothing changes until a real drag starts,
    // so a tap stays an ordinary click on the label, which toggles the switch by itself.
    const move = (/** @type {PointerEvent} */ ev) => {
      if (ev.pointerId !== e.pointerId) return;
      const want = from + (ev.clientX - e.clientX) / THROW;
      if (!moved) {
        if (Math.abs(want - from) < 0.3) return;
        moved = true;
        track.classList.add("is-held");
      }
      t = Math.max(0, Math.min(1, want));
      track.style.setProperty("--t", String(t + rubberband(want - t, 1, 0.3)));
      path.add(ev.timeStamp, ev.clientX);
    };
    const up = (/** @type {PointerEvent} */ ev) => {
      if (ev.pointerId !== e.pointerId) return;
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerup", up);
      document.removeEventListener("pointercancel", up);
      track.classList.remove("is-held");
      if (!moved) return;
      eatClick(track.closest("label") ?? track);
      const v = path.speed() / THROW;
      const on = Math.abs(v) > 3 ? v > 0 : t > 0.5;
      track.classList.add("is-settling");
      spring({
        from: t, to: on ? 1 : 0, velocity: v, damping: 0.8, response: 0.3,
        onUpdate: x => track.style.setProperty("--t", String(x)),
        onDone: () => {
          track.style.removeProperty("--t");
          track.classList.remove("is-settling");
        },
      });
      if (on !== input.checked) {
        input.checked = on;
        input.dispatchEvent(new Event("change", { bubbles: true }));
        buzz();
      }
    };
    document.addEventListener("pointermove", move);
    document.addEventListener("pointerup", up);
    document.addEventListener("pointercancel", up);
  });
}

/** The phone action bar: drag or tap its handle to open a sheet with what was hidden. */
export function wireSheet(/** @type {HTMLElement} */ bar) {
  const grip = bar.querySelector("[data-sheet-grip]");
  const panel = bar.querySelector("[data-sheet-panel]");
  if (!(grip instanceof HTMLElement) || !(panel instanceof HTMLElement)) return;
  let y = 0, target = 0, stop = () => 0;
  const closed = () => panel.offsetHeight;
  const set = (/** @type {number} */ v) => {
    y = v;
    bar.style.setProperty("--sheet", `${v}px`);
    bar.classList.toggle("is-open", v < closed() / 2);
  };
  const settle = (/** @type {number} */ to, velocity = 0) => {
    stop();
    target = to;
    stop = spring({ from: y, to, velocity, damping: 0.8, response: 0.3, onUpdate: set });
    grip.setAttribute("aria-expanded", String(to === 0));
  };
  grip.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    stop();
    const from = y, path = tracker(e.timeStamp, e.clientY);
    let moved = false;
    grip.setPointerCapture(e.pointerId);
    const move = (/** @type {PointerEvent} */ ev) => {
      const want = from + ev.clientY - e.clientY;
      if (!moved && Math.abs(want - from) < 10) return;
      moved = true;
      const max = closed();
      const clamped = Math.max(0, Math.min(max, want));
      set(clamped + rubberband(want - clamped, max));
      path.add(ev.timeStamp, ev.clientY);
    };
    const up = () => {
      grip.removeEventListener("pointermove", move);
      // A tap reverses where the sheet is heading, even mid-motion.
      if (!moved) return settle(target ? 0 : closed());
      eatClick(grip);
      const v = path.speed();
      const to = y + project(v) < closed() / 2 ? 0 : closed();
      settle(to, v);
      buzz();
    };
    grip.addEventListener("pointermove", move);
    grip.addEventListener("pointerup", up, { once: true });
    grip.addEventListener("pointercancel", up, { once: true });
  });
  grip.addEventListener("keydown", e => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      settle(target ? 0 : closed());
    }
  });
  // Starts closed, and closes again whenever the bar hides. A closed sheet stays tucked
  // away as its contents change size.
  set((target = closed()));
  new ResizeObserver(() => { if (target) { stop(); set((target = closed())); } }).observe(panel);
  new MutationObserver(() => { if (!bar.classList.contains("is-shown")) settle(closed()); }).observe(bar, { attributes: true, attributeFilter: ["class"] });
}

/** The header turns to a dark material while a dark section passes under it. */
export function wireMaterial() {
  const head = document.querySelector(".masthead");
  const dark = [...document.querySelectorAll(".is-dark")];
  if (!head || !dark.length) return;
  const under = new Set();
  const io = new IntersectionObserver(entries => {
    for (const e of entries) e.isIntersecting ? under.add(e.target) : under.delete(e.target);
    head.classList.toggle("is-over-dark", under.size > 0);
  }, { rootMargin: "0px 0px -92% 0px" });
  for (const d of dark) io.observe(d);
}
