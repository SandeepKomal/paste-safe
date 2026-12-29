// @ts-check
// The short film in the hero. The page holds a wide cut and a tall cut and
// CSS shows one of them. The shown cut plays, muted, while it is on screen, and
// the button pauses or plays it. When the visitor prefers reduced motion it
// waits on its first frame until they press play. The sources have no URL until
// the film has been on screen for a moment, because some browsers fetch video
// whatever its preload says; then only the shown cut gets them, so visitors who
// never stop here, or only scroll past, download none. The poster shows meanwhile.
// The MP4 comes first: H.264 is decoded in hardware everywhere, while phones that
// accept WebM may decode VP9 in software, too slowly to start on their own.

export function wireFilm() {
  const cuts = /** @type {HTMLVideoElement[]} */ ([...document.querySelectorAll("[data-film]")]);
  const toggle = /** @type {HTMLButtonElement | null} */ (document.querySelector("[data-film-toggle]"));
  const frame = cuts[0]?.parentElement;
  if (!frame || !toggle) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let seen = false;
  let settled = false;
  let timer = 0;
  let wanted = !reduce.matches;

  const shown = () => cuts.find(v => v.offsetParent !== null);
  const show = (/** @type {boolean} */ playing) => {
    toggle.dataset.state = playing ? "playing" : "paused";
    toggle.setAttribute("aria-label", playing ? "Pause the film" : "Play the film");
  };
  const attach = (/** @type {HTMLVideoElement} */ v) => {
    const sources = /** @type {HTMLSourceElement[]} */ ([...v.querySelectorAll("source[data-src]")]);
    if (!sources.length) return;
    for (const s of sources) {
      s.src = s.dataset.src ?? "";
      s.removeAttribute("data-src");
    }
    // iOS lets a video start without a tap only while it is muted, and can ignore the
    // muted attribute once sources are added later, so set the property too.
    v.muted = true;
    v.load();
  };
  const sync = () => {
    const active = shown();
    for (const v of cuts) if (v !== active && !v.paused) v.pause();
    if (!active) return;
    if (seen && settled) attach(active);
    if (wanted && seen && settled && !document.hidden) active.play().catch(() => show(false));
    else active.pause();
  };
  for (const v of cuts) {
    // WebKit pauses muted video that scrolls out of view and resumes it by itself when
    // it comes back, even after the page paused it, so a play that the page did not
    // ask for is undone. Video playing off screen starves WebKit of animation frames.
    v.addEventListener("play", () => {
      if (v === shown() && wanted && seen && settled && !document.hidden) show(true);
      else v.pause();
    });
    v.addEventListener("pause", () => { if (v === shown()) show(false); });
  }
  toggle.addEventListener("click", () => {
    wanted = shown()?.paused ?? false;
    sync();
  });
  new IntersectionObserver(([e]) => {
    // isIntersecting stays true for a sliver of the film, so the ratio decides.
    seen = e.intersectionRatio >= 0.2;
    clearTimeout(timer);
    if (seen && !settled) timer = setTimeout(() => { settled = seen; sync(); }, 300);
    sync();
  }, { threshold: 0.2 }).observe(frame);
  document.addEventListener("visibilitychange", sync);
  matchMedia("(max-width: 640px)").addEventListener("change", sync);
  show(false);
}
