// @ts-check
// Each "Paste a log" link brings the tool window into view, on its Paste button
// while the box is empty, or on the step the user is at. A click with a modifier key or another
// button keeps the link's own behaviour, such as opening the tool in a new tab.

export function wireHero() {
  const input = document.querySelector("#input");
  const paste = document.querySelector("#pasteInput");
  if (!(input instanceof HTMLTextAreaElement) || !(paste instanceof HTMLButtonElement)) return;
  for (const start of document.querySelectorAll("a[data-start]")) start.addEventListener("click", e => {
    if (!(e instanceof MouseEvent) || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    // Focus first: Safari stops a smooth scroll that is under way when focus moves.
    if (!input.value) paste.focus({ preventScroll: true });
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.querySelector("#tool .wizard")?.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
  });
}
