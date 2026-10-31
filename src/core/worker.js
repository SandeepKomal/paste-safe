// @ts-check
// Runs detection off the main thread so large logs don't freeze the page.
import { detect } from "./detect.js";
import { RULES, wordRules } from "./rules.js";

addEventListener("message", e => {
  const event = /** @type {MessageEvent} */ (e);
  // A dedicated worker only hears from the page that started it, and those messages
  // carry an empty origin. Anything else, or a message of the wrong shape, is ignored.
  if (event.origin !== "" && event.origin !== location.origin) return;
  const { id, text, words } = event.data ?? {};
  if (typeof id !== "number" || typeof text !== "string" || !Array.isArray(words) || !words.every(w => typeof w === "string")) return;
  postMessage({ id, detection: detect(text, [...wordRules(words), ...RULES]) });
});
