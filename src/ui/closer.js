// @ts-check
import { project, rubberband, spring } from "./spring.js";

// The "Take a closer look" gallery. It moves on by one card every few seconds
// while it is on screen, holds still under the pointer or keyboard focus, and
// stops for good once the visitor scrolls it themselves or presses pause. The
// track also scrolls by touch, trackpad and keyboard; the arrows step one card.
// A mouse or pen drags it 1:1; on release it carries the flick's momentum to the
// nearest card, and past either end it stretches instead of stopping dead.

const DELAY = 4500;

export function wireCloser() {
  const track = document.querySelector("#closerTrack");
  if (!(track instanceof HTMLElement)) return;
  const arrows = /** @type {HTMLButtonElement[]} */ ([...document.querySelectorAll("[data-closer]")]);
  const play = /** @type {HTMLButtonElement | null} */ (document.querySelector("[data-closer-play]"));
  const gallery = track.closest(".closer") ?? track;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const step = () => (track.querySelector(".closer__card")?.getBoundingClientRect().width ?? 300) + 20;
  const end = () => track.scrollWidth - track.clientWidth - 2;
  const sync = () => {
    for (const a of arrows) a.disabled = Number(a.dataset.closer) < 0 ? track.scrollLeft <= 2 : track.scrollLeft >= end();
  };

  let timer = 0, seen = false, held = false, stopped = false;
  const run = () => {
    clearInterval(timer);
    timer = 0;
    if (play) play.hidden = reduce.matches;
    if (!stopped && seen && !held && !reduce.matches && !document.hidden) {
      timer = setInterval(() => track.scrollTo({ left: track.scrollLeft >= end() ? 0 : track.scrollLeft + step(), behavior: "smooth" }), DELAY);
    }
  };
  const stop = () => {
    stopped = true;
    if (play) {
      play.dataset.state = "paused";
      play.setAttribute("aria-label", "Play the gallery");
    }
    run();
  };

  for (const a of arrows) {
    a.addEventListener("click", () => {
      stop();
      track.scrollBy({ left: Number(a.dataset.closer) * step(), behavior: "smooth" });
    });
  }
  play?.addEventListener("click", () => {
    if (stopped) {
      stopped = false;
      delete play.dataset.state;
      play.setAttribute("aria-label", "Pause the gallery");
      run();
    } else stop();
  });
  for (const type of ["pointerdown", "wheel", "keydown"]) track.addEventListener(type, stop, { passive: true });
  gallery.addEventListener("pointerenter", () => { held = true; run(); });
  gallery.addEventListener("pointerleave", () => { held = false; run(); });
  gallery.addEventListener("focusin", () => { held = true; run(); });
  gallery.addEventListener("focusout", () => { held = false; run(); });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }, { threshold: 0.5 }).observe(track);
  document.addEventListener("visibilitychange", run);
  reduce.addEventListener("change", run);

  wireDrag(track, step, end, stop);
  track.addEventListener("scroll", sync, { passive: true });
  addEventListener("resize", sync);
  sync();
  run();
}

/**
 * @param {HTMLElement} track
 * @param {() => number} step  width of one card and its gap
 * @param {() => number} end   furthest scroll position
 * @param {() => void} stop    stops the autoplay
 */
function wireDrag(track, step, end, stop) {
  /** @type {{ id: number, x: number, left: number, moved: boolean, history: [number, number][] } | null} */
  let drag = null;
  let cancel = () => {};
  const offset = (/** @type {number} */ px) => track.style.setProperty("--pull", `${px}px`);
  const settle = (/** @type {number} */ velocity) => {
    const target = Math.max(0, Math.min(end(), Math.round((track.scrollLeft + project(velocity)) / step()) * step()));
    const pull = Number.parseFloat(track.style.getPropertyValue("--pull")) || 0;
    const from = track.scrollLeft - pull;
    cancel = spring({
      from, to: target, velocity, damping: pull ? 1 : 0.9, response: 0.45,
      onUpdate: x => {
        const clamped = Math.max(0, Math.min(end(), x));
        track.scrollLeft = clamped;
        offset(clamped - x);
      },
      onDone: () => track.classList.remove("is-dragging"),
    });
  };

  track.addEventListener("pointerdown", e => {
    if (e.pointerType === "touch" || e.button !== 0) return;
    cancel();
    drag = { id: e.pointerId, x: e.clientX, left: track.scrollLeft - (Number.parseFloat(track.style.getPropertyValue("--pull")) || 0), moved: false, history: [[e.timeStamp, e.clientX]] };
  });
  track.addEventListener("pointermove", e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved) {
      if (Math.abs(dx) < 10) return;
      drag.moved = true;
      stop();
      track.setPointerCapture(drag.id);
      track.classList.add("is-dragging");
    }
    const want = drag.left - dx;
    const clamped = Math.max(0, Math.min(end(), want));
    track.scrollLeft = clamped;
    offset(-rubberband(want - clamped, track.clientWidth));
    drag.history = [...drag.history.filter(([t]) => e.timeStamp - t < 100), [e.timeStamp, e.clientX]];
  });
  const release = (/** @type {PointerEvent} */ e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { moved, history } = drag;
    drag = null;
    if (!moved) return;
    const [t0, x0] = history[0];
    const [t1, x1] = history[history.length - 1];
    settle(t1 > t0 ? -((x1 - x0) / (t1 - t0)) * 1000 : 0);
  };
  track.addEventListener("pointerup", release);
  track.addEventListener("pointercancel", release);
  // A drag is not a click on whatever is under the pointer when it ends.
  track.addEventListener("click", e => { if (track.classList.contains("is-dragging")) e.preventDefault(); }, true);
}
