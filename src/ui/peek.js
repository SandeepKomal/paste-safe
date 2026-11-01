// @ts-check
import { spring } from "./spring.js";

/**
 * The value is looked up on hover and cleared when the bubble hides, so it sits in
 * the DOM only while it is shown. The bubble is
 * anchored to the label, not the pointer: on touch devices hovering scrolls the
 * page, and a pointer-anchored bubble closed immediately. It grows out of the
 * first label it opens on, then glides from label to label on two springs, one
 * per axis, each starting from where the bubble is.
 * @param {object} opts
 * @param {HTMLElement} opts.container
 * @param {HTMLElement} opts.bubble
 * @param {HTMLElement} opts.valueEl
 * @param {(placeholder: string) => string | undefined} opts.lookup
 */
export function wirePeek({ container, bubble, valueEl, lookup }) {
  /** @type {Element | null} */
  let anchor = null;

  const at = { x: 0, y: 0 };
  /** @type {Record<"x" | "y", () => number>} */
  const stop = { x: () => 0, y: () => 0 };
  const move = (/** @type {"x" | "y"} */ axis, /** @type {number} */ to, /** @type {boolean} */ glide) => {
    const velocity = stop[axis]();
    const set = (/** @type {number} */ v) => bubble.style.setProperty(`--${axis}`, `${Math.round((at[axis] = v))}px`);
    if (!glide || matchMedia("(prefers-reduced-motion: reduce)").matches) return set(to);
    stop[axis] = spring({ from: at[axis], to, velocity, response: 0.3, onUpdate: set });
  };
  const place = (glide = false) => {
    if (!anchor?.isConnected) return hide();
    const r = anchor.getBoundingClientRect();
    move("x", r.left + r.width / 2, glide);
    move("y", r.top, glide);
  };
  const hide = () => {
    anchor = null;
    bubble.hidden = true;
    valueEl.textContent = "";
  };

  container.addEventListener("pointerover", e => {
    const label = e.target instanceof Element ? e.target.closest(".redact") : null;
    if (label === anchor) return;
    const value = label ? lookup(label.getAttribute("data-ph") ?? "") : undefined;
    if (!label || !value) return hide();
    const glide = !bubble.hidden;
    anchor = label;
    valueEl.textContent = value;
    bubble.hidden = false;
    place(glide);
  });
  container.addEventListener("pointerleave", hide);
  addEventListener("scroll", () => anchor && place(), { passive: true, capture: true });
  addEventListener("resize", () => anchor && place());
  addEventListener("keydown", e => {
    if (e.key === "Escape") hide();
  });
}
