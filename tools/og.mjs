// Renders the sharing image, tools/og/card.html, to assets/og.png at 600 by 600.
// Run: node tools/og.mjs. Set CHROMIUM_PATH to use a Chromium that Playwright did
// not download.
import { chromium } from "@playwright/test";

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const page = await browser.newPage({ viewport: { width: 600, height: 600 } });
await page.goto(new URL("og/card.html", import.meta.url).href);
await page.screenshot({ path: new URL("../assets/og.png", import.meta.url).pathname });
await browser.close();
