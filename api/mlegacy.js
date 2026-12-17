// Server-side MlegacyTV connector. The API key is sourced from the supplied APK
// and is kept in a Vercel sensitive environment variable, never returned to clients.
const API_ROOT = "https://api.reelplexi.com/v1";
const RESOURCES = {
  movies: id => "/movies",
  series: id => "/series",
  latest: id => "/latest",
  genres: id => "/genres",
  countries: id => "/countries",
  regions: id => "/regions",
  vjs: id => "/vj",
  movie: id => "/movies/" + encodeURIComponent(id),
  "movie-stream": id => "/stream/movie/" + encodeURIComponent(id),
  "series-detail": id => "/series/" + encodeURIComponent(id),
  "related-vj": id => "/movies/" + encodeURIComponent(id) + "/related/vj",
  "related-genre": id => "/movies/" + encodeURIComponent(id) + "/related/genre"
};
function text(value, max = 180) {
  return String(value ?? "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, max);
}
function getRows(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.movies)) return payload.movies;
  if (Array.isArray(payload?.results)) return payload.results;
  return [];
}
module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=900");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  const apiKey = text(process.env.MLEGACY_API_KEY, 500);
  if (!apiKey) return res.status(503).json({ error: "MlegacyTV server credential is not configured." });

  const resource = text(req.query?.resource, 40);
  const buildPath = RESOURCES[resource];
  if (!buildPath) return res.status(400).json({ error: "Unsupported MlegacyTV resource." });
  const id = text(req.query?.id, 100);
  if (["movie", "movie-stream", "series-detail", "related-vj", "related-genre"].includes(resource) &&
      (!id || !/^[a-zA-Z0-9_-]+$/.test(id))) {
    return res.status(400).json({ error: "A valid MlegacyTV content ID is required." });
  }

  const path = buildPath(id);
  const url = new URL(API_ROOT + path);
  for (const key of ["page", "per_page", "genre", "vj", "year", "cast", "q"]) {
    const value = text(req.query?.[key], 120);
    if (value) url.searchParams.set(key, value);
  }

  try {
    const upstream = await fetch(url.href, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: "Bearer " + apiKey,
        "User-Agent": "YAKAFLIX/1.0 MlegacyTV connector"
      },
      redirect: "error",
      signal: AbortSignal.timeout(20000)
    });
    const body = await upstream.text();
    if (body.length > 8_000_000) return res.status(502).json({ error: "MlegacyTV response exceeded the safe response limit." });
    let payload;
    try { payload = JSON.parse(body); }
    catch { return res.status(502).json({ error: "MlegacyTV returned an unexpected response format.", upstreamStatus: upstream.status }); }
    if (!upstream.ok) {
      const detail = text(payload?.error?.message || payload?.message || payload?.error, 300);
      return res.status(upstream.status).json({ error: detail || "MlegacyTV request failed.", upstreamStatus: upstream.status });
    }

    if (resource === "movies" || resource === "series" || resource === "latest") {
      const rows = getRows(payload);
      const pagination = payload?.pagination || {};
      return res.status(200).json({
        provider: "MlegacyTV",
        resource,
        data: rows,
        pagination: {
          page: Number(pagination.page || pagination.current_page || req.query?.page || 1),
          per_page: Number(pagination.per_page || req.query?.per_page || rows.length),
          total: Number(pagination.total || payload?.total || rows.length),
          total_pages: Number(pagination.total_pages || (Number(pagination.total) && Number(pagination.per_page)
            ? Math.ceil(Number(pagination.total) / Number(pagination.per_page)) : (rows.length ? 1 : 0)))
        }
      });
    }
    return res.status(200).json(payload);
  } catch (error) {
    console.error("MlegacyTV upstream request failed:", error?.name || "Error");
    return res.status(502).json({ error: "Could not reach the MlegacyTV service. Please retry shortly." });
  }
};
