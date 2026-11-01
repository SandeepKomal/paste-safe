// @ts-check
// A spring that can be interrupted: it starts from the value on screen and the
// velocity it is given, so a new gesture never makes the motion jump. Damping 1
// settles without overshoot; below 1 it overshoots a little, which suits a flick.

/**
 * @param {object} opts
 * @param {number} opts.from
 * @param {number} opts.to
 * @param {number} [opts.velocity]  units per second
 * @param {number} [opts.damping]   ratio, 1 = critically damped
 * @param {number} [opts.response]  seconds to reach the target, roughly
 * @param {(value: number) => void} opts.onUpdate
 * @param {() => void} [opts.onDone]
 * @returns {() => number} stops the spring where it is and returns its velocity, to hand on
 */
export function spring({ from, to, velocity = 0, damping = 1, response = 0.4, onUpdate, onDone }) {
  const stiffness = (2 * Math.PI / response) ** 2;
  const friction = 4 * Math.PI * damping / response;
  let x = from - to, v = velocity, last = performance.now(), frame = 0;
  const step = (/** @type {number} */ now) => {
    // Small fixed steps keep the integration stable on slow frames.
    for (let t = Math.min((now - last) / 1000, 0.064); t > 0; t -= 0.004) {
      const dt = Math.min(t, 0.004);
      v += (-stiffness * x - friction * v) * dt;
      x += v * dt;
    }
    last = now;
    if (Math.abs(x) < 0.5 && Math.abs(v) < 5) {
      onUpdate(to);
      onDone?.();
      return;
    }
    onUpdate(to + x);
    frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
  return () => {
    cancelAnimationFrame(frame);
    return v;
  };
}

/** Where a flick at this velocity would come to rest, as scrolling decelerates. */
export const project = (/** @type {number} */ velocity, rate = 0.998) => (velocity / 1000) * rate / (1 - rate);

/** Resistance past an edge: the further out, the less the content follows. */
export const rubberband = (/** @type {number} */ over, /** @type {number} */ size, c = 0.55) =>
  (over * size * c) / (size + c * Math.abs(over));
