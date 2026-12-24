// @ts-check
// Sections fade up once as they come into view. Native scrolling stays in
// charge; nothing here runs when the visitor prefers reduced motion.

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
}
