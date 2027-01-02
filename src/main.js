// @ts-check
import { detect } from "./core/detect.js";
import { RULES, wordRules } from "./core/rules.js";
import { markLeftovers, markOffsite, mask, mentionsLabels, restore, toText, withNote } from "./core/transform.js";
import { SAMPLES } from "./coverage.js";
import { EXAMPLE, exampleAnswer } from "./example.js";
import { COMMIT, REPO, VERSION } from "./version.js";
import { copyText, readText } from "./ui/clipboard.js";
import { debounce, formatBytes, h, req } from "./ui/dom.js";
import { watchExternalRequests } from "./ui/netwatch.js";
import { wirePeek } from "./ui/peek.js";
import { wireFilm } from "./ui/film.js";
import { refuseFrames } from "./ui/frame.js";
import { wireMenu } from "./ui/menu.js";
import { buzz, wireSheet, wireSwitches } from "./ui/feel.js";
import { wireHero } from "./ui/hero.js";
import { wireMotion } from "./ui/motion.js";
import { KEYS, load, save } from "./ui/store.js";
import { CATEGORY_NAMES, renderLedger, renderMirror, renderSegments } from "./ui/render.js";

refuseFrames();

// Above this size, detection is debounced instead of running on every keystroke.
const SYNC_LIMIT = 50_000;
// Above this size, detection runs in a worker so the page stays responsive.
const WORKER_LIMIT = 200_000;
// Above this many labels, the text is drawn without per-label highlights:
// laying out tens of thousands of inline elements takes the browser seconds.
const RICH_LIMIT = 2_000;
const MAX_FILE_BYTES = 50 * 1024 * 1024;
const TYPES = [...RULES.map(r => r.type), "PRIVATE", "SECRET_LIKE"];

/** Templates to start a word list from. Lines starting with # are notes. */
const STARTERS = {
  clients: "# Clients and projects: replace these examples with your own\nAcme Payments\nNorthwind Traders\nProject Bluebird",
  support: "# Support mail: customer and staff names that show up in tickets\nPriya Sharma\nJordan Lee\nContoso Ltd",
};

const el = {
  input: req("#input", HTMLTextAreaElement),
  backdrop: req("#backdrop", HTMLElement),
  mirror: req("#mirror", HTMLElement),
  safe: req("#safe", HTMLElement),
  answer: req("#answer", HTMLTextAreaElement),
  restored: req("#restored", HTMLElement),
  ledger: req("#ledger tbody", HTMLTableSectionElement),
  tool: req("#tool", HTMLElement),
  stepCount: req("#stepCount", HTMLElement),
  more: req("#more", HTMLDetailsElement),
  showAnswer: req("#showAnswer", HTMLButtonElement),
  restoredTitle: req("#restoredTitle", HTMLElement),
  pasteInput: req("#pasteInput", HTMLButtonElement),
  startFile: req("#startFile", HTMLButtonElement),
  startExample: req("#startExample", HTMLButtonElement),
  typeInput: req("#typeInput", HTMLButtonElement),
  clearInput: req("#clearInput", HTMLButtonElement),
  clearAnswer: req("#clearAnswer", HTMLButtonElement),
  scan: req("#scan", HTMLElement),
  ledgerCard: req(".ledger", HTMLElement),
  ledgerSummary: req("#ledgerSummary", HTMLElement),
  review: req("#review", HTMLButtonElement),
  ledgerBody: req("#ledgerBody", HTMLElement),
  answerBox: req("#answerBox", HTMLElement),
  pasteAnswer: req("#pasteAnswer", HTMLButtonElement),
  categories: req("#categories", HTMLElement),
  sheetCats: req("#sheetCats", HTMLElement),
  statHidden: req("#statHidden", HTMLElement),
  statSize: req("#statSize", HTMLElement),
  statPlain: req("#statPlain", HTMLElement),
  restoreNote: req("#restoreNote", HTMLElement),
  copySafe: req("#copySafe", HTMLButtonElement),
  toRestore: req("#toRestore", HTMLButtonElement),
  copyNote: req("#copyNote", HTMLElement),
  copyRestored: req("#copyRestored", HTMLButtonElement),
  loadExample: req("#loadExample", HTMLButtonElement),
  clear: req("#clear", HTMLButtonElement),
  netcount: req("#netcount", HTMLElement),
  netcheck: req("#netcheck", HTMLElement),
  status: req("#status", HTMLElement),
  peek: req("#peek", HTMLElement),
  peekValue: req("#peekValue", HTMLElement),
  plainMode: req("#plainMode", HTMLInputElement),
  build: req("#build", HTMLAnchorElement),
  buildMenu: req("#buildMenu", HTMLAnchorElement),
  verifyVersion: req("#verifyVersion", HTMLElement),
  verifyCommit: req("#verifyCommit", HTMLElement),
  coverageList: req("#coverageList", HTMLElement),
  coverageFoot: req("#coverageFoot", HTMLElement),
  figRequests: req("#figRequests", HTMLElement),
  figRules: req("#figRules", HTMLElement),
  actionbar: req("#actionbar", HTMLElement),
  actionHidden: req("#actionHidden", HTMLElement),
  actionCopy: req("#actionCopy", HTMLButtonElement),
  withNote: req("#withNote", HTMLInputElement),
  words: req("#words", HTMLTextAreaElement),
  openFile: req("#openFile", HTMLButtonElement),
  fileInput: req("#fileInput", HTMLInputElement),
  dropZone: req("#dropZone", HTMLElement),
  wordsPanel: req("#wordsPanel", HTMLDetailsElement),
  importWords: req("#importWords", HTMLButtonElement),
  exportWords: req("#exportWords", HTMLButtonElement),
  wordsFile: req("#wordsFile", HTMLInputElement),
};

