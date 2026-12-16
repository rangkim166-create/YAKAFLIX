// Server-side relay for Pearl Stream's authorised free catalogue only.
// The caller supplies a provider record ID, never an arbitrary URL.
const API_ROOT = "http://137.184.0.250/api.php";
const CATEGORIES = ["Animation", "Horror", "Mini Series", "News", "Premium Comedy", "Premium Love Story Movies", "Premium action movies", "Premium series", "Premium serries", "Sci-Fi", "Trending Movies"];
const API_HEADERS = {
  Accept: "application/json, text/plain, */*",
  "User-Agent": "YAKAFLIX/1.0 (authorised Pearl Stream playback)"
};

function text(value, max = 2000) {
  return String(value ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
function field(row, names) {
  for (const name of names) {
    const value = row?.[name];
    if (value !== undefined && value !== null && value !== "") {
      if (typeof value === "string" || typeof value === "number") return value;
      if (typeof value === "object") {
        const nested = value.url || value.src || value.file || value.path;
        if (nested) return nested;
      }
    }
  }
  return "";
}
function isFree(row, category) {
  // Category labels are not paywalls; explicit row flags and positive prices are checked below.
  const freeKey = ["isFree", "is_free", "isfree", "free"].find(k => Object.prototype.hasOwnProperty.call(row || {}, k));
  if (freeKey) {
    const value = row[freeKey];
    if (!(value === true || value === 1 || /^(true|yes|1|free)$/i.test(String(value)))) return false;
  }
  for (const key of ["premium", "is_premium", "isPremium", "paid", "is_paid", "isPaid", "locked", "vip", "subscription_required"]) {
    if (row?.[key] === true || row?.[key] === 1 || /^(true|yes|1|paid|premium|locked|vip|required)$/i.test(String(row?.[key] ?? ""))) return false;
  }
  const price = field(row, ["price", "amount", "cost"]);
  if (price !== "" && Number(String(price).replace(/[^0-9.]/g, "")) > 0) return false;
  return true;
}
function collectRows(payload, category, output = [], seen = new WeakSet(), depth = 0) {
  if (!payload || typeof payload !== "object" || depth > 9) return output;
  if (Array.isArray(payload)) {
    for (const item of payload) collectRows(item, category, output, seen, depth + 1);
    return output;
  }
  if (seen.has(payload)) return output;
  seen.add(payload);
  const title = field(payload, ["name", "movie_name", "movieName", "movie_title", "movieTitle", "title", "seriesName"]);
  if (title) output.push({ row: payload, category: text(field(payload, ["category", "category_name", "genre"]) || category, 100) || category });
  for (const [key, value] of Object.entries(payload)) {
    if (value && typeof value === "object") {
      const nestedCategory = CATEGORIES.find(x => x.toLowerCase() === key.toLowerCase()) || category;
      collectRows(value, nestedCategory, output, seen, depth + 1);
    }
  }
  return output;
}
function validPublicMediaUrl(raw) {
  let url;
  try { url = new URL(String(raw || "").trim()); } catch { return null; }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
  if (url.port && !["80", "443"].includes(url.port)) return null;
  const host = url.hostname.toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) return null;
  if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host) || host === "::1" || host.startsWith("fc") || host.startsWith("fd")) return null;
  return url;
}
async function getProviderRecords(key, category) {
  const url = new URL(API_ROOT);
  url.searchParams.set("key", key);
  url.searchParams.set("id", "1");
  url.searchParams.set("cat", category);
  const response = await fetch(url, { headers: API_HEADERS, redirect: "error", signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error("Pearl Stream catalogue request failed (" + response.status + ")");
  const body = await response.text();
  if (body.length > 5_000_000) throw new Error("Provider catalogue response is too large");
  let data = JSON.parse(body);
  if (typeof data === "string") data = JSON.parse(data);
  return collectRows(data, category);
}
async function findAuthorisedMedia(key, providerId, requestedCategory) {
  const categories = CATEGORIES.includes(requestedCategory) ? [requestedCategory] : CATEGORIES;
  for (const category of categories) {
    const records = await getProviderRecords(key, category);
    for (const entry of records) {
      const row = entry.row;
      const id = text(field(row, ["id", "movie_id", "movieId", "video_id", "content_id", "movie_code", "code"]), 100);
      if (id !== providerId) continue;
      if (!isFree(row, entry.category)) throw new Error("This title is marked paid or locked by the provider");
      const raw = field(row, ["live_url", "liveUrl", "streamurl", "stream_url", "video_url", "videoUrl", "movie_url", "file_url", "file", "stream", "video"]);
      const url = validPublicMediaUrl(raw);
      if (!url) throw new Error("This free title has no valid public media URL");
      if (/\.(?:m3u8|mpd)(?:$|[?#])/i.test(url.href)) throw new Error("This playlist format needs a dedicated segment relay");
      if (/\.(?:jpe?g|png|gif|webp|avif|svg)(?:$|[?#])/i.test(url.href)) throw new Error("The provider returned an image instead of a video");
      return url;
    }
  }
  return null;
}
module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Range");
  res.setHeader("Cache-Control", "private, no-store");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (!["GET", "HEAD"].includes(req.method)) return res.status(405).json({ error: "Method not allowed" });
  const providerId = text(req.query?.id, 100);
  if (!providerId || !/^[a-zA-Z0-9_-]+$/.test(providerId)) return res.status(400).json({ error: "A valid Pearl Stream title ID is required" });
  const key = text(process.env.PEARLSTREAM_API_KEY, 500);
  if (!key) return res.status(503).json({ error: "Pearl Stream playback is not configured" });

  try {
    const requestedCategory = text(req.query?.category, 100);
    const sourceUrl = await findAuthorisedMedia(key, providerId, requestedCategory);
    if (!sourceUrl) return res.status(404).json({ error: "Free title not found in the authorised provider catalogue" });
    const headers = { "User-Agent": API_HEADERS["User-Agent"], Accept: "video/*, audio/*, application/octet-stream, */*" };
    if (req.headers.range) headers.Range = String(req.headers.range).slice(0, 200);
    let upstream = await fetch(sourceUrl, { method: req.method, headers, redirect: "manual", signal: AbortSignal.timeout(30000) });
    let finalUrl = sourceUrl;
    for (let hop = 0; [301, 302, 303, 307, 308].includes(upstream.status) && hop < 3; hop++) {
      const location = upstream.headers.get("location");
      if (!location) break;
      const next = validPublicMediaUrl(new URL(location, finalUrl).href);
      if (!next || next.hostname !== sourceUrl.hostname) throw new Error("Provider redirected outside its authorised media host");
      finalUrl = next;
      upstream = await fetch(finalUrl, { method: req.method, headers, redirect: "manual", signal: AbortSignal.timeout(30000) });
    }
    if ([301, 302, 303, 307, 308].includes(upstream.status)) throw new Error("Too many provider redirects");
    const contentType = (upstream.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    if (!upstream.ok && upstream.status !== 206) {
      return res.status(upstream.status).json({ error: "Provider could not serve this title (" + upstream.status + ")" });
    }
    if (!(contentType.startsWith("video/") || contentType.startsWith("audio/") || contentType === "application/octet-stream" || contentType === "binary/octet-stream")) {
      return res.status(415).json({ error: "Provider did not return a video file", contentType });
    }
    res.statusCode = upstream.status;
    res.setHeader("Content-Type", contentType || "video/mp4");
    for (const name of ["content-length", "content-range", "accept-ranges", "last-modified", "etag"]) {
      const value = upstream.headers.get(name);
      if (value) res.setHeader(name, value);
    }
    if (req.method === "HEAD" || !upstream.body) return res.end();
    const { Readable } = require("node:stream");
    Readable.fromWeb(upstream.body).pipe(res);
  } catch (error) {
    if (!res.headersSent) res.status(502).json({ error: text(error?.message || "Playback relay failed", 220) });
    else res.destroy(error);
  }
};
