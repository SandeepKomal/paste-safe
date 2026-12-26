// @ts-check
// "Paste a log" brings the tool up ready for a paste: on its Paste button while
// the box is empty, or with the text selected so a paste replaces it. A click with
// a modifier key or another button keeps the link's own behaviour, such as opening
// the tool in a new tab.

export function wireHero() {
  const start = document.querySelector("[data-start]");
  const input = document.querySelector("#input");
  const paste = document.querySelector("#pasteInput");
  if (!(start instanceof HTMLElement) || !(input instanceof HTMLTextAreaElement) || !(paste instanceof HTMLButtonElement)) return;
  start.addEventListener("click", e => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.querySelector("#tool")?.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
    if (!input.value) {
      paste.focus({ preventScroll: true });
      return;
    }
    input.focus({ preventScroll: true });
    input.select();
  });
}
