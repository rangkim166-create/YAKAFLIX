// UG MOV API public catalogue connector.
// Uses only the provider's documented catalogue/search endpoints and its own stream URL.
// Adult catalogue rows are included but marked for the separate 18+ frontend shelf. No provider access controls are bypassed.
const API_ROOT = "https://movapi.ugbigbrands.com";
const API_KEY = process.env.UGMOV_API_KEY || "";
const HEADERS = {
  ...(API_KEY ? { "x-api-key": API_KEY } : {}),
  "Accept": "application/json",
  "User-Agent": "YAKAFLIX/1.0 (catalogue integration)"
};
function cleanText(value, max=1600) {
  return String(value ?? "").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim().slice(0,max);
}
function rowsFrom(payload) {
  const found = [];
  const seen = new Set();
  const visit = (node, depth = 0) => {
    if (!node || depth > 12 || typeof node !== "object" || seen.has(node)) return;
    seen.add(node);
    if (Array.isArray(node)) {
      for (const item of node) visit(item, depth + 1);
      return;
    }
    const id = String(node.id || node.vid || node.movie_id || node.movieId ||
      node.content_id || node.contentId || node.video_id || node.videoId || "").trim();
    const title = node.title || node.name || node.movie_title || node.movieTitle ||
      node.movieName || node.series_title || node.seriesTitle || node.filename || "";
    if (/^sha-\d+$/i.test(id) && String(title).trim()) found.push(node);
    // Provider response versions use different wrapper names. Walk all object values,
    // not just a fixed allow-list such as data/results/movies.
    for (const value of Object.values(node)) {
      if (value && typeof value === "object") visit(value, depth + 1);
    }
  };
  visit(payload);
  const unique = new Map();
  for (const row of found) {
    const id = String(row.id || row.vid || row.movie_id || row.movieId ||
      row.content_id || row.contentId || row.video_id || row.videoId || "").trim();
    if (/^sha-\d+$/i.test(id)) unique.set(id, row);
  }
  return [...unique.values()];
}
function safeImage(value) {
  try {
    const raw = String(value || "").trim();
    if (!raw) return "";
    const u = new URL(raw, API_ROOT);
    return u.protocol === "https:" && !u.username && !u.password ? u.href : "";
  } catch { return ""; }
}
function positiveNumber(value) {
  if (value === undefined || value === null || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
}
function normalize(row) {
  if (!row || typeof row !== "object") return null;
  const id = String(row.id || row.vid || row.movie_id || row.movieId || row.content_id || "").trim();
  if (!/^sha-\d+$/.test(id)) return null;
  const category = cleanText(row.category_name || row.category || row.genre || row.type_name || "", 100);
  const adult = /\badult\b/i.test(category) || row.is_adult === true || row.adult === true;
  const title = cleanText(row.title || row.name || row.movie_title || row.movieTitle || row.movieName || row.series_title || row.seriesTitle || row.filename || "", 180);
  if (!title) return null;
  const rawType = String(row.media_type || row.mediaType || row.content_type || row.type || row.kind || "").trim();
  const seriesCodeRaw = row.series_code || row.seriesCode || row.series_id || row.parent_series_id || row.tv_series_id || "";
  const seriesCode = /^sha-\d+$/.test(String(seriesCodeRaw).trim()) ? String(seriesCodeRaw).trim() : "";
  const seriesTitle = cleanText(row.series_title || row.seriesTitle || row.parent_title || "", 180);
  const hasSeriesPosition = row.season !== undefined || row.season_number !== undefined ||
    row.episode !== undefined || row.episode_number !== undefined || row.episode_code || row.episodeCode;
  const isSeries = row.is_series === true || row.isSeries === true ||
    /series|serial|tv[ _-]?show|episode/i.test(rawType) || !!seriesCode || !!seriesTitle || !!hasSeriesPosition;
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
    poster: safeImage(row.image || row.image_url || row.imageUrl || row.poster || row.poster_url || row.posterUrl || row.poster_image || row.posterImage || row.poster_path || row.backdrop || row.thumbnail || row.thumbnail_url || row.thumbnailUrl || row.cover || row.cover_url || row.thumb),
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
    seriesCode,
    seriesTitle,
    season: positiveNumber(row.season ?? row.season_number ?? row.seasonNo),
    episode: positiveNumber(row.episode ?? row.episode_number ?? row.episodeNo),
    episodeCode: cleanText(row.code || row.episode_code || row.episodeCode || "", 30),
    streamUrl,
    streamType: "video/mp4",
    source: "UG MOV API"
  };
}
module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Cache-Control", "s-maxage=120, stale-while-revalidate=240");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  if (!API_KEY) return res.status(503).json({ provider: "UG MOV API", count: 0, titles: [], error: "UG MOV API key is not configured on the server. Add UGMOV_API_KEY in Vercel Environment Variables." });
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
        provider: "UG MOV API",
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
    if (!response.ok) throw new Error("UG MOV API returned HTTP " + response.status);
    const body = await response.text();
    if (body.length > 8_000_000) throw new Error("UG MOV API response exceeded the size limit");
    let payload;
    try { payload = JSON.parse(body); }
    catch { throw new Error("UG MOV API did not return JSON"); }
    const titles = rowsFrom(payload).map(normalize).filter(Boolean);
    const unique = [...new Map(titles.map(item => [item.providerId, item])).values()];
    const limit = Math.max(1, Math.min(1000, Number(req.query.limit) || 1000));
    return res.status(200).json({
      provider: "UG MOV API",
      query: q,
      total: Number(payload.total) || unique.length,
      count: Math.min(unique.length, limit),
      titles: unique.slice(0, limit),
      note: "Catalogue metadata and provider stream URLs. Adult category records are included and marked ageRestricted for the frontend 18+ gate."
    });
  } catch (error) {
    return res.status(502).json({
      provider: "UG MOV API",
      count: 0,
      titles: [],
      error: "Could not load the UG MOV API catalogue.",
      detail: String(error?.message || error).slice(0,180)
    });
  }
};
