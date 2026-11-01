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
  const first = performance.now();
  let x = from - to, v = velocity, last = first, frame = 0;
  // A spring always lands: if frames stall or stop, a timer puts it at rest.
  const finish = () => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    onUpdate(to);
    onDone?.();
  };
  const timer = setTimeout(finish, 3000);
  const step = () => {
    // Time comes from performance.now(), not the frame's timestamp: some engines hand
    // every frame the same timestamp, which would freeze the spring. Small fixed steps
    // keep the integration stable on slow frames.
    const now = performance.now();
    for (let t = Math.min((now - last) / 1000, 0.064); t > 0; t -= 0.004) {
      const dt = Math.min(t, 0.004);
      v += (-stiffness * x - friction * v) * dt;
      x += v * dt;
    }
    last = now;
    if (Math.abs(x) < 0.5 && Math.abs(v) < 5) return finish();
    onUpdate(to + x);
    frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
  return () => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    return v;
  };
}

/**
 * Pointer positions over the last 100 ms, and the speed they give in units per second.
 * The last two positions are always kept, so a slow device that reports moves far
 * apart still yields the real speed instead of none.
 */
export function tracker(/** @type {number} */ t, /** @type {number} */ v) {
  let points = [[t, v]];
  return {
    add: (/** @type {number} */ t, /** @type {number} */ v) => {
      points = [...points.filter(([pt], i) => t - pt < 100 || i === points.length - 1), [t, v]];
    },
    speed: () => {
      const [t0, v0] = points[0], [t1, v1] = points[points.length - 1];
      return t1 > t0 ? ((v1 - v0) / (t1 - t0)) * 1000 : 0;
    },
  };
}

/** Where a flick at this velocity would come to rest, as scrolling decelerates. */
export const project = (/** @type {number} */ velocity, rate = 0.998) => (velocity / 1000) * rate / (1 - rate);

/** Resistance past an edge: the further out, the less the content follows. */
export const rubberband = (/** @type {number} */ over, /** @type {number} */ size, c = 0.55) =>
  (over * size * c) / (size + c * Math.abs(over));
