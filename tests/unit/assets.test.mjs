// Guards the promise in the README: the site ships only original work, loads
// nothing from other sites, and uses the visitor's own fonts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, extname } from "node:path";

const ROOT = new URL("../../", import.meta.url).pathname;
/** Everything the Pages workflow publishes. */
const SHIPPED = ["index.html", "privacy.html", "terms.html", "security.html", "changelog.html", "source.html", "sw.js", "manifest.webmanifest", "sitemap.xml", "css", "src", "assets"];

const walk = p => (statSync(join(ROOT, p)).isDirectory() ? readdirSync(join(ROOT, p)).flatMap(f => walk(join(p, f))) : [p]);
const files = SHIPPED.flatMap(walk);
const read = f => readFileSync(join(ROOT, f), "utf8");

test("no font files are shipped", () => {
  const fonts = files.filter(f => /\.(woff2?|ttf|otf|eot)$/i.test(f));
  assert.deepEqual(fonts, []);
});

test("only expected kinds of files are shipped", () => {
  const unexpected = files.filter(f => ![".html", ".css", ".js", ".svg", ".png", ".mp4", ".webm", ".webmanifest", ".xml"].includes(extname(f)));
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
    // A canonical link names the page's address for search engines; nothing is loaded from it.
    for (const [, url] of html.matchAll(/<(?:script|link(?![^>]*rel="canonical"))\b[^>]*\b(?:src|href)="([^"]+)"/gi)) {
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
  // Other sites on the same github.io origin keep their own caches: ours must not touch them,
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

test("the hero example shows what the detector really produces", async () => {
  const { detect } = await import("../../src/core/detect.js");
  const { mask, toText } = await import("../../src/core/transform.js");
  const { RULES } = await import("../../src/core/rules.js");
  const html = read("index.html");
  const text = id => {
    let pre = html.match(new RegExp(`<pre id="${id}">([\\s\\S]*?)</pre>`))?.[1] ?? "";
    // The example uses only these tags; anything else fails the check below.
    for (const tag of ['<span class="c">', "</span>", "<mark>", "</mark>", "<em>", "</em>"]) pre = pre.replaceAll(tag, "");
    assert.doesNotMatch(pre, /[<>]/, `#${id} holds markup the test does not expect`);
    return pre.replaceAll("&amp;", "&");
  };
  const raw = text("heroRaw");
  assert.ok(raw.length > 0);
  const { spans, findings } = detect(raw);
  assert.equal(toText(mask(raw, spans)), text("heroSafe"));
  assert.match(html, new RegExp(`>${findings.length} hidden<`));
  assert.match(html, new RegExp(`<dt id="figRules"[^>]*>${RULES.length}</dt>`));
});

test("every reel card shows a label the detector really uses", async () => {
  const { RULES } = await import("../../src/core/rules.js");
  const types = new Set(RULES.map(r => r.type));
  const labels = [...read("index.html").replaceAll("<wbr>", "").matchAll(/<code class="reel__label">\[([A-Z_]+)_\d+\]<\/code>/g)].map(m => m[1]);
  assert.equal(labels.length, 10);
  for (const type of labels) assert.ok(types.has(type), `${type} is not a detector type`);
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

test("the sitemap lists every page under the address its canonical link gives", () => {
  const pages = files.filter(f => f.endsWith(".html"));
  const listed = [...read("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  const canonical = pages.map(f => read(f).match(/<link rel="canonical" href="([^"]+)">/)?.[1]);
  assert.deepEqual([...listed].sort(), [...canonical].sort());
  for (const url of listed) assert.match(url, /^https:\/\/sandeepkomal\.github\.io\/paste-safe\//);
});