/** @import { Detection, Category } from "../types/index.js" */

const state = {
  /** @type {Detection} */
  detection: { spans: [], findings: [] },
  /** Values the user switched off, i.e. left visible. */
  shown: /** @type {Set<string>} */ (new Set()),
  safeText: "",
  restoredText: "",
  categoryOf: /** @type {Map<string, Category>} */ (new Map()),
};
const seenLabels = /** @type {Set<string>} */ (new Set());

/** @type {string[]} */
let words = [];
const rules = () => [...wordRules(words), ...RULES];

/** @type {Worker | null | undefined} */
let worker;
let job = 0;
function startWorker() {
  try {
    const w = new Worker(new URL("./core/worker.js", import.meta.url), { type: "module" });
    w.addEventListener("message", e => {
      if (e.data.id === job) apply(e.data.detection);
    });
    w.addEventListener("error", () => {
      worker = null;
      apply(detect(el.input.value, rules()));
    });
    return w;
  } catch {
    return null;
  }
}

function analyse() {
  const text = el.input.value;
  const id = ++job;
  if (text.length > WORKER_LIMIT) {
    if (worker === undefined) worker = startWorker();
    if (worker) {
      el.statHidden.textContent = "…";
      worker.postMessage({ id, text, words });
      return;
    }
  }
  apply(detect(text, rules()));
}

function apply(/** @type {Detection} */ detection) {
  state.detection = detection;
  state.categoryOf = new Map(state.detection.findings.map(f => [f.placeholder, f.category]));
  const values = new Set(state.detection.findings.map(f => f.value));
  for (const v of state.shown) if (!values.has(v)) state.shown.delete(v);
  paint();
}
const analyseLater = debounce(analyse, 120);

