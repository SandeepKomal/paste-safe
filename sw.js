// Lets Paste-Safe open offline and be installed as an app. Only this site's own
// files are cached. Network first, so online visits always get the latest version.

// The Pages workflow appends the deployed commit, so each deploy gets a fresh cache.
const CACHE = "paste-safe-2.1.0";
const FILES = [
  "./",
  "index.html",
  "privacy.html",
  "terms.html",
  "security.html",
  "changelog.html",
  "source.html",
  "manifest.webmanifest",
  "sitemap.xml",
  "css/style.css",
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
  "src/ui/closer.js",
  "src/ui/spring.js",
  "src/ui/feel.js",
  "src/ui/film.js",
  "src/ui/frame.js",
  "src/ui/menu.js",
  "src/ui/dom.js",
  "src/ui/motion.js",
  "src/ui/netwatch.js",
  "src/ui/peek.js",
  "src/ui/render.js",
  "src/ui/privacy-reel.js",
  "src/ui/scroll-story.js",
  "src/ui/store.js",
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      // Other sites on sandeepkomal.github.io share this origin, so only our own old caches go.
      .then(keys => Promise.all(keys.filter(k => k.startsWith("paste-safe-") && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Only the files above are cached, each under its own path, so query strings can't
// fill the cache with copies. Offline, a page visit falls back to the tool; any other
// request that misses fails instead of being answered with HTML.
const SHELL = new Set(FILES.map(f => new URL(f, self.location.href).pathname));

self.addEventListener("fetch", e => {
  const req = e.request;
  // Videos stream in ranges straight from the network and are not kept offline.
  if (req.method !== "GET" || req.destination === "video" || req.headers.has("range")) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const known = SHELL.has(url.pathname);
  if (!known && req.mode !== "navigate") return;
  e.respondWith(
    fetch(req)
      .then(res => {
        if (known && res.ok && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(url.pathname, copy));
        }
        return res;
      })
      .catch(async () => {
        // Look only in our own cache; a search across all caches would include other sites' caches.
        const cache = await caches.open(CACHE);
        return (known ? await cache.match(url.pathname) : undefined) ??
          (req.mode === "navigate" ? await cache.match("index.html") : undefined) ??
          Response.error();
      }),
  );
});
