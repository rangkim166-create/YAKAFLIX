// YAKAFLIX Live TV catalogue from the supplied UG SHACKS channel API.
// Movie catalogue loading remains on Pearl Stream; this connector is only for Live TV.
const API_ROOT = "https://movie-api.shacks.tech";
function text(value, max = 240) {
  return String(value ?? "").replace(/<[^>]*>/g, " ").replace(/\\s+/g, " ").trim().slice(0, max);
}
module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Cache-Control", "s-maxage=45, stale-while-revalidate=90");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  try {
    const upstream = await fetch(API_ROOT + "/api/channels", {
      headers: { Accept: "application/json", "User-Agent": "YAKAFLIX/1.0 (Live TV catalogue)" },
      redirect: "error",
      signal: AbortSignal.timeout(10000)
    });
    if (!upstream.ok) throw new Error("UG SHACKS returned HTTP " + upstream.status);
    const payload = await upstream.json();
    const raw = Array.isArray(payload) ? payload : (Array.isArray(payload.channels) ? payload.channels : []);
    const channels = [...new Map(raw.map(row => {
      const id = text(row?.id, 30);
      if (!/^ch-\\d+$/.test(id)) return null;
      const name = text(row.name || row.title, 100);
      if (!name) return null;
      return [id, {
        id,
        name,
        category: text(row.category || "Live TV", 80),
        bitrate: text(row.bitrate, 40),
        resolution: text(row.resolution, 40),
        currentShow: text(row.currentShow || row.current_show, 180),
        vj: text(row.vj, 80),
        viewers: text(row.viewers, 60),
        thumbnail: API_ROOT + "/img/c/" + id + ".png?v=3",
        playingurl: API_ROOT + "/stream/" + id,
        source: "UG SHACKS"
      }];
    }).filter(Boolean))].map(([, channel]) => channel);
    return res.status(200).json({
      source: "UG SHACKS /api/channels",
      count: channels.length,
      channels,
      updatedAt: new Date().toISOString()
    });
  } catch (error) {
    return res.status(502).json({
      source: "UG SHACKS",
      count: 0,
      channels: [],
      error: "Could not load YAKAFLIX Live TV channels.",
      detail: String(error?.message || error).slice(0, 180)
    });
  }
};