function paint() {
  const text = el.input.value;
  const { spans, findings } = state.detection;
  const segments = mask(text, spans, state.shown);
  const safeText = toText(segments);
  // A copy of older safe text is no longer what the AI should see, so the list of what
  // to do starts again from copying.
  if (safeText !== state.safeText) el.tool.classList.remove("is-copied", "is-asked");
  state.safeText = safeText;

  const current = new Set(spans.map(s => s.placeholder));
  for (const p of seenLabels) if (!current.has(p)) seenLabels.delete(p);
  const rich = spans.length <= RICH_LIMIT;
  if (rich) {
    renderSegments(el.safe, segments, seenLabels, state.categoryOf);
    renderMirror(el.mirror, text, spans, state.shown, state.categoryOf);
  } else {
    el.safe.textContent = state.safeText;
    el.mirror.textContent = text + "\u200b";
  }
  el.statPlain.hidden = rich;
  renderLedger(el.ledger, findings, state.shown);

  const hidden = findings.filter(f => !state.shown.has(f.value));
  el.statHidden.textContent = String(hidden.length);
  el.actionHidden.textContent = String(hidden.length);
  el.statSize.textContent = formatBytes(text);
  const left = findings.length - hidden.length;
  el.ledgerSummary.textContent = !findings.length
    ? "Nothing that looks secret was found. Read the safe text before you share it."
    : `${hidden.length} secret${hidden.length === 1 ? "" : "s"} hidden.${left ? ` ${left} left visible by you.` : ""}`;
  // With nothing found, the list still opens, for the user's own words.
  el.ledgerCard.classList.toggle("is-none", !findings.length);
  setReview(!el.ledgerBody.hidden);

  /** @type {Partial<Record<keyof typeof CATEGORY_NAMES, number>>} */
  const byCategory = {};
  for (const f of hidden) byCategory[f.category] = (byCategory[f.category] ?? 0) + 1;
  el.categories.replaceChildren(...Object.entries(byCategory).map(([cat, n]) => {
    const chip = document.createElement("span");
    chip.className = "chip";
    chip.dataset.cat = cat;
    chip.textContent = `${n} ${CATEGORY_NAMES[/** @type {keyof typeof CATEGORY_NAMES} */ (cat)]}`;
    return chip;
  }));
  el.sheetCats.replaceChildren(...[...el.categories.children].map(n => n.cloneNode(true)));
  paintAnswer();
  syncStage();
}

function paintAnswer() {
  const active = state.detection.findings.filter(f => !state.shown.has(f.value));
  const segments = markOffsite(markLeftovers(restore(el.answer.value, active), TYPES), el.input.value);
  state.restoredText = toText(segments);
  renderSegments(el.restored, segments, seenLabels);
  const n = segments.filter(s => s.restored).length;
  const left = segments.filter(s => s.leftover).length;
  const offsite = segments.filter(s => s.offsite).length;
  const bare = !!el.answer.value && n === 0 && left === 0;
  el.restoredTitle.textContent = !el.answer.value ? "Paste the AI's answer"
    : bare ? "This answer has no labels to put back" : "Here's the answer with your real values";
  el.restoreNote.textContent = !el.answer.value ? "In your AI chat, copy its reply (most chats have a copy button under each answer), then press Paste. Your real values go back in, here in this tab."
    : bare ? "It doesn't use any of your labels, so it reads the same as the AI wrote it. Copy it as it is."
    : `${n} label${n === 1 ? "" : "s"} put back.${left ? ` ${left} still look${left === 1 ? "s" : ""} like a label.` : ""}` +
      (offsite ? ` ${offsite} went into a link to a site your text never named. Check it before you open or run it.` : "");
  // With nothing put back the AI's own text is the same, so there is nothing to compare.
  el.showAnswer.hidden = bare;
  if (bare) setShowAnswer(false);
  el.restoreNote.classList.toggle("is-warn", left > 0 || offsite > 0);
  el.answerBox.classList.toggle("is-empty", !el.answer.value);
  el.clearAnswer.hidden = !el.answer.value;
}

// The tool shows one step at a time: paste the text, copy the safe version, restore
// the answer. Step 1 stays until there is text; after that the user moves between steps.
const STAGES = /** @type {const} */ (["paste", "copy", "restore"]);
/** @typedef {typeof STAGES[number]} Stage */
const smooth = () => /** @type {ScrollBehavior} */ (document.documentElement.classList.contains("has-motion") ? "smooth" : "auto");
/** @type {Stage} */
let step = "paste";
// Set by "Type it instead", so the empty box shows as a text box rather than the start screen.
let typing = false;

