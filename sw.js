// Lets Paste-Safe open offline and be installed as an app. Only this site's own
// files are cached. Network first, so online visits always get the latest version.

// tools/build-site.sh appends the deployed commit, so each deploy gets a fresh cache.
const CACHE = "paste-safe-3.0.0";
const FILES = [
  "./",
  "index.html",
  "privacy.html",
  "terms.html",
  "security.html",
  "changelog.html",
  "source.html",
  "404.html",
  "robots.txt",
  "sitemap.xml",
  "manifest.webmanifest",
  "css/style.css",
  "assets/logo-dark.svg",
  "assets/logo.svg",
  "assets/favicon.png",
  "assets/apple-touch-icon.png",
  "assets/icon-192.png",
  "assets/icon-512.png",
  "assets/icon-maskable-512.png",
  "src/main.js",
  "src/legal.js",
  "src/coverage.js",
  "src/example.js",
  "src/version.js",
  "src/core/detect.js",
  "src/core/rules.js",
  "src/core/transform.js",
  "src/core/worker.js",
  "src/ui/clipboard.js",
  "src/ui/spring.js",
  "src/ui/feel.js",
  "src/ui/film.js",
  "src/ui/hero.js",
  "src/ui/frame.js",
  "src/ui/menu.js",
  "src/ui/dom.js",
  "src/ui/motion.js",
  "src/ui/netwatch.js",
  "src/ui/peek.js",
  "src/ui/render.js",
  "src/ui/store.js",
];

// Cloudflare Pages redirects /privacy.html to /privacy and /index.html to /, so each
// page is cached under its address without ".html", whichever form was asked for.
const key = path => path.replace(/\/index\.html$/, "/").replace(/\.html$/, "");

// A response that followed a redirect can't answer a page visit, so store a plain copy.
const plain = res =>
  res.redirected ? new Response(res.body, { status: res.status, statusText: res.statusText, headers: res.headers }) : res;

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(FILES.map(async f => {
        const url = new URL(f, self.location.href);
        const res = await fetch(url, { cache: "no-cache" });
        if (!res.ok) throw new Error(`${url.pathname} answered ${res.status}`);
        await c.put(key(url.pathname), plain(res));
      })))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      // A copy may share its origin with other sites, so only our own old caches go.
      .then(keys => Promise.all(keys.filter(k => k.startsWith("paste-safe-") && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Only the files above are cached, each under its own path, so query strings can't
// fill the cache with copies. Offline, a page visit falls back to the tool; any other
// request that misses fails instead of being answered with HTML.
const SHELL = new Set(FILES.map(f => key(new URL(f, self.location.href).pathname)));
const HOME = key(new URL("./", self.location.href).pathname);

self.addEventListener("fetch", e => {
  const req = e.request;
  // Videos stream in ranges straight from the network and are not kept offline.
  if (req.method !== "GET" || req.destination === "video" || req.headers.has("range")) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const path = key(url.pathname);
  const known = SHELL.has(path);
  if (!known && req.mode !== "navigate") return;
  e.respondWith(
    fetch(req)
      .then(res => {
        if (known && res.ok && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(path, plain(copy)));
        }
        return res;
      })
      .catch(async () => {
        // Look only in our own cache; a search across all caches would include other sites' caches.
        const cache = await caches.open(CACHE);
        return (known ? await cache.match(path) : undefined) ??
          (req.mode === "navigate" ? await cache.match(HOME) : undefined) ??
          Response.error();
      }),
  );
});
