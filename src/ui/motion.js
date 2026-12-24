// @ts-check
// Scroll effects in the style of product pages. Sections fade up as they come
// into view, and the film grows from a card until it fills the screen while its
// section stays pinned. Native scrolling stays in charge; nothing here runs when
// the visitor prefers reduced motion.

const clamp01 = (/** @type {number} */ n) => Math.min(1, Math.max(0, n));

export function wireMotion() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.documentElement.classList.add("has-motion");

  const reveal = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add("is-in");
      reveal.unobserve(e.target);
    }
  }, { rootMargin: "0px 0px -8% 0px" });
  for (const el of document.querySelectorAll("[data-reveal]")) reveal.observe(el);

  const film = filmParts(document.querySelector("[data-pin=film]"));
  if (!film) return;

  let frame = 0;
  const update = () => {
    frame = 0;
    // The film grows over the first part of its pinned stretch, then plays full screen.
    const g = clamp01((pinProgress(film.section, innerHeight) - 0.04) / 0.4);
    film.section.style.setProperty("--grow", (g * g * (3 - 2 * g)).toFixed(3));
  };
  const schedule = () => (frame ||= requestAnimationFrame(update));
  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", () => {
    fitFilm(film);
    schedule();
  });
  fitFilm(film);
  update();
}

/** How far a pinned section has scrolled: 0 as its stage pins, 1 as it lets go. */
function pinProgress(/** @type {HTMLElement} */ section, /** @type {number} */ vh) {
  const r = section.getBoundingClientRect();
  return clamp01(-r.top / Math.max(1, r.height - vh));
}

function filmParts(/** @type {Element | null} */ section) {
  const frame = section?.querySelector(".film__frame");
  return section instanceof HTMLElement && frame instanceof HTMLElement ? { section, frame } : null;
}

/** How much the film must grow, and move, to fill the screen from where it sits in its stage. */
function fitFilm(/** @type {NonNullable<ReturnType<typeof filmParts>>} */ film) {
  const { frame } = film;
  const scale = Math.min(innerWidth / frame.offsetWidth, innerHeight / frame.offsetHeight);
  const shift = innerHeight / 2 - (frame.offsetTop + frame.offsetHeight / 2);
  film.section.style.setProperty("--film-scale", Math.max(1, scale).toFixed(3));
  film.section.style.setProperty("--film-shift", `${shift.toFixed(1)}px`);
}