function syncStage() {
  const stage = el.input.value ? step : "paste";
  el.tool.dataset.stage = stage;
  el.tool.classList.toggle("is-empty", !el.input.value && !typing);
  el.clearInput.hidden = !el.input.value;
  el.stepCount.textContent = `Step ${STAGES.indexOf(stage) + 1} of 3`;
}

/** Moves to a step and brings the top of the tool into view if it has scrolled away. */
function go(/** @type {Stage} */ to) {
  step = to;
  syncStage();
  el.more.open = false;
  // Only when the window's top has scrolled away, bring just the window back, not the
  // section heading above it, so a paste does not throw the page upwards.
  const wizard = el.tool.querySelector(".wizard");
  const header = document.querySelector(".masthead")?.getBoundingClientRect().bottom ?? 0;
  if (wizard && wizard.getBoundingClientRect().top < header) wizard.scrollIntoView({ behavior: smooth(), block: "start" });
}

/** A sweep over the safe text when new text arrives. */
function arrive() {
  if (smooth() !== "smooth") return;
  el.scan.classList.remove("is-scanning");
  void el.scan.offsetWidth;
  el.scan.classList.add("is-scanning");
}
el.scan.addEventListener("animationend", () => el.scan.classList.remove("is-scanning"));

/** Replaces the text being checked, as a paste, a file or the example does. */
function takeText(/** @type {string} */ text) {
  el.input.value = text;
  el.input.scrollTop = 0;
  edited = true;
  state.shown.clear();
  analyse();
  el.input.blur();
  el.tool.classList.remove("is-copied", "is-asked");
  go("copy");
  arrive();
}

/** Shows or hides the AI's own text under its restored version. */
function setShowAnswer(/** @type {boolean} */ open) {
  el.tool.classList.toggle("is-raw", open);
  el.showAnswer.setAttribute("aria-expanded", String(open));
  el.showAnswer.textContent = open ? "Hide the AI's answer" : "Show the AI's answer";
}

/** Puts the AI's reply in step 3 and opens it. */
function takeAnswer(/** @type {string} */ text) {
  el.answer.value = text;
  el.answer.scrollTop = 0;
  el.answer.blur();
  setShowAnswer(false);
  paintAnswer();
  go("restore");
}

const activeLabels = () => state.detection.findings.filter(f => !state.shown.has(f.value)).map(f => f.placeholder);
/** The reply to the safe text names its labels; a new log does not. */
const isAnswer = (/** @type {string} */ text) => !!el.input.value && mentionsLabels(text, activeLabels());

function setReview(/** @type {boolean} */ open) {
  el.ledgerBody.hidden = !open;
  el.review.setAttribute("aria-expanded", String(open));
  el.review.textContent = open ? "Hide the list" : state.detection.findings.length ? "See what was hidden" : "Hide your own words";
}

function syncScroll() {
  el.backdrop.scrollTop = el.input.scrollTop;
  el.backdrop.scrollLeft = el.input.scrollLeft;
}

let linked = "";
function link(/** @type {string} */ placeholder) {
  if (placeholder === linked) return;
  for (const n of document.querySelectorAll(".is-linked")) n.classList.remove("is-linked");
  linked = placeholder;
  if (!placeholder) return;
  for (const n of document.querySelectorAll(`[data-ph="${CSS.escape(placeholder)}"]`)) n.classList.add("is-linked");
}
const labelOf = (/** @type {EventTarget | null} */ t) =>
  t instanceof Element ? (t.closest("[data-ph]")?.getAttribute("data-ph") ?? "") : "";

/**
 * @param {HTMLButtonElement} button
 * @param {() => string} getText
 * @param {HTMLElement} fallback
 * @param {() => string} doneMessage
 * @param {() => boolean} [allow]  asked before copying; return false to stop
 */
