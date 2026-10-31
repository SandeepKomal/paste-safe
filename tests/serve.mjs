// A small static server for the browser tests: node tests/serve.mjs [port]
// It stands in for "python3 -m http.server" so the tests need nothing but Node,
// which lets CI run them in Playwright's own image.
import { createServer } from "node:http";
import { open } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";

const ROOT = normalize(new URL("../", import.meta.url).pathname);
const PORT = Number(process.argv[2] ?? 4173);
/** @type {Record<string, string>} */
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webm": "video/webm",
  ".mp4": "video/mp4",
  ".md": "text/markdown; charset=utf-8",
};

/**
 * Checks and reads a file through one open handle, so it can't be swapped between
 * the check and the read. A folder is served as its index.html.
 * @param {string} path
 * @returns {Promise<{ path: string, body: Buffer }>}
 */
async function read(path, inFolder = false) {
  const handle = await open(path, "r");
  try {
    if (!(await handle.stat()).isDirectory()) return { path, body: await handle.readFile() };
  } finally {
    await handle.close();
  }
  if (inFolder) throw new Error(`${path} is a folder`);
  return read(join(path, "index.html"), true);
}

createServer(async (req, res) => {
  let path;
  try {
    path = normalize(join(ROOT, decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname)));
  } catch {
    res.writeHead(400).end();
    return;
  }
  // Never serve anything outside the project folder, or hidden files such as .git.
  if ((path !== ROOT && !path.startsWith(ROOT.endsWith(sep) ? ROOT : ROOT + sep)) || path.slice(ROOT.length).split(sep).some(p => p.startsWith("."))) {
    res.writeHead(403).end();
    return;
  }
  try {
    const file = await read(path);
    res.writeHead(200, { "content-type": TYPES[extname(file.path)] ?? "application/octet-stream" }).end(file.body);
  } catch {
    res.writeHead(404).end("Not found");
  }
}).listen(PORT, "127.0.0.1");
