// Playback resolver for MlegacyTV movies and series episodes.
// Returns provider-issued stream or embed URLs; never accepts arbitrary URLs from clients.
const API_ROOT = "https://api.reelplexi.com/v1";
function clean(value, max = 180) { return String(value ?? "").replace(/[<>]/g, "").trim().slice(0, max); }
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed." });
  const key = String(process.env.MLEGACY_API_KEY || "").trim();
  if (!key) return res.status(503).json({ error: "MlegacyTV API key is not configured on YAKAFLIX." });
  const kind = clean(req.query?.kind, 12);
  const id = clean(req.query?.id, 80);
  const season = Math.max(1, Math.min(100, Number.parseInt(req.query?.season, 10) || 1));
  const episode = Math.max(1, Math.min(10000, Number.parseInt(req.query?.episode, 10) || 1));
  if (!/^[a-zA-Z0-9_-]+$/.test(id) || !["movie", "tv"].includes(kind)) return res.status(400).json({ error: "Invalid MlegacyTV playback request." });
  const path = kind === "movie"
    ? "/stream/movie/" + encodeURIComponent(id)
    : "/stream/tv/" + encodeURIComponent(id) + "/" + season + "/" + episode;
  try {
    const upstream = await fetch(API_ROOT + path, {
      headers: { Accept: "application/json", Authorization: "Bearer " + key },
      redirect: "error",
      signal: AbortSignal.timeout(20000)
    });
    const body = await upstream.text();
    if (body.length > 1_000_000) throw new Error("MlegacyTV playback response is too large.");
    let data;
    try { data = body ? JSON.parse(body) : {}; } catch { throw new Error("MlegacyTV returned an invalid playback response."); }
    if (!upstream.ok) {
      const message = clean(data?.error?.message || data?.message || data?.error || ("HTTP " + upstream.status), 260);
      return res.status(upstream.status === 401 || upstream.status === 403 ? 502 : upstream.status).json({ error: message || "MlegacyTV could not prepare playback." });
    }
    const streamUrl = typeof data.stream_url === "string" ? data.stream_url : "";
    let embedUrl = typeof data.embed_url === "string" ? data.embed_url : "";
    if (!streamUrl && embedUrl) {
      const tokenUrl = API_ROOT + "/embed/token?" + new URLSearchParams({
        content_id: id,
        content_type: kind === "movie" ? "movie" : "tv"
      });
      const tokenResponse = await fetch(tokenUrl, {
        method: "POST",
        headers: { Accept: "application/json", Authorization: "Bearer " + key },
        redirect: "error",
        signal: AbortSignal.timeout(15000)
      });
      const tokenBody = await tokenResponse.text();
      let tokenData = {};
      try { tokenData = tokenBody ? JSON.parse(tokenBody) : {}; } catch {}
      if (tokenResponse.ok) embedUrl = tokenData.embed_url || tokenData.url || embedUrl;
      else if (/[?&]key=/i.test(embedUrl)) embedUrl = "";
    }
    const valid = value => {
      try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password ? url.href : ""; }
      catch { return ""; }
    };
    const safeStream = valid(streamUrl);
    const safeEmbed = valid(embedUrl);
    if (!safeStream && !safeEmbed) return res.status(502).json({ error: "MlegacyTV did not return a playable stream or in-app embed URL." });
    return res.status(200).json({ source: "MlegacyTV", streamUrl: safeStream, embedUrl: safeEmbed, expiresAt: data.expires_at || null });
  } catch (error) {
    return res.status(502).json({ error: clean(error?.message || "MlegacyTV playback is temporarily unavailable.", 260) });
  }
};
