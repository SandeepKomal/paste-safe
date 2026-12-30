// Renders the sharing card, tools/og/card.html, to assets/og.png at 1200 by 630.
// Run: node tools/og.mjs. Set CHROMIUM_PATH to use a Chromium that Playwright did
// not download.
import { chromium } from "@playwright/test";

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(new URL("og/card.html", import.meta.url).href);
await page.screenshot({ path: new URL("../assets/og.png", import.meta.url).pathname });
await browser.close();
