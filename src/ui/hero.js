// @ts-check
// "Paste a log" brings the tool up with its text selected, so a paste replaces
// the example straight away.

export function wireHero() {
  const start = document.querySelector("[data-start]");
  const input = document.querySelector("#input");
  if (!(start instanceof HTMLElement) || !(input instanceof HTMLTextAreaElement)) return;
  start.addEventListener("click", e => {
    e.preventDefault();
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.querySelector("#tool")?.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
    input.focus({ preventScroll: true });
    input.select();
  });
}
