// Retakes the README screenshots in docs/screenshots/ from the site as it is now.
// Serve the site first (npm start), then run: node tools/screenshots.mjs [url]
// The url defaults to http://localhost:8080/. Set CHROMIUM_PATH to use a Chromium
// that Playwright did not download.
import { chromium } from "@playwright/test";

const url = process.argv[2] ?? "http://localhost:8080/";
const out = new URL("../docs/screenshots/", import.meta.url).pathname;
const ANSWER = "The timeout is [HOST_1] refusing connections from [IP_1]. Allow [IP_1] in the database's security group, then rotate [AWS_KEY_1] and tell [EMAIL_1].";

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
// Reduced motion keeps every section in place, so nothing is caught halfway through a fade.
const open = async (/** @type {{ width: number, height: number }} */ viewport, scale = 1, mobile = false) => {
  const page = await browser.newPage({ viewport, deviceScaleFactor: scale, isMobile: mobile, hasTouch: mobile, reducedMotion: "reduce" });
  await page.goto(url);
  return page;
};
const loadExample = async (/** @type {import("@playwright/test").Page} */ page) => {
  await page.locator("#startExample").click();
  await page.locator("#safe .redact").first().waitFor();
};

const desk = await open({ width: 1600, height: 1000 }, 1.4);
await desk.screenshot({ path: `${out}hero.jpg`, type: "jpeg", quality: 88 });
await loadExample(desk);
await desk.locator(".wizard").screenshot({ path: `${out}mask.png` });
await desk.locator("#review").click();
await desk.locator(".ledger").screenshot({ path: `${out}findings.png` });
await desk.locator("#review").click();
await desk.locator("#toRestore").click();
await desk.locator("#showAnswer").click();
await desk.locator("#answer").fill(ANSWER);
await desk.locator("#showAnswer").click();
await desk.locator(".wizard").screenshot({ path: `${out}restore.png` });
const catches = desk.locator(".faq details", { hasText: "What does it catch?" });
await catches.locator("summary").click();
await catches.screenshot({ path: `${out}coverage.png` });

// The phone picture puts the home page next to the findings with the sheet pulled up.
const phone = await open({ width: 390, height: 844 }, 2, true);
const home = await phone.screenshot();
await loadExample(phone);
await phone.locator("#review").click();
await phone.locator(".ledger").evaluate(e => e.scrollIntoView({ block: "start" }));
await phone.locator("[data-sheet-grip]").click();
await phone.waitForTimeout(600);
const sheet = await phone.screenshot();
const pair = await browser.newPage({ viewport: { width: 800, height: 844 }, deviceScaleFactor: 2 });
const img = (/** @type {Buffer} */ b) => `<img src="data:image/png;base64,${b.toString("base64")}" width="390" height="844">`;
await pair.setContent(`<body style="margin:0;display:flex;gap:20px;background:#fff">${img(home)}${img(sheet)}</body>`);
await pair.screenshot({ path: `${out}phone.jpg`, type: "jpeg", quality: 88 });

await browser.close();
console.log(`Wrote the README screenshots to ${out}`);