function wireCopy(button, getText, fallback, doneMessage, allow = () => true) {
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let reset;
  button.addEventListener("click", async () => {
    const text = getText();
    if (!text) {
      el.status.textContent = "There's nothing to copy yet.";
      return;
    }
    if (!allow()) return;
    const result = await copyText(text, fallback);
    button.dataset.state = result === "copied" ? "done" : "";
    if (result === "copied") buzz();
    el.status.textContent = result === "copied" ? doneMessage() : "Your browser blocked copying. The text is selected: press Ctrl+C, or Cmd+C on a Mac.";
    clearTimeout(reset);
    reset = setTimeout(() => (button.dataset.state = ""), 2000);
  });
}

// Labels only live in this tab, so warn before losing them.
let edited = false;
addEventListener("beforeunload", e => {
  if (edited && state.detection.findings.length) e.preventDefault();
});

/** @param {File} file */
async function openFile(file) {
  if (file.size > MAX_FILE_BYTES) {
    el.status.textContent = `${file.name} is too large. Files up to 50 MB can be opened.`;
    return;
  }
  const text = await file.text();
  if (text.includes("\u0000")) {
    el.status.textContent = `${file.name} doesn't look like a text file.`;
    return;
  }
  takeText(text);
  el.status.textContent = `Opened ${file.name}.`;
}

function loadExample() {
  takeText(EXAMPLE);
  edited = false;
  el.answer.value = exampleAnswer(state.detection.findings);
  setShowAnswer(false);
  paintAnswer();
}

el.input.addEventListener("input", () => (el.input.value.length <= SYNC_LIMIT ? analyse() : analyseLater()));
el.input.addEventListener("scroll", syncScroll, { passive: true });
el.input.addEventListener("input", () => (edited = true));
el.openFile.addEventListener("click", () => el.fileInput.click());
el.startFile.addEventListener("click", () => el.fileInput.click());
el.startExample.addEventListener("click", loadExample);
el.typeInput.addEventListener("click", () => {
  typing = true;
  syncStage();
  el.input.focus();
});
// The safe text is the result, so typing there goes back to step 1 with the cursor at
// the end of the text, where the key lands.
el.safe.addEventListener("keydown", e => {
  if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return;
  go("paste");
  el.input.focus({ preventScroll: true });
  el.input.setSelectionRange(el.input.value.length, el.input.value.length);
});

// A paste into an empty box replaces it as a whole, so it gets the same arrival as
// the Paste button. A reply to the safe text pasted here goes to step 3 instead.
el.input.addEventListener("paste", e => {
  const text = e.clipboardData?.getData("text/plain") ?? "";
  if (!text) return;
  if (isAnswer(text)) {
    e.preventDefault();
    takeAnswer(text);
    el.status.textContent = "That looks like the AI's answer, so it went to step 3.";
  } else if (!el.input.value) {
    e.preventDefault();
    takeText(text);
  }
});

// Ctrl+V or Cmd+V anywhere outside a text box goes to the step it belongs to.
document.addEventListener("paste", e => {
  const t = e.target;
  if (el.input.disabled || (t instanceof Element && t.closest("textarea, input, [contenteditable]"))) return;
  const text = e.clipboardData?.getData("text/plain") ?? "";
  if (!text) return;
  e.preventDefault();
  if (isAnswer(text)) {
    takeAnswer(text);
    el.status.textContent = "Pasted the AI's answer into step 3.";
  } else {
    const had = !!el.input.value;
    takeText(text);
    el.status.textContent = had ? "Replaced your text with what you pasted." : "Pasted your text.";
  }
});

/** The Paste buttons read the clipboard; a browser that refuses gets Ctrl+V instead. */
async function pasteFromClipboard(/** @type {HTMLTextAreaElement} */ box, /** @type {(text: string) => void} */ take) {
  const text = await readText();
  if (text === null) {
    box.focus();
    el.status.textContent = `Your browser wants you to paste yourself: press ${mod}+V.`;
  } else if (!text) {
    el.status.textContent = "The clipboard is empty. Copy your text first.";
  } else {
    take(text);
  }
}
el.pasteInput.addEventListener("click", () => pasteFromClipboard(el.input, text => (isAnswer(text) ? takeAnswer(text) : takeText(text))));
el.pasteAnswer.addEventListener("click", () => pasteFromClipboard(el.answer, takeAnswer));

