// MlegacyTV / Reelplexi API gateway for YAKAFLIX.
// API credentials stay server-side. This route only exposes a fixed endpoint allow-list.
const API_ROOT = "https://api.reelplexi.com/v1";
const KEY = () => String(process.env.MLEGACY_API_KEY || "").trim();

function text(value, max = 240) {
  return String(value ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
function jsonError(res, status, message) {
  return res.status(status).json({ source: "MlegacyTV", error: message });
}
async function providerRequest(path, options = {}) {
  const key = KEY();
  if (!key) {
    const error = new Error("MlegacyTV API key is not configured on YAKAFLIX.");
    error.status = 503;
    throw error;
  }
  const response = await fetch(API_ROOT + path, {
    method: options.method || "GET",
    headers: {
      Accept: "application/json",
      Authorization: "Bearer " + key,
      ...(options.body ? { "Content-Type": "application/json" } : {})
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
    redirect: "error",
    signal: AbortSignal.timeout(15000)
  });
  const body = await response.text();
  if (body.length > 5_000_000) throw new Error("MlegacyTV response exceeded 5 MB.");
  let payload;
  try { payload = body ? JSON.parse(body) : {}; }
  catch { throw new Error("MlegacyTV returned an unreadable response."); }
  if (!response.ok) {
    const message = text(payload?.error?.message || payload?.message || payload?.error || ("HTTP " + response.status), 300);
    const error = new Error(message || "MlegacyTV request failed.");
    error.status = response.status;
    throw error;
  }
  return payload;
}
function pagination(query) {
  const page = Math.max(1, Math.min(10000, Number.parseInt(query.page, 10) || 1));
  const perPage = Math.max(1, Math.min(100, Number.parseInt(query.per_page, 10) || 24));
  return { page, per_page: perPage };
}
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=90, stale-while-revalidate=180");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return jsonError(res, 405, "Method not allowed.");
  const action = text(req.query?.action, 40).toLowerCase();
  const q = req.query || {};
  const page = pagination(q);
  const id = text(q.id, 80);
  const segment = /^[a-zA-Z0-9_-]+$/.test(id) ? encodeURIComponent(id) : "";
  const genre = text(q.genre, 80);
  const vj = text(q.vj, 80);
  const search = text(q.q, 120);
  const season = Math.max(1, Math.min(100, Number.parseInt(q.season, 10) || 1));
  let path = "";
  switch (action) {
    case "movies":
      path = "/movies?" + new URLSearchParams({ ...page, ...(genre ? { genre } : {}), ...(vj ? { vj } : {}) });
      break;
    case "series":
      path = "/series?" + new URLSearchParams({ ...page, ...(genre ? { genre } : {}), ...(vj ? { vj } : {}) });
      break;
    case "latest":
      path = "/latest?" + new URLSearchParams(page);
      break;
    case "trending":
      path = "/trending/all";
      break;
    case "genres":
      path = "/genres";
      break;
    case "vjs":
      path = "/vj?" + new URLSearchParams(page);
      break;
    case "search":
      if (!search) return jsonError(res, 400, "Enter a title to search.");
      path = "/search?" + new URLSearchParams({ q: search, ...page });
      break;
    case "movie":
      if (!segment) return jsonError(res, 400, "A valid movie ID is required.");
      path = "/movies/" + segment;
      break;
    case "series-detail":
      if (!segment) return jsonError(res, 400, "A valid series ID is required.");
      path = "/series/" + segment;
      break;
    case "episodes":
      if (!segment) return jsonError(res, 400, "A valid series ID is required.");
      path = "/series/" + segment + "/seasons/" + season + "/episodes";
      break;
    case "related-vj":
    case "related-genre":
      if (!segment) return jsonError(res, 400, "A valid title ID is required.");
      path = "/movies/" + segment + "/related/" + (action === "related-vj" ? "vj" : "genre");
      break;
    case "movie-stream":
      if (!segment) return jsonError(res, 400, "A valid movie ID is required.");
      path = "/stream/movie/" + segment;
      break;
    case "tv-stream": {
      const seriesId = text(q.id, 80);
      const ep = Math.max(1, Math.min(10000, Number.parseInt(q.episode, 10) || 1));
      if (!seriesId || !/^[a-zA-Z0-9_-]+$/.test(seriesId)) return jsonError(res, 400, "A valid series ID is required.");
      path = "/stream/tv/" + encodeURIComponent(seriesId) + "/" + season + "/" + ep;
      break;
    }
    default:
      return jsonError(res, 400, "Unsupported MlegacyTV action.");
  }
  try {
    const payload = await providerRequest(path);
    return res.status(200).json({ source: "MlegacyTV", action, ...payload });
  } catch (error) {
    const status = Number(error?.status) || 502;
    if (status === 401) return jsonError(res, 502, "MlegacyTV rejected the configured API credential. Check MLEGACY_API_KEY.");
    if (status === 403) return jsonError(res, 502, "MlegacyTV denied this endpoint for the configured API plan.");
    if (status === 429) return jsonError(res, 503, "MlegacyTV is rate limiting requests. Please try again shortly.");
    return jsonError(res, status >= 400 && status < 500 ? 502 : status, text(error?.message || "MlegacyTV is temporarily unavailable.", 300));
  }
};
