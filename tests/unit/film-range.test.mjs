// The Pages Function that lets Safari play the film: it must serve the exact bytes
// a Range header asks for, and the whole file when there is no usable range.
import { test } from "node:test";
import assert from "node:assert/strict";
import { byteRange, onRequest } from "../../functions/assets/film/[name].js";

test("byteRange reads the ranges browsers send", () => {
  assert.deepEqual(byteRange("bytes=0-1", 100), [0, 1]);
  assert.deepEqual(byteRange("bytes=10-", 100), [10, 99]);
  assert.deepEqual(byteRange("bytes=90-500", 100), [90, 99]);
  assert.deepEqual(byteRange("bytes=-10", 100), [90, 99]);
  assert.deepEqual(byteRange("bytes=-500", 100), [0, 99]);
});

test("byteRange sends the whole file for no range or one it does not serve", () => {
  for (const h of [null, "", "bytes=-", "bytes=0-1,5-6", "items=0-1", "bytes=a-b"]) assert.equal(byteRange(h, 100), null, String(h));
});

test("byteRange refuses ranges past the end", () => {
  for (const h of ["bytes=100-", "bytes=150-200", "bytes=5-2", "bytes=-0"]) assert.equal(byteRange(h, 100), "unsatisfiable", h);
});

const file = Uint8Array.from({ length: 100 }, (_, i) => i);
const env = { ASSETS: { fetch: async (/** @type {string} */ url) =>
  url.endsWith("missing.mp4") ? new Response("not found", { status: 404 })
    : url.endsWith("page") ? new Response("<!doctype html>", { headers: { "Content-Type": "text/html" } })
      : url.endsWith(".png") ? new Response(file, { headers: { "Content-Type": "image/png" } })
        : new Response(file, { headers: { "Content-Type": "video/mp4" } }) } };
const call = (/** @type {Record<string, string>} */ headers, method = "GET", path = "tall.mp4") =>
  onRequest({ request: new Request(`https://example.test/assets/film/${path}`, { method, headers }), env });

test("a range request gets 206 with exactly those bytes", async () => {
  const res = await call({ Range: "bytes=10-19" });
  assert.equal(res.status, 206);
  assert.equal(res.headers.get("Content-Range"), "bytes 10-19/100");
  assert.equal(res.headers.get("Content-Length"), "10");
  assert.equal(res.headers.get("Accept-Ranges"), "bytes");
  assert.equal(res.headers.get("Content-Type"), "video/mp4");
  assert.deepEqual([...new Uint8Array(await res.arrayBuffer())], [10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
});

test("a plain request gets the whole file and says ranges work", async () => {
  const res = await call({});
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("Accept-Ranges"), "bytes");
  assert.equal((await res.arrayBuffer()).byteLength, 100);
});

test("a range past the end gets 416, HEAD gets no body, a missing file stays missing", async () => {
  const past = await call({ Range: "bytes=200-" });
  assert.equal(past.status, 416);
  assert.equal(past.headers.get("Content-Range"), "bytes */100");
  const head = await call({ Range: "bytes=0-1" }, "HEAD");
  assert.equal(head.status, 206);
  assert.equal(head.body, null);
  assert.equal((await call({}, "GET", "missing.mp4")).status, 404);
});

test("only GET and HEAD are answered, and only for the film's videos and posters", async () => {
  for (const method of ["POST", "PUT", "DELETE", "OPTIONS"]) {
    const res = await call({}, method);
    assert.equal(res.status, 405, method);
    assert.equal(res.headers.get("Allow"), "GET, HEAD");
  }
  const page = await call({ Range: "bytes=0-9" }, "GET", "page");
  assert.equal(page.status, 404);
  assert.equal(page.body, null);
  // The posters live in the same folder, so the function must hand them out too.
  const poster = await call({}, "GET", "tall.png");
  assert.equal(poster.status, 200);
  assert.equal(poster.headers.get("Content-Type"), "image/png");
  assert.deepEqual(new Uint8Array(await poster.arrayBuffer()), file);
});

test("film responses carry the security headers _headers cannot add to a Function", async () => {
  for (const res of [await call({}), await call({ Range: "bytes=0-9" }), await call({ Range: "bytes=500-" })]) {
    assert.equal(res.headers.get("X-Content-Type-Options"), "nosniff");
    assert.equal(res.headers.get("Cross-Origin-Resource-Policy"), "same-origin");
    assert.equal(res.headers.get("Referrer-Policy"), "no-referrer");
  }
});
