// Guards the promise in the README: the site ships only original work, loads
// nothing from other sites, and uses the visitor's own fonts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, extname } from "node:path";

const ROOT = new URL("../../", import.meta.url).pathname;
/** Everything tools/build-site.sh publishes, apart from the _headers file. */
const SHIPPED = ["index.html", "privacy.html", "terms.html", "security.html", "changelog.html", "source.html", "404.html", "robots.txt", "sitemap.xml", "sw.js", "manifest.webmanifest", "css", "src", "assets"];

const walk = p => (statSync(join(ROOT, p)).isDirectory() ? readdirSync(join(ROOT, p)).flatMap(f => walk(join(p, f))) : [p]);
const files = SHIPPED.flatMap(walk);
const read = f => readFileSync(join(ROOT, f), "utf8");

test("no font files are shipped", () => {
  const fonts = files.filter(f => /\.(woff2?|ttf|otf|eot)$/i.test(f));
  assert.deepEqual(fonts, []);
});

test("only expected kinds of files are shipped", () => {
  const unexpected = files.filter(f => ![".html", ".css", ".js", ".svg", ".png", ".mp4", ".webm", ".webmanifest", ".txt", ".xml"].includes(extname(f)));
  assert.deepEqual(unexpected, []);
});

test("styles declare no web fonts and import nothing", () => {
  for (const f of files.filter(f => f.endsWith(".css"))) {
    const css = read(f);
    assert.doesNotMatch(css, /@font-face/i, `${f} declares a web font`);
    assert.doesNotMatch(css, /@import/i, `${f} imports another stylesheet`);
    assert.doesNotMatch(css, /url\(\s*["']?(?:https?:)?\/\//i, `${f} loads something from another site`);
  }
});

test("every page loads scripts and styles only from this site", () => {
  for (const page of files.filter(f => f.endsWith(".html"))) {
    const html = read(page);
    for (const [tag, url] of html.matchAll(/<(?:script|link)\b[^>]*\b(?:src|href)="([^"]+)"[^>]*>/gi)) {
      // A canonical link names the page's own address; browsers do not fetch it.
      if (/\brel="canonical"/.test(tag)) continue;
      assert.ok(!/^(?:https?:)?\/\//i.test(url), `${page} loads ${url}`);
    }
    assert.match(html, /font-src 'none'/, `${page}: security policy should block fonts`);
    assert.match(html, /connect-src 'none'/, `${page}: security policy should block network requests`);
    assert.match(html, /frame-src 'none'/, `${page}: security policy should block embedded frames`);
    assert.match(html, /object-src 'none'/, `${page}: security policy should block plugins`);
  }
});

test("the privacy notice lists every key the site stores", async () => {
  const { KEYS } = await import("../../src/ui/store.js");
  const notice = read("privacy.html");
  for (const key of Object.values(KEYS)) assert.ok(notice.includes(`<code>${key}</code>`), `privacy.html does not mention ${key}`);
  for (const f of files.filter(f => f.endsWith(".js") && f !== "src/ui/store.js")) {
    assert.doesNotMatch(read(f), /localStorage|sessionStorage|indexedDB|document\.cookie/, `${f} stores data outside src/ui/store.js`);
  }
});

test("scripts never fetch or import from other sites", () => {
  // sw.js may fetch, but only this site's own files (it checks the origin).
  assert.match(read("sw.js"), /origin !== self\.location\.origin\) return;/);
  // Other sites on a shared origin keep their own caches: ours must not touch them,
  // and offline answers must come only from our own cache.
  assert.match(read("sw.js"), /k\.startsWith\("paste-safe-"\)/);
  assert.doesNotMatch(read("sw.js"), /caches\.match\(/);
  for (const f of files.filter(f => f.endsWith(".js") && f !== "sw.js")) {
    const js = read(f);
    assert.doesNotMatch(js, /\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|importScripts/, `${f} makes network requests`);
    assert.doesNotMatch(js, /from\s+["'](?:https?:)?\/\//, `${f} imports from another site`);
  }
});

test("no file holds a complete key in a well-known format", () => {
  // GitHub scans public repos for these formats and raises alerts even for fake
  // values. Fakes must be joined from two halves; see CONTRIBUTING.
  const KEY_SHAPES = [
    /\bgh[pousr]_[A-Za-z0-9]{36,}/, /\bgithub_pat_[A-Za-z0-9_]{40,}/, /\bglpat-[A-Za-z0-9_-]{20,}/,
    /\bnpm_[A-Za-z0-9]{36}\b/, /\bxox[abprs]-[A-Za-z0-9-]{10,}/, /\b(?:sk|rk)_live_[A-Za-z0-9]{16,}/,
    /\bAIza[0-9A-Za-z_-]{35}\b/, /\bSG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}/, /\bsk-ant-[A-Za-z0-9_-]{20,}/,
  ];
  const checked = [...files, ...walk("tests"), "README.md", "CONTRIBUTING.md"].filter(f => /\.(js|mjs|html|css|md)$/.test(f));
  for (const f of checked) {
    const text = read(f);
    for (const shape of KEY_SHAPES) assert.doesNotMatch(text, shape, `${f} contains a complete key matching ${shape}`);
  }
});

test("the offline cache lists every file the site needs", () => {
  const listed = new Set([...read("sw.js").matchAll(/^\s+"([^"]+)",$/gm)].map(m => m[1]));
  // The share image and the film are not needed offline.
  const needed = files.filter(f => f !== "sw.js" && f !== "assets/og.png" && !f.startsWith("assets/film/"));
  assert.deepEqual(needed.filter(f => !listed.has(f)), []);
  assert.deepEqual([...listed].filter(f => f !== "./" && !files.includes(f)), []);
});

test("the app manifest points at icons that exist", () => {
  const manifest = JSON.parse(read("manifest.webmanifest"));
  for (const icon of manifest.icons) assert.ok(files.includes(icon.src), icon.src);
});

test("the version shown on the page matches package.json and the changelog", async () => {
  const { VERSION, COMMIT } = await import("../../src/version.js");
  assert.equal(VERSION, JSON.parse(read("package.json")).version);
  assert.equal(COMMIT, "dev", "the deploy workflow fills in the commit; the source keeps 'dev'");
  assert.ok(read("CHANGELOG.md").split("\n").includes(`## ${VERSION}`), "CHANGELOG.md has no entry for this version");
  assert.ok(read("index.html").includes(`>v${VERSION}<`), "index.html shows another version");
  assert.ok(read("sw.js").includes(`"paste-safe-${VERSION}"`), "sw.js cache name has another version");
});

test("the stylesheet uses plain colours, never gradients", () => {
  assert.doesNotMatch(read("css/style.css"), /gradient\(/, "STYLE.md: no gradients anywhere");
});

test("the hero counts the detector's own rules", async () => {
  const { RULES } = await import("../../src/core/rules.js");
  assert.match(read("index.html"), new RegExp(`<b id="figRules">${RULES.length}</b>`));
});

test("the changelog page lists every release and change in CHANGELOG.md", () => {
  const md = read("CHANGELOG.md");
  const page = read("changelog.html");
  const releases = [...md.matchAll(/^## (.+)$/gm)].map(m => m[1]);
  assert.equal([...page.matchAll(/<section class="release"/g)].length, releases.length, "changelog.html has another number of releases; run node tools/changelog.mjs");
  assert.equal([...page.matchAll(/<li>/g)].length, [...md.matchAll(/^- /gm)].length, "changelog.html has another number of changes than CHANGELOG.md");
});

test("the README diagrams are inert and match the accuracy report", () => {
  for (const f of walk("docs/diagrams")) {
    const svg = read(f);
    assert.doesNotMatch(svg, /<script|<foreignObject|\son\w+\s*=|(?:href|src)\s*=|url\(\s*["']?(?:https?:)?\/\//i, `${f} must not run code or load anything`);
  }
  const [, hidden, total] = read("docs/ACCURACY.md").match(/\*\*Total\*\*\s*\|\s*\*\*(\d+) \/ (\d+)/) ?? [];
  assert.match(read("docs/diagrams/accuracy.svg"), new RegExp(`${hidden} of ${total} made-up secrets hidden`));
});

test("the build script publishes every shipped file", () => {
  const copy = read("tools/build-site.sh").match(/^cp -r ([^\n]*(?:\\\n[^\n]*)*) _site\/$/m);
  assert.ok(copy, "tools/build-site.sh has no cp line");
  assert.deepEqual(copy[1].replace(/\\\n/g, " ").split(/\s+/).filter(Boolean).sort(), [...SHIPPED, "_headers"].sort());
});

test("the response headers repeat the pages' CSP and refuse framing", () => {
  const headers = read("_headers");
  const csp = headers.match(/^ {2}Content-Security-Policy: (.+)$/m)?.[1];
  for (const page of files.filter(f => f.endsWith(".html"))) {
    const meta = read(page).match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1];
    assert.equal(csp, `${meta}; frame-ancestors 'none'`, `_headers and ${page} disagree`);
  }
  assert.match(headers, /^ {2}X-Frame-Options: DENY$/m);
  assert.match(headers, /^ {2}X-Content-Type-Options: nosniff$/m);
  // Pages carry no-transform, which stops Cloudflare inserting its own scripts into them.
  const pagesBlock = headers.slice(headers.indexOf("\n/\n"), headers.indexOf("\n/sw.js\n"));
  for (const page of files.filter(f => f.endsWith(".html") && f !== "404.html")) {
    const route = page === "index.html" ? "/" : `/${page.replace(/\.html$/, "")}`;
    assert.match(pagesBlock, new RegExp(`^${route}$`, "m"), `_headers does not list ${route}`);
    assert.match(pagesBlock, new RegExp(`^${route === "/" ? "/index" : route}\\.html$`, "m"), `_headers does not list ${route}.html`);
  }
  assert.match(pagesBlock, /^ {2}Cache-Control: public, max-age=0, must-revalidate, no-transform$/m);
  // The service worker swaps the pages' policy for one that only lets it fetch this site.
  const worker = headers.slice(headers.indexOf("\n/sw.js\n"));
  assert.match(worker, /^ {2}! Content-Security-Policy\n {2}Content-Security-Policy: default-src 'none'; connect-src 'self'$/m);
});

test("the film is encoded so phones can start it on their own", () => {
  for (const cut of ["tall", "wide"]) {
    // The level byte sits three bytes after the avcC box name. iPhones decode up to
    // level 5.2 in hardware and may not autoplay, or play at all, above it.
    const mp4 = readFileSync(join(ROOT, `assets/film/paste-safe-${cut}.mp4`));
    const avcc = mp4.indexOf("avcC");
    assert.ok(avcc > 0, `${cut}.mp4 is not H.264`);
    assert.ok(mp4[avcc + 7] <= 51, `${cut}.mp4 is H.264 level ${mp4[avcc + 7] / 10}`);
    // Browsers take the first source they accept; the MP4 must win over the WebM.
    const html = read("index.html");
    assert.ok(html.indexOf(`paste-safe-${cut}.mp4`) < html.indexOf(`paste-safe-${cut}.webm`), `${cut}.webm is listed first`);
  }
});

// Search engines index the site under pastesafe.in. Every page names that address as
// its canonical one, and the sitemap lists exactly the pages that do.
test("every page has a canonical address on pastesafe.in, and the sitemap lists them all", () => {
  const pages = files.filter(f => f.endsWith(".html") && f !== "404.html");
  const canonical = pages.map(p => {
    const href = /<link rel="canonical" href="([^"]+)">/.exec(read(p))?.[1];
    // Cloudflare Pages answers privacy.html with a redirect to /privacy, so the canonical
    // address is the one it lands on.
    assert.equal(href, `https://pastesafe.in/${p === "index.html" ? "" : p.replace(/\.html$/, "")}`, `${p} canonical`);
    return href;
  });
  const listed = [...read("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  assert.deepEqual([...listed].sort(), [...canonical].sort());
  assert.match(read("robots.txt"), /^Sitemap: https:\/\/pastesafe\.in\/sitemap\.xml$/m);
  assert.match(read("404.html"), /<meta name="robots" content="noindex">/);
});
