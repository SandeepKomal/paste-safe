import { test, expect } from "@playwright/test";
import { watchProblems } from "./problems.js";

// Every page in every browser project: no sideways scrolling, nothing past the right
// edge unless a scroller clips it, and a full-page screenshot that CI keeps as the
// visual audit. Reduced motion keeps the fade-ins from leaving sections blank.
const PAGES = ["/", "/privacy.html", "/terms.html", "/security.html", "/changelog.html", "/source.html", "/404.html"];

for (const path of PAGES) {
  test(`${path} renders within the screen`, async ({ page }, info) => {
    const problems = watchProblems(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    await page.waitForLoadState("load");
    const overflow = await page.evaluate(() => {
      const vw = document.documentElement.clientWidth;
      const clipped = (/** @type {Element} */ el) => {
        for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
          if (getComputedStyle(a).overflowX !== "visible") return true;
        }
        return false;
      };
      const out = [];
      for (const el of document.body.querySelectorAll("*")) {
        const r = el.getBoundingClientRect();
        if (r.width && r.right > vw + 1 && !clipped(el) && !el.closest(".visually-hidden, [hidden]")) out.push(`${el.tagName.toLowerCase()}.${el.className}`);
      }
      return { page: document.documentElement.scrollWidth - vw, elements: out.slice(0, 10) };
    });
    expect(overflow).toEqual({ page: 0, elements: [] });
    // Checked before the screenshot: WebKit's screenshot adds a stylesheet that the page's CSP refuses.
    expect(problems).toEqual([]);
    // Browsers refuse images over 32767 pixels high, which a long page reaches at 3x on a
    // phone, so the audit keeps the top of such a page.
    const { height, scale } = await page.evaluate(() => ({ height: document.documentElement.scrollHeight, scale: devicePixelRatio }));
    const width = page.viewportSize()?.width ?? 0;
    const clip = { x: 0, y: 0, width, height: Math.min(height, Math.floor(32767 / scale)) };
    await page.screenshot({ path: info.outputPath(`${path === "/" ? "home" : path.slice(1, -5)}.png`), fullPage: true, clip });
  });
}

test("the hero and the film are on the first screen", async ({ page }, info) => {
  await page.goto("/");
  const vh = page.viewportSize()?.height ?? 0;
  await expect(page.locator("#heroTitle")).toBeInViewport();
  await expect(page.locator(".hero [data-start]")).toBeInViewport();
  const frame = await page.locator(".film__frame").boundingBox();
  expect(frame?.y ?? vh).toBeLessThan(vh);
  await page.screenshot({ path: info.outputPath("home-first-screen.png") });
});