// Ctrl+Enter, or Cmd+Return on a Mac, copies the result of the box being typed in.
const mod = /Mac|iPhone|iPad/.test(navigator.userAgent) ? "Cmd" : "Ctrl";
for (const k of document.querySelectorAll("[data-mod]")) k.textContent = mod === "Cmd" ? "⌘" : "Ctrl";
for (const [box, button] of /** @type {const} */ ([[el.input, el.copySafe], [el.answer, el.copyRestored]])) {
  box.addEventListener("keydown", e => {
    if (e.key !== "Enter" || !(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    button.click();
  });
}

// Ctrl+C or Cmd+C with nothing selected copies the step's result, like its Copy button.
// A selection of the person's own is copied as usual.
document.addEventListener("keydown", e => {
  if (e.key.toLowerCase() !== "c" || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
  const t = e.target;
  if ((t instanceof HTMLTextAreaElement || t instanceof HTMLInputElement) && t.selectionStart !== t.selectionEnd) return;
  if (!(getSelection()?.isCollapsed ?? true)) return;
  const stage = el.tool.dataset.stage;
  const button = stage === "copy" ? el.copySafe : stage === "restore" && state.restoredText ? el.copyRestored : null;
  if (!button) return;
  e.preventDefault();
  button.click();
});

for (const b of document.querySelectorAll("[data-goto]")) {
  b.addEventListener("click", () => go(/** @type {Stage} */ (b.getAttribute("data-goto"))));
}
// The More menu closes on a click elsewhere or on Escape.
document.addEventListener("click", e => {
  if (el.more.open && e.target instanceof Node && !el.more.contains(e.target)) el.more.open = false;
});
el.more.addEventListener("keydown", e => {
  if (e.key !== "Escape" || !el.more.open) return;
  el.more.open = false;
  el.more.querySelector("summary")?.focus();
});
el.showAnswer.addEventListener("click", () => {
  const open = !el.tool.classList.contains("is-raw");
  setShowAnswer(open);
  if (open) el.answer.focus();
});
el.review.addEventListener("click", () => setReview(el.review.getAttribute("aria-expanded") !== "true"));
for (const a of document.querySelectorAll("[data-review]")) {
  a.addEventListener("click", () => {
    setReview(true);
    el.ledgerCard.scrollIntoView({ behavior: smooth(), block: "start" });
  });
}
el.fileInput.addEventListener("change", () => {
  const file = el.fileInput.files?.[0];
  if (file) openFile(file);
  el.fileInput.value = "";
});
el.dropZone.addEventListener("dragover", e => {
  if (!e.dataTransfer?.types.includes("Files")) return;
  e.preventDefault();
  el.dropZone.classList.add("is-dropping");
});
el.dropZone.addEventListener("dragleave", () => el.dropZone.classList.remove("is-dropping"));
el.dropZone.addEventListener("drop", e => {
  const file = e.dataTransfer?.files[0];
  el.dropZone.classList.remove("is-dropping");
  if (!file) return;
  e.preventDefault();
  openFile(file);
});

el.words.value = load(KEYS.words) ?? "";
const readWords = () => (words = el.words.value.split("\n"));
readWords();
function wordsChanged() {
  readWords();
  save(KEYS.words, el.words.value);
  analyse();
  paintCoverage();
}
el.words.addEventListener("input", debounce(wordsChanged, 250));

/** Adds lines to the list, skipping ones it already has. */
function addWords(/** @type {string} */ text) {
  const have = new Set(el.words.value.split("\n").map(w => w.trim().toLowerCase()));
  const add = text.split(/\r?\n/).map(w => w.trim()).filter(w => w && !have.has(w.toLowerCase()));
  el.words.value = [el.words.value.trimEnd(), ...add].filter(Boolean).join("\n");
  wordsChanged();
  return add.filter(w => !w.startsWith("#")).length;
}
el.importWords.addEventListener("click", () => el.wordsFile.click());
el.wordsFile.addEventListener("change", async () => {
  const file = el.wordsFile.files?.[0];
  el.wordsFile.value = "";
  if (!file) return;
  if (file.size > 1024 * 1024) {
    el.status.textContent = `${file.name} is too large for a word list.`;
    return;
  }
  const n = addWords(await file.text());
  el.status.textContent = `Imported ${n} word${n === 1 ? "" : "s"} from ${file.name}.`;
});
el.exportWords.addEventListener("click", () => {
  // Only the list goes into the file, never the text being checked.
  const url = URL.createObjectURL(new Blob([el.words.value.trim() + "\n"], { type: "text/plain" }));
  const link = h("a", { attrs: { href: url, download: "paste-safe-words.txt", hidden: "" } });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  el.status.textContent = "Exported your word list.";
});
for (const b of document.querySelectorAll("[data-starter]")) {
  b.addEventListener("click", () => {
    const n = addWords(STARTERS[/** @type {keyof typeof STARTERS} */ (b.getAttribute("data-starter"))] ?? "");
    el.status.textContent = `Added ${n} example word${n === 1 ? "" : "s"}. Replace them with your own.`;
    el.words.focus();
  });
}
el.withNote.checked = load(KEYS.note) !== "0";
el.withNote.addEventListener("change", () => save(KEYS.note, el.withNote.checked ? "1" : "0"));
el.answer.addEventListener("input", paintAnswer);

// Each box has its own Clear, so emptying it needs no selecting first.
for (const [box, button] of /** @type {const} */ ([[el.input, el.clearInput], [el.answer, el.clearAnswer]])) {
  button.addEventListener("click", () => {
    box.value = "";
    box.dispatchEvent(new Event("input"));
    if (box === el.answer) el.pasteAnswer.focus({ preventScroll: true });
    else box.focus({ preventScroll: true });
  });
}
el.ledger.addEventListener("change", e => {
  const t = e.target;
  if (!(t instanceof HTMLInputElement)) return;
  const f = state.detection.findings[Number(t.dataset.index)];
  if (!f) return;
  if (t.checked) state.shown.delete(f.value);
  else state.shown.add(f.value);
  paint();
  link(f.placeholder);
});
for (const type of ["mouseover", "focusin"]) document.addEventListener(type, e => link(labelOf(e.target)));
document.addEventListener("mouseleave", () => link(""));
wirePeek({
  container: el.safe,
  bubble: el.peek,
  valueEl: el.peekValue,
  lookup: p => (el.plainMode.checked ? undefined : state.detection.findings.find(f => f.placeholder === p)?.value),
});

// Plain mode hides real values on the page, for a shared screen.
const setPlain = (/** @type {boolean} */ on) => {
  el.plainMode.checked = on;
  document.documentElement.classList.toggle("is-plain", on);
};
setPlain(load(KEYS.plain) === "1");
el.plainMode.addEventListener("change", () => {
  const on = el.plainMode.checked;
  setPlain(on);
  el.status.textContent = on ? "Plain mode on: real values are hidden on this page." : "Plain mode off.";
  save(KEYS.plain, on ? "1" : "0");
});

/** @type {ReturnType<typeof setTimeout> | undefined} */
let noteReset;
const safeToCopy = () => (el.withNote.checked ? withNote(state.safeText) : state.safeText);
const copiedSafe = () => {
  const n = state.detection.findings.filter(f => !state.shown.has(f.value)).length;
  const msg = `Copied, with ${n} secret${n === 1 ? "" : "s"} hidden. Now paste it into your AI chat.`;
  el.copyNote.textContent = msg;
  clearTimeout(noteReset);
  noteReset = setTimeout(() => (el.copyNote.textContent = ""), 8000);
  if (step === "paste") go("copy");
  el.tool.classList.remove("is-asked");
  el.tool.classList.add("is-copied");
  el.toRestore.scrollIntoView({ behavior: smooth(), block: "nearest" });
  return msg;
};
// Once the safe text is copied, leaving for an AI chat (one of its links, another tab or
// another app) ticks off step 2 of the list, so coming back lands on step 3.
const asked = () => {
  if (el.tool.classList.contains("is-copied") && el.tool.dataset.stage === "copy") el.tool.classList.add("is-asked");
};
for (const link of document.querySelectorAll("#todoAsk .chat")) link.addEventListener("click", asked);
addEventListener("blur", asked);
document.addEventListener("visibilitychange", () => { if (document.hidden) asked(); });
wireCopy(el.copySafe, safeToCopy, el.safe, copiedSafe);
wireCopy(el.actionCopy, safeToCopy, el.safe, copiedSafe);
wireCopy(
  el.copyRestored, () => state.restoredText, el.restored,
  () => "Copied the answer with your real values.",
  () => !el.plainMode.checked || confirm("This copy contains your real values. Copy it anyway?"),
);
el.loadExample.addEventListener("click", loadExample);
el.clear.addEventListener("click", () => {
  edited = false;
  typing = false;
  el.input.value = "";
  el.answer.value = "";
  state.shown.clear();
  setShowAnswer(false);
  setReview(false);
  el.tool.classList.remove("is-copied", "is-asked");
  analyse();
  go("paste");
  el.pasteInput.focus({ preventScroll: true });
});
new ResizeObserver(syncScroll).observe(el.input);

watchExternalRequests(n => {
  el.netcount.textContent = String(n);
  el.figRequests.textContent = String(n);
  el.netcheck.classList.toggle("is-warn", n > 0);
});

/** Runs the real detector on fake samples, so the card shows what this copy catches. */
function paintCoverage() {
  let caught = 0;
  el.coverageList.replaceChildren(...SAMPLES.map(s => {
    const d = detect(s.text, rules());
    const safe = toText(mask(s.text, d.spans));
    const ok = !safe.includes(s.secret);
    if (ok) caught++;
    const status = ok ? (s.gap ? "Caught by your words" : "Caught") : s.gap ? "Known gap" : "Missed";
    return h("li", { className: ok ? "is-caught" : "is-missed" }, [
      h("span", { className: "coverage__mark", text: ok ? "✓" : "–", attrs: { "aria-hidden": "true" } }),
      h("span", { className: "coverage__name", text: s.name }),
      h("code", { className: "coverage__sample", text: safe }),
      h("span", { className: "coverage__status", text: status }),
    ]);
  }));
  el.coverageFoot.textContent = `${caught} of ${SAMPLES.length} samples caught in this tab. Missed a real secret? Report its format on GitHub, with a fake value.`;
}

const build = COMMIT === "dev" ? `v${VERSION}` : `v${VERSION} · ${COMMIT}`;
el.build.textContent = build;
el.buildMenu.textContent = build;
el.verifyVersion.textContent = `v${VERSION}`;
if (COMMIT !== "dev") {
  el.verifyCommit.replaceChildren(" from commit ", h("a", { text: COMMIT, attrs: { href: `${REPO}/commit/${COMMIT}` } }));
}

el.figRules.textContent = String(RULES.length);

// The phone action bar shows while the tool is on screen but its own Copy button is not.
const onScreen = new Map();
const syncActionbar = () => {
  const show = el.tool.dataset.stage === "copy" && !!(onScreen.get(el.ledgerCard) || onScreen.get(el.safe)) && !onScreen.get(el.copySafe);
  el.actionbar.classList.toggle("is-shown", show);
  el.actionbar.inert = !show;
};
const watcher = new IntersectionObserver(entries => {
  for (const e of entries) onScreen.set(e.target, e.isIntersecting);
  syncActionbar();
});
for (const target of [el.safe, el.ledgerCard, el.copySafe]) watcher.observe(target);

paintCoverage();
wireFilm();
wireMenu();
wireHero();
wireMotion();
wireSwitches();
wireSheet(el.actionbar);
// The text boxes ship disabled and open only here, after the frame check: a frame
// that blocks scripts would otherwise show a tool that takes text and masks nothing.
for (const box of [el.input, el.words, el.answer]) box.disabled = false;
analyse();

// Offline support and "install as an app". Only works over https or localhost.
navigator.serviceWorker?.register("sw.js").catch(() => {});
