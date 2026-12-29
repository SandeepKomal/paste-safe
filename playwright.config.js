import { defineConfig, devices } from "@playwright/test";

// WebKit on GitHub's runners takes several times longer per action than the other engines, so
// its longer tests, which walk the tool more than once, get twice the usual 30 seconds there.
const webkitTimeout = process.env.CI ? 60_000 : undefined;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: process.env.CI ? 4 : undefined,
  maxFailures: process.env.CI ? 30 : 0,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: { baseURL: "http://127.0.0.1:4173", trace: "retain-on-failure", screenshot: "only-on-failure", video: "off" },
  projects: [
    // Desktop browser engines
    { name: "chromium-desktop", use: { ...devices["Desktop Chrome"], browserName: "chromium" } },
    { name: "firefox-desktop", use: { ...devices["Desktop Firefox"], browserName: "firefox" } },
    { name: "webkit-desktop", timeout: webkitTimeout, use: { ...devices["Desktop Safari"], browserName: "webkit" } },
    // Mobile viewport/device emulation across the three browser engines.
    { name: "chromium-phone", use: { ...devices["Pixel 7"], browserName: "chromium" } },
    { name: "firefox-phone", use: { browserName: "firefox", viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, isMobile: false, hasTouch: true } },
    { name: "webkit-phone", timeout: webkitTimeout, use: { ...devices["iPhone 13"], browserName: "webkit" } },
  ],
  webServer: {
    command: "node tests/serve.mjs 4173",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: !process.env.CI,
    stdout: "ignore",
    stderr: "ignore",
  },
});
