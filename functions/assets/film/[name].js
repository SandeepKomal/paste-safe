// @ts-check
// Cloudflare Pages answers every request for a static file with the whole file,
// and Safari plays a video only when the server answers Range requests with the
// bytes asked for. This Pages Function serves the film's files with byte ranges.
// It sees requests for these files and nothing else; no visitor text reaches it.

/**
 * The first and last byte a Range header asks for. Null means send the whole
 * file: there is no header, or one this does not serve, such as several ranges.
 * @param {string | null} header
 * @param {number} size
 * @returns {[number, number] | null | "unsatisfiable"}
 */
export function byteRange(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header?.trim() ?? "");
  if (!m || (m[1] === "" && m[2] === "")) return null;
  const start = m[1] === "" ? Math.max(0, size - Number(m[2])) : Number(m[1]);
  const end = m[1] === "" || m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1);
  if (start >= size || start > end || (m[1] === "" && Number(m[2]) === 0)) return "unsatisfiable";
  return [start, end];
}

/** @param {{ request: Request, env: { ASSETS: { fetch: (url: string) => Promise<Response> } } }} context */
export async function onRequest({ request, env }) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  const asset = await env.ASSETS.fetch(request.url);
  if (!asset.ok) return asset;
  // Only the film's own files are served: its videos and their poster images. Any other
  // path under this folder gets a plain 404 rather than whatever page Pages falls back to.
  if (!/^(?:video|image)\//.test(asset.headers.get("Content-Type") ?? "")) return new Response(null, { status: 404 });
  const body = await asset.arrayBuffer();
  const size = body.byteLength;
  const headers = new Headers(asset.headers);
  // Cloudflare does not apply _headers to a Function's responses, so the ones that
  // matter for a media file are set here.
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Cross-Origin-Resource-Policy", "same-origin");
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("Accept-Ranges", "bytes");
  const range = byteRange(request.headers.get("Range"), size);
  const head = request.method === "HEAD";
  if (range === null) {
    headers.set("Content-Length", String(size));
    return new Response(head ? null : body, { headers });
  }
  if (range === "unsatisfiable") {
    headers.set("Content-Range", `bytes */${size}`);
    headers.delete("Content-Length");
    return new Response(null, { status: 416, headers });
  }
  const [start, end] = range;
  headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  headers.set("Content-Length", String(end - start + 1));
  return new Response(head ? null : body.slice(start, end + 1), { status: 206, headers });
}
