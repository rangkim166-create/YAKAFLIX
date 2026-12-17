// Same-origin UG MOV API media proxy. Preserves browser Range requests so MP4 seeking works
// and avoids browser CORS failures on provider media redirects.
const API_ROOT = "https://movapi.ugbigbrands.com";
const API_KEY = process.env.UGMOV_API_KEY || "";
const ACCEPT = "video/*, application/vnd.apple.mpegurl, application/x-mpegURL, application/octet-stream, application/json, text/plain, */*";

function publicUrl(value, base) {
  try {
    const u = new URL(String(value || "").trim(), base);
    if (!["https:", "http:"].includes(u.protocol) || u.username || u.password) return null;
    const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") ||
        h.endsWith(".internal") || h.endsWith(".test") || h === "0.0.0.0" || h === "::1" ||
        /^(10\.|127\.|192\.168\.|169\.254\.)/.test(h)) return null;
    const m = h.match(/^172\.(\d+)\./);
    if (m && Number(m[1]) >= 16 && Number(m[1]) <= 31) return null;
    return u;
  } catch { return null; }
}

function extractUrl(value, base, depth = 0) {
  if (!value || depth > 7) return "";
  if (typeof value === "string") {
    const u = publicUrl(value, base);
    return u ? u.href : "";
  }
  if (Array.isArray(value)) {
    for (const x of value) { const found = extractUrl(x, base, depth + 1); if (found) return found; }
    return "";
  }
  if (typeof value === "object") {
    for (const k of ["stream_url","streamUrl","video_url","videoUrl","play_url","playUrl","url","src","file","hls"]) {
      if (value[k]) { const found = extractUrl(value[k], base, depth + 1); if (found) return found; }
    }
    for (const k of ["data","stream","playback","result","media","sources","links"]) {
      if (value[k]) { const found = extractUrl(value[k], base, depth + 1); if (found) return found; }
    }
  }
  return "";
}

async function fetchUpstream(url, req) {
  const headers = { Accept: ACCEPT, "User-Agent": "YAKAFLIX/1.1 playback" };
  if (API_KEY) headers["x-api-key"] = API_KEY;
  const range = req.headers.range;
  if (range) headers.Range = range;
  const response = await fetch(url, {
    method: req.method === "HEAD" ? "HEAD" : "GET",
    headers, redirect: "follow", signal: AbortSignal.timeout(25000)
  });
  const finalUrl = publicUrl(response.url || url);
  if (!finalUrl) { await response.body?.cancel(); throw new Error("Provider redirected to an unsafe media address."); }
  return response;
}

async function pipeBody(body, res) {
  if (!body) return res.end();
  const reader = body.getReader();
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done || res.destroyed) break;
      if (!res.write(Buffer.from(value))) await new Promise(resolve => res.once("drain", resolve));
    }
    if (!res.destroyed) res.end();
  } finally { try { await reader.cancel(); } catch {} }
}

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Range, Accept");
  res.setHeader("Access-Control-Expose-Headers", "Accept-Ranges, Content-Length, Content-Range");
  res.setHeader("Cache-Control", "private, no-store");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (!["GET", "HEAD"].includes(req.method)) return res.status(405).json({ error: "Method not allowed" });

  if (!API_KEY) return res.status(503).json({ error: "UG MOV API key is not configured on the server." });
  const id = String(req.query?.id || "").trim();
  if (!/^sha-\d+$/.test(id)) return res.status(400).json({ error: "A valid SHACKS media ID is required." });

  try {
    let upstream = await fetchUpstream(API_ROOT + "/stream/" + id, req);
    let type = String(upstream.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();

    // Some provider builds answer the stream route with a JSON envelope containing the actual CDN URL.
    if (req.method !== "HEAD" && (/json|text\/plain/.test(type))) {
      const text = await upstream.text();
      if (text.trim().startsWith("#EXTM3U")) {
        res.statusCode = upstream.status;
        res.setHeader("Content-Type", "application/vnd.apple.mpegurl");
        return res.end(text);
      }
      let payload = null;
      try { payload = JSON.parse(text); } catch {}
      const target = extractUrl(payload, upstream.url || API_ROOT) || extractUrl(text.trim(), upstream.url || API_ROOT);
      if (!target) throw new Error("Provider returned catalogue/JSON data instead of a video stream.");
      upstream = await fetchUpstream(target, req);
      type = String(upstream.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    }

    if (!upstream.ok && upstream.status !== 206) {
      const detail = req.method === "HEAD" ? "" : (await upstream.text()).replace(/\s+/g, " ").slice(0, 180);
      throw new Error("Provider stream returned HTTP " + upstream.status + (detail ? ": " + detail : ""));
    }
    if (/text\/html/.test(type)) {
      const detail = req.method === "HEAD" ? "" : (await upstream.text()).replace(/\s+/g, " ").slice(0, 120);
      throw new Error("Provider returned a web page, not video" + (detail ? ": " + detail : ""));
    }
    if (type && !/^(video\/|audio\/|application\/(vnd\.apple\.mpegurl|x-mpegurl|octet-stream|mp2t))/.test(type) &&
        !/mpegurl/.test(type)) {
      await upstream.body?.cancel();
      throw new Error("Provider returned unsupported media type: " + type);
    }

    res.statusCode = upstream.status;
    for (const name of ["content-type","content-length","content-range","accept-ranges","last-modified","etag"]) {
      const value = upstream.headers.get(name);
      if (value) res.setHeader(name, value);
    }
    if (!res.hasHeader("Content-Type")) res.setHeader("Content-Type", "application/octet-stream");
    if (req.method === "HEAD") { await upstream.body?.cancel(); return res.end(); }
    return await pipeBody(upstream.body, res);
  } catch (error) {
    if (res.headersSent) return res.destroy(error);
    return res.status(502).json({
      provider: "UG MOV API", id,
      error: "Could not play this provider stream.",
      detail: String(error?.message || error).replace(/https?:\/\/\S+/gi, "[provider URL]").slice(0, 240)
    });
  }
};
