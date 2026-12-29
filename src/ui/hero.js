// @ts-check
// Each "Paste a log" link brings the tool window into view, on its Paste button
// while the box is empty, or on the step the user is at. A click with a modifier key or another
// button keeps the link's own behaviour, such as opening the tool in a new tab.

export function wireHero() {
  const input = document.querySelector("#input");
  const paste = document.querySelector("#pasteInput");
  const wizard = document.querySelector("#tool .wizard");
  if (!(input instanceof HTMLTextAreaElement) || !(paste instanceof HTMLButtonElement) || !wizard) return;
  for (const start of document.querySelectorAll("a[data-start]")) start.addEventListener("click", e => {
    if (!(e instanceof MouseEvent) || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    // Focus first: Safari stops a smooth scroll that is under way when focus moves.
    if (!input.value) paste.focus({ preventScroll: true });
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      wizard.scrollIntoView({ block: "start" });
      return;
    }
    wizard.scrollIntoView({ behavior: "smooth", block: "start" });
    landOn(wizard);
  });
}

// A smooth scroll can stop short, for example when the browser drops it under load. Once the
// scroll has ended, jump the rest of the way, unless the visitor has started scrolling themselves.
function landOn(/** @type {Element} */ target) {
  const done = new AbortController();
  const finish = () => {
    done.abort();
    const top = target.getBoundingClientRect().top;
    if (top < 0 || top > innerHeight / 2) target.scrollIntoView({ block: "start" });
  };
  const timer = setTimeout(finish, 1500);
  const giveUp = () => { clearTimeout(timer); done.abort(); };
  addEventListener("scrollend", () => { clearTimeout(timer); finish(); }, { once: true, signal: done.signal });
  for (const type of ["wheel", "touchstart", "keydown"]) addEventListener(type, giveUp, { once: true, passive: true, signal: done.signal });
}
