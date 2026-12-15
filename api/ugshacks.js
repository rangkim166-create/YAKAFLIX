// UG SHACKS public catalogue connector.
// Uses only the provider's documented catalogue/search endpoints and its own stream URL.
// Adult catalogue rows are included but marked for the separate 18+ frontend shelf. No provider access controls are bypassed.
const API_ROOT = "https://movie-api.shacks.tech";
const HEADERS = {
  "Accept": "application/json",
  "User-Agent": "YAKAFLIX/1.0 (catalogue integration)"
};
function cleanText(value, max=1600) {
  return String(value ?? "").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim().slice(0,max);
}
function rowsFrom(payload) {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];
  if (Array.isArray(payload.items)) return payload.items;
  for (const key of ["data","results","movies","catalog","content","response"]) {
    const found = rowsFrom(payload[key]);
    if (found.length) return found;
  }
  return [];
}
function safeImage(value) {
  try {
    const u = new URL(String(value || ""));
    return u.protocol === "https:" && !u.username && !u.password ? u.href : "";
  } catch { return ""; }
}
function normalize(row) {
  if (!row || typeof row !== "object") return null;
  const id = String(row.id || "").trim();
  if (!/^sha-\d+$/.test(id)) return null;
  const category = cleanText(row.category_name || row.category || "", 100);
  const adult = /\badult\b/i.test(category) || row.is_adult === true || row.adult === true;
  const title = cleanText(row.title || row.name || "", 180);
  if (!title) return null;
  const isSeries = row.is_series === true || /^(series|serie)$/i.test(String(row.media_type || row.type || ""));
  const streamUrl = API_ROOT + "/stream/" + id;
  const rawAdded = row.added_at || row.created_at || row.uploaded_at || row.timestamp || "";
  const addedAt = typeof rawAdded === "number" || /^\d{10,13}$/.test(String(rawAdded))
    ? new Date(Number(rawAdded) * (Number(rawAdded) < 1e12 ? 1000 : 1)).toISOString()
    : cleanText(rawAdded, 50);
  const releaseDate = cleanText(row.release_date || row.releaseDate || "", 30);
  const comingSoon = row.coming_soon === true || row.is_coming_soon === true ||
    /coming[ _-]?soon|upcoming/i.test(String(row.status || "")) ||
    (!!releaseDate && Number.isFinite(Date.parse(releaseDate)) && Date.parse(releaseDate) > Date.now());
  return {
    id: "ugshacks-" + id,
    providerId: id,
    title,
    description: cleanText(row.description || "", 1800),
    poster: safeImage(row.image || row.poster || row.backdrop || row.thumbnail),
    category,
    adult,
    addedAt,
    releaseDate,
    isComingSoon: comingSoon,
    vj: cleanText(row.vj || "", 80),
    duration: cleanText(row.duration || "", 40),
    size: cleanText(row.size || "", 40),
    quality: cleanText(row.quality || "", 40),
    type: isSeries ? "Series" : "Movie",
    seriesCode: /^sha-\d+$/.test(String(row.series_code || "")) ? String(row.series_code) : "",
    seriesTitle: cleanText(row.series_title || "", 180),
    season: Number.isFinite(Number(row.season)) ? Number(row.season) : null,
    episode: Number.isFinite(Number(row.episode)) ? Number(row.episode) : null,
    episodeCode: cleanText(row.code || "", 30),
    streamUrl,
    streamType: "video/mp4",
    source: "UG SHACKS"
  };
}
module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Cache-Control", "s-maxage=120, stale-while-revalidate=240");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  const probeId = String(req.query.probe || "").trim();
  if (probeId) {
    if (!/^sha-\d+$/.test(probeId)) return res.status(400).json({ error: "Invalid provider movie ID" });
    try {
      const upstream = await fetch(API_ROOT + "/stream/" + probeId, {
        method: "HEAD",
        headers: HEADERS,
        redirect: "manual",
        signal: AbortSignal.timeout(12000)
      });
      const location = upstream.headers.get("location") || "";
      let redirectHost = "";
      try { if (location) redirectHost = new URL(location, API_ROOT).hostname; } catch {}
      return res.status(200).json({
        provider: "UG SHACKS",
        id: probeId,
        upstreamStatus: upstream.status,
        contentType: upstream.headers.get("content-type") || "",
        contentLength: upstream.headers.get("content-length") || "",
        acceptRanges: upstream.headers.get("accept-ranges") || "",
        locationHost: redirectHost,
        note: "HEAD probe only; this does not prove browser playback or embedding permission."
      });
    } catch (error) {
      return res.status(502).json({ error: "Stream probe failed", detail: String(error?.message || error).slice(0,180) });
    }
  }
  const q = cleanText(req.query.q || "", 80);
  const endpoint = q ? "/search?q=" + encodeURIComponent(q) : "/dashboard";
  try {
    const response = await fetch(API_ROOT + endpoint, {
      headers: HEADERS,
      redirect: "error",
      signal: AbortSignal.timeout(12000)
    });
    if (!response.ok) throw new Error("UG SHACKS returned HTTP " + response.status);
    const body = await response.text();
    if (body.length > 8_000_000) throw new Error("UG SHACKS response exceeded the size limit");
    let payload;
    try { payload = JSON.parse(body); }
    catch { throw new Error("UG SHACKS did not return JSON"); }
    const titles = rowsFrom(payload).map(normalize).filter(Boolean);
    const unique = [...new Map(titles.map(item => [item.providerId, item])).values()];
    const limit = Math.max(1, Math.min(1000, Number(req.query.limit) || 1000));
    return res.status(200).json({
      provider: "UG SHACKS",
      query: q,
      total: Number(payload.total) || unique.length,
      count: Math.min(unique.length, limit),
      titles: unique.slice(0, limit),
      note: "Catalogue metadata and provider stream URLs. Adult category records are included and marked ageRestricted for the frontend 18+ gate."
    });
  } catch (error) {
    return res.status(502).json({
      provider: "UG SHACKS",
      count: 0,
      titles: [],
      error: "Could not load the UG SHACKS catalogue.",
      detail: String(error?.message || error).slice(0,180)
    });
  }
};
